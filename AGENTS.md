# ChessMentor

En lokal sjakkhjelper for Linux: brett, Stockfish som motstander, veiledning, åpninger og trening på egne feil. Målene står i skillen `project-goals`, prinsippene i `design-principles`, og flyten i `docs/kjernen.md`.

## Kommandoer

- `pnpm sjekk`: format, lint og typer. Kjør etter hver endring.
- `pnpm bevis`: regler mot fasit, motor, bygg og brukerflyt i nettleser. GitHub kjører det ved landing.
- `node src/oppsett/installer.ts`: legg versjonen inn i appen til Roger.
- `pnpm kontroll <sak>`: en annen modell kontrollerer det som er sjekket inn. Av under rask bygging.
- `pnpm land <sak>`: eneste vei til `main`.
- `pnpm hendelse <sak> <type> <nøkkel> "<hva>"`: skriv ned noe som gikk tregt eller galt.
- `pnpm runde`: den ytre loopen. `land` starter den etter ti landinger eller en alvorlig feil.
- `pnpm start`: bygg og åpne appen.

## Fra oppgave til landing

1. Oppgaven er en sak på GitHub med hva som skal være sant når den er ferdig.
2. Lag grenen `sak-<nummer>-<stikkord>` fra `origin/main`. Jobber flere samtidig, har hver sitt worktree.
3. Bygg det Roger kan prøve. Skriv bare tester for det som ville ødelagt partier eller gitt gale trekk. Kjør `sjekk`, og sjekk inn.
4. Kjør `land` i bakgrunnen, installer, og fortell Roger hva som kan prøves. Vent ikke på godkjenning.
5. Ta det Roger sier om versjonen, som neste oppgave.

Endrer du sperrene, spør du Roger om akkurat det og bruker `--sperreendring "<Rogers ord>"`. Skriv aldri inn en godkjenning Roger ikke har gitt.

## Autonomi

Rask bygging: nivå 2 uten kontroll. Agenten bygger, lander og installerer uten å spørre. Roger sier fra når det er tid for grundigere tester. Da settes `kontroll` til `true` i `verktoy/autonomi.json`, og `kontroll` blir igjen et krav på GitHub. Bare Roger endrer nivået.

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
