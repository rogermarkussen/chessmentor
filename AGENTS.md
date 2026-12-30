# ChessMentor

En lokal sjakkhjelper for Linux: brett, Stockfish som motstander, veiledning, åpninger og trening på egne feil. Målene står i skillen `project-goals`, prinsippene i `design-principles`, og flyten i `docs/kjernen.md`.

## Kommandoer

- `pnpm prøve`: sett opp og start prøvesporet. `--nye-partier` henter en fersk kopi av partiene.
- `pnpm sjekk`: format, lint og typer. Kjør etter hver endring.
- `pnpm bevis`: regler mot fasit, motor, bygg og brukerflyt i nettleser. Kjør før kontroll.
- `pnpm kontroll <sak>`: en annen modell kontrollerer det som er sjekket inn.
- `pnpm land <sak>`: eneste vei til `main`.
- `node src/oppsett/installer.ts`: legg `main` inn i appen til Roger.
- `pnpm hendelse <sak> <type> <nøkkel> "<hva>"`: skriv ned noe som gikk tregt eller galt.
- `pnpm runde`: den ytre loopen. `land` starter den etter ti landinger eller en alvorlig feil.
- `pnpm start`: bygg og åpne appen.

## Prøvesporet

Nye ønsker fra Roger går hit først, i `../chessmentor-prove` på grenen `prøve`. ChessMentor Prøve har egen port, egne data og eget vindu, og endringer vises når fila lagres.

1. Gjør endringen med en gang. Ingen tester, kontroll eller spørsmål om lov. Se at det virker, og si hva som kan prøves.
2. Sjekk inn hver endring for seg på `prøve`. Grenen lander aldri på `main` og pushes ikke.
3. Skriv én linje i `~/.local/state/chessmentor/prøvelogg.md`: ønsket, hva som ble gjort, hva Roger sa, og om det prøves, er valgt eller forkastet.

Endre aldri den installerte appen herfra.

## Fra prøve til app

Roger sier «vi går for dette», «lag kort» eller «putt det i appen». Resten går uten flere spørsmål:

1. Lag en sak på GitHub for hver ting Roger har valgt i prøveloggen: hva som skal være sant, hva som ble valgt og forkastet, versjonen som er fasit, hva som beviser det, og hvilke saker den venter på.
2. Skriv ned ja-et for hver sak: `pnpm hendelse <sak> kort godkjent "<Rogers ord>"`. `land` stopper uten.
3. Bygg uavhengige saker samtidig, hver i sitt worktree på grenen `sak-<nummer>-<stikkord>` fra `origin/main`. Prøven er fasit for utseende og oppførsel, ikke for koden.
4. Bygg med en test som er rød uten endringen. Kjør `sjekk` og `bevis`, og sjekk inn.
5. Kjør `kontroll`. Rett funnene og kjør på nytt. Etter to avslag velger du en annen løsning eller et smalere kort, med `--ny-losning`. Avvises den også, avgjør Roger.
6. Kjør `land`, installer, og hent `main` inn i `prøve`. Fortell Roger hva som er nytt.

Endrer du sperrene, spør du Roger om akkurat det og bruker `--sperreendring "<Rogers ord>"`. Skriv aldri inn en godkjenning Roger ikke har gitt.

## Autonomi

Nivå 1: Roger godkjenner hva som går fra prøven til appen. Landingen spør ikke på nytt. Bare Roger endrer nivået i `verktoy/autonomi.json`.

## Spør alltid Roger før du

- sletter eller endrer lagrede partier på en måte som ikke kan angres
- bruker penger, API-nøkler eller nye kontoer
- deler appen eller gjør noe nytt offentlig
- sender andre opplysninger enn stillinger og trekk til språkmodellene
- endrer mål, grenser, sperrer eller regelsettet på GitHub

## Husk

- Repoet er offentlig: ingen partier, brukernavn, e-postadresser eller hemmeligheter i kode, saker eller commiter.
- Bruk `pnpm`. Kode skrives uten kommentarer. Tekst til Roger er på norsk bokmål.
- `claude` og `codex` startes som de er, med Rogers egen innlogging. Appen leser aldri innloggingsfilene.
- Chess.com hentes med én forespørsel om gangen, med pause og nytt forsøk ved 429.
- Partier og motor ligger i `~/.local/share/chessmentor/`, spor i `~/.local/state/chessmentor/`.
- Valg som binder andre, står i `docs/beslutninger.md`.
