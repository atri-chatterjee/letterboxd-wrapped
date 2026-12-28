// The first page's side of the visit counter. analytics.js is a file of its own, asked for after the page;
// nothing waits for it or minds if it fails. It is left out of every build but Vercel's.
let counter = null
const load = () => (counter ??= import('./analytics.js').then((module) => (module.countVisits(), module)))

export function countVisit() {
  if (import.meta.env.COUNT_VISITS) load().catch(() => {})
}

export function countMovieStart() {
  if (import.meta.env.COUNT_VISITS) load().then((module) => module.countMovie()).catch(() => {})
}

export function countDemoStart() {
  if (import.meta.env.COUNT_VISITS) load().then((module) => module.countDemo()).catch(() => {})
}
