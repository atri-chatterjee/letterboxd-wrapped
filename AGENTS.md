# AGENTS.md

Letterboxd Wrapped turns a Letterboxd export ZIP into a tap-through "movie" about one year of film watching. It is React 19 and Vite, in plain JavaScript, with no database or accounts. [README.md](README.md) covers setup, the TMDB key, what is sent, TV shows and Vercel.

## Commands

| Command | Does |
| --- | --- |
| `npm install` | Installs (Node 22.12+, 24 or 26+, for the tests) |
| `make start` / `make stop` | Dev server in the background at http://localhost:5173 (`PORT=5174` to change) |
| `npm run dev` | Dev server in the foreground |
| `npm test` or `make test` | Vitest, in `tests/` |
| `npm run test:e2e` | Playwright, in `e2e/`, about 20 minutes (walks wait for each slide). First time: `npx playwright install chromium webkit` |
| `npm run test:load` | Many users looking up posters at once, against a pretend TMDB on this computer, about 3 minutes. Not part of `npm test` |
| `npm run build` | Build to `dist/` |

- Vite allows one dev server per project folder. If one is already running, use it, or test a build with `npm run preview`.
- `.github/workflows/test.yml` runs `npm test`, the Vercel build and the browser tests on every pull request and on pushes to `main`. The browser tests are two jobs side by side, one for each Playwright project (desktop and phone), each stopped after 35 minutes of testing (40 for the job); a new project needs adding there. It holds a copy of the build command in `vercel.json`, and needs no secrets or `.env`. Keep it that way: the repo is public.
- A plain build has no posters, director and actor slide, hours slide, countries slide, hottest take or cinema slide. Vercel builds with `POSTERS_API=1` (see `vercel.json`).
- `make stats` reads a real export ZIP in the project folder and prints it. Don't run it.

## Map

- `src/App.jsx`: screens, the poster lookup, and settling each story.
- `src/story/loadStory.js`: the movie's script loads apart from the first page, in the background, with one reload if it fails. With a saved diary the build asks for it alongside the first page (`preloadMovie` in `vite.config.js`). Don't import `StoryPlayer.jsx` or anything only the movie needs into the first page. Styles stay in one file (`cssCodeSplit: false`).
- `src/story/cards.js`: slide order and when each slide is skipped.
- `src/story/tickets.js`: which films get a ticket, and the fact on each. `Reveal.jsx`: teased slides.
- `src/story/pace.js`: `SLOW`, the one overall speed setting (higher is slower). `PACE` follows from it.
- `src/story/cardText.js`: each slide's words. `src/story/designs/`: each slide's look; `index.js` maps card id to component.
- `src/story/StoryPlayer.jsx`, `usePlayback.js`: progress bar, taps and keys. `useSwipe.js`: swiping on phones, and what counts as a phone.
- `src/story/summary.js`, `summaryImage.js`: the last slide and the shared image.
- `src/stats/`: `getStats.js` (pure), the hottest take (`hotTake.js`), the cinema (`cinema.js`), countries (`countries.js`), personas (`types/`, `moviegoerType.js`, `settleType.js`).
- `src/data/`: reading the export, poster answers, film details (directors, running time, cast, countries: `directors.js`, `useDirector.js`), and what is saved in the browser.
- `server/tmdb.js`: matches films on TMDB, keeping up to 50,000 answers in memory. `server/specials.js`: whether a film is a comedy or TV special. `server/country.js`: the one country a film counts for. `server/postersPlugin.js`: `/api/posters` on the dev server. `api/posters.js`: the same on Vercel.
- `vercel.json`: the build, the function, and the security headers on every page (no full content security policy).
- `scripts/calibrate-types.js`: run `npm run calibrate-types` after changing a persona.

Adding a slide takes an entry in `cards.js`, words in `cardText.js`, a component in `designs/index.js`, and updates to `tests/story.test.js`.

## Data flow

