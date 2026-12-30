import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dataMappe, motorSti } from '../src/tjener/stier.ts'

const url =
  'https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-linux-x86-64-universal.tar.gz'
const sha256 = '9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f'

if (existsSync(motorSti())) {
  console.log('Stockfish 19 er på plass')
} else {
  mkdirSync(dataMappe(), { recursive: true })
  const tmp = mkdtempSync(join(dataMappe(), 'henter-'))
  try {
    console.log('Henter Stockfish 19 (81 MB)')
    const svar = await fetch(url)
    if (!svar.ok) throw new Error(`Nedlastingen svarte ${svar.status}`)
    const innhold = Buffer.from(await svar.arrayBuffer())
    const fikk = createHash('sha256').update(innhold).digest('hex')
    if (fikk !== sha256) throw new Error(`Feil kontrollsum: ${fikk}`)
    const arkiv = join(tmp, 'stockfish.tar.gz')
    writeFileSync(arkiv, innhold)
    execFileSync('tar', ['xf', arkiv, '-C', tmp])
    const mappe = join(tmp, 'stockfish')
    const fil = join(mappe, 'stockfish-linux-x86-64-universal')
    chmodSync(fil, 0o755)
    mkdirSync(join(dataMappe(), 'motor'), { recursive: true })
    renameSync(join(mappe, 'Copying.txt'), join(dataMappe(), 'motor', 'Stockfish-lisens.txt'))
    renameSync(fil, motorSti())
    console.log('Stockfish 19 er hentet')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
