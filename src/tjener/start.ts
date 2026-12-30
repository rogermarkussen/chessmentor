import { join } from 'node:path'
import { lagTjener } from './tjener.ts'

const port = Number(process.env.PORT ?? 4174)
lagTjener(join(import.meta.dirname, '../../dist')).listen(port, '127.0.0.1', () => {
  console.log(`ChessMentor kjører på http://127.0.0.1:${port}`)
})
