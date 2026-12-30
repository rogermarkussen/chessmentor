import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { motorSti } from '../src/tjener/stier.ts'
import { dataForTest } from './data.ts'

const mappe = dataForTest()
rmSync(mappe, { recursive: true, force: true })
process.env.CHESSMENTOR_MOTOR = motorSti()
process.env.CHESSMENTOR_DATA = mappe
process.env.CHESSMENTOR_CLAUDE = join(import.meta.dirname, 'falsk-claude.mjs')
process.env.PORT = process.argv[2]
await import('../src/tjener/start.ts')
