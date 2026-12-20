# TASK-623 — Il bilanciere: dischi per lato e serie di riscaldamento

**Stato**: Parte 0 chiusa il 2026-12-18; A = #2367 pronta (spenta); poi accensione col sì dell'utente, B dopo 613 e 620 B
**Fase**: 0 documenti · A app (solo JS, OTA, spenta) · B contratto + server
**Branch**: documenti su `docs/TASK-623-part-0`; A su
`feat/TASK-623-a-plates-per-side` · numero dal Coordinatore (fork 7),
2026-12-18 · ADR: nessuno per ora (B ne chiederà uno se cambia `GymSet`)

## Obiettivo

Davanti al bilanciere l'utente non fa più il conto: sotto il peso di una
serie l'app scrive quali dischi mettere per lato. Poi (parte B) un tocco
su «Warm-up» propone 2–3 serie di riscaldamento che non sporcano record,
volume e storico.

## Da dove viene

Studio di prodotto del 2026-12-18, voce 3 di 5; scelta dell'utente
(2026-12-18): «Sì, tutte e 5», ordine 1 → 3A → 2 → 4 → 5. La parte A viene
subito dopo il tramonto (TASK-622). TASK-571 lo annotava fra i «Fuori
scope»: «Arrotondare i pesi in lb ai dischi da 5 lb: oggi nessuna pagina
lo fa».

## Cosa c'è oggi

- Le caselle della serie (`gym/SetFields.tsx`): «Weight» con − e + di
  2,5 kg o 5 lb, l'unità kg o lb dalle Impostazioni («Miles» → lb,
  `body/bodyUnits.ts`). Nessun calcolo dei dischi in tutta l'app («plate»
  c'è solo nei disegni delle figure, `gym/figureParts.ts`, `gym/moves.ts`).
- Il catalogo (`gym/catalog.ts`) non sa quale esercizio è col bilanciere:
  ha solo `kind` («load», «bodyweight», …).
- Il riscaldamento si scrive come una serie vera: entra nei record
  (`gym/exerciseHistory.ts`), nel volume, nel Coach e nel post di TASK-620.

## Già deciso dai documenti (non si chiede)

- **kg o lb** segue le Impostazioni come ogni peso della palestra
  (`sports/gym.md`, TASK-571): con «Miles» i dischi sono in lb.
- Interruttore spento finché l'utente non dice sì; nessuna dipendenza
  nuova; nessun motore di percorso toccato.
- RIR / «serie a cedimento» restano fuori (respinti in TASK-491).

## Le scelte della parte 0 (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| D1 | Il bilanciere: peso e come si cambia | 20 kg (45 lb) di partenza; toccando la riga «Per side» si sceglie 20 / 15 / 10 kg (45 / 35 / 25 lb), salvato sul telefono per tutti gli esercizi | **Sì** (utente, 2026-12-18) |
| D2 | I dischi che si hanno | Tutti accesi: 25, 20, 15, 10, 5, 2,5, 1,25 kg (45, 35, 25, 10, 5, 2,5 lb); nello stesso foglio si spengono quelli che la palestra non ha | **Sì** (utente, 2026-12-18) |
| D3 | Quali esercizi mostrano i dischi | I 14 col bilanciere olimpico: panca piana, inclinata, declinata, presa stretta; squat, front squat; stacco, stacco rumeno; rematore col bilanciere; lento avanti; hip thrust; curl col bilanciere; girata, strappo. Fuori: Smith, T-bar, scrollate, tirate al mento, affondi, French press (spesso manubri o bilancieri diversi) | **Sì** (utente, 2026-12-18) |
| D4 | Peso che coi dischi non si fa, o sotto il bilanciere | Il più vicino sotto, con «≈» (61 kg → «≈ Per side: 20»); uguale al bilanciere → «Just the bar»; sotto il bilanciere → niente riga | **Sì** (utente, 2026-12-18) |
| D5 | Lo schema del riscaldamento (parte B) | Solo esercizi col bilanciere, 3 serie: 50 % × 8, 70 % × 5, 85 % × 2 del peso della prima serie, arrotondate in giù ai dischi (mai sotto il bilanciere); una serie sotto il bilanciere salta; segnate «W», grigie; fuori da record, volume, Coach e post | **Sì** (utente, 2026-12-18) |
| D6 | I testi in cinque lingue | Tabella sotto, da approvare intera | **«Sì, approvo»** (utente, 2026-12-18) |

## Testi (approvati dall'utente il 2026-12-18: «Sì, approvo»)

