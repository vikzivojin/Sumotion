import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The puzzle-level data chunks (frontend/src/data/generated/*.json, one
    // per shape, lazily imported) are legitimately large -- triangle's is
    // ~800KB uncompressed (all 200 generated puzzles for that shape) -- but
    // each is fetched once, only when that shape is actually played, not as
    // part of the initial page load. Raise the warning threshold so that
    // expected, lazy-loaded data doesn't produce a build warning that looks
    // like a real code-bloat problem.
    chunkSizeWarningLimit: 900,
  },
})
