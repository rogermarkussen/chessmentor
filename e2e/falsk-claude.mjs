#!/usr/bin/env node
let inn = ''
for await (const bit of process.stdin) inn += bit
const tekst = inn.includes('Spilleren spilte {0}: Qh5')
  ? 'Du burde heller ha spilt Nf3 her, for da hadde du stått mye bedre.'
  : 'Motstanderen svarer {1}, og da er du i trøbbel med en gang.'
process.stdout.write(JSON.stringify({ is_error: false, result: tekst }))
