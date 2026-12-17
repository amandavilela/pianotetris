# Decisions and tradeoffs

A record of the decisions made while building PianoTetris, with the reason for each one and what was given up. For rules and controls, see `README.md`; for the code architecture, `CLAUDE.md`.

Each entry follows the format: **decision**, *why*, and **tradeoff** (the cost or limitation accepted).

---

## 1. Scope and technical foundation

### A standalone game, no longer a 404 page
The project started as a playable 404 page and became a game of its own; every 404 reference was removed.
- *Why:* the game outgrew an easter egg.
- **Tradeoff:** nothing relevant; the folder name (`piano-tetris-404`) remains as a leftover.

### No framework, no runtime dependencies
HTML, CSS and two classic scripts (`i18n.js` and `game.js`) that run as they are, no bundler during development.
- *Why:* opens straight from disk, loads fast, anyone can read the code; CSS handles the visuals and JS only the state.
- **Tradeoff:** no ES modules, types or automated tests. All of `game.js` lives inside a `{ }` block so nothing leaks into globals, and `i18n.js` exposes a single global (`I18N`).

### A small Bun build, only for deployment
The readable source lives in `src/` and still runs as it is. `bun run build` minifies it into `dist/`: CSS inlined in a `<style>` at the top of the page, the two scripts joined and minified into `app.<hash>.js`, and minified HTML. `bun run deploy` publishes `dist/` to the `gh-pages` branch.
- *Why:* smaller download and one request fewer for the CSS (inlined, so nothing blocks the first render), without giving up a source that opens straight from disk. Bun does bundling and minification by itself, so there are still no dependencies.
- **Tradeoff:** there is now a step between editing and publishing. Bun rewrites some modern CSS into equivalent forms (e.g. `light-dark()` into variables, `width < 600px` into `max-width: 599.999px`). The HTML minifier is a simple one of our own: it only removes whitespace containing line breaks, so it can't break inline spacing, but it also doesn't squeeze everything. The deploy commits on top of `gh-pages` instead of force-pushing, so the branch keeps every deploy in its history (it grows a little each time), and it refuses to run with uncommitted changes.

