# TASK-602 — La forma di gruppo: un gruppo disegna insieme una forma grande, un pezzo a testa

**Stato**: In corso (parte 0 chiusa il 2026-12-08; A in main 69edb6bc, #2230; B in PR #2244) · **ADR**: ADR-0468
**Fase**: 5 · **Branch della parte 0**: `docs/TASK-602-part-0` (senza PR) ·
**Documenti della A**: `docs/TASK-602-a` (senza PR, contiene anche la parte 0)
**Numeri**: dal Coordinatore (fork 6) il 2026-12-08, dopo il «Sì, tutti e
5» dell'utente ai suggerimenti medi dell'analisi di mercato (§4b punto 10).
**Migrazione della parte A**: **`0116`**, riservata da fork 6 il
2026-12-08 (`0113` = 592, `0114` = 596 A, `0115` = 597 A). Le migrazioni si
uniscono in ordine di numero: se A è pronta prima delle altre, si scrive a
fork 6 prima del push per scambiare.

## Obiettivo

Un **gruppo** (TASK-495) disegna insieme **una forma grande** sulla mappa:
il percorso vero della forma è tagliato in **pezzi**, ogni membro ne corre
(o pedala) uno, e la forma **si colora sulla mappa** a mano a mano che i
pezzi sono fatti. Quando l'ultimo pezzo è fatto, la forma è del gruppo.

È **cooperativa, non un concorso**: niente classifica, niente vincitori,
niente tempi messi a confronto. I concorsi sono stati tolti con TASK-578
(ADR-0453) e non tornano da qui.

**Il principio resta**: l'AI interpreta la richiesta, il Route Engine
decide il percorso. Qui non c'è AI: la forma è un percorso già fatto dal
motore (Draw, un Preferito), i pezzi sono un taglio geometrico puro del
percorso, il controllo «pezzo fatto» è il punteggio della traccia che il
motore ha già (`track_score.py`).

## Contesto da leggere

- `out/analisi-mercato-2026-12-07/ANALISI.md` §4b punto 10 (nella copia
  principale, fuori da git).
- `docs/GIOCO.md` §6 (squadre, sfide e pezzi del Gioca) e ADR-0255.
- `docs/GRUPPI.md` §2–§6, §11 (gruppi, ruoli, uscite, privacy) e ADR-0402
  con le precisazioni A, C, E (in `DECISIONS.md`, con grep).
- `docs/EVENTI.md` §3, §12 (le corse di gruppo con percorso: come tengono
  la linea).
- `docs/ROUTE_ENGINE.md` §5 (il punteggio della traccia, ADR-0090).

## Chi tiene i file oggi (controllato il 2026-12-08)

- **TASK-495 (Gruppi) è Done** dal 2026-12-02: 0, A–D, E1, E2 e le privacy
  in `main` (`archive/COMPLETATI.md`, riga 136). Nessuna PR aperta di
  TASK-495. La chat di gruppo (E) è in `main`; restano solo OTA e prove sul
  telefono. Il brief diceva «495 E ancora aperta»: nel repository non lo è
  più, ma i file dei gruppi restano **condivisi** e si prendono a turno.
- **PR aperte** il 2026-12-08 che toccano file vicini:
  - `apps/mobile/src/i18n/{de,es,fr,it}.ts`: #2215 (584), #2213 (595),
    #2212 (552);
  - `packages/shared-types/src/index.ts`: #2212 (552), #2211 (592 A).
  - Nessuna PR aperta tocca `apps/mobile/src/groups/**`,
    `apps/mobile/src/groupRuns/**`, `apps/mobile/src/game/**`,
    `services/api/shaperoute_api/push.py`, `groups.py`, `group_runs.py`,
    `game_*.py` o `activities.py`.
- **Vicini**: TASK-597 (check-in di sicurezza, migrazione 0115) e TASK-592
  (mappa Live, 0113) possono toccare `push.py`, `App.tsx` e `i18n` a turno;
  TASK-596 (galleria, 0114) tocca il Feed.
- **File occupati che questa task non modifica oggi**: tutti quelli sopra.
  La parte 0 tocca solo questo file e `DECISIONS.md` (righe nuove).

## Cosa c'è oggi (letto dal codice il 2026-12-08)

- **Il Gioca ha già squadre e pezzi** (TASK-296 C, ADR-0255, `GIOCO.md`
  §6): una **squadra** (codice di 6 caratteri, fino a 20 iscritti,
  `game_teams.py`) crea una **sfida** su una forma del catalogo tagliata in
  **N pezzi uguali** (2–20, `game_rules.pieces_of`); un iscritto tocca un
  pezzo libero («Take this piece»), lo tiene uno alla volta, lo riempie coi
  **metri** delle sue corse ovunque le faccia (`game_challenges.fill`,
  chiamato da `game.after_run_saved` dentro il salvataggio in
  `activities.py`); scadenza 1–30 giorni (7 di default), 3 ore di grazia;
  «Complete! Your team drew it together.»; push `piece_done`,
  `challenge_done`, `challenge_ending`. I compagni vedono nome, foto, pezzi
  e metri, **mai tracce, orari o luoghi**. Nell'app: `game/TeamView.tsx`,
  `NewChallenge.tsx`, `ChallengeView.tsx`, `pieceSegments.ts` (il taglio
  uguale a quello del server).
- **La differenza** con la forma di gruppo: nel Gioca la forma è un
  **disegno astratto** e i pezzi si riempiono di metri corsi dove capita;
  qui la forma è un **percorso vero** in un posto vero, e ogni pezzo si
  corre **lungo il suo tratto di strada**. Si riusano l'idea, le regole dei
  pezzi (uno alla volta, «Leave», scadenza, grazia), i testi già tradotti
  dove calzano e il taglio a lunghezze uguali; non le tabelle (le squadre
  non sono i gruppi).
- **Le uscite di gruppo** (TASK-495 C, ADR-0402 C, `GRUPPI.md` §6) sono le
  corse di gruppo di TASK-309 con `group_id`: tengono il percorso come un
  Preferito (`group_runs.line`, `distance_m`, `route_m`, `similarity`,
  `walks`, `shape`/`word`), le crea ogni membro, admin e co-admin
  annullano; visibilità `group` o `everyone`. La forma di gruppo nasce
  allo stesso modo: **da un percorso già fatto** (Draw o un Preferito).
- **Il motore giudica già una traccia contro un percorso**:
  `route_engine.track_score.score_track(track, route, similarity, walks)`
  dà `covered` (la parte del percorso corsa, entro 40 m) e `on_route`;
  l'API lo usa senza grafo stradale (`track_scores.py`). Il motore **non
  cambia**.
- **Limiti di distanza del motore**: corsa 1–50 km, bici 10–30 km (le
  altre attività nei loro file). Una forma di gruppo per 6 persone a 5 km
  ciascuna (30 km) entra.

## Il disegno (scelte tecniche dell'agente, su delega dell'utente)

1. **Un modulo nuovo, tabelle nuove.** `group_shapes.py` (API) con due
   tabelle: `group_shapes` (il gruppo, chi l'ha creata, lo sport, la linea
   e i campi del Preferito come `group_runs`, N pezzi, `starts_at`,
   `ends_at`, `cancelled_at`, `done_at`) e `group_shape_pieces` (forma,
   numero, chi lo tiene e da quando, chi l'ha fatto, con quale corsa,
   `covered`, quando). Nessuna colonna nuova in `groups`, `group_runs` o
   `runs`.
2. **I pezzi sono un taglio puro del percorso vero**, a lunghezze uguali
   lungo la linea, misurate **in metri sul piano proiettato** (non in
   gradi), come `pieces_of` ma sulla linea geografica: modulo puro nuovo
   `group_shape_rules.py`, con test deterministici; lo stesso taglio in
   `apps/mobile/src/groupShapes/shapePieces.ts`, controllato sulle stesse
   fixture. Il taglio non si salva: si ricava da linea e N.
3. **Ogni pezzo ha un inizio e una fine sulla strada**; si corre in un
   senso solo (quello della forma). Arrivare all'inizio è libero.
4. **«Pezzo fatto» lo decide il server**, dalla traccia salvata in `runs`
   giudicata con `score_track` contro il tratto del pezzo: fatto se
   `covered ≥ 0,8` (costante `PIECE_COVERED`, da tarare nella parte A su
   corse vere). La corsa deve essere di chi tiene il pezzo, registrata da
   MuW (`source = 'muw'`), dello sport della forma, iniziata dopo `held_at`
   e prima della scadenza (+ 3 h di grazia, come il Gioca).
5. **Il collegamento corsa → pezzo è esplicito**, non un aggancio nel
   salvataggio: «Start» dal pezzo apre la registrazione con il tratto come
   percorso; salvata la corsa, l'app chiama
   `POST /group-shapes/{id}/pieces/{n}/run {run_id}`; dal pezzo si può anche
   scegliere «Use a run I did» fra le proprie corse dopo `held_at`. Così
   `activities.py` (file caldo) **non cambia** e una corsa non riempie mai
   un pezzo per sbaglio.
6. **Una forma attiva per gruppo alla volta**; da 2 a 20 pezzi, mai più
   dei membri del gruppo al momento della creazione (scelta da confermare
   con la domanda 2).
7. **Le push** in `push.py`: `group_shape_new` (ai membri, con «Mute» del
   gruppo), `group_shape_piece_done` (ai membri che hanno un pezzo o hanno
   corso), `group_shape_done` (a tutti i membri), `group_shape_ending` un
   giorno prima, da un orologio come `ChallengeClock`.
8. **Un interruttore** `GROUP_SHAPES_ON` (server, 404 finché spento) e uno
   nell'app: niente si vede prima della frase dell'informativa online.
9. **Chi esce dal gruppo** lascia il pezzo tenuto (torna libero); i pezzi
   già fatti restano fatti, col nome tolto se cancella l'account. Forma
   cancellata col gruppo (`ON DELETE CASCADE`). Blocchi: valgono quelli del
   gruppo (ADR-0402), nessuna regola nuova.

## Le parti

Una PR per parte; prima del codice di ogni parte, la lista dei file al
Coordinatore; per ogni PR «#NNNN pronta <sha>» al Coordinatore, che mergia.
**Nessun codice prima delle risposte dell'utente e del via di fork 6.**

- **0 — Documenti** (questo branch, senza PR): questo file, ADR-0468.
- **A — API e migrazione**: `0116_group_shapes.sql`, `group_shapes.py`,
  `group_shape_rules.py` (puro), le push, i tipi in `shared-types`, i test;
  `API.md` «Group shapes», `DATABASE.md` in una PR di soli documenti.
  Senza interruttore sul server (ADR-0468 precisazione A): rotte vive,
  usate dall'app solo dalla parte B.
- **B — App: creare e tenere un pezzo**: «New group shape» nella pagina del
  gruppo (da Draw o da un Preferito), la pagina della forma con la mappa e
  i pezzi, «Take this piece», «Leave», «Start» con il tratto come
  percorso, il collegamento della corsa, `i18n`.
- **C — La forma finita**: la carta nella pagina del gruppo, il post della
  forma finita (domanda 5), le push che aprono la forma.
- **Privacy**: la frase dell'informativa nelle cinque lingue
  (`about/content/*`, `site/privacy`), approvata dall'utente, online
  **prima** dell'OTA che accende la forma di gruppo.
- **Accensione**: l'interruttore dell'app, col sì dell'utente (passo del
  server con la `0116` e OTA dal Coordinatore).

