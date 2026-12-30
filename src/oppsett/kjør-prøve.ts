import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createServer } from 'vite'

const rot = join(import.meta.dirname, '../..')
const port = Number(process.env.PORT)
const tjener = spawn(process.execPath, ['--watch', join(rot, 'src/tjener/start.ts')], {
  cwd: rot,
  stdio: 'inherit',
  env: { ...process.env, PORT: String(port + 1) },
})
const vite = await createServer({
  configFile: false,
  define: { 'import.meta.env.VITE_PROVE': 'true' },
  plugins: [svelte()],
  root: join(rot, 'src/klient'),
  publicDir: join(rot, 'public'),
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    fs: { allow: [rot] },
    proxy: { '^/api/': { target: `http://127.0.0.1:${port + 1}`, changeOrigin: false } },
  },
})
await vite.listen()
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    tjener.kill()
    process.exit(0)
  })
}
