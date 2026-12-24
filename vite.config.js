import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { postersPlugin } from './server/postersPlugin.js'

export default defineConfig(({ mode }) => {
  const { TMDB_API_KEY } = loadEnv(mode, import.meta.dirname, 'TMDB_')
  return {
    plugins: [react(), postersPlugin({ apiKey: TMDB_API_KEY, hosted: process.env.POSTERS_API === '1' })],
    test: { environment: 'node', include: ['tests/**/*.test.js'] },
  }
})
