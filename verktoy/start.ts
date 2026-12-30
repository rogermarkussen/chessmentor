import { spawn, spawnSync } from 'node:child_process'
import { setTimeout as vent } from 'node:timers/promises'

const port = Number(process.env.PORT ?? 4174)
const adresse = `http://127.0.0.1:${port}`

async function kjører(): Promise<boolean> {
  try {
    return (await fetch(`${adresse}/api/helse`)).ok
  } catch {
    return false
  }
}

let tjener: ReturnType<typeof spawn> | undefined
if (!(await kjører())) {
  for (const args of [
    ['verktoy/hent-stockfish.ts'],
    ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'],
  ]) {
    const r = spawnSync('node', args, { stdio: 'inherit' })
    if (r.status !== 0) process.exit(r.status ?? 1)
  }
  tjener = spawn('node', ['src/tjener/start.ts'], { stdio: 'inherit' })
  for (let i = 0; i < 50 && !(await kjører()); i++) await vent(100)
}
const vindu = spawn('chromium', [`--app=${adresse}`, '--class=chessmentor'], { stdio: 'ignore' })
vindu.on('close', () => {
  if (!tjener) process.exit(0)
})
process.on('SIGINT', () => {
  tjener?.kill()
  process.exit(0)
})
