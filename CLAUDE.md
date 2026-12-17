# PianoTetris: project context

Game prototype: Tetris controlled by a piano. Each note of the Korobeiniki melody (Russian folk song, public domain) is a piece. See `README.md` for rules and controls and `DECISIONS.md` for why decisions were made and their tradeoffs (update it when making a new decision).

All documentation (Markdown files and code comments) is written in English. The game interface is bilingual (Portuguese and English, see `i18n.js`).

## Principles

- **Source in `src/`, build only for deploy.** `src/` runs as it is in the browser (open `src/index.html`); `build.ts` (Bun, no dependencies) minifies it into `dist/` (CSS inlined in `<style>`, `i18n.js` + `game.js` joined into `app.<hash>.js` as an IIFE, minified HTML), and `deploy.ts` commits `dist/` to the `gh-pages` branch through a temporary worktree, never force-pushing. If you change the `<link>`/`<script>` tags in `src/index.html`, update `build.ts` (it fails loudly if they're missing). The HTML minifier only removes whitespace that contains a line break, so keep meaningful spaces between inline tags on the same line.
- **Less JS, more platform.** No frameworks, no runtime dependencies. CSS handles all visuals and animations; JS only keeps state and makes decisions.
- **Respectful keyboard.** Keys are only captured for mapped notes (and `Esc` to pause).
- **Layout and HTML:**
  - `<header>` only holds the `<hgroup>` (logo drawn in CSS on `::before`) and the language picker on the right.
  - The game controls live in `.controls`, inside `section.piano`, right after `.case`: below the piano on desktop and, since the piano is fixed on phones, right below the well there. In order: the `#spd` select with a visible label, the `#hint` toggle, `#listen` (icon + text "Play the melody"/"Stop") and `#pause` (icon only, `.btn.icon`, with `aria-label` and `title`). Icons are CSS masks picked by `data-icon` = note/stop/pause/play.
  - The `#lang` picker is a customizable `<select>` (`appearance: base-select`, with `<button><selectedcontent>`) showing SVG flags; without support (Firefox), it falls back to a plain select with the language name.
  - The shortcut help (`.keys-help`) only shows with `@media (pointer: fine)`, i.e. where there's a mouse/trackpad.
  - `<main class="game">` has three direct children: `.status` (expected note `#nowN`, next `#nxN`, score in a `<dl>`, `#prog` + `<progress id="bar">`), `.cab` (well + overlay `<section class="ov">`) and `section.piano`.
  - From 900px up, the `.game` grid uses the areas `status`, `cab` and `piano`: full-width status, piano next to the well, tops aligned; below that, everything stacks. The well width is `--ww` on `.game`, computed from `100svh`.
  - On phones (<600px) the well takes 100% of the width and the piano (`.case`) is fixed to the bottom (height in `--ph`), becoming a sideways-scrolling strip: white key width `--kw` (8.5 keys on screen), `centerPiano()` centers on the melody's notes on load and on resize, and `follow()` (called by `hint()`) recenters when the highlighted key is off screen. Keys have `touch-action: none` so a drag doesn't become a note; scrolling happens on the top strip of `.case`. On start, `start()` scrolls the page to the well.
  - On phones, from the first game on (`html[data-state]` other than `start`, set in `syncControls()`), `.status` shares the grid cell with `.cab` and becomes a HUD in the corner of the well: note, next note and progress line while playing; the full score on the end screen (`over`/`won`). It never goes back above the well, so the page doesn't change height at game over (that made the content jump, since iOS Safari doesn't compensate the scroll). `#pause` is fixed to the top-right corner.
  - On phones the well always takes the full width; its height (`.well`, via `100cqi` of `.cab`) is the smaller of the 10×18 ratio and the space above the fixed piano (`--fit`), so on short phones cells get slightly wider than tall (at most ~1.4:1). From 600px up, `aspect-ratio: 10 / 18` comes back.
- **CSS:** mobile first. The base is the phone, and each section grows with `min-width` right below the rule it adjusts: 481px (controls and status at full size), 600px (piano back in the flow, no longer fixed) and 900px (piano next to the well). Don't use `max-width` in media queries. Only exception: section 12 (HUD over the well), a mode that only exists on phones, in `@media (width < 600px)`. `styles.css` is split into numbered sections (table of contents at the top), one property per line. `[hidden]` always hides (`display:none !important`). `html { overflow-x: clip }` + `body { overflow: clip }` keep the game-over explosion from widening the page (on iOS, clipping on `body` alone is ignored because it's handed to the viewport).
- **Accessibility:** native controls (`button`, `select`, checkbox), visible focus, 44px+ targets, `prefers-reduced-motion` turns animations off.
- **Performance:** nothing blocks the title's LCP. No external fonts: text uses the system font (`--font` and `--mono` on `:root` in the CSS).

