# TASK-599 — La forma sull'orologio, come percorso da seguire

**Stato**: In corso — parte 0 (solo documenti) chiusa l'8 dicembre 2026:
le tre risposte dell'utente in §6, testi approvati. Niente codice prima del
via del Coordinatore (fork 6) alla parte A.
**Fase**: prodotto (analisi di mercato del 2026-12-07, §4(b) punto 7) ·
**Branch**: `docs/TASK-599-part-0` (parte 0, senza PR), poi un branch per
parte · **ADR**: ADR-0465 · numeri dal Coordinatore (fork 6) il 2026-12-08
**Dipende da**: TASK-370 (Apple Watch, ADR-0314), TASK-527 (Wear OS,
ADR-0423), TASK-598 (gli account dei marchi, ADR-0464), ADR-0033 (il GPX lo
scrive l'API)
**Si incrocia con**: 585–587 (l'orologio, file occupati, §5), 547 (nomi
dei file GPX, in `main`), 312 E (accordi con Garmin, Suunto, Coros: fermo)

## 1. Obiettivo

Un percorso a forma fatto in MuW arriva sull'orologio di chi corre, come
percorso da seguire, anche se l'orologio è un Garmin, un COROS o un Suunto.
Gratis: Komoot fa pagare l'invio ai dispositivi.

## 2. Le parole dell'utente

- 2026-12-08, alle cinque proposte di medio termine dell'analisi di
  mercato: **«Sì, tutti e 5»**, poi «continua con altre migliorie».
- La proposta approvata (analisi §4(b) punto 7): «Percorsi a forma inviati
  all'orologio come corso: Garmin Courses, Apple Watch (già), Wear OS,
  Coros/Suunto via GPX».

## 3. Cosa c'è già (riletto su `origin/main` 4bae0439)

- **Apple Watch — fatto.** `src/watch/SendToWatchButton.tsx` (⌚︎ sotto il
  cuore, `FavoriteHeart.tsx:52`, accanto a «Send drawing» e «Group run»):
  il percorso sulla mappa va all'orologio con `transferUserInfo`, con le
  svolte, i tratti a piedi, il «parti dove vuoi» e la somiglianza
  (`watchRoute.ts`, al massimo 6000 punti). Si vede solo con un Apple Watch
  abbinato che ha l'app. L'orologio ne tiene 20 più i preferiti
  (`useWatchFavorites.ts`). Sullo Store dalla 1.1.0. Testo già tradotto:
  «Send to watch» / «Invia all'orologio» / «An die Uhr senden» /
  «Envoyer à la montre» / «Enviar al reloj».
- **Wear OS — fatto, non uscito.** 527 B3 (#1830): lo stesso bottone su
  Android passa da «WearLink» (`watchLink.ts:245`), lo scaffale
  `RouteShelf` sull'orologio. Esce con la build Wear dopo il taglio nativo,
  col sì dell'utente (527).
- **GPX — c'è, ma non è pensato per l'orologio.**
  `route_engine/export_gpx.py`: una traccia, i punti «Pause»/«Resume» dei
  tratti a piedi, l'attribuzione ODbL; niente quota, niente svolte.
  `POST /gpx` (`app.py:578`), nome `muw-…` (547). Nell'app «Export GPX» in
  `RoutePanel.tsx` e nelle schede di Explore (`useGpxExport.ts` →
  `shareGpx.ts`, foglio di condivisione). Chi ha un Garmin oggi può già
  aprire quel file nella sua app, ma deve sapere come, e l'orologio non dice
  le svolte.
- **Garmin, COROS, Suunto diretti — niente.** 312 E (gli accordi) è fermo;
  la parte 0 di 598 è in corso (sessione `local_908d5d7c`): letto il
  2026-12-08, non ha ancora scritto nulla sul suo branch né nelle note.
- **Correzione all'analisi.** «Nessun concorrente genera forme» non è del
  tutto vero: Runvas (indie, iOS e Watch) fa forme e parole (analisi §2.4),
  Suunto genera percorsi con l'AI (non forme). Resta vero che nessuno manda
  una forma a Garmin, COROS e Suunto.

## 4. Il piano, in tre gruppi

### Gruppo A — subito, senza account dei marchi (un passo del server + OTA)

- **A0 — prova dei formati, sul telefono dell'utente (5 minuti, nessun
  codice).** Due file di prova (un `.fit` corso e un `.gpx`) mandati
  all'utente; lui li apre dal foglio di condivisione in Garmin Connect,
  COROS e Suunto, quelle che ha. Esito per app: «importa come percorso» sì
  o no, e se l'orologio dice le svolte. Decide quale file va a ciascun
  marchio in A3; un'app che non importa dal telefono ha nel foglio due
  righe di istruzioni (dal computer) invece del file. I file di prova li
  scrive A1 sul Mac, fuori dal repo (`out/TASK-599/`).
- **A1 — motore: il corso FIT.** `route_engine/export_fit.py` (nuovo):
  file FIT di tipo corso (`file_id`, `course` con nome e sport, `lap`,
  `record` con posizione, distanza e tempi a un passo dello sport,
  `course_point` per ogni svolta, dalle direzioni che l'app ha già).
  Scritto a mano (il protocollo FIT è pubblico; intestazione, definizioni,
  CRC-16), **nessuna dipendenza nuova**. Il nome del corso corto (i Garmin
  ne mostrano circa 15 caratteri). Test deterministici: byte attesi di un
  corso piccolo, CRC, rilettura con un lettore minimo nei test. Nessuna
  rotta cambia: `test_same_routes` gira uguale, `SAME_ROUTES_AS` invariato.
  Entra a CI verde.
- **A2 — API: `POST /course`.** `shaperoute_api/course_file.py` (nuovo)
  con `install_course_file(app)`, una riga in `app.py`: riceve punti,
  direzioni, tratti a piedi, nome, sport e `format` (`fit` | `gpx`), e
  restituisce il file (`gpx` = la GPX di oggi; il modello della richiesta
  sta in `course_file.py`, non in `schemas.py`). Come `/gpx` non tiene
  niente (ADR-0033). `engine.zip` ricostruito per ultimo (il motore cambia).
  **Nessuna migrazione.** Esce con un passo del server, col sì
  dell'utente, dal Coordinatore.
- **A3 — app: il foglio «Send to watch».** Il bottone ⌚︎ c'è per tutti,
  non solo con un Apple Watch abbinato (dove sta: domanda 2). Un tocco apre
  un foglio: «Apple Watch» (solo se abbinato: l'invio di oggi), «Garmin»,
  «COROS», «Suunto», «Other watch (GPX)». Un marchio → l'app chiede il file
  a `/course` (formato deciso in A0) e apre il foglio di condivisione, con
  una riga che dice di aprirlo nell'app dell'orologio. Su Android, «Wear OS»
  al posto di «Apple Watch», quando la build Wear sarà uscita. Esce con un
  OTA (dopo A2 sul server).

### Gruppo B — con gli account di 598 (prima i passi dell'utente)

Programmi per sviluppatori, account, app OAuth e termini sono **passi
dell'utente**: nessuna sessione crea un account o accetta termini. 599 usa
il collegamento all'account che 598 costruisce (token, consenso,
scollegamento); non ne fa uno suo.

- **B1 — Garmin, invio diretto.** Il corso va in Garmin Connect con la sua
  API dei corsi e l'orologio lo prende alla prossima sincronizzazione. Nel
  foglio la riga «Garmin» diventa «Send» quando l'account è collegato.
- **B2 — Suunto**, se la sua API accetta percorsi. **B3 — COROS**, se
  l'accordo li comprende. Ognuno quando il suo account esiste.
- Server: `shaperoute_api/course_push.py` (nuovo) coi token di 598; un
  passo del server per marchio. **Migrazione**: nessuna se l'invio non
  lascia traccia; se un marchio vuole l'id del corso per sostituirlo al
  secondo invio, una tabella sola, numero dal Coordinatore allora (oggi il
  primo libero è 0117).
- Il nome e il logo dei marchi sul bottone seguono le loro regole: i testi
  di B si chiedono all'utente quando 598 ha letto i termini.
- Prima di pianificare B si rilegge cosa ha scritto 598 (ADR-0464).

### Gruppo C — al taglio nativo

- **Nessun codice nuovo.** L'Apple Watch è già fatto; Wear OS esce con la
  build Wear di 527. Restano le prove al polso dell'utente: un percorso a
  forma mandato da A3 su Apple Watch (e Wear OS, se ce l'ha), seguito per
  qualche centinaio di metri.

## 5. File (parte per parte) e file occupati

| Parte | File | Occupato? |
|---|---|---|
| A1 | `services/route-engine/route_engine/export_fit.py` (nuovo), `services/route-engine/tests/test_export_fit.py` (nuovo), `services/api/shaperoute_api/route_store.py` (`export_fit.py` in `NOT_ROUTES`: l'impronta resta 8a02091b6e7f), `services/api/tests/test_course_fingerprint.py` (nuovo), `apps/mobile/assets/engine/engine.zip` (ricostruito per ultimo) | libero |
| A2 | `services/api/shaperoute_api/course_file.py` (nuovo), `services/api/tests/test_course_file.py` (nuovo), `services/api/shaperoute_api/app.py` (una riga), `engine.zip` | `app.py` tocca a molti: si riguarda prima con `gh pr list`; 547 (`gpx_file_name`) è già in `main` |
| A3 | `apps/mobile/src/watch/SendCourseSheet.tsx` (nuovo), `src/api/courseFile.ts` (nuovo), `src/watch/shareCourse.ts` (nuovo) e i loro test, `src/watch/SendToWatchButton.tsx`, `src/i18n/{it,de,fr,es}.ts` | `SendToWatchButton.tsx`: nessuna PR aperta. **Non si toccano** `watchLink.ts` (586 B2 #2203, bozza fino al taglio), `useWatch.ts`, `watchTexts.ts` (587), `targets/watch/**` (586, 587), `FavoriteHeart.tsx` (il bottone resta dov'è, risposta 2) |
| B | `services/api/shaperoute_api/course_push.py` (nuovo) e i test; i file di 598 solo letti | dipende da 598 |
| C | nessuno | — |

Nessuna dipendenza nuova. Nessun file nativo: A e B non toccano
l'impronta né `targets/`.

## 6. Domande di prodotto (all'utente, una alla volta)

1. **Quali orologi per primi.** Proposta: Garmin, COROS e Suunto subito
   col file (gruppo A, gratis, nessun account), l'invio diretto a Garmin
   dopo 598; l'Apple Watch resta com'è.
2. **Dove sta il bottone «Send to watch».** Proposta: dove sta oggi, ⌚︎
   sotto il cuore sulla mappa del percorso, ma per tutti; un tocco apre il
   foglio coi marchi.
3. **I testi** in en/it/de/fr/es (tabella proposta quando si arriva lì).

Risposte:

1. 2026-12-08, **«Sì, così»**: Garmin, COROS e Suunto subito col file
   (gruppo A), l'invio diretto a Garmin dopo 598; l'Apple Watch com'è.
2. 2026-12-08, **«Sì, lì»**: il bottone ⌚︎ resta sotto il cuore sulla
   mappa del percorso, visibile a tutti; un tocco apre il foglio coi
   marchi. Non nelle schede di Explore. `FavoriteHeart.tsx` non cambia.

3. 2026-12-08, **«Sì, approvati»**: i testi della tabella qui sotto, in
   tutte e cinque le lingue.

### Testi approvati (domanda 3)

«Send to watch» c'è già in tutte le lingue; «Apple Watch», «Garmin»,
«COROS», «Suunto» restano uguali. Il francese col «tu» (TASK-590 B1).

| en | it | de | fr | es |
|---|---|---|---|---|
| Other watch (GPX) | Altro orologio (GPX) | Andere Uhr (GPX) | Autre montre (GPX) | Otro reloj (GPX) |
| Wear OS watch | Orologio Wear OS | Wear-OS-Uhr | Montre Wear OS | Reloj Wear OS |
| Open the file in your watch's app: the route reaches your watch at the next sync. | Apri il file nell'app del tuo orologio: il percorso arriva all'orologio alla prossima sincronizzazione. | Öffne die Datei in der App deiner Uhr: Die Route kommt bei der nächsten Synchronisierung auf die Uhr. | Ouvre le fichier dans l'app de ta montre : l'itinéraire arrive sur ta montre à la prochaine synchronisation. | Abre el archivo en la app de tu reloj: la ruta llega al reloj en la próxima sincronización. |
| Preparing the file… | Preparo il file… | Datei wird vorbereitet … | Préparation du fichier… | Preparando el archivo… |
| The file didn't come. Try again. | Il file non è arrivato. Riprova. | Die Datei ist nicht angekommen. Versuch es noch mal. | Le fichier n'est pas arrivé. Réessaie. | El archivo no ha llegado. Inténtalo de nuevo. |

## 7. Ordine e via

A0 → A1 → A2 (passo del server) → A3 (OTA); B dopo 598; C al taglio.
Ogni parte parte col via del Coordinatore (fork 6), dopo le risposte §6.

## Registro

- 2026-12-08 — parte 0 scritta (sessione `task-599-shape-to-watch`):
  mappa di ciò che c'è, piano A/B/C, file, ADR-0465 in bozza.
- 2026-12-08 — tre risposte dell'utente (§6), testi approvati; ADR-0465
  accettata. Parte 0 chiusa; la parte A aspetta il via di fork 6.
- 2026-12-08 — A1 col via di fork 6: PR #2225 (`feat/TASK-599-a1-fit-course`).
  Il corso FIT nel motore, scritto a mano (13 test con un lettore proprio).
  `export_fit.py` entra in `NOT_ROUTES` invece di una riga in
  `SAME_ROUTES_AS`: non disegna rotte e l'impronta non si muove
  (deciso dall'agente su delega dell'utente). PR del motore: la unisce
  l'utente. File per A0 in `out/TASK-599/` del checkout principale
  (`muw-prova-levico.fit` e `.gpx`, la corsa di 1 km di Levico dei fixture
  dell'orologio, 10 svolte).
- 2026-12-09 — #2225 unita dall'agente col sì esplicito dell'utente
  (merge `2273b520`, CI verde con `same-routes`).
- 2026-12-09 — A0, esito Garmin: Garmin Connect importa il `.fit` come
  percorso e l'orologio annuncia le svolte. In A3 «Garmin» manda il corso
  FIT. COROS e Suunto non ancora provati.
- 2026-12-09 — A2 col via di fork 6: PR #2239
  (`feat/TASK-599-a2-course-endpoint`, 55fbf899). `POST /course` in
  `course_file.py` + una riga in `app.py` + 22 test; dietro `X-API-Key`,
  corpo fino a 4 MB, nomi ripuliti, niente su disco, nel DB o nei log oltre
  al numero di punti, file scritto nel thread pool. `engine.zip` non
  cambia: `on_phone` non importa il modulo. Nome del corso sull'orologio
  «forma N km» (es. «heart 5 km») e passo del compagno virtuale per sport
  (deciso dall'agente su delega dell'utente). Sul server col passo 50 o 51.
- 2026-12-09 — A0 chiusa: l'utente sceglie di andare avanti senza provare
  COROS e Suunto («Sì, avanti senza COROS e Suunto»). In A3 «Garmin»,
  «COROS» e «Suunto» mandano tutti il corso FIT; se un marchio non lo
  importa lo si corregge dopo una segnalazione.
- 2026-12-09 — A3 col via di fork 6: PR #2243
  (`feat/TASK-599-a3-send-course-sheet`, 16cebd05), **spenta**
  (`watch/courseFileOn.ts` = false: spenta, il bottone ⌚︎ è quello di prima).
  Il foglio: l'orologio abbinato per primo, poi Garmin, COROS, Suunto (corso
  FIT) e «Other watch (GPX)»; il foglio di condivisione dopo che il nostro è
  sparito; file temporaneo cancellato dopo; 404/5xx/rete/file vuoto → «The
  file didn't come. Try again.», niente condiviso. Testi della §6 in un
  blocco «TASK-599 part A3». Accensione: PR di una riga dopo il passo del
  server con #2239, col sì dell'utente dato a fork 6.
- 2026-12-08 — #2243 (18:45Z, `001e6b0a`) e #2239 (18:47Z, `dab0bcd7`)
  unite da fork 6 al verde; entrambe dentro main b0ecb2c8, la base del
  passo 50 del server.
- 2026-12-10 — accensione pronta in bozza: PR #2254
  (`feat/TASK-599-a4-course-file-on`, 0364f013): `COURSE_FILE_ON = true` e
  i 7 render dei test vecchi del bottone fissati a spento. Si unisce solo
  dopo il passo del server con `/course` e col sì dell'utente dato a fork 6;
  poi OTA. Resta: B (invio diretto) dopo gli account di 598; C, prove al
  polso, al taglio nativo.
- 2026-12-10 — passo 50 del server fatto da fork 6 (05:07Z, server a
  b0ecb2c8: `POST /course` 401 senza chiave, 422 con chiave e corpo vuoto,
  impronta 8a02091b6e7f prima e dopo), col sì dell'utente «Sì al passo 50 e
  all'accensione» (04:49Z). #2254 unita al verde (05:08Z, `8be7730d`):
  `COURSE_FILE_ON` acceso, arriva agli utenti con l'OTA 42. Gruppo A
  chiuso; restano B (invio diretto dopo gli account di 598) e C (prove al
  polso, al taglio nativo).
- 2026-12-10 — **OTA 42** pubblicata da fork 6 (05:40Z, da main 19f7443f;
  gruppi iOS 9d9ca244-52a4-4ec4-bb3f-51ab2d7223cd, Android
  f3ef1150-69ef-4266-85c4-ffcb83a5c20e): il ⌚︎ col file per Garmin, COROS e
  Suunto è acceso sui telefoni. Resta da provare sul telefono dell'utente.

## Scansione del codice 2026-12-10 (gruppo G6)

Dalla sessione «Controllo del codice nuovo (8–10 dicembre)», smistata da
fork 6, approvata dall'utente il 12-10. Note complete:
`out/scan-2026-12-10/lettura/599-600-602-forme.md` (worktree
distracted-curie-55d5a0). [V] = verificato nel codice, [D] = da provare.

1. **MEDIA [V], difetto dell'OTA 42.** `SendToWatchButton.tsx` (`pick`): se
   `/route-directions` fallisce (riquadro oltre MAX_SIDE_M, mappa non sul
   server, bici fuori dal grafo a piedi) nessun marchio riceve il file,
   nemmeno «Other watch (GPX)» che le direzioni non le usa. Rimedio: file
   senza direzioni (GPX uguale, FIT senza course point). **Per primo.**
2. MEDIA [D]: `shareCourse.ts` cancella il file appena `shareAsync`
   risolve; su Android Garmin Connect/COROS potrebbero leggerlo dopo. Da
   provare su Android prima di Google Play (la cancellazione era una
   condizione di fork 6).
3. BASSA [V]: 500 invece di 422 con lon = 180.0 esatta (2^31 sfora
   sint32), punti delle direzioni senza controllo di range, lunghezza
   totale senza limite (UINT32).
4. BASSA [V]: senza nome di strada il course point si chiama col nome
   inglese della svolta («sharp-left», «u-turn»).
5. BASSA [V]: il nome è tagliato a 15 byte dopo « 5 km»: un nome lungo
   perde i km.
6. BASSA [V]: `no_sharing` o un errore di `shareCourse` chiudono il foglio
   senza messaggio; chiuso e riaperto mentre il file arriva, la risposta
   vecchia chiude il foglio nuovo e condivide il primo formato.
7. BASSA [D]: nessun tetto ai course point (fino a ~12 000); diversi
   Garmin ne accettano pochi. Da provare con una forma lunga.
8. BASSA [V]: il FIT è verificato solo col lettore dei test; manca un
   decoder indipendente (servirebbe una dipendenza: si chiede prima).

Piano proposto: **F1** app (punti 1 e 6), subito, OTA; **F2** motore +
API (punti 3, 4, 5), PR del motore, `export_fit.py` resta in `NOT_ROUTES`;
2, 7, 8 da provare o decidere.
- 2026-12-10 — F1 (punti 1 e 6) in PR #2267, armata da fork 6, col
  prossimo OTA. F2 (punti 3, 4, 5) in PR #2284 (8579d35f), PR del motore che
  unisce l'utente: `engine.zip` rifatto dopo #2268 (601 A1, unita su
  «Unisci la #2268» dell'utente), impronta 878b6fa65bf8 uguale a main.
  Punti 2 e 7 da provare (Android, forma lunga su un Garmin); 8 no per ora
  (dipendenza nuova).
- 2026-12-12 — #2284 (F2) unita da questa sessione su «Sì, unisci»
  dell'utente (02:41Z, merge 6ba428da); #2267 (F1) in main dal 12-10.
  Restano a fork 6, col sì dell'utente: passo server per POST /course e
  OTA (engine.zip + F1). Poi prova su un Garmin (punti 2 e 7).
