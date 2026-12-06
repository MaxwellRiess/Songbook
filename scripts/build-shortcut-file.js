#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { argv, platform } from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OUTPUT_FILE as SNIPPET_FILE } from "./build-shortcut.js";

/* Builds the ready-made iPhone Shortcut that the setup page offers to install,
   so nobody has to assemble the actions by hand.

   It is two actions: Run JavaScript on Web Page with the built snippet, then
   Open URLs on its result. The snippet always hands back a URL, failures
   included, so there is no branch.

   iOS only imports a shortcut file that Apple has signed, and the only signer
   is the `shortcuts` command on a Mac, so this runs on macOS and the signed
   file is checked in. A hash of the snippet it was built from sits beside it,
   and tests/shortcut-snippet.test.js fails if the snippet has moved on since. */

export const SHORTCUT_FILE = "public/shortcut/Clip to Songbook.shortcut";
export const SHORTCUT_SOURCE_HASH_FILE = "public/shortcut/clip-to-songbook.sha256";

const RUN_JS_UUID = "6F2C1B9E-5A47-4C1E-9D3B-2E8A0C4F7B61";

export function snippetHash(snippet) {
  return createHash("sha256").update(snippet).digest("hex");
}

export function buildShortcutPlist(snippet) {
  const runJavaScript = dict({
    WFWorkflowActionIdentifier: string("is.workflow.actions.runjavascriptonwebpage"),
    WFWorkflowActionParameters: dict({
      UUID: string(RUN_JS_UUID),
      WFInput: dict({
        Value: dict({ Type: string("ExtensionInput") }),
        WFSerializationType: string("WFTextTokenAttachment")
      }),
      WFJavaScript: string(snippet)
    })
  });

  const openUrls = dict({
    WFWorkflowActionIdentifier: string("is.workflow.actions.openurl"),
    WFWorkflowActionParameters: dict({
      WFInput: dict({
        Value: dict({
          OutputName: string("JavaScript Result"),
          OutputUUID: string(RUN_JS_UUID),
          Type: string("ActionOutput")
        }),
        WFSerializationType: string("WFTextTokenAttachment")
      })
    })
  });

  const workflow = dict({
    WFQuickActionSurfaces: array([]),
    WFWorkflowActions: array([runJavaScript, openUrls]),
    WFWorkflowClientVersion: string("2302.0.4"),
    WFWorkflowHasOutputFallback: bool(false),
    WFWorkflowHasShortcutInputVariables: bool(true),
    WFWorkflowIcon: dict({
      WFWorkflowIconGlyphNumber: integer(59511),
      WFWorkflowIconStartColor: integer(431817727)
    }),
    WFWorkflowImportQuestions: array([]),
    WFWorkflowInputContentItemClasses: array([string("WFSafariWebPageContentItem")]),
    WFWorkflowMinimumClientVersion: integer(900),
    WFWorkflowMinimumClientVersionString: string("900"),
    WFWorkflowOutputContentItemClasses: array([]),
    WFWorkflowTypes: array([string("ActionExtension")])
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${workflow}
</plist>
`;
}

function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function string(value) {
  return `<string>${escapeXml(value)}</string>`;
}

function integer(value) {
  return `<integer>${value}</integer>`;
}

function bool(value) {
  return value ? "<true/>" : "<false/>";
}

function array(items) {
  return `<array>${items.join("")}</array>`;
}

function dict(entries) {
  return `<dict>${Object.entries(entries).map(([key, value]) => `<key>${escapeXml(key)}</key>${value}`).join("")}</dict>`;
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  if (platform !== "darwin") {
    console.error("Signing a shortcut needs the `shortcuts` command, which only exists on macOS.");
    process.exit(1);
  }

  const root = new URL("../", import.meta.url);
  const snippet = await readFile(new URL(SNIPPET_FILE, root), "utf8");
  const workDir = await mkdtemp(join(tmpdir(), "songbook-shortcut-"));
  try {
    const unsigned = join(workDir, "Clip to Songbook.shortcut");
    await writeFile(unsigned, buildShortcutPlist(snippet));
    execFileSync("shortcuts", ["sign", "--mode", "anyone", "--input", unsigned, "--output", fileURLToPath(new URL(SHORTCUT_FILE, root))], { stdio: "inherit" });
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
  // The signer writes the file private to its owner; it is served publicly.
  await chmod(new URL(SHORTCUT_FILE, root), 0o644);
  await writeFile(new URL(SHORTCUT_SOURCE_HASH_FILE, root), `${snippetHash(snippet)}\n`);
  console.log(`Wrote ${SHORTCUT_FILE}`);
}
