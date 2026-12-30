import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { extname, join, normalize } from 'node:path'

const typer: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}

export function lagTjener(dist: string): Server {
  return createServer(async (inn, ut) => {
    const sti = new URL(inn.url ?? '/', 'http://lokal').pathname
    if (sti === '/api/helse') {
      ut.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}')
      return
    }
    try {
      const fil = normalize(sti === '/' ? '/index.html' : sti)
      const innhold = await readFile(join(dist, fil))
      ut.writeHead(200, { 'content-type': typer[extname(fil)] ?? 'application/octet-stream' }).end(innhold)
    } catch {
      ut.writeHead(404).end('Finnes ikke')
    }
  })
}
