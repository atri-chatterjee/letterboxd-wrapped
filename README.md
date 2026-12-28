# Letterboxd Wrapped

Your year in film as a tap-through story. Upload your Letterboxd export to see your busiest month, longest streak, top-rated films, oldest film, hours watched and more.

Each slide waits for you, and your top five come as cinema tickets to tear open. On a phone, swipe up to go on and down to go back, or use the small arrows. Elsewhere, click to go on (the left third of the screen goes back), or use the arrow keys or Space. X or Escape jumps to the last page.

Your export is read in your browser and never uploaded. If you turn on posters, the titles and years of all films in each year you open are sent to TMDB, through the app's server, and then TMDB's ids for those films, to ask who directed them. Nothing else from your diary is.

## Run it

You need [Node.js](https://nodejs.org) 22.12+, 24 or 26+.

```console
git clone https://github.com/atri-chatterjee/letterboxd-wrapped.git
cd letterboxd-wrapped
make start
```

Open http://localhost:5173. The first start also installs the dependencies. To stop the app, run `make stop`.

No `make`? Run `npm install`, then `npm run dev`.

## Get your Letterboxd data

1. In the app, choose **Get my Wrapped**. On a computer it opens Letterboxd's export in a new tab, and the ZIP downloads. On a phone or tablet it opens the Data settings page on the Letterboxd website (not the app, which has no export); tap **Export your data** there.
2. Back in the app, the button now reads **Import**. Choose it (if you already had your data, choose **I already have my data** first) and pick the ZIP you downloaded, or drop it on the page (on a computer, a box around **Import** says so). If your computer unzipped it, use `diary.csv`. A file over 100 MB, or a diary or reviews file over 100 MB unzipped, is refused.

Only films logged with a date count.

Your diary is remembered in this browser only, so you don't have to import it again. So is the persona each year was given, so that your years don't share one. So is what TMDB says about its films, for 30 days each, if you use a key. To remove it all, choose **Use a different file** at the end of the movie.

## Movie posters (optional)

The app can look up posters and genres, and spot TV shows, on [TMDB](https://www.themoviedb.org) with a free API key. It also shows a wall of flags for the countries your films came from, going by their language ([flag sources](public/flags/SOURCES.md)). With genres, the movie also shows "Your cinema", a photo of a place that fits your year ([photo sources](src/assets/cinemas/SOURCES.md)).

1. Get a key from your [TMDB API settings](https://www.themoviedb.org/settings/api).
2. Run `cp .env.example .env`.
3. Set `TMDB_API_KEY` in `.env` to the **API Key**, not the Read Access Token. The app picks it up right away.

`.env` is git-ignored. Never commit it.

**What is sent:** when the app shows a year, every film you logged in that year is looked up, by title and year only, unless its answer is still remembered. That includes your latest year (in January, the year before). A film that isn't found, or is little known, is also searched among TMDB's TV shows. Once the posters are in, each matched film's directors, cast, running time and countries are asked for by its TMDB id, in one request, for the director and actor card, the hours watched card and the countries slide, which also goes by the language of the film. Your browser then loads the images from TMDB. Without a key, nothing is sent.

**The example:** The red "See an example" ticket on the import page plays the same movie with a made-up 2026 diary of real films (`src/demo/demoDiary.js`). An "Example" label shows on every slide, and its last page has "Make yours", which leads back to the import page, in place of "Share". It saves nothing of its own and leaves your saved diary, personas and guess order alone; only the film lookups are remembered, like any other. Those films are looked up like yours, by title and year.

**Visitor count:** on Vercel, [Vercel Web Analytics](https://vercel.com/docs/analytics) counts page visits, and how many of them start the movie: the first start after the page loads is sent as one view of a made-up page, `/movie`, whatever was in the diary. Starting the example is counted the same way as `/demo`, and not as `/movie`. It sends the page's address with nothing after `?` or `#`, and the site you came from; Vercel also works out your country or region, browser, system and kind of device. It sets no cookies. Nothing from your export goes to it: no films, ratings, reviews, dates, usernames or file names. It is off everywhere else.

**TV shows:** Letterboxd also lists some TV shows, mostly miniseries. An entry is left out of your year if a TV show has its title and started within a year of it, and no TMDB movie with that title is as close in year, or the show is far better known. If the lookup fails, the entry stays in. A single episode, listed as "Series: Episode", counts as a film and shows its season's poster. Your saved diary isn't changed. The lookup has until you go past the opening slide; a show found later stays in until you start the story again.

**Where it works:** with `make start`, and on Vercel (see below). The key stays on the server, never in the browser. Any other build (`npm run build`) has no server, so it has no posters, hottest take card, director and actor card, hours card, countries slide or cinema slide, and TV shows count as films.

## Deploy to Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new). Vercel detects Vite.
2. Add `TMDB_API_KEY` under **Environment Variables**, then deploy. The build reads it too, so redeploy after adding or changing it.
3. Anyone can call `/api/posters`, and each call uses your key. Under **Firewall**, add a rate limit for that path: 300 requests per 60 seconds per IP leaves room for a year of about 1,000 films.
4. To see visitor numbers, open **Analytics** in the Vercel project and choose **Enable**, then deploy again. The build command in `vercel.json` sets `COUNT_VISITS=1`, which puts the counter in.

## Other commands

| Command | What it does |
| --- | --- |
| `make test` | Runs the tests |
| `npm run test:e2e` | Plays the app in Chromium and WebKit with made-up data, in about 20 minutes. First time: `npx playwright install chromium webkit` |
| `make stats YEAR=2025` | Prints a year's stats from an export ZIP in the project folder (default: latest year) |
| `make start PORT=5174` | Starts the app on another port |

---

<img src="src/ui/tmdb.svg" alt="TMDB" width="120">

This product uses the TMDB API but is not endorsed or certified by TMDB.

An independent fan project, not made by Letterboxd.
