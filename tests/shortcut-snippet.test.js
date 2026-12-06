import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { buildShortcutSnippet, OUTPUT_FILE } from "../scripts/build-shortcut.js";
import { buildShortcutPlist, SHORTCUT_SOURCE_HASH_FILE, snippetHash } from "../scripts/build-shortcut-file.js";
import { decodeClipPayload } from "../public/clip-import.js";
import { element } from "./fixtures/fake-dom.js";

const ROOT = new URL("../", import.meta.url);
const APP_URL = "https://maxwellriess.github.io/Songbook";

test("the published snippet matches the sources it is built from", async () => {
  const published = await readFile(new URL(OUTPUT_FILE, ROOT), "utf8");
  assert.equal(published, await buildShortcutSnippet(ROOT), `${OUTPUT_FILE} is stale; run \`npm run build:shortcut\``);
});

// The installable Shortcut carries its own copy of the snippet, signed on a Mac,
// so it is checked by the hash of the snippet it was built from.
test("the installable Shortcut was built from the published snippet", async () => {
  const published = await readFile(new URL(OUTPUT_FILE, ROOT), "utf8");
  const builtFrom = (await readFile(new URL(SHORTCUT_SOURCE_HASH_FILE, ROOT), "utf8")).trim();
  assert.equal(builtFrom, snippetHash(published), "the Shortcut file is stale; run `npm run build:shortcut` on a Mac");
});

// Open URLs lost everything after "#import" on an iPhone, so the snippet moves
// the tab itself and the Shortcut is this one action.
// The setup page installs from an iCloud link, which holds a copy of the
// Shortcut made on an iPhone. It cannot be rebuilt from here, so a changed
// snippet means sharing a fresh link and recording it.
test("the iCloud link on the setup page holds the published snippet", async () => {
  const published = await readFile(new URL(OUTPUT_FILE, ROOT), "utf8");
  const link = JSON.parse(await readFile(new URL("public/shortcut/icloud-link.json", ROOT), "utf8"));
  assert.equal(
    link.snippetSha256,
    snippetHash(published),
    "the iCloud link holds an older Shortcut; share a new iCloud link and update public/shortcut/icloud-link.json (see README)"
  );
  const page = await readFile(new URL("public/shortcut/index.html", ROOT), "utf8");
  assert.ok(page.includes(`class="install" href="${link.url}"`), "the install button should use the link in icloud-link.json");
});

test("the Shortcut only runs the snippet on the shared page", async () => {
  const plist = buildShortcutPlist("completion('<&>');");
  assert.match(plist, /is\.workflow\.actions\.runjavascriptonwebpage/);
  assert.match(plist, /completion\('&lt;&amp;&gt;'\);/);
  assert.doesNotMatch(plist, /is\.workflow\.actions\.openurl/);
  assert.equal(plist.match(/WFWorkflowActionIdentifier/g).length, 1);
  assert.match(plist, /<string>WFSafariWebPageContentItem<\/string>/);
  assert.doesNotMatch(plist, /conditional/);
});

test("sends the tab to an import URL the app decodes into the clipped song", async () => {
  const document = guitarTunaDocument();
  const url = await runSnippet(document);

  assert.equal(document.location.href, url);

  assert.equal(typeof url, "string");
  assert.ok(url.startsWith(`${APP_URL}/#import/`), `unexpected URL: ${url.slice(0, 80)}`);

  const song = decodeClipPayload(url.split("#import/")[1]);
  assert.equal(song.title, "Little Musgrave");
  assert.equal(song.key, "Am");
  assert.equal(song.sourceUrl, "https://guitartuna.com/chords/little-musgrave");
  assert.deepEqual(song.tags, ["clipped", "guitartuna"]);
  assert.equal(song.rawContent, ["[Verse 1]", "   C", "as many in the air"].join("\n"));
});

