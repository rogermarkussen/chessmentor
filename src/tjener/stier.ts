import { homedir } from 'node:os'
import { join } from 'node:path'

export function dataMappe(): string {
  return process.env.CHESSMENTOR_DATA ?? join(homedir(), '.local/share/chessmentor')
}

export function motorSti(): string {
  return process.env.CHESSMENTOR_MOTOR ?? join(dataMappe(), 'motor', 'stockfish-19')
}
