# TASK-699 — Stili pronti per i post Instagram

**Stato**: In corso · A1 = PR #2549 in bozza (spenta, non usata da nessuna
pagina)
**Fase**: 5 · **Filone**: fuori dai tre filoni, chiesto direttamente
dall'utente il 2026-12-25
**Branch**: `feat/TASK-699-a1-share-looks`; documenti su `docs/TASK-699`
**ADR**: ADR-0508 · numeri dal Coordinatore il 2026-12-25
**Migrazione, server, motore, nativo**: nessuno (A) · **Esce con**: un OTA
all'accensione
**Dipende da**: A2 aspetta TASK-669 B2 in `main` (stessi file)

## Obiettivo

Chi condivide un'attività con una traccia trova un'immagine già bella da
mettere su Instagram, senza doverla comporre.

## Le parole dell'utente (2026-12-25)

«Migliora la parte di condivisione dei post, dobbiamo riuscire a dare la
possibilità all'utente di creare e condividere post di MuW su Instagram
aestetici, e devono creare post che diventeranno virali».

Vista la tavola (https://claude.ai/artifact/6N5N1ZR1tJJACqQVWQ8ZCD, privata),
a «Parto con gli stili pronti, in Storia e Post 4:5?» ha risposto **«Sì,
parti così»**. Il sì vale per la parte A: non per B, C, l'accensione, gli
OTA o le build.

## Cosa c'era (letto su `origin/main` 9bba9e8a)

- Il poster (`share/PostImage.tsx`) si apre come linea nera su giallo
  piatto, senza mappa, solo 9:16.
- Il logo è a circa 26 punti su 960 dall'alto e i numeri finiscono al 4 %
  dal fondo: dentro le fasce che Instagram copre in una Storia.

## Le parti

- **A1** (solo file nuovi, `share/looks/`): i tre stili «Night map»,
  «Photo» e «Print» in 9:16 e 4:5, la loro mappa, l'interruttore
  `SHARE_LOOKS_ON` (`false`), i test.
- **A2** (dopo 669 B2): la pagina «Share» si apre sugli stili, più il
  giallo di oggi; formati «Story» e «Post»; gli strumenti di oggi sotto
  «Edit». `isPreview()` con la voce in `updates/previewOnly.test.ts`; i18n
  al turno del Coordinatore. L'utente la prova sul telefono.
- **A3**: accensione per tutti, col sì dell'utente.
- **B** («Guess» come video) e **C** (carosello, apertura diretta di
  Instagram: moduli nativi): ferme, ognuna col suo sì.

## File toccati

A1, tutti nuovi in `apps/mobile/src/share/looks/`: `shareLooksOn.ts`,
`lookModel.ts`, `lookMap.ts`, `LookMapShooter.tsx`, `LookPicture.tsx` e i
quattro test. Importa soltanto `feed/feedMapPage.ts` e `share/videoMap.ts`.

A2, da confermare: `share/SharePost.tsx`, `share/editor/shareEditor.ts` e
test, `updates/previewOnly.test.ts`, `i18n/*`.

## Testi

«Photo», «Yellow», «Story», «Post», «Edit» ci sono già. Nuovi, **approvati
dall'utente il 2026-12-25** («Sì, approvo», le cinque lingue in chiaro):

| en | it | de | fr | es |
|---|---|---|---|---|
| Night map | Mappa di notte | Nachtkarte | Carte de nuit | Mapa de noche |
| Print | Stampa | Kunstdruck | Affiche | Lámina |

## Criteri di accettazione di A

- [ ] Le parole e la linea stanno fuori dalle fasce di Instagram.
- [ ] La mappa sta esattamente sotto la linea, anche con un percorso girato.
- [ ] «© OpenStreetMap contributors» si legge dove c'è la mappa.
- [ ] Senza rete lo stile esce sul fondo piatto, senza errori.
- [ ] Le parole si leggono su qualsiasi foto (4,5:1).
- [ ] Con l'interruttore spento «Share» è come oggi.
- [ ] Vista vera su un telefono: nitidezza, foto, titoli lunghi (A2).
