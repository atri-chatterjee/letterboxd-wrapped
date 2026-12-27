import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { postersPlugin } from './server/postersPlugin.js'

/**
 * Someone with a saved diary goes straight to "Start the movie", so their browser is asked for the movie's
 * code along with the first page's. Everyone else gets it once that page has shown.
 */
function preloadMovie() {
  let base = '/'
  return {
    name: 'preload-movie',
    configResolved: (config) => void (base = config.base),
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const movie = Object.values(bundle ?? {}).find((file) => file.type === 'chunk' && file.name === 'StoryPlayer')
        if (!movie) return // the dev server has no bundle
        const script = `try {
  if (localStorage.getItem('letterboxd-wrapped-diary')) {
    const link = Object.assign(document.createElement('link'), { rel: 'modulepreload', crossOrigin: '', href: ${JSON.stringify(base + movie.fileName)} })
    document.head.append(link)
  }
} catch {}`
        return [{ tag: 'script', children: script, injectTo: 'head-prepend' }]
      },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const { TMDB_API_KEY } = loadEnv(mode, import.meta.dirname, 'TMDB_')
  return {
    plugins: [react(), preloadMovie(), postersPlugin({ apiKey: TMDB_API_KEY, hosted: process.env.POSTERS_API === '1' })],
    // All the styles come with the first page, in the order they always had. Only the movie's script waits.
    build: { cssCodeSplit: false },
    // Visits are counted only where Vercel builds the app, as vercel.json asks.
    define: { 'import.meta.env.COUNT_VISITS': JSON.stringify(command === 'build' && process.env.COUNT_VISITS === '1') },
    test: { environment: 'node', include: ['tests/**/*.test.js'] },
  }
})
