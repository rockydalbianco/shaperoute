# TASK-609 — Il vento previsto sulla scheda del decollo

**Stato**: Done · 2026-12-22 · A (#2315) e accensione (#2337) in `main`,
sui telefoni; provato dall'utente sull'iPhone
**Fase**: 5 · **Branch**: `docs/TASK-609-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-609-a-takeoff-wind`
**ADR**: nessuna nuova · precisazione di ADR-0400 (vedi `DECISIONS.md`,
«ADR-0400, precisazione B (TASK-609)»). Numero dal Coordinatore (fork 6),
2026-12-12.
**Dipende da**: TASK-479 H1 (`GET /winds`, #1692) e H2 (#1701), in `main`.

## Da dove viene

È la **parte D di TASK-493** («Il vento sulla scheda»), approvata
dall'utente il 2026-11-23 («Sì, tutte», `tasks/TASK-493.md`, «Scelte
dell'utente»), rimandata a «un task nuovo dopo TASK-479 H» (esito di
TASK-493). TASK-493 resta Done e il suo file non si tocca. L'utente l'ha
sbloccata il 2026-12-12 con «Sì, le 5 dei filoni» e «Sì, avvia le prime
due» (voce 1 della scansione del 12-12, filone Parapendio).

## Obiettivo

Sulla mappa dei decolli, toccando un decollo, il **vento previsto in
quota** per quel decollo: velocità e direzione da cui viene (numeri e
frecce), le ore, la fonte e la corsa del modello. Anche da casa, senza il
GPS sul posto. **Mai** «volabile», «buono», «sicuro» o simili: la
decisione resta del pilota.

## Cosa c'è già

- `GET /winds?lat=…&lon=…` (TASK-479 H1, `API.md` «Winds»): 850, 700, 600
  e 500 hPa, ora per ora dall'ora in corso, `speed_ms` e `from_deg` (da dove
  viene), `source`, `run`, `attribution`; `null` sotto il suolo; 503 senza
  corsa fresca. ICON-D2 (~2 km, 48 h, ogni ora) sulle Alpi, ECMWF 0,25°
  (120 h, ogni 3 h) fuori. **Resta invariato.**
- `apps/mobile/src/api/winds.ts` (`fetchWinds`) e `air/WindCard.tsx` (la
  scheda «Wind aloft» di «Pronto al decollo»: 6 ore × 4 livelli, km/h o
  mph, freccia girata da dove viene, «{source} · run of {time}»).
- `apps/mobile/src/takeoffs/TakeoffSheet.tsx` (TASK-493 C): nome, quota,
  «Faces …», atterraggi vicini, storico. Il sito ha `lat`, `lon`, `ele_m`.
