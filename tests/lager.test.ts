import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { Lager } from '../src/tjener/lager.ts'

test('trekket lagres selv om et annet program skriver akkurat da', async () => {
  const mappe = mkdtempSync(join(tmpdir(), 'chessmentor-lager-'))
  const lager = new Lager(mappe)
  const { id } = lager.nytt('w', 1600)
  const annet = spawn(
    'node',
    [
      '-e',
      `const { DatabaseSync } = require('node:sqlite')
       const db = new DatabaseSync(process.argv[1])
       db.exec('BEGIN IMMEDIATE')
       console.log('låst')
       setTimeout(() => db.exec('COMMIT'), 300)`,
      join(mappe, 'partier.db'),
    ],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  )
  try {
    await once(annet.stdout, 'data')
    lager.leggTil(id, 0, { uci: 'e2e4', san: 'e4', fen: 'x' }, null)
    expect(lager.hent(id)?.trekk).toHaveLength(1)
  } finally {
    annet.kill()
    lager.lukk()
    rmSync(mappe, { recursive: true, force: true })
  }
})