## Server, motore, migrazione

- **Server**: sì (parte A): un modulo, due tabelle, un orologio per
  «1 day left», quattro push. Un passo del server col sì dell'utente.
- **Motore**: **nessuna modifica**. L'API usa `score_track` e la geometria
  di `route_engine.geo` già importate; nessun `SAME_ROUTES_AS`, nessun
  `engine.zip` nuovo (se `schemas.py` non cambia; i corpi nuovi stanno in
  `group_shapes.py`).
- **Migrazione**: una, la `0116` (fork 6, 2026-12-08), dopo le 0113–0115.
- **Nativo**: nessuno. Solo JS: esce con un OTA.

## Privacy: chi vede la traccia di chi

Deciso dall'utente con la domanda 4 (2026-12-08); la frase
dell'informativa resta da approvare nella parte «Privacy»:

- La **forma** (la linea del percorso e dove sta) la vedono **solo i
  membri del gruppo**, come le uscite «Members only».
- Di ogni pezzo i membri vedono: il numero, se è libero, preso o fatto,
  **nome e foto** di chi lo tiene o l'ha fatto.
- **Nessuno vede la traccia vera di un altro**, né orari, passo o tempo:
  un pezzo fatto si colora con **il tratto pianificato**, non con la
  traccia. La corsa resta con la visibilità che ha nel suo account.
