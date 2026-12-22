# TASK-578 — I concorsi fuori dall'app

**Stato**: Done (richiuso il 2026-12-22: concorso chiuso sul server, bozza dell'evento eliminata, store guardati; vedi in fondo) · prima: Done · app in `main` il 2026-12-07 (#2180, `63d3b8cb`) · restano l'OTA e la chiusura del vecchio concorso sul server (Coordinatore, col sì dell'utente), la prova sul telefono e i testi della privacy (sotto, «Che cosa resta»)
**Fase**: 5 · **Branch**: `feat/TASK-578-contests-off` (codice), `docs/TASK-578-part-0` (documenti)
**Dipende da**: TASK-299 (il primo concorso), TASK-343 (le sfide del mese)
**ADR**: ADR-0453 (rovescia, per l'app, ADR-0260 e ADR-0296)

## Obiettivo

Chi usa MuW non vede più i concorsi né le sfide del mese e non ha modo di
entrarci: né dal Feed, né da «Challenges», né da un post, né da una
notifica, né da un profilo.

## Contesto

L'utente, il 2026-12-05, nella sessione «Aggiornamento Apple Store», mentre
la 1.2.2 (build 19) andava alla revisione di Apple: «nessuno i contest li
togliamo ora anzi toglili». Nel questionario dell'età di App Store Connect
la voce «Contests» è su «None»: invece di dichiarare i concorsi, si tolgono
dall'app, e quella risposta diventa vera. È una scelta di prodotto già
presa. Il runtime iOS resta `8abaeb92`: la modifica è solo JavaScript e
arriva con un OTA.

## Dove vivevano i concorsi (parte 0)

**App** — tutto passa da `apps/mobile/src/contest/` (26 file, ~3800 righe):

| Che cosa vedeva l'utente | Dove |
|---|---|
| La scheda del concorso in cima al Feed, il post vincitore per 7 giorni | `FeedScreen.tsx` → `FeedContest`, `ContestCard`, `WinnerCard` |
| Il regolamento ufficiale | `ContestRules` (dalla scheda e dalla pagina) |
| La riga «Monthly challenge» in «Play → Challenges» | `ChallengesTab.tsx`, `MonthChallengeRow.tsx` |
| La pagina della sfida: galleria, primi tre, sfide passate | `ProfileLayer.tsx` → `ContestPageHost`, `ContestGallery`, `PastContests` |
| L'interruttore «Enter “tema”» nel modulo di un disegno e su un post | `PublicParts.tsx` → `EnterSwitch`; `DrawingCard.tsx` → `EnterOnPost` |
| La fascia «Winner» sul disegno che ha vinto | `DrawingCard.tsx` → `WinnerBadge band` |
| Il badge «Winner» sotto il nome di un profilo | `BadgeRow.tsx` ← `ProfileHeader` (`contest_wins`) |
| Le notifiche `contest_open`, `contest_last_days`, `contest_results`, `contest_won`: il tocco apre la pagina; la riga nella campanella | `notificationTap.ts`, `openTarget.ts`, `BellOverlay.tsx` |
| Due avvisi che nominano i concorsi | `RunEnd.tsx` (attività importate), `GymByHand.tsx` (allenamenti a mano) |

Non c'era un interruttore. Tutte le schermate leggono il concorso da un
punto solo, `contestKept.ts` (`keptContest`, `refreshContest`), e la pagina
si apre da `contestDoor.ts` (`openContestPage`).

**Server** (`services/api/shaperoute_api/`):

- endpoint: `GET /contests/current`, `GET /contests`,
  `GET /contests/{id}/entries`, `PUT` e `DELETE
  /contests/{id}/entries/{drawing_id}` (`contests.py`,
  `contest_entries.py`, montati da `app.py`);
- campo `contest_wins` nel corpo dell'utente e del profilo pubblico;
- tabelle `contests` (0030, con `theme` e `reminded_at` della 0039) e
  `contest_entries` (0039, indice della 0112); la copia dei dati (TASK-574)
  le legge;
- push: i quattro tipi sopra in `push.py`, salvati 90 giorni nella lista
  della campanella (0045);
- l'orologio `contest_clock.py`, avviato con l'API: manda
  `contest_last_days` se una sfida a tema è aperta;
- comandi a mano: `python -m shaperoute_api.contests open | standings |
  close`.

**Testi fuori dall'app**: l'informativa sulla privacy del sito
(`site/privacy/index.html`, `site/privacy/it/index.html`) e la sua copia
nell'app (`about/content/en.ts`, `it.ts`) nominano il concorso in una frase
sola, quella della campanella. `apps/mobile/store.config.json` (scheda dello
store) non li nomina. Nessuna pagina del sito è dedicata ai concorsi.

## Che cosa manda ancora il server, e chi non ha l'OTA

**Push e campanella.** Il server manda una notifica dei concorsi solo in
tre momenti, e tutti nascono da un concorso aperto a mano:

| Tipo | Quando | A chi |
|---|---|---|
| `contest_open` | al comando `contests open` di una sfida a tema | a tutti quelli che possono riceverla |
| `contest_last_days` | da solo (`contest_clock`), negli ultimi giorni di una sfida a tema aperta, una volta | a chi ha pubblicato per tutti e non ha iscritto nulla |
| `contest_results`, `contest_won` | al comando `contests close` | a chi ha partecipato; al vincitore |

Nessuna email: i concorsi non ne mandano. Senza un concorso aperto non
parte nulla. Ogni push lascia una riga nella campanella per 90 giorni.

**Chi ha l'app senza questo OTA** (la 1.2.1 e la 1.2.2 con un OTA
precedente, o una versione più vecchia) vede tutto come prima: l'app
chiede `GET /contests/current` a ogni apertura del Feed e mostra la scheda
se il server ha un concorso aperto, o chiuso da meno di 7 giorni; in
«Play → Challenges» la riga delle sfide passate; «Winner» sui profili; le
righe nella campanella. Per questo gli endpoint restano e la sola cosa che
toglie i concorsi anche a loro è **non aprirne più**.

**C'è un concorso aperto oggi?** Sì, ma vuoto. Letto dal Coordinatore sul
server il 2026-12-07 (sola lettura): la tabella ha un solo concorso, id
`352727ce-8d13-4d9b-a166-cff714aa85bd`, dal 2026-11-16 08:00Z al
2026-11-29 22:00Z, **`closed_at` vuoto**, senza tema, **0 iscritti**
(`contest_entries`). È scaduto da una settimana e nessuno l'ha chiuso: per
`GET /contests/current` è ancora «aperto», quindi le app senza l'OTA
mostrano ancora la sua scheda in cima al Feed. Senza tema l'orologio non
manda `contest_last_days`.

## Cosa è stato fatto (app)

Un interruttore nuovo, `contest/contestsOn.ts`: `CONTESTS_ON = false`.
Spento:

1. `contestKept.ts` non legge il concorso tenuto sul telefono e non chiede
   nulla all'API: spariscono scheda del Feed, post vincitore, riga di
   «Challenges», interruttore «Enter …», fascia «Winner» sul disegno;
2. `contestDoor.ts`: `openContestPage` non apre nulla (il tocco su una
   notifica di un concorso);
3. `WinnerBadge.tsx` non disegna nulla e `BadgeRow.tsx` non conta «Winner»:
   un profilo che ha vinto mostra solo gli altri badge;
4. `BellOverlay.tsx` lascia fuori le righe `contest_*`
   (`contest/contestLines.ts`): il server le tiene 90 giorni;
5. i due avvisi perdono la parola «contests» nelle cinque lingue:
   «Imported activities don't count for Play.» e «Workouts written by hand
   don't count for Play, levels or the leaderboard.» (le traduzioni sono
   quelle di prima senza «concorsi»).

Il codice dei concorsi resta com'è: rimetterli è `CONTESTS_ON = true`.
Scelta tecnica dell'agente su delega (ADR-0453): toglierlo
voleva dire toccare `FeedScreen`, `ProfileLayer`, `DrawingCard`,
`PublicParts`, `drawingsDoor`, `ChallengesTab` e spostare `SwitchRow` (usato
da sette file che coi concorsi non c'entrano) mentre altri task li hanno in
mano; l'interruttore tocca solo la cartella `contest/` e cinque righe fuori.

Test: `contest/contestsOff.test.tsx` e
`screens/FeedScreenContestsOff.test.tsx` provano lo stato spento con
l'interruttore vero (riacceso, falliscono tutti e 9); i 14 file di test che
dicono che cosa mostra un concorso lo riaccendono con `jest.mock`. In
locale, dopo l'unione di `main` (`934b4764`): 40 file di test, 358 test
verdi; `prettier` ed `eslint` puliti sui file toccati.

## Criteri di accettazione

- [x] Con un concorso aperto o chiuso sull'API e uno tenuto sul telefono,
      il Feed non mostra scheda né vincitore e non chiama `/contests…`.
- [x] `keptContest()` è `null` e `refreshContest` non fa richieste.
- [x] `openContestPage` non apre la pagina.
- [x] «Winner» non è su nessun profilo né disegno.
- [x] La campanella non ha righe `contest_*`.
- [x] Nessun testo dell'app in uso nomina i concorsi di MuW (resta
      «competitions and online contests» dell'IGC non firmato: sono le gare
      di volo di altri, non i concorsi di MuW).
- [x] `tsc` e i test dei file toccati verdi in locale; suite intera in CI.
- [x] Nessun file del server, nessuna migrazione, nessuna dipendenza,
      impronta nativa invariata (solo `src/`).

## File toccati

```
apps/mobile/src/contest/contestsOn.ts                  (nuovo)
apps/mobile/src/contest/contestLines.ts                (nuovo)
apps/mobile/src/contest/contestsOff.test.tsx           (nuovo)
apps/mobile/src/screens/FeedScreenContestsOff.test.tsx (nuovo)
apps/mobile/src/contest/contestKept.ts
apps/mobile/src/contest/contestDoor.ts
apps/mobile/src/contest/WinnerBadge.tsx
apps/mobile/src/profile/BadgeRow.tsx
apps/mobile/src/bell/BellOverlay.tsx
apps/mobile/src/activities/RunEnd.tsx                  (una riga di testo)
apps/mobile/src/gym/GymByHand.tsx                      (una riga di testo)
apps/mobile/src/i18n/de.ts, es.ts, fr.ts, it.ts        (due voci ciascuno)
apps/mobile/src/imports/AddPastActivity.test.tsx       (il testo)
apps/mobile/src/gym/GymByHand.test.tsx                 (il testo)
# solo la riga `jest.mock(".../contestsOn", …)`:
apps/mobile/src/contest/EnterOnPost.test.tsx
apps/mobile/src/contest/WinnerBadge.test.tsx
apps/mobile/src/contest/contestKept.test.ts
apps/mobile/src/contest/themedContest.test.tsx
apps/mobile/src/contest/useContest.test.tsx
apps/mobile/src/game/ChallengesTab.test.tsx
apps/mobile/src/profile/BadgeRow.test.tsx
apps/mobile/src/profile/ProfileHeader.test.tsx
apps/mobile/src/screens/FeedScreenContest.test.tsx
apps/mobile/src/screens/ProfileLayerContest.test.tsx
apps/mobile/src/social/DrawingCard.test.tsx
apps/mobile/src/social/DrawingCardContest.test.tsx
apps/mobile/src/social/PublicParts.test.tsx
apps/mobile/src/social/PublicRow.test.tsx
```

Sul ramo dei documenti, senza PR (lotto del giorno del Coordinatore):
`docs/tasks/TASK-578.md`, `docs/CONCORSI.md` (l'avviso in testa),
`docs/DECISIONS.md` (ADR-0453), `docs/STATUS.md`, `docs/INDEX.md`.

## Che cosa resta

Ogni passo qui sotto vuole il sì dell'utente; nessuno è fatto.

**OTA** (Coordinatore): finché non esce, la 1.2.1 e la 1.2.2 mostrano i
concorsi come prima. Dopo l'OTA, la prova sul telefono: Feed, «Play →
Challenges», il modulo di un disegno «Everyone», un profilo che ha vinto,
la campanella.

**Server** — nulla è stato toccato, e nulla va tolto finché girano
versioni dell'app con un OTA precedente, che chiamano ancora
`/contests/current` a ogni apertura del Feed:

1. *Fatto il 2026-12-07 (Coordinatore, sola lettura)*: un concorso solo,
   `352727ce…`, scaduto il 2026-11-29, mai chiuso, senza tema, 0 iscritti
   (sopra, «C'è un concorso aperto oggi?»).
2. *Scelta dell'utente, passo del Coordinatore*: chiuderlo o lasciarlo
   così. Letto sul server il 2026-12-07: `python -m
   shaperoute_api.contests standings` risponde «nobody took part yet»,
   quindi **oggi `close` non ha un vincitore**: nessuna push
   `contest_won`, nessun «Winner», nessun post in cima al Feed; e senza
   tema non parte nemmeno `contest_results`. **Chiuderlo**: la scheda del
   concorso finito sparisce dalle app non aggiornate 7 giorni dopo.
   **Lasciarlo aperto**: nessuna push, ma quelle app continuano a
   mostrarla finché non si aggiornano. Prima di chiudere, rileggere
   `standings` (o `close --dry-run`): senza tema il vincitore viene dai
   post pubblicati per tutti nel periodo, non dagli iscritti.
3. *Da ora*: non lanciare più `python -m shaperoute_api.contests open`.
   È il solo modo in cui un concorso nasce; senza, il server non manda
   nessuna push dei concorsi.
4. *Più avanti, in un task suo*: spegnere `contest_clock`, togliere gli
   endpoint e i quattro tipi di push. Solo quando le versioni con un OTA
   precedente non sono più in uso; `contest_wins` resta nel contratto
   (l'app pubblicata lo legge).
5. *Mai senza una decisione a parte*: cancellare le tabelle `contests` e
   `contest_entries` o i loro dati (chi ha vinto, chi ha partecipato). Non
   si annulla.

**Testi** — proposte, da approvare e pubblicare a parte:

1. Informativa sulla privacy, sito (EN e IT) e copia nell'app
   (`about/content/en.ts`, `it.ts`), frase della campanella:
   «…on which post, challenge, contest or group run…» → «…on which post,
   challenge or group run…»; «…su quale post, sfida, concorso o corsa di
   gruppo…» → «…su quale post, sfida o corsa di gruppo…». Non è urgente:
   il server tiene ancora per 90 giorni le righe dei concorsi passati,
   quindi la frase di oggi resta vera fino ad allora.
2. Scheda dello store: `store.config.json` non nomina i concorsi. Da
   guardare a mano in App Store Connect che non ci sia un In-App Event dei
   concorsi ancora attivo o in bozza («Animals», 16–29 novembre) e, su
   Google Play, il questionario dei contenuti.
3. `docs/STATUS.md`, «In una riga»: dice ancora «concorsi e sfide del
   mese» (riga del Coordinatore).

**Codice** — in un task suo, quando i file sono liberi: togliere davvero
il codice dei concorsi (`contest/`, i punti d'ingresso elencati sopra, le
~70 voci di testo nelle quattro lingue) e spostare `SwitchRow` fuori da
`contest/EnterSwitch.tsx`.

## Fuori scope

- Il server, in ogni sua parte.
- L'informativa sulla privacy e il sito.
- Il gioco delle forme («Play», le sfide di squadra e personali di
  TASK-296): non sono concorsi e restano.

## Esito

Chiuso il 2026-12-07. In `main` (#2180, `63d3b8cb`) l'app non mostra più
concorsi né sfide del mese in nessun punto e non li chiede all'API:
`CONTESTS_ON = false`, 31 file tutti in `apps/mobile/src`, nessun file del
server, CI verde. Il codice dei concorsi resta, spento (ADR-0453).

Emerso: sul server c'è ancora il concorso del 16–29 novembre, mai chiuso,
senza iscritti e senza nessuno in classifica; le app senza l'OTA ne
mostrano ancora la scheda. Il lavoro si è fermato dal 5 al 7 dicembre per
il disco T9 scollegato; nulla è andato perso.

Rimandato, tutto in «Che cosa resta»: l'OTA di produzione e la chiusura di
quel concorso (Coordinatore, ognuno col sì dell'utente; l'OTA dopo il passo
46 del server); la prova sul telefono dopo l'OTA; la frase della campanella
nell'informativa sulla privacy (proposta, non pubblicata); la cancellazione
vera del codice e degli endpoint, in task a parte.

## Riaperto il 2026-12-22

Riaperto su scelta dell'utente («riapri le task chiuse ma non finite»). Lavoro rimasto, da «Che cosa resta»: (1) il concorso `352727ce…` scaduto il 2026-11-29 e mai chiuso: scelta dell'utente fra chiuderlo e lasciarlo, poi passo del Coordinatore (rileggere `standings` prima); (2) la frase della campanella nell'informativa (sito EN/IT e copia nell'app) senza «contest»/«concorso», testi da approvare; (3) lo sguardo in App Store Connect e Play sugli eventi dei concorsi. Prima di partire: il Coordinatore conferma cosa è già stato fatto dopo il 2026-12-07.

**Scelta dell'utente (2026-12-22)**: il concorso di novembre `352727ce…`
si **chiude** («Sì, chiudilo»). Passo del Coordinatore, col sì dell'utente
nella sua sessione: prima `standings` o `close --dry-run` (al 2026-12-07
nessun vincitore, nessuna push), poi `close`. Restano dopo: la frase della
privacy senza «contest»/«concorso» e lo sguardo agli eventi negli store.

**Verificato il 2026-12-22 nel repository**: `apps/mobile/src/about/content/*.ts`
e `site/` non nominano più concorsi in nessuna lingua: la frase della
privacy è già a posto. Restano solo il passo `close` sul server e lo sguardo
dell'utente agli eventi in App Store Connect («Animals») e al questionario
di Google Play.

**Concorso chiuso sul server (2026-12-22)** — riferito dal Coordinatore,
col «Sì, chiudilo» dell'utente dato nella sua sessione: `close --dry-run`
(«would close 352727ce-8d13-4d9b-a166-cff714aa85bd without a winner»), poi
`close` («closed 352727ce-… without a winner», exit 0); dopo, `standings`
risponde «no contest is open». Nessun vincitore, nessuna notifica. Di
questo task resta solo lo sguardo dell'utente agli store (evento «Animals»
in App Store Connect, questionario dei contenuti su Google Play).

**App Store Connect guardato il 2026-12-22** (sola lettura, dopo l'accesso
dell'utente): in «In-App Events» c'è una sola voce, in **Drafts**:
«GPS Art Contest: Animals» (Competition, 16–30 novembre), mai pubblicata;
nessun evento approvato o in corso. È una bozza con le date passate: non
si vede sullo store. Toglierla è una scelta dell'utente. Resta da guardare
il questionario dei contenuti di Google Play.

**Bozza dell'evento eliminata (2026-12-22)** — col sì dell'utente («Sì,
eliminala»): «GPS Art Contest: Animals» tolta da App Store Connect; la
pagina «In-App Events» riletta dopo è vuota (solo «Create In-App Event»).
Di questo task resta solo il questionario dei contenuti di Google Play.

**Google Play guardato e task richiuso (2026-12-22)** — sola lettura nella
Play Console: il questionario dei contenuti in vigore è del 16 dicembre
2026 (dopo lo spegnimento dei concorsi) e dichiara solo condivisione di
contenuti degli utenti, chat moderata, contenuto online e posizione
condivisa; niente concorsi, premi o gioco d'azzardo. Classificazione «Per
tutti» / PEGI 3. Nessuna risposta da cambiare. **Nessun lavoro rimasto.**
Resta valido per il futuro quanto scritto in «Che cosa resta», punti 3–5
(non lanciare più `contests open`; endpoint e tabelle in un task a parte).
