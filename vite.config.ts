import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte()],
  root: 'src/klient',
  publicDir: '../../public',
  build: { outDir: '../../dist', emptyOutDir: true },
  server: { host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:4174' } },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
})