1. The ZIP is read in the browser (`src/data/parseExport.js`). The diary and reviews are never uploaded. A file, or an unzipped diary or reviews file, over 100 MB is refused.
2. Only film titles and years, and then TMDB's film ids (for directors, cast, running time, countries and specials: the top films' as soon as their posters are in, the rest after all posters), go to `/api/posters`, which asks TMDB. The key stays on the server. Reviews, ratings and dates are never sent.
3. Answers are saved in `localStorage` for 30 days (`src/data/savedFilms.js`). **Raise `VERSION` there whenever film matching or the answer format changes**, or old answers stay.
4. The diary and each year's persona are saved in the browser too. "Use a different file" clears all of it.
5. The film list and persona are settled once per story, so nothing changes while it plays.

## Product rules

- The movie waits for the viewer: no slide moves on by itself, and there is no play or pause. On computers and tablets a click or tap goes on (the left third goes back), except on the guess slide, where one that misses the posters does nothing, and on the ticket slide until all are open (see Top five tickets). The arrow keys and Space move too; Escape or X goes to the last slide. Next is a green button, the only one of the story controls that is. Going forward waits until the slide has shown everything (`src/story/useArrived.js`): until then Next is dimmed, not green, and marked `aria-disabled` so it keeps the focus, and clicks, taps, the right arrow, Space and swiping up do nothing, and are not saved up. Back, X, Escape and swiping down always work. It is on at once on a slide gone back to and with reduced motion (but see Hours watched), and on every other slide waits for the card's CSS animations (the credits until the roll ends) and for its pictures to load or fail. It is never held more than about 8 seconds, or 3 seconds past a longer animation. A new slide needs nothing added, unless something on it moves only for decoration (name it in `DECORATION` there; loops and the slow zoom are already left out). Once on, it stays on for that slide, so guess posters take taps as before; the one exception is the tickets, which turn it off again while the pack tears or a ticket turns. The progress bar shows position only. Only the 3-2-1 countdown and the opening curtain run unprompted.
- Replay: a round-arrow button, "Replay this slide", top right, level with the X and in the same style (`Replay.jsx`). It shows once the slide has shown everything, also on a slide gone back to, and plays only that slide again from the start (teaser and count-up too, the ticket pack shut again with the same five), with Next waiting as on the way forward. The order, progress bar, guess, persona and films don't change. Not on the guess slide or the last page, nor with reduced motion. A click on it never goes on, and from the keyboard the focus moves to Next.
- Phones (touch, and narrower than 600px or lower than 500px) swipe up for the next slide and down for the one before; taps on empty space and sideways swipes do nothing (but see Top five tickets, which a tap anywhere opens). The card follows the finger, one swipe moves one slide, and its animations start once it arrives. Small arrows at the bottom do the same for those who can't swipe, and point the way the page scrolls: "Next slide" (green) down, "Previous slide" up. There is no up arrow on the first slide, and only the up arrow, in the corner, on the last.
- The first slide shows the way on once the opening is over: on phones the words "Swipe up", gently rising, above the green button, which stays still (and points down), with no up arrow of their own; elsewhere the Next button nudging right. Still, without movement, when motion is reduced. No words about keys.
- Teasers: a teased slide shows one short line first, then gives way by itself, once a play. It is part of the slide, so going on during the line moves to the next slide, and coming back shows it finished. Reduced motion shows no line. The tickets and rewatches have one; to add one, add an entry to `TEASES` in `cardText.js`.
- Top five tickets, just before the top 10 (after the persona come the ratings slide, the tickets, the top 10, then the first and last film): a tap or click anywhere on the screen (all but X, Replay, the arrows and the progress bar; on computers the left third too) tears the pack open, and the tickets, faded red like paper admission tickets, lie face down, showing their numbers. Each tap after that, wherever it lands, turns the next one over, one a tap, from the last number to number 1; nothing turns by itself. Enter and Space do the same as a tap. A tap while the pack tears (0.8 s), a ticket turns (0.4 s) or number 1 makes its entrance is ignored, so a double tap counts once, and Next, the right arrow and swiping up are held for that long. Replay is hidden from the tear until all are open. Once all are open a click on a computer moves on as on other slides. Going on without opening them, with Next or a swipe, always works. A turned ticket shows its film's poster and nothing else. Turning number 1 is the high point: it trembles, pops over and little red tickets burst from behind it, then they're gone (`getStubs` in `tickets.js`, the same every time). Reduced motion only turns it, and coming back shows no burst. All stay open, at every size: one row with number 1 last and larger, or in a tall space number 1 above the others. The line under them says "Tap anywhere to open", then "Tap anywhere for the next one" until number 1 is turned, then nothing. The first five of the top 10 that have a poster; skipped below three.
- Buttons and highlights are Letterboxd green `#00ac1c`; the one exception is the red outline on a wrong pick on the guess slide. Buttons are that green with white bold text. Their names are "Import", "Start the movie", "Share" and "Play again". The import page shows one green button at a time: "Get my data" (in a new tab: on computers Letterboxd's export, which downloads by itself; on phones and tablets its Data settings page, because the Letterboxd app claims the export's address. After that, a line by "Import" says to tap "Export your data" there; see `src/ui/device.js`), then "Import" in the same place. A text link under it, "I already have my data" or "Get my data again", covers the other case. The step is kept for the tab only. On computers with a mouse, a dashed box around "Import" says a ZIP can be dropped. It turns green while a file is held over the page, on either step.
- No blank poster tiles. A film without a poster is left out of a poster layout or replaced by the next one.
- Hottest take: the rated film furthest from TMDB's average (at least 200 votes, a poster and a 1 star gap). It shares a slide with the average rating (`RatingsAndTake.jsx`, card id `ratings`): side by side, the rating above on tall screens, the rating arriving first. A year without one, or whose lookup isn't in when the slide opens, has the average alone; with no ratings the slide is skipped.
- Countries, right after your cinema and right before the persona: "Your films came from N different countries" over a wall of flags and nothing else (no names, numbers or captions), larger for more films, most first; every counted country shows. A film counts once, for one country chosen by its language, not where it was filmed (`server/country.js`): a language of one country gives that one; for a language of several, the first of them in TMDB's origin countries, then production countries, else its best-known film country; French is always France; unknown languages, TV shows, unmatched films and films whose lookup failed don't count. Skipped with fewer than 2 countries, if more than 10% of the films' lookups failed, or if the lookups or flags aren't in when it's due. Flags are in `public/flags` (public domain, see `SOURCES.md` there); a new country in `country.js` needs its flag and its height in `src/story/flagHeights.js`. Screen readers get the country names.
- "Your cinema", before the countries and the persona: a photo of one of five places for the year's genres, with its name, one line saying why (it must be true for that year) and a short joke, nothing more. `src/stats/cinema.js` picks the place from the set of genres furthest above usual, not the most watched (some places have more than one set); with none, the picture palace. Skipped with fewer than 10 films with genres, under 9 in 10 films found, or lookups not in when it's due. Words are in `src/story/cinemaText.js`, photos in `src/assets/cinemas` (small WebP, listed in `src/story/cinemaPhotos.js`; only the one shown is fetched, early). A photo must be free to use without credit (note it in `SOURCES.md` there), with no recognizable face, readable business name or camera data. If it fails to load, the slide shows its words alone. Its joke mustn't repeat the persona's; no list or chart of genres.
- One guess slide a play (`src/story/guess.js`; to add a question, add one entry to `QUESTIONS`). Five questions take turns, in this order: hot take (before the ratings slide, which shows it), a date ("Which film did you watch on March 14?", right after the streak slide's place), director (before the director slide), lowest rated (before the ratings slide), first film of the year (before first and last). Each play (Play again, another year, after a reload) asks the one after the last asked; with none saved, a diary's years take turns, oldest first. The last one repeats only when no other can or might still be asked. Only the last question, and the last date asked about, are saved (`src/data/savedGuess.js`), once the slide has shown; "Use a different file" clears them. Within a play the question and choices stay, and a play never has two. A question isn't first asked after its answer has been on screen (the credits show the first film). After a tap the answer stays for the rest of the play, also after going back. No TV shows or missing pictures; a question without a right answer and two fair wrong ones is skipped.
  - Hot take: wrong films have a gap at least a star smaller.
  - Date: a day with exactly one film, not one of the streak's days nor the first or last film's; a different day each time where there is one.
  - Lowest: only when one film alone is rated lowest (rating as in the top 10) and it isn't the hottest take; wrong ones are the lowest rated that are higher.
  - Director: photos with names; the director and actor slide's director, only if truly the most watched with nobody level; wrong ones have two films fewer or half as many. It uses the slide's lookups and asks TMDB nothing more.
  - First: wrong films were first watched on a later day (not the last film); not asked when the streak slide shows the first film.
- Hours watched (right after films watched if every film's length is in when the viewer leaves that slide. On a first play Next, with taps, keys and swiping, waits there for the lengths, also with reduced motion, up to the usual limit of about 8 seconds from when the slide opens (`hoursComing`); not offline, after a failed request, with saved answers or on a slide gone back to. If they still aren't in, the slide is the next one once they are: after the slide on screen then, or after the answer's slide if that is a director guess. Its last place is right before the ratings slide; once that or the hot take guess is up without them, it is skipped for that play. The place is settled once a play and kept going back and forward, and the progress bar doesn't change, see `placeHours`; `src/stats/hours.js`): every diary entry's running time, rewatches included, in whole hours rounded down. Skipped with fewer than 5 entries, under an hour, when fewer than 90% of entries have a running time, or while any film is unanswered. The words are "hours watched"; a total that misses any entry shows a plus after the number, read out as "more than". The slide is the number and the longest film, nothing else; that film has no poster tile if it has no poster.
- Actor of the year (`src/stats/actor.js`): most different films, at least 3, then average rating, then latest watch; the first of those with a TMDB photo, from each film's first five cast.
- The director and actor share one slide (card id `director`), "Your people of the year": photo, role, name, a row of posters of the films counted (best rated first, then latest watched; up to 4, or 3 on a tall screen; none without a poster) and the number of films. The two sides share rows, so they stay level. Each name is on the same sign (red line, small lights), both the same size with letters of one size, set by the longer name. With only one of them the title names that one; the same person shows once with both counts; with neither it is skipped. Photos are loaded before it can show, so none is empty.
- Director of the year: most different films that year (at least 2), then average rating, then latest watch; the first of those with a TMDB photo. Never "he" or "she". The slide is passed over if the directors, cast or photos aren't in when it's due.
- No TV series. A single episode listed as a film stays, with its season's poster.
- Top 10: films released in the chosen year, by the Letterboxd or the TMDB year, without stars.
- Comedy and TV specials (`server/specials.js`) are left out of the tickets, the top 10, and the last slide's and shared picture's five films; the next film moves up. They count everywhere else. Leaving out a real film is worse than letting a special through, so an unmatched or unclear one is a film, as is one whose details aren't in yet (the top films' are asked for first). The five are fixed when first shown: when the ticket pack is torn (or else by the top 10), and the top 10, last slide and shared picture then keep the same five in the same order for that play (`withFive` in `tickets.js`), even a special that was learned of too late. "TV Movie" alone never counts: many real films have it. Stand-up shown in cinemas stays. Single episodes listed as films are never caught.
- One slide tells the busiest month and then the favorite weekday (`MonthAndDay.jsx`), side by side or stacked. A half with more than two tied, or under 5 diary entries, is left out, and with neither the slide is skipped. The favorite day shows its posters, or a seating plan of the week without them. The longest streak has its own slide after it.
- The last slide and shared picture name the busiest month and favorite day from 5 diary entries on, also when tied (`summary.js`): one on top in full; two, short, in calendar order with weeks from Monday ("Mar & Jun", "Sat & Sun"), and in full to screen readers; of three or more, the one whose films are rated highest on average, else the latest month, or the day watched most recently. The month and weekday slide keeps its own rule.
- The last slide's five films are the first five of the top 10. A year with no releases shows its best films of any year.
- The last slide is the shared picture and its controls, with no headline on screen (screen readers hear "Your <year> in film"): beside the picture on wide screens, under it on tall ones.
- The app opens the newest year in the diary. In January (the viewer's own clock), if that is the year just begun and the diary has the year before, it opens the year before (`getOpeningYear` in `getStats.js`). This holds for a saved diary and a new import.
- The last slide has a "Select a different year" dropdown.
- The last slide has a small "Powered by TMDB" line at the bottom, with TMDB's logo for the word. It isn't a link, and isn't on the shared picture.
- A persona doesn't repeat across a diary's years.

Slides are kept simple: one answer and one picture, no extra captions or jokes.

Removed on purpose. Don't bring these back in the app: the film age slide, separate busiest month and weekday slides, separate rating and hottest take slides, the line under the hottest take that said who liked it more, the most given rating in words, posters for the other six weekdays, the privacy line, the "independent fan project" line, an About link, the demo, a list of export steps, the "i" help button beside the import page's button, the arrow-key hint, the "You logged N films" line, the logo's link, the red curtain behind the persona (the opening curtain stays), the favorite decade slide, the total word count on the reviews slide, a number 1 question on the guess slide, the genre slide (the lookup's genres stay, for the personas), the hand on the first slide, and the "That was your <year>" headline on the last slide. The README keeps its own TMDB and fan-project notes.