### `game.js` as a single file, in numbered sections
The JS follows the same pattern as the CSS: a table of contents at the top, 15 numbered sections, one statement per line, descriptive names, and helpers for what used to repeat (`store`, `later`, `restartAnimation`, `togglePause`, `countMiss`).
- *Why:* readable without a build or modules; whoever opens the file finds each part through the table of contents.
- **Tradeoff:** the file got longer (~990 lines versus ~380 in the compact version); splitting it into ES modules would require serving over HTTP (modules don't load from `file://`).

### Melody: Korobeiniki
Russian folk song, public domain, 37 notes, all between A⁴ and A⁵.
- *Why:* recognizable, short, no copyright.
- **Tradeoff:** the song is hardcoded (`MELODY`); supporting other songs, with a picker, is an idea for later.

---

## 2. Game mechanics

### A hit picks the best placement; a miss draws from the worst ones
`placements()` generates every possible placement and sorts them with a classic Tetris heuristic (height, lines, holes, bumpiness). A hit uses the best one; a miss draws from the worst 40%, with a 25% chance of going to the highest one (tunable in `WORST_SLICE` and `HIGHEST_CHANCE`).
- *Why:* the player never moves the piece, so the penalty has to be automatic and visible.
- **Tradeoff:** the game doesn't require Tetris skill, only piano. The heuristic sometimes lands "by accident" on a bad spot.

### Being too slow counts as a miss; three misses in a row raise garbage
- *Why:* creates rhythm without implementing note durations.
- **Tradeoff:** it isn't real rhythm (notes have no duration); scoring by timing is a future idea.

### Starting speed: Slow, with the choice saved
On the first visit the game starts at "Slow"; the chosen speed is saved (`localStorage`) and comes back on later visits.
- *Why:* first-time players are still learning where the notes are.
- **Tradeoff:** experienced players need to change the speed once.

### Playing the melody locks the game
While the melody plays, the piano, `Esc`, Pause and the overlay button don't respond; messages that arrive in the meantime are kept and shown when the song ends.
- *Why:* avoids playing by accident while listening, and doesn't mix the demo's lit keys with the game's.
- **Tradeoff:** you can't play along with the melody.

### Sharing uses the slowest speed of the game
- *Why:* playing on Slow and switching to Insane at the end to brag doesn't count.
- **Tradeoff:** someone who speeds up mid-game doesn't get credit for the higher speed.

---

## 3. Piano and computer keyboard

### A real piano, two octaves (C⁴ to C⁶)
- *Why:* it looks like a piano, with black keys in the right places, and fits the melody comfortably.
- **Tradeoff:** the melody would fit in a single octave (A⁴ to A⁵), with bigger keys on phones. We evaluated it and chose to keep two octaves: the player has to find the note, as on a real piano.

### Shortcuts by physical key position (`e.code`), melody on the home row
`A S D F G H J K` = A⁴ to A⁵, `L` and `;`/`Ç` up to C⁶; black keys on `W R T U I O`; low range on `Z X C V B`.
- *Why:* the previous mapping (octave 4 on `Z`–`M`, octave 5 on `Q`–`U`) made the player switch keyboard rows 11 times during the song; now it's zero. Reading the physical position makes the same map work on US, ABNT2 and AZERTY. Labels use `navigator.keyboard.getLayoutMap()` in Chrome to show the letter printed on each player's keyboard.
- **Tradeoff:** the 4 low black keys (C♯⁴, D♯⁴, F♯⁴, G♯⁴) have no shortcut, because their spot would be on the home row, which the melody uses. Since the song never uses these notes, they would only be useful for missing. Outside Chrome, the label of the C⁶ key is a guess (`Ç` in Portuguese, `;` in English).

### A respectful keyboard
Only the mapped keys and `Esc` are captured.
- *Why:* browser shortcuts and screen readers keep working.

### Shortcut help only where there's a mouse/trackpad
The text explaining octaves and keys only shows with `@media (pointer: fine)`.
- *Why:* on a touch screen, keyboard help is useless. The criterion is the pointer type, not the width, so a tablet without a keyboard doesn't show it and a laptop with a narrow window still does.
- **Tradeoff:** a tablet with a physical keyboard but no mouse doesn't see the help. The letters printed on the piano keys themselves still follow the width (they show from 600px up), not the pointer type.

---

## 4. Layout

### Content order: status, Tetris, piano
The status (expected note, next note, score, "note 1 of 37") sits above the Tetris well; the full list of notes was removed.
- *Why:* what matters during a game is the current note; the full list was noise.

### Desktop (≥900px): piano next to the well, full-width status
The top of the piano lines up with the top of the well; the status spans both columns.
- *Why:* everything fits on one screen without scrolling, and the eyes move from the well to the piano at the same height.
- **Tradeoff:** the well width is computed from the screen height (`--ww`), so on short monitors the Tetris shrinks.

### Header with only the language; controls next to the piano
Speed, "Highlight keys", "Play the melody" and Pause sit right below the piano on desktop and right below the well on phones, all left-aligned, in that order.
- *Why:* the controls stay close to where the player is looking; the header stays clean.
- **Tradeoff:** on phones, during a game, the controls are hidden behind the fixed piano. That's why Pause has a version fixed to the corner of the screen.

### "How to play" always open
- *Why:* it's six lines; hiding it in a `<details>` only delayed reading.

---

## 5. Phones

### Full-width Tetris and a piano fixed to the bottom
- *Why:* on a phone, every pixel of the well counts, and the piano has to always be at hand.
- **Tradeoff:** the fixed piano covers the end of the page; `body` reserves that space with `padding-bottom`.

### Well height: cells may get slightly wider than tall
The well always takes the full width; its height is the smaller of the 10×18 ratio and the free space above the piano.
- *Why:* the first attempt (narrowing the well on short phones) wasted width. This version keeps the Tetris full width and entirely above the piano.
- **Tradeoff:** on short phones (like the iPhone SE), cells become ~1.2:1. There's a limit of ~1.4:1; on even shorter screens, the last row may end up under the piano.

### Scrollable piano, starting centered on the melody
The piano strip shows ~8.5 white keys and scrolls sideways; on load it centers on the song's notes, and it follows the highlighted key if it goes off screen.
- *Why:* two full octaves would make the keys too thin for a finger. We chose a mix of "big keys" and "full piano".
- **Tradeoff:** reaching the low notes requires scrolling. Keys have `touch-action: none` (a drag doesn't become a note), so scrolling happens on the top strip.

### HUD over the well, from the first game on
Once a game starts, the status becomes a small HUD in the corner of the well (note, next note, progress line); on the end screen the same HUD shows the full score. Pause is fixed to the top-right corner.
- *Why:* the header and status would scroll off screen when scrolling to the well. The status used to go back above the well at game over, which made the page ~105px taller right when the screen exploded: Chrome compensated by scrolling, iOS Safari didn't, and the content jumped. Staying a HUD keeps the layout the same size the whole time.
- **Tradeoff:** it's the only exception to the mobile-first CSS rule (section 12 of `styles.css`, in `@media (width < 600px)`), because this mode only exists on phones and undoing it from 600px up would require resetting almost everything.

### The game-over explosion is clipped at the page edges
`html` gets `overflow-x: clip` and `body` gets `overflow: clip`.
- *Why:* the explosion throws blocks hundreds of pixels past the screen (the page went from 500px to ~850px wide). With `html` at `overflow: visible`, `body`'s overflow is handed to the viewport, and iOS Safari ignores it for touch scrolling: the page got wider, zoomed out and the piano moved down. Giving `html` its own overflow keeps the clip on `body` itself.
- **Tradeoff:** blocks disappear at the screen edge instead of flying off it, which looks the same. Nothing legitimate can overflow `body` anymore (fixed elements and the select picker aren't affected).

### Vibration on a miss
70 ms on a wrong note or a piece that touched the stack; a longer pattern on game over.
- **Tradeoff:** Android only; iPhones don't allow vibration from the web.

### Sound with the phone on silent
On iPhone (iOS 16.4+), `navigator.audioSession.type = 'playback'` makes the sound play even with the silent switch on. On top of that, a notice ("No sound? Turn up the volume…") shows once per visit, on the first game on a touch screen.
- *Why:* no web page can detect whether the phone is on silent.
- **Tradeoff:** the notice shows for every touch-screen player, even those with sound on; that's why it shows only once, disappears after 6 s, or on tap.

### Screen stays on during a game (Screen Wake Lock)
The lock is only requested while a game is running and the tab is visible; it's released on pause, at the end or when switching tabs, and requested again when coming back.
- **Tradeoff:** browsers without the API just let the screen turn off.

### On start, the page scrolls to the well
- *Why:* on phones, the well is what matters during a game.

---

## 6. Visuals

### Piece color tied to the note and the key
The expected note and the highlighted key use the color of the falling piece (`--k`).
- *Why:* visually links what falls with what is played.

### Flat background
Light `#f8f8f8`, dark `#0d0e12` (via `light-dark()`); the gradient was removed.

### System fonts
Google Fonts was removed; `--font` and `--mono` use the system font stack.
- *Why:* no external requests, nothing blocks rendering the title, and the player's privacy is preserved.
- **Tradeoff:** text looks slightly different across systems (San Francisco, Segoe, Roboto).

### Icon buttons
"Play the melody" has a ♪ icon and text (turns into ■ "Stop" while playing); Pause is icon-only (⏸, turns into ▶). Icons are CSS masks picked by `data-icon`.
- *Why:* "Play the melody" is a feature the player has to discover, so it deserves text; Pause only shows during a game, when its meaning is obvious.
- **Tradeoff:** the icon-only button relies on `aria-label` and `title` for its name.

### Language picker with flags (🇧🇷 / 🇺🇸)
The picker is a customizable `<select>` (`appearance: base-select`) with SVG flags: closed, only the flag; open, flag + language name.
- *Why:* keeps a native control (keyboard, screen reader, forms) with no extra JS.
- **Tradeoff:** Firefox doesn't support it yet, so it falls back to a plain select with text only ("Português"/"English"). A flag represents a country, not a language (Portuguese isn't only Brazil's, nor English only the US's).

### Speed with a visible label
"Speed" sits inside the same pill as the select.

---

## 7. Languages

### Portuguese and English, detected from the browser
Order: saved choice → `navigator.languages` → English.
- *Why:* opens in the player's language without asking; whoever prefers the other one picks it by flag, and the choice is saved.
- **Tradeoff:** any language other than Portuguese falls back to English.

### English is the default
The HTML (interface text, `<html lang>`, meta tags) is in English, and English is the fallback. Browsers set to Portuguese still open in Portuguese, and a choice made with the flag is saved.
- *Why:* the game is for anyone; English is what link previews, search engines and non-Portuguese browsers get, while Portuguese speakers keep their language automatically.
- **Tradeoff:** a Portuguese-speaking player sees English for an instant before the JS switches the language (the scripts are `defer`, so it's usually unnoticeable), and link previews are always in English.

### Switching language without reloading, even mid-game
The grid stores the MIDI note, not its name, so already stacked pieces get retranslated (Dó⁵ → C⁵).
- **Tradeoff:** every dynamic text has to go through `I18N`; the HTML holds the English text as the default plus `data-i18n` for switching, so a text change has to be made in both places.

### Meta tags follow the language
The description, Open Graph and Twitter card tags in `<head>` have English content in the HTML and are switched by `setLang()` (`data-i18n-meta`, from `L.meta`), together with `og:locale`.
- *Why:* the description matches the language the player sees, including for search engines that run JavaScript (Google does).
- **Tradeoff:** link previews (WhatsApp, X, Facebook, LinkedIn…) don't run JavaScript, so they always show the English description from the HTML. `og:url` and `og:image` are absolute URLs pointing to `https://amandavilela.github.io/pianotetris/` (the default GitHub Pages address); if the site moves to another domain, they must be updated in `src/index.html`.

### Link preview image (`src/og-image.png`)
A 1200×630 card: logo, a big "PianoTetris" and the tagline on the left, and on the right a crop of a real gameplay screenshot (the well with a falling D⁵ piece and the piano with the D⁵ key highlighted in the same color). It's used by `og:image` and `twitter:image` (`summary_large_image`).
- *Why:* previews show the image small, so the title has to be big; the crop shows the core idea (the falling note and the matching key) at a glance.
- **Tradeoff:** it's a static image in English: it doesn't follow the player's language, and it has to be regenerated by hand if the game's look changes.

### Documentation in English
README, CLAUDE.md, this file and code comments are in English; the game itself stays bilingual.
- *Why:* makes the project readable for anyone, regardless of the interface language.
- **Tradeoff:** none in particular; the HTML's default interface text is in English too.

---

## 8. Sharing

### Social networks + native share
They only show on the end screen (win or game over): the device's native share sheet (when available), then WhatsApp, Bluesky, Mastodon, Threads, Facebook, LinkedIn and X, in that order. The Portuguese text is "Eu acertei todas as notas de PianoTetris na velocidade X, jogue você também!" (or "X de 37 notas"); the English one follows the same pattern.
- **Tradeoff:** Facebook and LinkedIn only accept a link, not text; without a public URL (e.g. opening from disk), they are hidden.
- Mastodon has no single share URL (each server is its own site), so its button goes through Share₂Fedi (`s2f.kytta.dev`), an open-source page that asks for the player's server and opens the post there. **Tradeoff:** it depends on a third-party site, and it adds one step (picking the server).
- Order: WhatsApp first (most used), Bluesky second, X last.

### No "Copy text"
The copy button was removed.
- *Why:* simplicity; native share and the networks cover the use case.
- **Tradeoff:** on a computer without native share, there's no way to take the text to a network that isn't on the list.

---

## 9. Code and accessibility

### Semantic HTML, no unnecessary divs
`hgroup`, `dl` for the score, `progress` for progress, `section`/`h2` for the overlay and "How to play", `ul` for the share links, `role="status"` on the status.

### Mobile-first CSS, in numbered sections
The base is the phone; each rule grows with `min-width` (481, 600 and 900px) right below the rule it adjusts. One property per line, table of contents at the top. No `max-width` in media queries, except section 12 (the phone HUD).
- **Tradeoff:** some rules have to stay in a specific order so a smaller `min-width` declared later doesn't override them (this already caused a bug in the desktop key height).

### Accessibility
Native controls (`button`, `select`, checkbox), visible focus, 44px+ targets, `[hidden]` always hides, `prefers-reduced-motion` turns animations off, piano keys with a spoken `aria-label` ("Dó 5" / "C 5").

---

## 10. Not yet tested on real devices

Testing was done in headless Chrome, simulating phone screens. Still to be checked on real devices:
- vibration on Android;
- sound with the iPhone silent switch on;
- screen staying on during a game (Wake Lock);
- shortcut help hidden on touch screens;
- the open list of the language picker with flags.