- I dati nuovi (la forma, chi tiene e chi ha fatto un pezzo, il legame
  con la corsa) si cancellano con l'account (nome tolto, pezzo che resta
  fatto senza nome) e col gruppo.
- **La frase dell'informativa**, approvata dall'utente il 2026-12-08
  («si»), in inglese e in italiano, con l'ultima parte corretta lo stesso
  giorno («Sì, A», ~18:09Z): la prima versione diceva «cancelliamo i tuoi
  pezzi», ma un pezzo fatto resta disegnato per il gruppo senza nome
  (parte A, `DELETE /me`); tedesco, francese e spagnolo nella
  parte «Privacy», online **prima** dell'OTA che accende la forma:

  > If you take part in a group shape, the group's members see its route
  > and which piece you hold or finished, with your name and photo. They
  > never see your recorded track, your times or your pace. If a member
  > shares the finished shape in the Feed, people outside the group see the
  > shape and how many members drew it, not your name. When you delete
  > your account, we remove your name and photo from your pieces: a piece
  > you drew stays drawn for the group, without your name. We delete the
  > whole shape when the group is deleted.

  > Se partecipi a una forma di gruppo, i membri del gruppo vedono il suo
  > percorso e quale pezzo tieni o hai fatto, con il tuo nome e la tua
  > foto. Non vedono mai la traccia registrata, i tuoi tempi o il tuo
  > passo. Se un membro pubblica nel Feed la forma finita, chi è fuori dal
  > gruppo vede la forma e quanti membri l'hanno disegnata, non il tuo
  > nome. Quando cancelli l'account togliamo il tuo nome e la tua foto dai
  > tuoi pezzi: un pezzo che hai disegnato resta disegnato per il gruppo,
  > senza il tuo nome. Cancelliamo tutta la forma quando il gruppo viene
  > cancellato.