## Phones

- Every iPhone browser uses WebKit. Check at 390x664 as well as desktop, in WebKit if you can.
- Count numbers up with `requestAnimationFrame` (`CountUp.jsx`); WebKit doesn't redraw animated CSS counters.
- Don't animate a blur on iOS. `styles.css` swaps the focus-in for a plain fade there, inside `@supports (-webkit-touch-callout: none)`.
- A `select`'s text must be at least 16px, or iPhones zoom the page.

## Motion

- Each slide's animation plays once and then stays, fully shown. Only the persona's spin and the camera flashes loop. The credits roll ends on its last line.
- Write delays inside a slide at pace 1 and divide by `var(--pace)`. Multiply real-second timings by `var(--slow)`. Buttons, slide fades, the countdown and the opening curtain don't follow `SLOW`.
- Most slides open the same way, picture, then headline, then small text, all there in 1.3 seconds. Mark a slide's parts with `arrive-picture`, `arrive-head` and the `Subtitle` component (which carries `arrive-small`); `styles.css` has the timings. `--after` (a time) holds a group back. Bars in a picture finish within its time, and rating stars arrive filled. Going back shows them finished. The opening, streak, Guess first, rewatches, persona, credits and last page keep their own order; there `Subtitle` takes `at`.
- Going back shows a slide finished (`.card[data-back]` in `styles.css` starts every animation long past its end; teasers are skipped). The persona's spin and flashes still loop. `e2e/back.spec.js` checks every slide.
- Base CSS describes the finished slide; animations only set the start. Reduced motion switches them off.
- Turn things over with a flat flip (narrow to nothing, swap sides, widen). WebKit can show a 3D flip's back through its front. Check the middle of a turn too.

## Safety

- Never commit `.env`, diary CSVs or export ZIPs. `.gitignore` covers ZIPs, CSVs and `.env` in every folder.
- Never print, log or bundle the TMDB key.
- Test with made-up data (`tests/sampleDiary.js`, `tests/madeUpDiaries.js`). Don't open a real diary or export.
- The repo is public.
- Commit or push only when asked, on a branch, never straight to `main`. Merging to `main` puts it live on Vercel.

## Before saying it's done

1. `npm test` and `npm run build` pass.
2. For anything visible, play it in a browser at desktop size and 390x664 with a made-up export.
3. Check Previous and Next (and swiping, on a phone), and reduced motion if you touched animation or layout.
4. If your change makes anything in this file wrong or incomplete, update this file in the same change. This is a standing instruction from the project owner. Change only the lines your work affects, and don't loosen the Safety section unless the owner asks.
5. Say what you didn't check. A desktop WebKit pass doesn't prove an iPhone fix.
