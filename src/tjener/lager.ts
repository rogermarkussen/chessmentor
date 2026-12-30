import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import type { Farge, Parti, Resultat, Slutt, Trekk } from '../felles/parti.ts'

type Rad = {
  id: number
  startet: string
  farge: Farge
  styrke: number
  resultat: Resultat | null
  slutt: Slutt | null
}

export class Lager {
  readonly #db: DatabaseSync
  readonly #mappe: string

  constructor(mappe: string) {
    mkdirSync(mappe, { recursive: true })
    this.#mappe = mappe
    this.#db = new DatabaseSync(join(mappe, 'partier.db'), { timeout: 5000 })
    this.#db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS parti (
        id INTEGER PRIMARY KEY,
        startet TEXT NOT NULL,
        farge TEXT NOT NULL CHECK (farge IN ('w', 'b')),
        styrke INTEGER NOT NULL,
        resultat TEXT CHECK (resultat IN ('1-0', '0-1', '1/2-1/2')),
        slutt TEXT,
        avsluttet TEXT
      ) STRICT;
      CREATE TABLE IF NOT EXISTS trekk (
        parti_id INTEGER NOT NULL REFERENCES parti (id),
        nr INTEGER NOT NULL,
        uci TEXT NOT NULL,
        san TEXT NOT NULL,
        fen TEXT NOT NULL,
        tid TEXT NOT NULL,
        PRIMARY KEY (parti_id, nr)
      ) STRICT;
    `)
  }

  nytt(farge: Farge, styrke: number): Parti {
    const r = this.#db
      .prepare('INSERT INTO parti (startet, farge, styrke) VALUES (?, ?, ?)')
      .run(new Date().toISOString(), farge, styrke)
    return this.hent(Number(r.lastInsertRowid)) as Parti
  }

  hent(id: number): Parti | null {
    const rad = this.#db
      .prepare('SELECT id, startet, farge, styrke, resultat, slutt FROM parti WHERE id = ?')
      .get(id) as Rad | undefined
    if (!rad) return null
    const trekk = this.#db
      .prepare('SELECT uci, san, fen FROM trekk WHERE parti_id = ? ORDER BY nr')
      .all(id) as Trekk[]
    return { ...rad, trekk: trekk.map((t) => ({ ...t })) }
  }

  siste(): Parti | null {
    const rad = this.#db.prepare('SELECT max(id) AS id FROM parti').get() as { id: number | null }
    return rad.id === null ? null : this.hent(rad.id)
  }

  leggTil(id: number, nr: number, trekk: Trekk, ende: { resultat: Resultat; slutt: Slutt } | null) {
    this.#db.exec('BEGIN IMMEDIATE')
    try {
      this.#db
        .prepare('INSERT INTO trekk (parti_id, nr, uci, san, fen, tid) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, nr, trekk.uci, trekk.san, trekk.fen, new Date().toISOString())
      if (ende) this.avslutt(id, ende.resultat, ende.slutt)
      this.#db.exec('COMMIT')
    } catch (feil) {
      this.#db.exec('ROLLBACK')
      throw feil
    }
  }

  avslutt(id: number, resultat: Resultat, slutt: Slutt) {
    this.#db
      .prepare('UPDATE parti SET resultat = ?, slutt = ?, avsluttet = ? WHERE id = ? AND resultat IS NULL')
      .run(resultat, slutt, new Date().toISOString(), id)
  }

  async sikkerhetskopier(dag = new Date().toISOString().slice(0, 10), behold = 14): Promise<string> {
    const mappe = join(this.#mappe, 'kopier')
    mkdirSync(mappe, { recursive: true })
    const fil = join(mappe, `partier-${dag}.db`)
    if (!existsSync(fil)) {
      const uferdig = `${fil}.uferdig`
      rmSync(uferdig, { force: true })
      await backup(this.#db, uferdig)
      renameSync(uferdig, fil)
    }
    const kopier = readdirSync(mappe)
      .filter((f) => /^partier-\d{4}-\d{2}-\d{2}\.db$/.test(f))
      .sort()
    for (const gammel of kopier.slice(0, -behold)) rmSync(join(mappe, gammel))
    return fil
  }

  lukk() {
    this.#db.close()
  }
}