## Le domande per l'utente (una alla volta, ognuna con la proposta)

1. **Chi avvia una forma di gruppo.** Proposta: **ogni membro**, come le
   uscite; admin e co-admin possono annullarla; una sola forma attiva per
   gruppo.
2. **Come si assegnano i pezzi.** Proposta: **ognuno sceglie** un pezzo
   libero sulla mappa («Take this piece»), uno alla volta, come nel Gioca;
   N lo sceglie chi crea, da 2 al numero dei membri (al più 20).
3. **La finestra di tempo.** Proposta: **da 1 a 30 giorni, 7 di default**,
   con 3 ore di grazia per le corse in coda; scaduta, la forma resta
   com'è, colorata a metà, senza «fallito».
4. **Cosa vedono i membri.** Proposta: la forma sulla mappa, i pezzi coi
   nomi e le foto, il tratto pianificato colorato quando è fatto; **mai la
   traccia vera, orari o passo** degli altri.
5. **Il post della forma finita.** Proposta: la carta «Done together» nella
   pagina del gruppo e una push a tutti; **chi ha corso un pezzo** può
   pubblicarla nel Feed con un tocco, visibile ai membri del gruppo (in un
   gruppo Public anche «Everyone»), con la forma colorata per persona e
   «Drawn by {count} members of {group}», senza nomi fuori dal gruppo.
6. **I testi** in en/it/de/fr/es: la lista nella parte B, approvata in un
   blocco (proposta pronta quando si arriva lì).

Le risposte si scrivono qui sotto, con la data.

### Risposte

1. **Chi avvia** (2026-12-08): «Sì, ogni membro». Ogni membro crea una
   forma di gruppo; admin e co-admin possono annullarla; una sola forma
   attiva per gruppo alla volta.
2. **I pezzi** (2026-12-08): «Sì, ognuno sceglie». Ogni membro tocca un
   pezzo libero sulla mappa («Take this piece»), uno alla volta come nel
   Gioca; finito o lasciato, ne prende un altro. N lo sceglie chi crea, da
   2 al numero dei membri, al più 20.
