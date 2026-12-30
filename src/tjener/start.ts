import { join } from 'node:path'
import { Lager } from './lager.ts'
import { Motor } from './motor.ts'
import { spørClaude } from './språkmodell.ts'
import { dataMappe, motorSti } from './stier.ts'
import { lagTjener } from './tjener.ts'
import { Veileder } from './veileder.ts'

const port = Number(process.env.PORT ?? 4174)
const lager = new Lager(dataMappe())
await lager.sikkerhetskopier()
setInterval(() => lager.sikkerhetskopier().catch(console.error), 60 * 60_000).unref()

const motor = new Motor(motorSti())
const analytiker = new Motor(motorSti())
const veileder = new Veileder(lager, analytiker, spørClaude)
const tjener = lagTjener(join(import.meta.dirname, '../../dist'), lager, motor, veileder)
tjener.listen(port, '127.0.0.1', () => {
  console.log(`ChessMentor kjører på http://127.0.0.1:${port}`)
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    motor.stopp()
    analytiker.stopp()
    lager.lukk()
    process.exit(0)
  })
}