## Languages (`src/i18n.js`)

- `I18N.pt` and `I18N.en` have the same fields. Static HTML texts use `data-i18n="key"` (→ `L.text`) or `data-i18n-html` (→ `L.html`, only for our own text with `<kbd>`). Dynamic texts (overlay, buttons, progress, share) are functions/strings called by `game.js`.
- English is the default: the static HTML text, `<html lang>` and meta tags are in English (it's what loads before JS and what link previews read), and English is the fallback. `detectLang()`: `localStorage['pt-lang']` → `navigator.languages` (a `pt-*` browser opens in Portuguese) → English. When changing a text in `I18N.en`, update the matching static text in `src/index.html` too. `setLang()` rebuilds note names (`noteName`/`spokenName`), piano labels, buttons, `render()` and the current overlay.
- The grid stores the MIDI note (`n`), not its name, so already stacked pieces get retranslated. The overlay is opened by key (`show('over', i, n)`), and `overlayNow` keeps the current key.
- The link preview image is `src/og-image.png` (1200×630), copied as is by `build.ts` (`ASSETS`). `og:url`, `og:image` and `twitter:image` use absolute URLs on `https://amandavilela.github.io/pianotetris/`; update them if the domain changes.
- `<head>` meta tags (description, Open Graph, Twitter card) marked with `data-i18n-meta` take their `content` from `L.meta` (`description`, `locale`, `altLocale`). The HTML keeps the English values as the static default.
- To add a language: copy the `en` block, translate it, and add an `<option>` to `#lang`.

## `src/game.js` architecture

Everything lives inside a `{ ... }` block so nothing leaks into globals. The file is split into 15 numbered sections, with a table of contents at the top (like `styles.css`). Conventions: one statement per line, `const` by default, descriptive names, small functions with a comment explaining why.

- **Constants (section 1):** `COLS`/`ROWS` (10×18 well), `SHAPES` (tetrominoes), `MELODY` (37 MIDI notes) and its range `MELODY_LOW`/`MELODY_HIGH`, `LOWEST`/`HIGHEST` (piano: 60 to 84, C⁴ to C⁶), `KEY_CODE` (each note's shortcut by physical key position, `e.code`: melody on the home row `A`–`K`, black keys on `W R T U I O`, low range on `Z`–`B`) and its inverse `NOTE_BY_CODE`, and the penalty tuning (`WORST_SLICE`, `HIGHEST_CHANCE`, `GARBAGE_STREAK`).
- **Helpers (section 2):** `store` (localStorage that doesn't break in private mode), `later(fn, ms)` (timer discarded if another game started, via `round`), `restartAnimation()`, `scrollBehavior()` (respects `prefers-reduced-motion`), matrix helpers (`rotate`, `cellsOf`, `topOf`).
- **Note names (section 3):** `noteName` (name + superscript octave, in the current language) and `spokenName` (screen reader), rebuilt by `buildNoteNames()`. Shortcut letters (on the keys and in the help's `<kbd data-code>`) come from `keyCap()`, which uses `navigator.keyboard.getLayoutMap()` when available; `labelKeys()` applies everything.
- **State (section 6):** `state` (`start`/`play`/`paused`/`over`/`won`), `grid[y][x]` (`null` or `{t, n, s}`: piece type, MIDI note, `'ok'`/`'bad'`), `piece` (the falling piece), `noteIndex`, `hits`/`misses`/`streak`/`lines`, `busy` (animation running), `demoTimer` (melody playing), `speedFactor` and `slowestFactor`.
- **Flow (section 8):** `start()` → `spawn()` → `loop()` calls `gravity()` every `fallInterval()` ms → `play(n)` picks the placement → `lock()` stores the piece, calls `addGarbage()` and `clearLines()` → `next()` → `win()` or `topOut()`. `pause()`/`resume()`/`togglePause()` (Esc and the button share it). `countMiss()` gathers what every miss does (counting and vibration).
- **Placement choice (section 7):** `placements(type)` generates every possible placement (rotation × column, with drop) and sorts by `evaluate()`, a classic heuristic (aggregate height, lines, holes, bumpiness). A hit uses the best one; a miss draws from the worst ones (`WORST_SLICE`), with a `HIGHEST_CHANCE` chance of going to the highest.
- **Render (section 9):** `render()` calls `renderWell()`, `renderPiece()`, `renderStatus()`, `syncControls()` and `hint()`. The well is a CSS grid of 180 `<i>` with `data-c` (color), `data-s` (cracked) and the note name; the falling piece is the `.fall` layer with 4 `<b>` positioned by `--x`/`--y`. `renderPiece()` copies the piece type to `data-c` on `#now` and `#keys`, and the CSS uses `--k` to paint the expected note and the highlighted key with the piece's color.
- **Controls:** `syncControls()` handles the Listen button (icon + text), Pause (icon only, `aria-label`/`title`, visible only while a game is running), `html[data-state]` and keeping the screen on (`keepAwake()`).
- **Play the melody (section 12):** while `demoTimer` exists, `play()` ignores everything and `Esc`/Pause/the overlay button are locked (`lockUI`). Messages from `show()` fired in the meantime go to `overlayAfterDemo` and show when the melody ends.
- **Overlay and sharing (section 11):** `show(key, ...args)` uses `L.ov`; `overlayNow` keeps the current key for retranslation. `#share` only shows in `won`/`over`, built by `setupShare()`; `slowestFactor` is the speed that goes into the text.
- **Device (section 13):** `keepAwake()` requests the Screen Wake Lock only with `state==='play'` and a visible tab, and releases it on pause, at the end or when the tab is hidden. `buzz()` vibrates on a miss (70 ms; game over: a longer pattern), Android only. When creating the `AudioContext`, `navigator.audioSession.type='playback'` makes sound play with the iPhone silent switch on; `soundHint()` shows `#toast` once per visit on the first game on a touch screen.
- **Audio (section 5):** `tone()` builds the note with an `OscillatorNode` (triangle) and an envelope; `arpeggio()` plays a sequence. The context is created on the first tap, because of the autoplay policy.
- **Starting speed:** "Slow" (`selected` in the HTML); `localStorage['pt-spd']` keeps the choice for later visits.

## Where to tune

| What | Where |
|---|---|
| Base speed and acceleration | `fallInterval()`: `Math.max(60, Math.max(170, 480 - noteIndex*8) * speedFactor)` |
| Speed options | the `#spd` select's `<option>`s in the HTML (`value` = multiplier: Slow 1.6, Normal 1, Fast .6, Insane .28). When changing a value, add the old one to `RETUNED_SPEEDS` in `game.js` so saved choices still match |
| Well size on screen | `--ww` on `.game` (mobile and `@media (min-width:900px)`) |
| Well height | `ROWS` in the JS **and** `aspect-ratio`, `height` and `top` of `.fall b` in the CSS |
| Miss penalty | `WORST_SLICE` and `HIGHEST_CHANCE` (section 1) |
| Garbage line | `GARBAGE_STREAK` (section 1) and `addGarbage()` |
| Share text and networks | `setupShare()` in the JS and the `<a data-net>` inside `#share` in the HTML |
| Piece colors | `[data-c=…]{--k:…}` at the top of `styles.css` (used by the well, note, piano, logo and "How to play") |
| Heuristic weights | `evaluate()` |
| Melody | `MELODY` (MIDI numbers; A4 = 69). The piano covers `LOWEST` to `HIGHEST` (60 to 84) |
| Piano range and shortcuts | `LOWEST`/`HIGHEST` and the `KEY_CODE` map (MIDI note → key `e.code`) |

## Ideas for later

- Input from a real MIDI keyboard (Web MIDI API) and from a microphone with pitch detection.
- Real rhythm: give notes a duration and score by timing. Notes from the evaluation (not implemented):
  - Runtime cost is negligible: `MELODY` becomes (note, duration) pairs (~1–2 KB more of minified code), one timestamp comparison per key press, and the same per-frame work in `loop()`. Holding notes would only add a `keyup`/`pointerup` listener.
  - The real issue is timing accuracy: keyboard input adds ~10–30 ms, touch on phones ~30–100 ms, Bluetooth audio 150–250 ms. Use a tolerance window (e.g. ±100–150 ms "good", tighter "perfect"), judge and schedule against `AudioContext.currentTime` instead of `performance.now()`/`setTimeout` (the demo in `listen()` would move to audio-clock scheduling too), and consider a calibration setting ("tap along to the beat") to offset each device's latency.
  - It's mostly a design change: the music would set the pace (the speed select becomes tempo), a late note becomes a timing miss instead of the piece landing, and scoring could reward accuracy (perfect/good/miss).
- Other public-domain songs, with a picker.
- Playwright tests: a perfect game wins, an all-wrong game explodes.
