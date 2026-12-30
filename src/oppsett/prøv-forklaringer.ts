import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gjørTrekk, spillAv } from '../felles/parti.ts'
import { finnBrudd } from '../tjener/forklaring.ts'
import { Lager } from '../tjener/lager.ts'
import { Motor } from '../tjener/motor.ts'
import { spørClaude } from '../tjener/språkmodell.ts'
import { motorSti } from '../tjener/stier.ts'
import { Veileder } from '../tjener/veileder.ts'

const partier = [
  'e2e4 e7e5 g1f3 b8c6 f1c4 c6d4 f3e5',
  'e2e4 e7e5 d1h5 g8f6',
  'e2e4 e7e5 f1c4 b8c6 d1f3 c6d4',
  'e2e4 d7d5 e4d5 d8d5 b1c3 d5e5 f1e2 c8g4 d2d4 e5e6 c1e3 g4e2 g1e2 e6e3',
  'e2e4 c7c5 c2c3 d7d5 e4d5 d8d5 d2d4 b8c6 g1f3 c8g4 f1e2 e7e6 e1g1 g8f6 h2h3 g4h5 c1e3 c5d4 c3d4 f8b4 a2a3 b4a5 b2b4 a5b6 b1c3 d5d6 d4d5',
  'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5 c3d5',
  'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 f6d5 g5f7 e8f7 d1f3 f7e8',
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 b8d7 d1e2 g8f6 e4d6',
  'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 f1d3 c5d4 c3d4 c8d7 e1g1 c6d4 f3d4 b6d4 d1e2',
  'd2d4 g8f6 c1f4 c7c5 e2e3 d8b6 b1c3 b6b2 c3b5',
  'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 c7c6 g1f3 c8g4 f1c4 e7e6 h2h3 g4h5 g2g4 h5g6 f3e5 b8d7 e5g6 h7g6 d1f3 e8c8 c1f4 g8f6 e1c1 f8b4 c1b1 d7b6 c4b3 b6d5 c3d5 f6d5 f4g5',
]

const mappe = mkdtempSync(join(tmpdir(), 'chessmentor-prøve-'))
const lager = new Lager(mappe)
const motor = new Motor(motorSti())
let avviste = 0
let feilene = 0
const veileder = new Veileder(lager, motor, spørClaude)
const start = Date.now()
const svar = await Promise.all(
  partier.map(async (p) => {
    const uci = p.split(' ')
    const { id } = lager.nytt(uci.length % 2 ? 'w' : 'b', 1600)
    uci.forEach((u, nr) => {
      const sjakk = spillAv(uci.slice(0, nr).map((x) => ({ uci: x })))
      lager.leggTil(id, nr, gjørTrekk(sjakk, u), null)
    })
    const parti = lager.hent(id)
    const feil = parti && (await veileder.vurder(parti, 'små'))
    const lagret = feil && lager.hentFeil(feil.id)
    if (!feil || !lagret) return `${p}\n  ingen feil funnet`
    feilene++
    const f = await veileder.forklar(lagret, true)
    if (f.kilde === 'motor') avviste++
    const fasit = veileder.fasit(lagret)
    return `${feil.san}: ${feil.vinnFør.toFixed(0)} → ${feil.vinnEtter.toFixed(0)} %, best ${fasit.san}, svar ${lagret.svar.slice(0, 5).join(' ')}\n  [${f.kilde}] ${f.tekst}\n  brudd: ${finnBrudd(f.tekst, lagret).join(', ') || 'ingen'}`
  }),
)
console.log(svar.join('\n\n'))
console.log(
  `\n${avviste} av ${feilene} feil fikk motorens forklaring. ${((Date.now() - start) / 1000).toFixed(0)} s`,
)
motor.stopp()
lager.lukk()
rmSync(mappe, { recursive: true, force: true })
