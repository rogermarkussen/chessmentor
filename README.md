# ChessMentor

En lokal sjakkhjelper for Linux. Under bygging, til eget bruk.

```sh
pnpm install
node src/oppsett/installer.ts
```

Da ligger ChessMentor i programmenyen. Kjør kommandoen på nytt for å oppdatere. Under utvikling åpner `pnpm start` appen rett fra repoet.

Krever Node 26, pnpm og Chromium. Stockfish 19 hentes første gang. Den er et eget program med lisensen GPLv3.

Brikkene er [Staunty](https://github.com/lichess-org/lila/tree/master/public/piece/staunty) av sadsnake1, med lisensen [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). De kan ikke brukes kommersielt. Lydene lages av appen selv.