// Shortcuts reads text shaped like a query string as a dictionary, and Open
// URLs then opened only the part before the first "=", dropping the song.
test("the URL it hands back has no = or & for Shortcuts to split on", async () => {
  const url = await runSnippet(guitarTunaDocument());
  assert.doesNotMatch(url, /[=&]/);

  const elsewhere = element({ tag: "BODY", children: [] });
  elsewhere.location = { href: "https://example.com/songs/1?a=b&c=d" };
  assert.doesNotMatch(await runSnippet(elsewhere), /[=&]/);
});

// The app mints the id on the way in, so a payload carrying one would be the
// snippet deciding something it cannot see the library to decide.
test("leaves the song id to the app", async () => {
  const url = await runSnippet(guitarTunaDocument());
  assert.equal(decodeClipPayload(url.split("#import/")[1]).id, undefined);
});

// The Shortcut has no branch, so a failure opens the app too, carrying the
// reason for the app to show.
test("opens the app with the reason when it cannot read the page", async () => {
  const empty = element({ tag: "BODY", children: [] });
  empty.location = { href: "https://guitartuna.com/chords/nothing-here" };

  const url = await runSnippet(empty);

  assert.equal(empty.location.href, url);
  assert.match(clipError(url), /No GuitarTuna chord sheet/);
});

test("says which pages it clips when run somewhere else", async () => {
  const elsewhere = element({ tag: "BODY", children: [] });
  elsewhere.location = { href: "https://example.com/songs/1" };

  const url = await runSnippet(elsewhere);

  assert.match(clipError(url), /Ultimate Guitar or GuitarTuna/);
});

// The extension injects these same readers, where no completion function exists.
test("defines the readers without clipping when nothing is waiting on a result", async () => {
  const context = baseContext(guitarTunaDocument());
  vm.runInNewContext(await readFile(new URL(OUTPUT_FILE, ROOT), "utf8"), context);

  assert.equal(typeof context.songbookClipper?.extractSong, "function");
  assert.equal(typeof context.songbookUltimateGuitar?.extractSong, "function");
});

function clipError(url) {
  const prefix = `${APP_URL}/#clip-error/`;
  assert.ok(url.startsWith(prefix), `unexpected URL: ${url.slice(0, 80)}`);
  return decodeURIComponent(url.slice(prefix.length));
}

async function runSnippet(document) {
  const context = baseContext(document);
  const clipped = new Promise((resolve) => {
    context.completion = resolve;
  });

  vm.runInNewContext(await readFile(new URL(OUTPUT_FILE, ROOT), "utf8"), context);

  return clipped;
}

function baseContext(document) {
  const context = { document, URL, TextEncoder, btoa, globalThis: {} };
  context.globalThis = context;
  return context;
}

function guitarTunaDocument() {
  const chord = element({ tag: "SPAN", attributes: { "data-chord": "C " } });
  const beats = [
    element({ tag: "DIV", classes: ["beat_info"], properties: { "--w": "3" } }),
    element({ tag: "DIV", classes: ["beat_info"], properties: { "--w": "4" }, children: [chord] })
  ];
  const lyric = element({ tag: "DIV", text: "as many in the air" });
  const line = element({ tag: "DIV", classes: ["line"], children: [...beats, lyric] });
  const part = element({
    tag: "DIV",
    classes: ["partContainer"],
    children: [element({ tag: "DIV", classes: ["part_type"], text: "Verse 1" })]
  });
  const root = element({ tag: "DIV", classes: ["lyrics-root"], children: [part, line] });

  const jsonLd = element({
    tag: "SCRIPT",
    attributes: { type: "application/ld+json" },
    text: JSON.stringify({
      "@type": "MusicComposition",
      name: "Little Musgrave (chords)",
      composer: { "@type": "Person", name: "James Yorkston" },
      musicalKey: "A minor",
      text: "Tuning: E A D G B E Key: A minor Tempo: 77 BPM"
    })
  });

  const doc = element({ tag: "BODY", children: [element({ tag: "H1", text: "" }), jsonLd, root] });
  doc.location = { href: "https://guitartuna.com/chords/little-musgrave" };
  return doc;
}
