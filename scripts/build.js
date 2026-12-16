/* Builds the site into dist/, which both GitHub Pages and the local server
   serve.

   public/ stays the source. The build copies it across, then replaces the
   files a browser runs first:

   - app.js becomes one bundle holding every module it imports, Supabase and
     the polyfills in legacy-support.js included.
   - appearance.js, sw.js and the stylesheets are rewritten in place.

   Everything is compiled down to what Safari 12 understands, because an iPad
   Mini 2 stops at iOS 12. One line of newer syntax stops the whole app from
   running there. Current browsers run the same files without losing anything.

   node scripts/build.js           build once
   node scripts/build.js --watch   rebuild on every change and serve it */
import { build, transform } from "esbuild";
import { spawn } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { watch } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "public");
const OUTPUT = join(ROOT, "dist");

/* The oldest browser Songbook supports is Safari 12. For JavaScript the target
   is ES2017, which Safari 12 runs in full: esbuild refuses a "safari12" target
   because it marks that version's destructuring as unsafe and can't rewrite
   destructuring. ES2017 still rewrites everything newer (?., ??, class
   fields and so on). Stylesheets can name Safari 12 directly. */
export const JS_TARGET = ["es2017"];
export const CSS_TARGET = ["safari12"];

const REWRITTEN = ["appearance.js", "sw.js"];

async function stylesheets() {
  const themes = await readdir(join(SOURCE, "themes"));
  return ["styles.css", ...themes.filter((name) => name.endsWith(".css")).map((name) => `themes/${name}`)];
}

async function rewrite(path, loader) {
  const source = await readFile(join(SOURCE, path), "utf8");
  const target = loader === "css" ? CSS_TARGET : JS_TARGET;
  const { code } = await transform(source, { loader, target, sourcefile: path, charset: "utf8" });
  await writeFile(join(OUTPUT, path), code);
}

export async function buildSite() {
  const started = Date.now();
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  await cp(SOURCE, OUTPUT, { recursive: true });

  await build({
    entryPoints: [join(SOURCE, "app.js")],
    outfile: join(OUTPUT, "app.js"),
    bundle: true,
    format: "esm",
    target: JS_TARGET,
    // Safari has had import.meta since 11.1. Follow mode finds its worker by it.
    supported: { "import-meta": true },
    minify: true,
    sourcemap: "linked",
    charset: "utf8",
    logLevel: "warning"
  });

  await Promise.all([
    ...REWRITTEN.map((path) => rewrite(path, "js")),
    ...(await stylesheets()).map((path) => rewrite(path, "css"))
  ]);

  console.log(`Built dist/ in ${Date.now() - started}ms`);
}

async function watchAndServe() {
  await buildSite();
  const server = spawn(process.execPath, [join(ROOT, "server.js")], { stdio: "inherit" });
  process.on("exit", () => server.kill());
  process.on("SIGINT", () => process.exit(0));

  let timer = null;
  watch(SOURCE, { recursive: true }, (_event, file) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      buildSite().catch((error) => console.error(`Build failed after ${file ? relative(ROOT, join(SOURCE, file)) : "a change"}:`, error.message));
    }, 100);
  });
  console.log("Watching public/ for changes");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = process.argv.includes("--watch") ? watchAndServe : buildSite;
  run().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
