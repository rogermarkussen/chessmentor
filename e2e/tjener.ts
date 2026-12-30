import { rmSync } from 'node:fs'
import { motorSti } from '../src/tjener/stier.ts'
import { dataForTest } from './data.ts'

const mappe = dataForTest()
rmSync(mappe, { recursive: true, force: true })
process.env.CHESSMENTOR_MOTOR = motorSti()
process.env.CHESSMENTOR_DATA = mappe
process.env.PORT = process.argv[2]
await import('../src/tjener/start.ts')
