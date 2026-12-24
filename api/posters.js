import { createPostersEndpoint } from '../server/postersPlugin.js'
import { createFilmFinder } from '../server/tmdb.js'

/** The Vercel function behind /api/posters. On your own computer the dev server answers instead. */
export const POST = createPostersEndpoint({
  findFilm: createFilmFinder({ apiKey: process.env.TMDB_API_KEY }),
  warn: (message) => console.warn(message),
})