- Privacy: **nessuna riga nuova** (d'accordo il Coordinatore, 2026-12-12).
  La chiamata è la stessa `GET /winds` di TASK-479 H (`fetchWinds`, stessa
  intestazione, nessun token, nessun dato in più); al server va il punto
  del **decollo di OpenStreetMap**, uguale per tutti, non la posizione del
  telefono. L'informativa di oggi (Privacy, «Posizione», #1636, online)
  copre già il vento e da dove viene: «Our server downloads the wind from
  DWD and ECMWF for whole areas, never with your location.» (it: «Il vento
  lo scarica il nostro server da DWD ed ECMWF per zone intere, mai con la
  tua posizione.»). La frase prima («It goes rounded to about 1 km to find
  … the wind aloft for a flight …») riguarda la posizione del telefono, che
  qui non parte.

## Il piano

Una parte sola di codice, **A**, solo app (nessun server, nessuna
migrazione, nessun nativo).

1. File nuovo `takeoffs/TakeoffWind.tsx`: chiede `GET /winds` per il punto
   del decollo quando la scheda si apre; la risposta resta **in memoria**,
   non in `winds.json` (quello è il vento del volo, al posto del telefono:
   guardare un decollo da casa non deve sostituirlo). Deciso dall'agente.
2. Le righe: le ore scelte dall'utente (domanda 2); le colonne dei 4
   livelli come in «Pronto al decollo» (`hPa` e «≈ m»); in ogni cella la
   freccia girata da dove viene il vento e la velocità nell'unità scelta
   (domanda 1); un livello sotto il suolo «–».
3. Sotto: «{source} · run of {time}» (testo che c'è già) e la riga di
   avviso se l'utente ne approva il testo (domanda 3).
4. Senza rete o col 503: «Not available» (c'è già) e «Try again»; nessun
   vento vecchio tenuto: la scheda si apre in rete e mostra sempre la corsa
   del momento. Deciso dall'agente.
   **Una richiesta per decollo aperto** (Coordinatore): la risposta si
   tiene in memoria per decollo e ora, e riaprire lo stesso decollo nella
   stessa ora non chiede di nuovo; niente richieste a raffica.
5. Solo sui decolli, non sugli atterraggi; dietro l'interruttore nuovo
   `TAKEOFF_WIND_ON = false` in `takeoffs/takeoffWindSwitch.ts`. L'accensione
   è una PR a sé col sì dell'utente, poi l'OTA dal Coordinatore.
6. Test deterministici (`docs/TESTING.md`): `TakeoffWind.test.tsx` con un
   fetch finto (righe, frecce, unità, ore scelte, 503, livello sotto il
   suolo, nessuna parola di giudizio); `TakeoffSheet.test.tsx`
   (interruttore spento: niente vento; acceso: c'è sui decolli, non sugli
   atterraggi). In locale solo i test toccati, `tsc` e le guardie dei testi;
   la suite intera in CI.

## File toccati

Parte 0 (`docs/TASK-609-part-0`): `docs/tasks/TASK-609.md` (nuovo),
`docs/STATUS.md` (la voce di 609), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione B di ADR-0400 e la sua riga).

Parte A (lista da mandare al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/takeoffs/TakeoffWind.tsx`,
  `apps/mobile/src/takeoffs/TakeoffWind.test.tsx`,
  `apps/mobile/src/takeoffs/takeoffWindSwitch.ts`;
- modificati: `apps/mobile/src/takeoffs/TakeoffSheet.tsx`,
  `apps/mobile/src/takeoffs/TakeoffSheet.test.tsx`,
  `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco
  «TASK-609» in fondo alle tabelle, a turno);
- solo letti e importati, **non modificati**: `air/WindCard.tsx`
  (`windSpeedText`, `LEVEL_HEIGHT_M`, `MODEL_RUN`, `NO_WIND`),
  `air/flightUnits.ts`, `api/winds.ts`.

## Testi (da approvare dall'utente, cinque colonne)

| # | Dove | en | it | de | fr | es |
|---|---|---|---|---|---|---|
| 1 | Titolo | Forecast wind aloft | Vento in quota previsto | Höhenwind-Vorhersage | Vent en altitude prévu | Viento en altura previsto |
| 2 | Giorno | Today | Oggi | Heute | Aujourd'hui | Hoy |
| 3 | Giorno | Tomorrow | Domani | Morgen | Demain | Mañana |
| 4 | Riga di avviso (solo se approvata) | A model's forecast, not a measurement: the decision to fly is yours. | Una previsione di un modello, non una misura: la decisione di volare è tua. | Eine Modellvorhersage, keine Messung: Ob du fliegst, entscheidest du. | Une prévision de modèle, pas une mesure : la décision de voler t'appartient. | Una previsión de un modelo, no una medición: la decisión de volar es tuya. |

«Today» e «Tomorrow» ci sono già nelle tabelle. Già tradotti e riusati:
«{source} · run of {time}», «Not available», «Try again», km/h e mph.

## Domande di prodotto all'utente (una per volta)

1. **Unità**: proposta km/h (mph per chi usa le miglia), come in «Pronto al
   decollo»; in alternativa i nodi.
2. **Quali ore**: proposta «Today» e «Tomorrow», ogni 3 ore dalle 9 alle 18
   (oggi solo le ore che restano; dopo le 18 solo domani).
3. **Riga di avviso**: proposta il testo 4 della tabella, sotto la fonte.
4. **Testi**: la tabella sopra, nelle cinque lingue.

## Risposte dell'utente

1. **Unità** (2026-12-12): «Sì, km/h» — km/h, mph per chi usa le miglia,
   come in «Pronto al decollo».
2. **Ore** (2026-12-12): «Sì, così» — «Today» e «Tomorrow», ogni 3 ore
   dalle 9 alle 18 (9, 12, 15, 18), oggi solo le ore che restano, dopo le
   18 solo domani.
3. **Riga di avviso** (2026-12-16): «Sì, approvo» — il testo 4 della
   tabella, nelle cinque lingue, sotto la fonte e la corsa del modello.
4. **Testi** (2026-12-16): «Sì, approvo» — il titolo 1 nelle cinque
   lingue; «Today» e «Tomorrow» sono quelli che l'app ha già.

5. **Francese col «tu»** (2026-12-16): «Sì, approvo» — la riga di avviso
   in francese passa da «vous appartient» a «t'appartient», perché l'app
   dà del «tu» ovunque dal 2026-12-07 (TASK-590 B1, `frenchRegister.test.ts`).

Parte 0 chiusa il 2026-12-16. Prossimo: A (`feat/TASK-609-a-takeoff-wind`).

## Stato della parte A

- **A** (2026-12-16): PR #2315 (`feat/TASK-609-a-takeoff-wind`, «pronta»
  `4d0182be`, armata dal Coordinatore fork 7): i 9 file della lista,
  `TAKEOFF_WIND_ON = false`. Le ore di ECMWF (ogni 3 ore, in UTC) cadono
  alle 10, 13, 16, 19 in Italia: ogni ora scelta prende la riga del modello
  più vicina (entro 90 minuti) e ne mostra l'ora vera (deciso dall'agente).
