# PianoTetris

![PianoTetris Screenshot](piano-tetris.png)

A game where you play the Russian folk melody **Korobeiniki** (the Tetris theme) on a piano. Each note is a falling piece: play the right note and the piece drops into the best spot; play a wrong one and it lands somewhere bad. If the stack reaches the top, the screen explodes. The goal is to reach the end of the song.

No runtime dependencies. The source in `src/` is plain HTML, CSS and two classic scripts that run as they are; [Bun](https://bun.sh) only minifies them for deployment.

## Running

Open `src/index.html` directly in the browser, or serve it:

```bash
bun run dev       # serves src/
```

## Build and deploy

```bash
bun run build     # minifies src/ into dist/
bun run preview   # serves dist/, to check the built site
bun run deploy    # builds and publishes dist/ to the gh-pages branch
```

- **Build** (`build.ts`): the CSS is minified and inlined in a `<style>` at the top of the page; `i18n.js` and `game.js` are joined and minified into `app.<hash>.js` (the hash makes browsers fetch the new file after each deploy); the HTML is minified. Everything goes to `dist/`, which is not committed.
- **Deploy** (`deploy.ts`): refuses to run with uncommitted changes, builds, then commits the contents of `dist/` to the `gh-pages` branch (through a temporary git worktree, so your current branch isn't touched) and pushes it. It never force-pushes: each deploy is a new commit, and the message names the source commit.
- **GitHub Pages:** the first time, enable it in the repository's Settings → Pages → "Deploy from a branch" → `gh-pages` / root.

## Files

| File | Contents |
|---|---|
| `src/index.html` | Markup: header with the language picker, status (expected note, progress, score), well, overlay, piano and game controls |
| `src/styles.css` | All visuals: layout, well grid, piece colors, cracked blocks, explosion, piano |
| `src/i18n.js` | Every text in Portuguese and English (interface, note names, messages, share text) |
| `src/game.js` | State, gravity, placement choice, lines, garbage, audio (Web Audio), input |
| `src/og-image.png` | Link preview image (1200×630) used by the Open Graph and Twitter meta tags |
| `build.ts` | Minifies `src/` into `dist/` with Bun |
| `deploy.ts` | Builds and publishes `dist/` to the `gh-pages` branch |
| `package.json` | Bun scripts: `dev`, `build`, `preview`, `deploy` |
| `CLAUDE.md` | Context for Claude Code: architecture, tuning points, conventions |
| `DECISIONS.md` | Decisions made in the project, with the reason and the tradeoffs of each |

## Controls

- On-screen piano (touch or mouse). On phones, the piano is fixed to the bottom with wide keys and scrolls sideways (drag the top strip, which shows arrows); it opens centered on the melody's notes and follows the expected note.
- Two-octave piano, from C⁴ (middle C) to C⁶. Notes show their octave (e.g. E⁵).
- Computer keyboard (by physical key position, so it works on US, ABNT2, AZERTY…): the whole melody sits on the home row, `A S D F G H J K` = A⁴ to A⁵, followed by `L` and `;` (`Ç` on ABNT2) up to C⁶. Black keys sit right above: `W R T U I O` (`E` and `Y` are left empty, like B–C and E–F on a piano). The low range is on `Z X C V B` (C⁴ to G⁴); the low black keys have no shortcut.
- `Esc` pauses. The game also pauses by itself when the tab is hidden.
- The header only holds the language, picked by flag (🇧🇷 Portuguese, 🇺🇸 English). The game controls sit below the piano on desktop and below the Tetris well on phones, all left-aligned: speed (Slow, Normal, Fast, Insane), "Highlight keys", ♪ "Play the melody" (icon + text; turns into ■ "Stop" while playing) and ⏸ pause (turns into ▶ resume).
- Speed starts at Slow; the choice is saved (`localStorage`) and comes back on the next visit.
- The keyboard shortcut help only shows on devices with a mouse/trackpad.
- While the melody plays, the game is locked (piano, `Esc` and Pause don't respond) until the song ends or you click Stop.

## Languages

English is the default: the page's HTML and link previews are in English, and any browser language other than Portuguese opens in English. Browsers set to Portuguese (`pt-*`) open in Portuguese. The flag picker switches instantly, even mid-game, and the choice is saved in `localStorage`. In Portuguese, notes use solfège names (Dó Ré Mi…); in English, letters (C D E…).

## Phones

- A wrong note vibrates the device (Android only; iPhones don't allow vibration from the web).
- On iPhone (iOS 16.4+), sound plays even with the silent switch on.
- On the first game, a notice reminds the player to check the volume and silent mode (a web page can't detect silent mode).
- The screen stays on during a game (Screen Wake Lock); when paused or over, it goes back to normal.

## Rules

- Right note: the piece goes to the best spot and drops immediately.
- Wrong note: the piece cracks and drops into one of the worst spots.
- The piece touched the stack before the note was played: counts as a miss.
- Three misses in a row: a garbage line rises from the bottom.
- Stack reaches the top: game over.

## Sharing

At the end of a game (win or game over), buttons appear to share the result: the device's native share sheet (when available), then WhatsApp, Bluesky, Mastodon, Threads, Facebook, LinkedIn and X, in that order.

- Perfect game: "I nailed every note of PianoTetris on insane speed, come play too!" (with the speed used).
- With misses: "I nailed 30 of 37 notes of PianoTetris on normal speed, come play too!". The Portuguese text follows the same pattern.
- The speed is the slowest one used during the game, so switching to Insane at the end doesn't count.
- The game link is included when the page is published (http/https). Facebook and LinkedIn only accept a link, so they are hidden when the page is opened straight from a file.
