import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { dataMappe } from '../tjener/stier.ts'

const repo = join(import.meta.dirname, '../..')
const app = join(dataMappe(), 'app')
const ny = `${app}.ny`
const gammel = `${app}.gammel`
const enhet = join(homedir(), '.config/systemd/user/chessmentor.service')
const snarvei = join(homedir(), '.local/share/applications/chessmentor.desktop')
const medSystemd = process.env.CHESSMENTOR_UTEN_SYSTEMD !== '1'
const fastNode = process.execPath.replace(/\/installs\/node\/(\d+)\.[^/]+\//, '/installs/node/$1/')
const node = existsSync(fastNode) ? fastNode : process.execPath
const port = 4185
const adresse = `http://127.0.0.1:${port}`

execFileSync(process.execPath, [join(repo, 'verktoy/hent-stockfish.ts')], { stdio: 'inherit' })
rmSync(ny, { recursive: true, force: true })
mkdirSync(join(ny, 'node_modules'), { recursive: true })
execFileSync(
  process.execPath,
  [join(repo, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', join(ny, 'dist'), '--logLevel', 'warn'],
  { cwd: repo, stdio: 'inherit' },
)
for (const del of ['src/tjener', 'src/felles', 'package.json']) {
  cpSync(join(repo, del), join(ny, del), { recursive: true })
}
cpSync(realpathSync(join(repo, 'node_modules/chess.js')), join(ny, 'node_modules/chess.js'), {
  recursive: true,
})
writeFileSync(
  join(ny, 'åpne'),
  `#!/bin/sh
systemctl --user start chessmentor.service || exit 1
i=0
until curl -fs ${adresse}/api/helse | grep -q chessmentor; do
  i=$((i + 1))
  if [ "$i" -gt 100 ]; then
    notify-send ChessMentor 'Appen startet ikke. Se journalctl --user -u chessmentor.'
    exit 1
  fi
  sleep 0.05
done
if command -v omarchy-launch-or-focus-webapp >/dev/null; then
  exec omarchy-launch-or-focus-webapp '127\\.0\\.0\\.1__chessmentor' ${adresse}/chessmentor
fi
exec chromium --app=${adresse}/chessmentor
`,
)
chmodSync(join(ny, 'åpne'), 0o755)

rmSync(gammel, { recursive: true, force: true })
if (existsSync(app)) renameSync(app, gammel)
renameSync(ny, app)
rmSync(gammel, { recursive: true, force: true })

mkdirSync(dirname(enhet), { recursive: true })
writeFileSync(
  enhet,
  `[Unit]
Description=ChessMentor

[Service]
Environment=PORT=${port}
Environment="PATH=${(process.env.PATH ?? '').replaceAll('%', '%%')}"
ExecStart="${node}" "${join(app, 'src/tjener/start.ts')}"
Restart=on-failure
`,
)
mkdirSync(dirname(snarvei), { recursive: true })
writeFileSync(
  snarvei,
  `[Desktop Entry]
Type=Application
Name=ChessMentor
GenericName=Chess Mentor
Comment=Spill sjakk og lær av partiene dine
Keywords=chess;mentor;sjakk;stockfish;
Exec="${join(app, 'åpne')}"
Icon=${join(app, 'dist/ikon.svg')}
Terminal=false
Categories=Game;BoardGame;
StartupWMClass=chrome-127.0.0.1__chessmentor-Default
`,
)
if (medSystemd) {
  execFileSync('systemctl', ['--user', 'daemon-reload'])
  execFileSync('systemctl', ['--user', 'try-restart', 'chessmentor.service'])
}
console.log('ChessMentor ligger i programmenyen')