3. **Il tempo** (2026-12-08): «Sì, 1–30, 7 default». Chi crea sceglie da
   1 a 30 giorni, 7 di default; 3 ore di grazia per le corse in coda;
   scaduta, la forma resta colorata a metà, senza «fallito».
4. **Cosa vedono i membri** (2026-12-08): «Sì, così». La forma sulla
   mappa coi pezzi, nome e foto di chi tiene o ha fatto ognuno; un pezzo
   fatto si colora col tratto pianificato; mai la traccia vera, orari o
   passo degli altri. La proposta del §«Privacy» vale come decisa.
5. **La forma finita** (2026-12-08): «Sì, così». La carta «Done together»
   nella pagina del gruppo e una push a tutti i membri; chi ha corso un
   pezzo la pubblica nel Feed con un tocco, visibile ai membri (in un
   gruppo Public anche «Everyone»), con la forma colorata per persona e
   «Drawn by {count} members of {group}», senza nomi fuori dal gruppo.

### Proposta dei testi (domanda 6)

Si riusano, già tradotti, quelli del Gioca che calzano: «Take this piece»,
«Leave», «Piece {n}», «Free», «Yours», «Taken by {name}», «Done by
{name}», «{done} of {total} pieces done», «Pieces», «Days». I nuovi:

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Group shape | Forma di gruppo | Gruppenform | Forme de groupe | Forma de grupo |
| 2 | New group shape | Nuova forma di gruppo | Neue Gruppenform | Nouvelle forme de groupe | Nueva forma de grupo |
| 3 | Draw one big shape together: each member runs one piece. | Disegnate insieme una forma grande: ognuno corre un pezzo. | Zeichnet zusammen eine große Form: Alle laufen ein Stück. | Dessinez ensemble une grande forme : chacun court un morceau. | Dibujad juntos una forma grande: cada uno corre un trozo. |
| 4 | Pick a route from your favorites | Scegli un percorso dai Preferiti | Wähle eine Route aus deinen Favoriten | Choisis un parcours dans tes favoris | Elige una ruta de tus favoritos |
| 5 | Use an activity I did | Usa un'attività già fatta | Eine erledigte Aktivität verwenden | Utiliser une activité déjà faite | Usar una actividad ya hecha |
| 6 | This activity doesn't follow the piece enough: cover at least 80% of it. | Questa attività non segue abbastanza il pezzo: percorrine almeno l'80 %. | Diese Aktivität folgt dem Stück zu wenig: Lege mindestens 80 % davon zurück. | Cette activité ne suit pas assez le morceau : parcours-en au moins 80 %. | Esta actividad no sigue lo bastante el trozo: recorre al menos el 80 %. |
| 7 | Piece done! | Pezzo fatto! | Stück geschafft! | Morceau terminé ! | ¡Trozo hecho! |
| 8 | Done together | Fatta insieme | Gemeinsam geschafft | Réalisée ensemble | Hecha juntos |
| 9 | Drawn by {count} members of {group} | Disegnata da {count} membri di {group} | Gezeichnet von {count} Mitgliedern von {group} | Dessinée par {count} membres de {group} | Dibujada por {count} miembros de {group} |
| 10 | Share to Feed | Pubblica nel Feed | Im Feed teilen | Publier dans le Feed | Publicar en el Feed |
| 11 | Time is up: {done} of {total} pieces drawn. | Tempo finito: {done} pezzi su {total} disegnati. | Zeit um: {done} von {total} Stücken gezeichnet. | Temps écoulé : {done} morceaux sur {total} dessinés. | Se acabó el tiempo: {done} de {total} trozos dibujados. |
| 12 | Cancel group shape | Annulla la forma di gruppo | Gruppenform absagen | Annuler la forme de groupe | Cancelar la forma de grupo |
| 13 | The group has a shape going already: wait for it to end. | Il gruppo ha già una forma in corso: aspetta che finisca. | Die Gruppe hat schon eine Form am Laufen: Warte, bis sie endet. | Le groupe a déjà une forme en cours : attends qu'elle se termine. | El grupo ya tiene una forma en marcha: espera a que termine. |
| 14 | New group shape in {group}: take a piece | Nuova forma di gruppo in {group}: prendi un pezzo | Neue Gruppenform in {group}: Nimm dir ein Stück | Nouvelle forme de groupe dans {group} : prends un morceau | Nueva forma de grupo en {group}: toma un trozo |
| 15 | {name} drew piece {n} of «{shape}» | {name} ha disegnato il pezzo {n} di «{shape}» | {name} hat Stück {n} von «{shape}» gezeichnet | {name} a dessiné le morceau {n} de « {shape} » | {name} dibujó el trozo {n} de «{shape}» |
| 16 | «{shape}» is done: {group} drew it together! | «{shape}» è finita: {group} l'ha disegnata insieme! | «{shape}» ist fertig: {group} hat sie zusammen gezeichnet! | « {shape} » est terminée : {group} l'a dessinée ensemble ! | «{shape}» está hecha: ¡{group} la dibujó en grupo! |
| 17 | 1 day left for «{shape}»: {count} pieces still to draw | Manca 1 giorno per «{shape}»: {count} pezzi ancora da disegnare | Noch 1 Tag für «{shape}»: {count} Stücke noch zu zeichnen | Plus qu'1 jour pour « {shape} » : {count} morceaux encore à dessiner | Queda 1 día para «{shape}»: {count} trozos aún por dibujar |

