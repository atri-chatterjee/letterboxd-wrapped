# AGENTS.md

Letterboxd Wrapped turns a Letterboxd export ZIP into a tap-through "movie" about one year of film watching. It is React 19 and Vite, in plain JavaScript, with no database or accounts. [README.md](README.md) covers setup, the TMDB key, what is sent, TV shows and Vercel.

## Commands

| Command | Does |
| --- | --- |
| `npm install` | Installs (Node 20.19+ or 22.12+) |
| `make start` / `make stop` | Dev server in the background at http://localhost:5173 (`PORT=5174` to change) |
| `npm run dev` | Dev server in the foreground |
| `npm test` or `make test` | Vitest, in `tests/` |
| `npm run test:e2e` | Playwright, in `e2e/`, about 2 minutes. First time: `npx playwright install chromium webkit` |
| `npm run test:load` | Many users looking up posters at once, against a pretend TMDB on this computer, about 90 seconds. Not part of `npm test` |
| `npm run build` | Build to `dist/` |

- Vite allows one dev server per project folder. If one is already running, use it, or test a build with `npm run preview`.
- A plain build has no posters or genre slide. Vercel builds with `POSTERS_API=1` (see `vercel.json`).
- `make stats` reads a real export ZIP in the project folder and prints it. Don't run it.

## Map

- `src/App.jsx`: screens, the poster lookup, and settling each story.
- `src/story/cards.js`: slide order, when each slide is skipped, and seconds on screen.
- `src/story/pace.js`: `SLOW`, the one overall speed setting (higher is slower). `PACE` follows from it.
- `src/story/cardText.js`: each slide's words. `src/story/designs/`: each slide's look; `index.js` maps card id to component.
- `src/story/StoryPlayer.jsx`, `usePlayback.js`: progress bar, taps, keys, hold to pause.
- `src/story/summary.js`, `summaryImage.js`: the last slide and the shared image.
- `src/stats/`: `getStats.js` (pure), genre picking, personas (`types/`, `moviegoerType.js`, `settleType.js`).
- `src/data/`: reading the export, poster answers, and what is saved in the browser.
- `server/tmdb.js`: matches films on TMDB. `server/postersPlugin.js`: `/api/posters` on the dev server. `api/posters.js`: the same on Vercel.
- `scripts/calibrate-types.js`: run `npm run calibrate-types` after changing a persona.

Adding a slide takes an entry in `cards.js`, words in `cardText.js`, a component in `designs/index.js`, and updates to `tests/story.test.js`.

## Data flow

1. The ZIP is read in the browser (`src/data/parseExport.js`). The diary and reviews are never uploaded.
2. Only film titles and years go to `/api/posters`, which asks TMDB. The key stays on the server. Reviews, ratings and dates are never sent.
3. Answers are saved in `localStorage` for 30 days (`src/data/savedFilms.js`). **Raise `VERSION` there whenever film matching or the answer format changes**, or old answers stay.
4. The diary and each year's persona are saved in the browser too. "Use a different file" clears all of it.
5. The film list and persona are settled once per story, so nothing changes while it plays.

## Product rules

- Buttons are Letterboxd green `#00ac1c` with white bold text. Their names are "Import", "Start the movie", "Share" and "Play again". The import page shows one green button at a time: "Get my data" (opens Letterboxd's export in a new tab), then "Import" in the same place. A text link under it, "I already have my data" or "Get my data again", covers the other case. The step is kept for the tab only. On computers with a mouse, a dashed box around "Import" says a ZIP can be dropped. It turns green while a file is held over the page, on either step.
- No blank poster tiles. A film without a poster is left out of a poster layout or replaced by the next one.
- No TV series. A single episode listed as a film stays, with its season's poster.
- Top 10: films released in the chosen year, by the Letterboxd or the TMDB year, without stars.
- The last slide's five films are the first five of the top 10. A year with no releases shows its best films of any year.
- The last slide has a "Select a different year" dropdown.
- A persona doesn't repeat across a diary's years.

Removed on purpose. Don't bring these back in the app: the TMDB credit, the privacy line, the "independent fan project" line, an About link, the demo, a list of export steps, the "i" help button beside the import page's button, the arrow-key hint, the "You logged N films" line, the logo's link, and the red curtain behind the persona (the opening curtain stays). The README keeps its own TMDB and fan-project notes.

## Phones

- Every iPhone browser uses WebKit. Check at 390x664 as well as desktop, in WebKit if you can.
- Count numbers up with `requestAnimationFrame` (`CountUp.jsx`); WebKit doesn't redraw animated CSS counters.
- Don't animate a blur on iOS. `styles.css` swaps the focus-in for a plain fade there, inside `@supports (-webkit-touch-callout: none)`.
- A `select`'s text must be at least 16px, or iPhones zoom the page.

## Motion

- Write delays inside a slide at pace 1 and divide by `var(--pace)`. Multiply real-second timings by `var(--slow)`. Buttons, slide fades, the countdown and the opening curtain don't follow `SLOW`.
- Every animation must finish before its slide ends.
- Base CSS describes the finished slide; animations only set the start. Reduced motion switches them off.
- Animations that must hold on pause need a `[data-running='false']` rule.

## Safety

- Never commit `.env`, diary CSVs or export ZIPs. `.gitignore` covers ZIPs, CSVs and `.env` in every folder.
- Never print, log or bundle the TMDB key.
- Test with made-up data (`tests/sampleDiary.js`, `tests/madeUpDiaries.js`). Don't open a real diary or export.
- The repo is public.
- Commit or push only when asked, on a branch, never straight to `main`. Merging to `main` puts it live on Vercel.

## Before saying it's done

1. `npm test` and `npm run build` pass.
2. For anything visible, play it in a browser at desktop size and 390x664 with a made-up export.
3. Check pause, Previous and Next, and reduced motion if you touched animation or layout.
4. If your change makes anything in this file wrong or incomplete, update this file in the same change. This is a standing instruction from the project owner. Change only the lines your work affects, and don't loosen the Safety section unless the owner asks.
5. Say what you didn't check. A desktop WebKit pass doesn't prove an iPhone fix.
