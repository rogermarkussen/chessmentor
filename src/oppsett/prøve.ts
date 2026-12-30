import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'

const hoved = dirname(
  execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  }).trim(),
)
const rot = join(dirname(hoved), 'chessmentor-prove')
const ekte = join(homedir(), '.local/share/chessmentor')
const mappe = join(homedir(), '.local/share/chessmentor-prove')
const enhet = join(homedir(), '.config/systemd/user/chessmentor-prove.service')
const snarvei = join(homedir(), '.local/share/applications/chessmentor-prove.desktop')
const port = 4187
const adresse = `http://127.0.0.1:${port}`
const systemd = (...args: string[]) => execFileSync('systemctl', ['--user', ...args], { stdio: 'inherit' })

if (!existsSync(rot)) {
  const finnes = execFileSync('git', ['branch', '--list', 'prøve'], { cwd: hoved, encoding: 'utf8' }).trim()
  const gren = finnes ? [rot, 'prøve'] : ['-b', 'prøve', rot, 'origin/main']
  execFileSync('git', ['worktree', 'add', ...gren], { cwd: hoved, stdio: 'inherit' })
  execFileSync('pnpm', ['install', '--frozen-lockfile'], { cwd: rot, stdio: 'inherit' })
}
mkdirSync(mappe, { recursive: true })
for (const fil of [enhet, snarvei]) mkdirSync(dirname(fil), { recursive: true })
const kopi = join(mappe, 'partier.db')
if (process.argv.includes('--nye-partier') || !existsSync(kopi)) {
  const ny = `${kopi}.ny`
  rmSync(ny, { force: true })
  const db = new DatabaseSync(join(ekte, 'partier.db'), { readOnly: true, timeout: 5000 })
  await backup(db, ny)
  db.close()
  if (existsSync(enhet)) systemd('stop', 'chessmentor-prove.service')
  for (const slutt of ['-wal', '-shm']) rmSync(kopi + slutt, { force: true })
  renameSync(ny, kopi)
}

writeFileSync(
  enhet,
  `[Unit]
Description=ChessMentor Prøve

[Service]
Environment=PORT=${port}
Environment="CHESSMENTOR_DATA=${mappe}"
Environment="CHESSMENTOR_MOTOR=${join(ekte, 'motor/stockfish-19')}"
Environment="PATH=${(process.env.PATH ?? '').replaceAll('%', '%%')}"
WorkingDirectory=${rot}
ExecStart="${process.execPath}" "${join(rot, 'src/oppsett/kjør-prøve.ts')}"
Restart=on-failure
`,
)
const åpne = join(mappe, 'åpne')
writeFileSync(
  åpne,
  `#!/bin/sh
systemctl --user start chessmentor-prove.service || exit 1
i=0
until curl -fs ${adresse}/api/helse | grep -q chessmentor; do
  i=$((i + 1))
  if [ "$i" -gt 200 ]; then
    notify-send 'ChessMentor Prøve' 'Prøven startet ikke. Se journalctl --user -u chessmentor-prove.'
    exit 1
  fi
  sleep 0.05
done
if command -v omarchy-launch-or-focus-webapp >/dev/null; then
  exec omarchy-launch-or-focus-webapp '127\\.0\\.0\\.1__prove' ${adresse}/prove
fi
exec chromium --app=${adresse}/prove
`,
)
chmodSync(åpne, 0o755)
writeFileSync(
  snarvei,
  `[Desktop Entry]
Type=Application
Name=ChessMentor Prøve
GenericName=Chess Mentor Prototype
Comment=Prøv nye ideer uten å røre den ordentlige appen
Keywords=chess;mentor;sjakk;prøve;prototype;
Exec="${åpne}"
Icon=${join(rot, 'public/ikon-prøve.svg')}
Terminal=false
Categories=Game;BoardGame;
StartupWMClass=chrome-127.0.0.1__prove-Default
`,
)
systemd('daemon-reload')
systemd('restart', 'chessmentor-prove.service')
console.log(`Prøven ligger i programmenyen som ChessMentor Prøve og på ${adresse}/prove`)
