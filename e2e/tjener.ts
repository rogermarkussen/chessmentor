import { join } from 'node:path'
import { lagTjener } from '../src/tjener/tjener.ts'

lagTjener(join(import.meta.dirname, '../dist')).listen(Number(process.argv[2]), '127.0.0.1')