I plurali (`{count}` = 1) seguono la regola di `i18n` già in uso; le
virgolette del francese con gli spazi fini come nel resto dell'app.

6. **I testi** (2026-12-08): «Sì, approvati». I 17 testi della tabella
   sopra, nelle cinque lingue, così come sono.

**Parte 0 chiusa** il 2026-12-08: tutte e sei le scelte fatte, e anche la
frase dell'informativa (§«Privacy») approvata in inglese e italiano; le
altre tre lingue nella parte «Privacy», prima dell'OTA. La parte A aspetta
il via di fork 6 sulla sua lista.

## File toccati

Parte 0 (questo branch, senza PR):
```
docs/tasks/TASK-602.md   (nuovo)
docs/DECISIONS.md        (ADR-0468: la riga nell'Indice e la voce in fondo)
```

Parte A (lista **approvata da fork 6** il 2026-12-08; si parte da `main`
dopo «#2211 in main», che tocca anche `app.py` e `shared-types/src/index.ts`;
`push.py` è un registro condiviso con 597 A e 592 B, senza turno esclusivo:
prima del «pronta» si unisce `main`, si tengono tutte le parti e si rilancia
`test_push`; le migrazioni 0114–0117 sono indipendenti, entra chi è pronto):
```
services/api/migrations/0116_group_shapes.sql          (nuovo; numero da fork 6)
services/api/shaperoute_api/group_shapes.py            (nuovo: rotte, chi vede, orologio)
services/api/shaperoute_api/group_shape_rules.py       (nuovo, puro: il taglio, «pezzo fatto»)
services/api/shaperoute_api/app.py                     (install_group_shapes, una riga)
services/api/shaperoute_api/push.py                    (quattro Kind, i testi)
services/api/shaperoute_api/notification_list.py       (le nuove nella campanella, se servono)
services/api/tests/test_group_shapes.py, test_group_shape_rules.py   (nuovi)
packages/shared-types/src/groupShapes.ts               (nuovo), src/index.ts (export)
packages/shared-types/fixtures/group-shape*.json       (nuove)
packages/shared-types/test/groupShapes.test.ts         (nuovo)
apps/mobile/src/api/fixtureContract.test.ts            (SOLO le voci NOT_READ_BY_THE_APP dei fixture nuovi)
services/api/shaperoute_api/data_copy.py               (tre righe in USER_COLUMNS: lo chiede test_data_copy; chiesto a fork 6)
docs/API.md, docs/DATABASE.md                          (PR di soli documenti)
```

Parte B (provvisoria):
```
apps/mobile/src/groupShapes/                           (nuova: api, pagina, mappa, shapePieces.ts, test)
apps/mobile/src/groups/GroupPage.tsx (+test)           (la carta e «New group shape»)
apps/mobile/src/notifications/notificationTap.ts (+test)  (le push aprono la forma)
apps/mobile/src/i18n/{de,es,fr,it}.ts                  (i testi, a turno)
```
`App.tsx` e `activities.py` non cambiano: la pagina passa da una «porta»
come `groupDoor.ts`, la corsa si lega dopo il salvataggio.

