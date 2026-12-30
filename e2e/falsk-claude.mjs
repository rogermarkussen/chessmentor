#!/usr/bin/env node
let inn = ''
for await (const bit of process.stdin) inn += bit
const svar = /^1\. (\S+)/m.exec(inn)?.[1]
const tekst = inn.includes('Spilleren spilte: Qh5')
  ? 'Du burde heller ha spilt Nf3 her, for da hadde du stått mye bedre.'
  : `Motstanderen svarer ${svar}, og da er du i trøbbel med en gang.`
process.stdout.write(JSON.stringify({ is_error: false, result: tekst }))