«≈» davanti alla riga è un segno, uguale in tutte le lingue; «Close» è già
tradotto. {plates} = i dischi di un lato dal più grande, con « + »
(«20 + 10 + 2.5»), nell'unità delle Impostazioni.

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| T1 | Per side: {plates} | Per lato: {plates} | Pro Seite: {plates} | Par côté : {plates} | Por lado: {plates} | A, sotto «Weight» |
| T2 | Just the bar | Solo il bilanciere | Nur die Stange | Juste la barre | Solo la barra | A, peso = bilanciere |
| T3 | Bar and plates | Bilanciere e dischi | Stange und Scheiben | Barre et disques | Barra y discos | A, titolo del foglio |
| T4 | Bar | Bilanciere | Stange | Barre | Barra | A, nel foglio |
| T5 | Plates you have | I dischi che hai | Deine Scheiben | Tes disques | Tus discos | A, nel foglio |
| T6 | Change bar and plates | Cambia bilanciere e dischi | Stange und Scheiben ändern | Changer la barre et les disques | Cambiar barra y discos | A, lettore di schermo sulla riga |
| T7 | Warm-up | Riscaldamento | Aufwärmen | Échauffement | Calentamiento | B, il tasto |
| T8 | W | R | A | É | C | B, segno sulla serie |
| T9 | Warm-up set | Serie di riscaldamento | Aufwärmsatz | Série d'échauffement | Serie de calentamiento | B, lettore di schermo sul segno |

## Parti

- **A — Dischi per lato** (S, solo app, OTA, spenta): conto dei dischi
  (`gym/plates.ts`, puro, test deterministici in kg e lb), elenco degli
  esercizi col bilanciere, la riga sotto «Weight», il foglio bilanciere +
  dischi, interruttore `PLATES_ON = false`. Accensione: PR a parte col sì
  dell'utente, poi OTA.
- **B — Serie di riscaldamento** (M): un segno sulla serie nel contratto
  (`shared-types` `GymSet`, `services/api/.../gym_sessions.py`, forse una
  migrazione e un ADR) perché record, volume, Coach e il post di 620 le
  saltino; passo sul server col sì dell'utente. **Dopo TASK-613
  (superserie) e TASK-620 B.**

## File toccati

Parte 0: `docs/tasks/TASK-623.md` (nuovo).

Parte A (lista approvata dal Coordinatore il 2026-12-18; su `SetFields.tsx` prima 623 A, poi 613):

```
apps/mobile/src/gym/plates.ts                 (nuovo: il conto)
apps/mobile/src/gym/plates.test.ts            (nuovo)
apps/mobile/src/gym/barbellExercises.ts       (nuovo: le chiavi di D3)
apps/mobile/src/gym/platesOn.ts               (nuovo: interruttore)
apps/mobile/src/gym/barSetup.ts               (nuovo: bilanciere e dischi salvati)
apps/mobile/src/gym/PlatesLine.tsx            (nuovo: riga + foglio)
apps/mobile/src/gym/PlatesLine.test.tsx       (nuovo)
apps/mobile/src/gym/SetFields.tsx             (una riga sotto «Weight»)
apps/mobile/src/i18n/{it,de,fr,es}.ts         (testi approvati, al turno i18n)
```

Oggi `SetFields.tsx` non è in nessuna PR aperta (controllato il
2026-12-18: #2350, #2354, #2344, #2356, #2341 non lo toccano); TASK-613 lo
userà: l'ordine lo decide il Coordinatore.

Parte B: la lista arriva con B (contratto delle serie, API, app).

## Criteri di accettazione (parte A)

- [ ] Con l'interruttore acceso, in un esercizio di D3 con un peso, sotto
      «Weight» c'è «Per side: …» coi dischi giusti, in kg o in lb.
- [ ] Il conto rispetta bilanciere e dischi scelti; i casi di D4 come
      approvati; test deterministici di `plates.ts` (kg, lb, peso non
      raggiungibile, sotto il bilanciere, dischi spenti).
- [ ] Interruttore spento: la pagina è identica a oggi (test).
- [ ] Nessun colore a mano, guard dell'app, `tsc` e test toccati verdi.

## Fuori scope

- Il disegno dei dischi colorati sul bilanciere (solo testo).
- Manubri, kettlebell, macchine a dischi (T-bar, Smith, leg press).
- RIR, serie a cedimento (TASK-491).

## Cronologia

- 2026-12-18 — parte 0 aperta (sessione avviata da Pompo, numero
  TASK-623 dal registro del Coordinatore).
- 2026-12-18 — numero confermato dal Coordinatore; D1–D5 «Sì», testi
  «Sì, approvo»: parte 0 chiusa. Prossimo: A su
  `feat/TASK-623-a-plates-per-side` da `main`, spenta; i18n al turno del
  Coordinatore.
- 2026-12-18 — A = #2367 «pronta» 0d2dbc6e: conto dei dischi, riga «Per
  side», foglio «Bar and plates», testi T1–T6 al turno i18n; interruttore
  `PLATES_ON` spento. Nota: a parità di dischi si parte dal più grande
  (85 kg con tutti i dischi = 25 + 5 + 2.5). Dove si riparte: dopo il
  merge, PR di accensione col sì dell'utente, poi OTA dal Coordinatore.
