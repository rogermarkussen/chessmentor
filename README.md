# ChessMentor

En lokal sjakkhjelper for Linux. Under bygging, til eget bruk.

```sh
pnpm install
node src/oppsett/installer.ts
```

Da ligger ChessMentor i programmenyen. Kjør kommandoen på nytt for å oppdatere. Under utvikling åpner `pnpm start` appen rett fra repoet.

Krever Node 26, pnpm og Chromium. Stockfish 19 hentes første gang. Den er et eget program med lisensen GPLv3.

Er `claude` installert og innlogget, forklarer Claude feilene dine. Ellers får du en kortere forklaring fra Stockfish.

Brikkene bygger på [Merida](https://github.com/lichess-org/lila/tree/master/public/piece/merida) av Armando Hernandez Marroquin, med lisensen GPL versjon 2 eller nyere. Lydene lages av appen selv.
