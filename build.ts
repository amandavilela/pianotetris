// Build: turns the readable source in src/ into a minified site in dist/.
//
//   src/styles.css            → minified, inlined in a <style> at the top of <head>
//   src/i18n.js + src/game.js → joined, minified, written to dist/app.<hash>.js
//   src/index.html            → minified, written to dist/index.html
//   src/og-image.png          → copied as is (link preview image)
//
// Uses only Bun (no dependencies). Run with: bun run build

import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = 'src';
const DIST = 'dist';
const TMP = join(DIST, '.tmp');

/* files copied to dist/ untouched */
const ASSETS = ['og-image.png'];

/* the scripts share a global (I18N), so they're joined in load order */
const SCRIPTS = ['i18n.js', 'game.js'];

/* CSS: Bun's bundler parses and minifies it */
async function buildCss(): Promise<string> {
  const result = await Bun.build({ entrypoints: [join(SRC, 'styles.css')], minify: true });
  if (!result.success) throw new AggregateError(result.logs, 'CSS build failed');
  return (await result.outputs[0].text()).trim();
}

/* JS: join the classic scripts into one file and minify it as an IIFE,
   so the shared I18N stays local instead of becoming a global */
async function buildJs(): Promise<string> {
  const sources = await Promise.all(SCRIPTS.map((name) => Bun.file(join(SRC, name)).text()));
  const entry = join(TMP, 'app.js');
  await writeFile(entry, sources.join(';\n'));

  const result = await Bun.build({ entrypoints: [entry], minify: true, format: 'iife' });
  if (!result.success) throw new AggregateError(result.logs, 'JS build failed');
  return (await result.outputs[0].text()).trim();
}

/* HTML: drop comments and the whitespace used for indentation.
   Only whitespace that contains a line break is removed between tags, so
   meaningful single spaces (e.g. "<kbd>L</kbd> <kbd>;</kbd>") are kept. */
function minifyHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s*\n\s*</g, '><')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

async function build() {
  const started = performance.now();
  await rm(DIST, { recursive: true, force: true });
  await mkdir(TMP, { recursive: true });

  const [css, js, html] = await Promise.all([
    buildCss(),
    buildJs(),
    Bun.file(join(SRC, 'index.html')).text(),
  ]);

  // the hash in the name makes browsers fetch the new file after each deploy
  const jsName = `app.${Bun.hash(js).toString(36)}.js`;

  // swap the source references for the built ones; fail loudly if the HTML changed
  const stylesheet = '<link rel="stylesheet" href="styles.css">';
  const scripts = SCRIPTS.map((name) => `<script src="${name}" defer></script>`);
  for (const tag of [stylesheet, ...scripts]) {
    if (!html.includes(tag)) throw new Error(`src/index.html no longer contains: ${tag}`);
  }

  // minify first, then insert the CSS (so the HTML minifier never touches it);
  // a function replacement keeps "$" sequences in the CSS literal
  let page = html;
  for (const tag of scripts.slice(1)) page = page.replace(tag, '');
  page = page.replace(scripts[0], `<script src="${jsName}" defer></script>`);
  page = minifyHtml(page.replace(stylesheet, '<style></style>'));
  page = page.replace('<style></style>', () => `<style>${css}</style>`);

  await rm(TMP, { recursive: true, force: true });
  await Promise.all([
    writeFile(join(DIST, 'index.html'), page),
    writeFile(join(DIST, jsName), js),
    writeFile(join(DIST, '.nojekyll'), ''), // GitHub Pages: serve files as they are
    ...ASSETS.map((name) => copyFile(join(SRC, name), join(DIST, name))),
  ]);

  const kb = (s: string) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`;
  console.log(`Built ${DIST}/ in ${Math.round(performance.now() - started)} ms`);
  console.log(`  index.html  ${kb(page)} (with ${kb(css)} of inlined CSS)`);
  console.log(`  ${jsName}  ${kb(js)}`);
}

if (import.meta.main) await build();

export { build, DIST };