- **Foto** (2026-12-17): chiaro e scuro dal simulatore con un server finto
  («TEST DATA»), in `out/TASK-609/` sul Mac; viste dall'utente.
- **Accensione** (2026-12-17): «Sì, accendilo» dell'utente; PR #2337
  (`TAKEOFF_WIND_ON = true`, «pronta» `1db59478`, armata dal Coordinatore).
- **Resta**: l'OTA (il Coordinatore chiede il sì all'utente); la prova sul
  telefono; la chiusura (COMPLETATI).

## Criteri di accettazione

- [ ] Sulla scheda di un decollo, con l'interruttore acceso, il vento
      previsto per il punto del decollo: ore, 4 livelli, freccia e
      velocità, fonte e corsa del modello.
- [ ] Nessun testo giudica le condizioni («flyable», «good», «safe»…):
      controllato da un test.
- [ ] Senza rete o col 503 «Not available» e «Try again», nessun errore.
- [ ] `winds.json` (il vento del volo) non cambia guardando un decollo.
- [ ] Interruttore spento in `main`; testi nelle cinque lingue approvati
      dall'utente; `GET /winds` invariato.

## Fuori scope

- Giudizi sulle condizioni, confronto vento/orientamento, colori di
  «buono/cattivo».
- Il vento sulla mappa dei decolli (frecce su ogni sito), le raffiche, la
  termica, il vento a 10 m.
- Modifiche al server o a `GET /winds`.

## Esito (2026-12-22)

Prova dell'utente sull'iPhone, in modalità parapendio: la scheda di un
decollo mostra «Forecast wind aloft» per oggi e domani alle 9, 12, 15 e 18
in km/h, con la riga di avviso. Risposta: «Sì, si vede». I numeri non sono
stati confrontati con un'altra previsione. Nessun lavoro rimasto.