**File esistenti dei Gruppi (TASK-495) toccati**, da avere a turno da fork
6, che li dà mentre la chat di gruppo (495 E, `local_26357f88`) è aperta:
parte A **nessuno** (`groups.py`, `group_runs.py`, `group_chat.py` non
cambiano; `group_shapes.py` legge le tabelle dei membri in sola lettura);
parte B **`apps/mobile/src/groups/GroupPage.tsx` e il suo test** (la carta
e «New group shape»). Fuori dai gruppi ma condivisi: `push.py`,
`notification_list.py`, `app.py`, `shared-types/src/index.ts`,
`notificationTap.ts`, `i18n/*.ts`.

Parte C e privacy: la lista quando ci si arriva.

Parte C1 (via di fork 6, 2026-12-10; #2259):
```
apps/mobile/src/notifications/notificationTap.ts, openTarget.ts
apps/mobile/src/notifications/notificationTapGroupShape.test.ts   (nuovo)
```

Privacy (turno di fork 6, 2026-12-10; #2261):
```
apps/mobile/src/about/content/{en,it,de,fr,es}.ts   (blocco in «Groups», data 10 December 2026)
site/privacy/ (rigenerato con make_privacy.mjs), documents.test.ts, AboutPage.test.tsx, site/tests/privacy.test.mjs
```

## Condizioni prima dell'accensione (scansione del codice 2026-12-10, G6)

Dalla scansione del 2026-12-10 (gruppo G6, smistato da fork 6; note in
`scan-2026-12-10/lettura/599-600-602-forme.md`, punti 13–19). Vanno
chiuse **prima** di `GROUP_SHAPES_ON = true`, in una parte «A2» (lista dei
file a fork 6 prima del codice):

1. **media — spam di push** (`group_shapes.py` create): ogni creazione
   manda `group_shape_new` a tutto il gruppo; l'annullamento è un DELETE,
   fuori dal limite dei POST; crea → annulla → crea arriva a ~30 push al
   minuto, con l'API già viva sul server dal passo 50. Rimedio: un
   `RateLimiter` per utente sulla creazione, come `group_chat`.
2. **bassa — chi esce dal gruppo resta con nome e foto sui pezzi fatti**
   (`_pieces_sql`). Scelta dell'utente, 2026-12-10T05:43:19Z (transcript 8c258d0f), «Sì, approvo»
   alla proposta della scansione (registrata in `scan-2026-12-10/PROPOSTE.md`):
   chi esce appare come «a former member», senza foto. Il testo inglese e le
   traduzioni vanno all'utente.
3. **bassa — la linea della forma resta dopo la cancellazione dell'account
   di chi l'ha creata** (`0116`, `created_by … ON DELETE SET NULL`, mentre
   `group_runs` fa CASCADE). Scelta da fare con l'utente (ed eventualmente
   da dire nell'informativa).
4. **bassa — errori del pezzo tutti «Something went wrong.»**
   (`GroupShapePage.tsx`, `failed()`), e la pagina non si ricarica:
   ricaricare la forma e dire almeno «Someone holds this piece already.».
5. **bassa — test mancanti** (`test_group_shapes.py`): membro bloccato
   (pezzo senza nome e foto), ex membro che rientra.
6. **bassa [D] — costo del giudizio su attività lunghe** (`drew` carica
   tutta la traccia): ritagliare la traccia attorno al pezzo, se
   `score_track` lo consente.

Il tocco delle push (punto 17 della scansione) è chiuso da #2259.

## Criteri di accettazione (della task intera)

- Un membro crea una forma da un percorso già fatto; i pezzi sono gli
  stessi sul telefono e sul server (fixture comuni).
- Una corsa che segue il tratto (≥ 80 %) lo fa «fatto»; una che non lo
  segue, o di un altro, o fuori tempo, no — test deterministici su tracce
  finte.
- Nessuna risposta dell'API dà la traccia, gli orari o il passo di un
  membro a un altro.
- Il motore non cambia; nessuna AI in nessun punto.
- Spento, l'API risponde 404 e l'app non mostra niente.

## Fuori scope

Classifiche, tempi a confronto, premi in denaro, forme fra gruppi diversi,
forme per le squadre del Gioca (restano come sono), pezzi assegnati
dall'AI, una forma generata apposta più grande di quanto il motore fa oggi.

## Esito

Parte 0 chiusa il 2026-12-08 su `docs/TASK-602-part-0`: sei scelte
dell'utente, ADR-0468 accettata. Il codice parte dalla A, col via di fork 6.

Parte A in PR #2230 (`feat/TASK-602-a-group-shapes`), dal `main` dopo
#2211: migrazione `0116`, rotte, orologio «1 day left», quattro push, il
taglio in Python e in `shared-types` con le stesse fixture; 9 + 17 test
Python e 4 TS. Quattro precisazioni tecniche in ADR-0468 precisazione A
(niente interruttore sul server, corsa nei giorni della forma, sport per
famiglie, penna alzata rifiutata). Documenti (`API.md`, `DATABASE.md`,
ADR) su `docs/TASK-602-a`, senza PR. Restano B, C, privacy e accensione,
ognuna col via di fork 6; il passo del server e l'OTA col sì dell'utente.

Parte B in PR #2244 (`feat/TASK-602-b-group-shapes-app`, da main
be28a524): la cartella `apps/mobile/src/groupShapes/` (API, sezione,
modulo, pagina, scelta dell'attività, pezzo sulla mappa) dietro
`GROUP_SHAPES_ON` spento, più `GroupPage.tsx`, `groupDoor.ts`, l'export di
`FavoritePicker`, i testi approvati in quattro tabelle e due righe nei
controlli dei testi (ADR-0468 precisazione B). Restano C, privacy e
accensione.

Parte C1 in main (#2259, OTA 43): le quattro push aprono la forma sopra
la pagina del gruppo; spenta, la pagina del gruppo. Privacy in main
(#2261): la frase in cinque lingue, informativa del 10 December 2026.

Parte A2 in main (#2276, b425ab20), dalla scansione G6: limite di 3 forme
all'ora per account e 6 per gruppo (annullate comprese, `429` senza push),
«a former member» (scelta dell'utente 2026-12-10T05:43:19Z), errori del
pezzo con le parole del server e la forma riletta, prove su blocco e
rientro; tre testi nuovi approvati 2026-12-10T06:07:49Z, due riusati dal
Gioco. Il punto 6 (ritaglio della traccia) resta fuori: un taglio unisce
uscita e rientro con un tratto dritto che può «coprire» il pezzo. Il lato
server va col passo 52. Punto 3: scelta dell'utente 2026-12-10T06:15:00Z
«Sì, A», la forma resta al gruppo; la frase dell'informativa cambia
(«a shape you started and a piece you drew stay with the group»;
de/fr/es approvate ~21:21Z) in una PR dopo il N1 di 598. Restano: quella
PR, la copia del sito, la prova sul telefono e l'accensione (sì
dell'utente a fork 6); C2 («Share to Feed») dopo l'accensione.

Privacy del punto 3 in main (#2294, 67c3e8ca), dopo il N1 di 598: la
frase dice «a shape you started and a piece you drew stay with the group,
without your name» nelle cinque lingue; informativa del 12 December 2026.
Sito copiato da 67c3e8ca da fork 6 (2026-12-12): le cinque pagine online
hanno la frase.

**Cosa resta prima dell'accensione**, tutto col sì dell'utente dato a fork 6:
1. il passo 52 del server (il lato API di A2);
2. la prova sul telefono, con `GROUP_SHAPES_ON` acceso solo in un OTA preview
   e due account nello stesso gruppo: creare da un Preferito, prendere un
   pezzo, «Start» e ritorno, «Use an activity I did» sopra e sotto l'80 %,
   «Leave», «Cancel», le push, «a former member»;
3. l'accensione: una PR con `GROUP_SHAPES_ON = true` e l'OTA.
Dopo: C2 («Share to Feed»), con migrazione nuova, `drawings.py` a turno e
una rilettura indipendente.
