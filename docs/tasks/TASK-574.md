# TASK-574 — Privacy: la copia dei dati promessa

**Stato**: Done · A, B, C1, C2, privacy fatte; resta D (sito, passo del Coordinatore) · 2026-12-07
**Fase**: 5 · **Branch**: `docs/TASK-574-part-0` (parte 0), poi un branch per parte

## Obiettivo

La privacy promette «chiederci una copia dei tuoi dati» e oggi non c'è modo
di darla. Alla fine, chi usa MuW scarica da solo la copia dei suoi dati
dalle Impostazioni, e chi aveva prenotato una lezione di yoga sa che è
annullata quando l'insegnante cancella l'account.

Viene dalla scansione del 2026-12-05 pomeriggio, gruppo 4
(`out/scan-2026-12-05/PROPOSTE.md`, rapporto intero in
`out/scan-2026-12-05/lettura/server.md`, punto 3). Numero dal Coordinatore
(fork 4).

## Scelte dell'utente già date (2026-12-05, 12:29Z)

1. Copia dei dati: **«Pulsante nell'app»** — «Scarica i miei dati» nelle
   Impostazioni, archivio preparato in coda sul server.
2. Insegnante di yoga che cancella l'account: **«Sì, avvisali»** — chi ha
   prenotato riceve l'avviso di lezione annullata, come per le uscite di
   gruppo.

## Cosa c'è oggi (letto su `origin/main` `5311afad`)

- **Cancellazione**: `DELETE /me` (`accounts.py:551`) chiama gli
  `app.state.before_account_delete` (gruppi, squadre, uscite di gruppo,
  Strava, accesso con Apple/Google) e poi `DELETE FROM users`: il resto va
  con `ON DELETE CASCADE`.
- **Dove stanno i dati di un utente**: 80 tabelle nelle migrazioni; 53 hanno
  una colonna verso `users`, 18 ci arrivano passando da corse, disegni,
  attrezzatura, gruppi o condivisioni live (`activity_gear`, `drawing_photos`,
  `gym_sets`, `pool_swims`, `run_stats`, `stretch_sessions`, …). Le foto sono
  `bytea` in `profile_photos`, `drawing_photos` (con `thumb`), `gear_photos`,
  `group_photos`; foto e video dei messaggi sono file su disco
  (`media_files.py`, `data/media/messages`). La traccia di una corsa è
  `geometry(LineStringM)` in `runs.track`.
- **Nessuna esportazione**: nessuna rotta, nessuno script. TASK-184 aveva
  scelto «scrivici» invece del download (`docs/tasks/TASK-184.md:247`);
  la scelta 1 qui la cambia.
- **Yoga**: `yoga_classes.py` non manda nessuna notifica, nemmeno quando
  l'insegnante annulla una lezione (`DELETE /yoga-classes/{id}`): chi ha
  prenotato vede «annullata» solo aprendo l'app. Con l'account cancellato,
  le righe spariscono e la lezione non si vede più. Le uscite di gruppo
  invece avvisano (`group_runs.py:1252`, tipo `group_run_cancelled`).
- **Privacy nell'app**: `apps/mobile/src/about/content/{en,it,…}.ts`
  (riga «chiederci una copia dei tuoi dati»); **sul sito**:
  `site/privacy/index.html:52` e `it/` (passo del Coordinatore).
- **Lavori in coda sul server**: i job dei percorsi vivono in memoria
  (`jobs.py`, persi al riavvio); i file su disco hanno già la loro cartella e
  pulizia oraria (`media_files.py`, `message_media.py`).

## Proposta, per parti

### A — Server: la copia dei dati (S, taglia M)

- Una riga per richiesta: tabella nuova `data_copies` (migrazione **0111**,
  da confermare dal Coordinatore): utente, chiesta il, pronta il, scade il,
  byte. Una richiesta sopravvive al riavvio: alla partenza il lavoratore
  riprende quelle non pronte.
- `data_copy.py` (file nuovo): un solo thread, una copia per volta. Trova le
  tabelle dal catalogo (`pg_constraint`): tutte quelle con una colonna verso
  `users`, più quelle a un passo da `runs`, `drawings`, `gear`, `groups`,
  `live_shares`, `gym_sessions`. Così una tabella nuova entra da sola.
  Scrive uno ZIP su disco (`data/media/copies/`, scritto intero o niente):
  - un JSON per tabella, letto a blocchi (memoria bassa: il server ha ~666 MB
    liberi);
  - le foto come file JPEG (profilo, disegni, attrezzatura, gruppi che si
    amministrano, messaggi inviati);
  - un GPX per corsa;
  - un `LEGGIMI.txt` con cosa c'è e cosa no.
- **Mai nella copia**: password, sessioni, token delle notifiche, chiavi di
  Strava e degli accessi Apple/Google (`password_hash`, `token_hash`,
  `push_tokens.token`, `strava_accounts` token, `user_identities.subject`).
- **Test che protegge la promessa**: fallisce se una tabella con una colonna
  verso `users` non è né nella copia né nell'elenco «tolte apposta», con il
  motivo.
- Rotte, tutte con l'account:
  - `POST /me/data-copy`: 202, mette in coda. Una al giorno per account
    (429 dopo).
  - `GET /me/data-copy`: lo stato (`none` · `preparing` · `ready` con byte e
    scadenza).
  - `GET /me/data-copy/file`: lo ZIP.
- Pronta: notifica `data_copy_ready` (tipo nuovo in `push.py`). Il file resta
  7 giorni, poi lo toglie la pulizia oraria; con l'account cancellato va via
  la riga e il file.

### B — Server: lezione di yoga annullata (S, taglia S)

- `before_account_delete` in `yoga_classes.py`, come `group_runs.py:1252`:
  chi ha prenotato una lezione futura dell'insegnante riceve la notifica
  `yoga_class_cancelled` prima che le righe vadano via. Non blocca mai la
  cancellazione.
- Domanda per l'utente (sotto): la stessa notifica anche quando l'insegnante
  annulla una sola lezione.

### C — App: «Scarica i miei dati» (A, taglia M)

- Componente nuovo `DataCopySetting.tsx` e `api/dataCopy.ts`; una riga in
  `profile/SettingsPage.tsx`, sopra «Elimina account».
- Stati: pulsante → «Stiamo preparando la tua copia…» → pronta, con
  dimensione e scadenza e «Scarica». Lo ZIP si scarica con l'account
  (`expo-file-system`) e si apre col foglio di condivisione (`expo-sharing`):
  entrambi già nell'app, nessuna dipendenza nuova.
- Tocco sulla notifica `data_copy_ready`: apre le Impostazioni;
  `yoga_class_cancelled`: apre le lezioni di yoga.
- Testi nelle 5 lingue; privacy nell'app: «chiederci una copia» diventa
  «scaricare una copia da Impostazioni, «Scarica i miei dati»».

### D — Sito (passo del Coordinatore, col sì dell'utente)

`site/privacy/index.html` e `it/`: la stessa frase di C; l'elenco di ciò che
la cancellazione toglie aggiornato con gruppi, chat, attrezzatura, sonno,
ricette, yoga, partite (gruppo 4, punto 2).

## File per parte

| Parte | File | Occupato oggi |
|---|---|---|
| A | `services/api/migrations/0111_data_copies.sql` (nuovo) | — |
| A | `services/api/shaperoute_api/data_copy.py` (nuovo) | — |
| A | `services/api/shaperoute_api/app.py` (registra rotte e lavoratore) | **564 A** |
| A | `services/api/shaperoute_api/push.py` (tipo `data_copy_ready`) | — |
| A | `packages/shared-types/src/index.ts` (stato della copia, tipo di notifica) | da controllare all'avvio |
| A | `services/api/tests/test_data_copy.py` (nuovo) | — |
| B | `services/api/shaperoute_api/yoga_classes.py` | area della 548 (nessuna PR aperta) |
| B | `services/api/shaperoute_api/push.py` (tipo `yoga_class_cancelled`) | dopo A |
| B | `packages/shared-types/src/index.ts` | dopo A |
| B | `services/api/tests/test_yoga_classes_cancel_push.py` (nuovo) | — |
| C | `apps/mobile/src/settings/DataCopySetting.tsx` + test (nuovi) | — |
| C | `apps/mobile/src/api/dataCopy.ts` + test (nuovi) | — |
| C | `apps/mobile/src/profile/SettingsPage.tsx` | — |
| C | `apps/mobile/src/notifications/notificationTap.ts` | — |
| C | `apps/mobile/src/i18n/{en,it,de,es,fr}.ts` | **#2108, #2099** (coda i18n) |
| C | `apps/mobile/src/about/content/{en,it,de,es,fr}.ts` | — |
| D | `site/privacy/index.html`, `site/privacy/it/index.html` | Coordinatore |

Docs (nel PR docs del giorno, mai nei PR di codice): `docs/API.md`
(«Account»), `docs/DATABASE.md` (0111), `docs/DECISIONS.md` (ADR-0447 se il
Coordinatore lo dà: la copia letta dal catalogo, cosa resta fuori e perché).

Ordine: A → B (stesso `push.py`) → C (dopo A in `main` e la coda i18n) →
D (col passo del server di A). Server: A e B arrivano con un passo del
Coordinatore (sì dell'utente); C con un OTA.

## Domande per l'utente (una alla volta)

1. **Cosa c'è nella copia**: i propri dati interi e, delle conversazioni e
   delle chat di gruppo, anche i messaggi degli altri, come fanno
   WhatsApp e Instagram? O solo ciò che si è scritto?
   → **«Sì, così»** (2026-12-05): anche i messaggi degli altri nelle
   conversazioni e nelle chat di gruppo di cui si fa parte (testo, data,
   nome utente di chi scrive; mai email, telefono o altri dati privati
   degli altri).
2. **Yoga**: la notifica anche quando l'insegnante annulla una sola
   lezione, non solo quando cancella l'account?
   → **«Sì, così»** (2026-12-05): `yoga_class_cancelled` anche da
   `DELETE /yoga-classes/{id}` (parte B, `yoga_classes.py` `cancel`).
3. **Testi** dell'app e delle due notifiche (in italiano, poi le altre
   lingue). → **«Sì, così»** (2026-12-05), approvati in italiano; le altre
   lingue le traduce la parte C, l'inglese è la chiave:
   - Impostazioni, titolo: «Scarica i miei dati» (*Download my data*);
     sotto: «Una copia di tutto ciò che hai su MuW: attività, foto,
     messaggi. La prepariamo noi e ti avvisiamo quando è pronta.»
   - Pulsante: «Prepara la copia».
   - In preparazione: «Stiamo preparando la tua copia. Ti mandiamo una
     notifica quando è pronta.»
   - Pronta: «La tua copia è pronta · {dimensione} · disponibile fino al
     {data}», pulsante «Scarica».
   - Seconda richiesta nel giorno (429): «Puoi chiedere una copia al giorno.
     Riprova domani.»
   - Download fallito: «Non siamo riusciti a scaricare la copia. Riprova.»
   - Notifica `data_copy_ready`: «La copia dei tuoi dati è pronta.
     Scaricala entro 7 giorni.»
   - Notifica `yoga_class_cancelled`: «{name} ha annullato la lezione
     «{title}».»
   - Privacy (app e sito): «scaricare una copia dei tuoi dati da
     «Impostazioni», «Scarica i miei dati», o chiederci di fermare o
     limitare un loro uso;»

## Criteri di accettazione

- [x] Dalle Impostazioni si chiede la copia, arriva la notifica, lo ZIP si
      scarica e contiene i dati di ogni tabella legata all'account, le foto
      e un GPX per corsa.
- [x] Nessun segreto (password, sessioni, token) nello ZIP.
- [x] Un test fallisce se una tabella nuova con una colonna verso `users`
      non è né nella copia né tra le escluse col motivo.
- [x] Una copia al giorno per account; il file sparisce dopo 7 giorni o con
      l'account.
- [x] Chi ha prenotato una lezione futura riceve l'avviso quando
      l'insegnante cancella l'account.
- [x] La privacy (app e sito) dice dove si scarica la copia (sito
      online col passo D del Coordinatore).

## Registro

- 2026-12-05: parte 0 in sola lettura sulla sessione dello scan del mattino
  (ex 549), data dal Coordinatore su «passa al prossimo task in coda».
- 2026-12-05: le tre domande chieste una alla volta, tutte «Sì, così».
  Parte 0 chiusa: lista dei file al Coordinatore; niente codice prima del
  suo via; ADR-0447 e migrazione 0111 da confermare.
- 2026-12-05: **A** #2121 in main 35cbde61 (0111, `data_copy.py`, push
  `data_copy_ready`, `.env.example` con i due tetti; note dello step in
  `out/TASK-574/STEP-SERVER.md`). **B** #2143 in main b3a85201: push
  `yoga_class_cancelled` da `cancel` e da `before_account_delete`, la
  campanella apre la lezione; cinque testi approvati dall'utente alle
  15:49Z. **Fix** #2140 in main 71a7a9a6: `group_runs.py`
  `before_account_delete` leggeva l'organizzatore dopo la cancellazione
  dell'account (push perso). A, B e fix vanno sul server con lo step 46.
- 2026-12-05: **C1** #2177 «pronta» 03fc485c: riga «Scarica i miei dati» in
  Impostazioni, `api/dataCopy.ts`, testi it/de/es/fr (de/es/fr approvati
  dall'utente ~15:58Z), `SettingsPage.test.tsx` 16→17 pulsanti.
- 2026-12-07: **C1** #2177 in main, uscita con l'OTA 39. Nuova sessione
  («Avvia la 574»), via del Coordinatore (fork 5) per C2 e privacy.
- 2026-12-07: **privacy** #2184 in main 0b77e94a (16:59Z): in
  `about/content` ×5 e `site/privacy` ×5 la riga «chiederci una copia»
  diventa «scaricare una copia dei tuoi dati da «Impostazioni», «Scarica i
  miei dati», …»; la frase della campanella non nomina più i concorsi
  (TASK-578); privacy datata 7 dicembre 2026. Testi approvati dall'utente
  parola per parola il 2026-12-07 (due domande, «Sì, così»).
- 2026-12-07: **C2** #2183 («pronta», unisce il Coordinatore): il tocco su
  `data_copy_ready` apre le Impostazioni, su `yoga_class_cancelled` (push o
  campanella) l'elenco delle lezioni in una finestra sopra l'app
  (`ProfileLayer.tsx`, `notificationTap.ts`, `openTarget.ts`, nuovi
  `yoga/classes/yogaClassesDoor.ts` e `YogaClassesFromPush.tsx`); niente
  `App.tsx`. Foto dal simulatore (iPhone 17) approvate dall'utente,
  `out/TASK-574/c2/`. Aggiunta in ADR-0447.

## Dove riprendere

- **C2 e privacy** vanno nell'OTA 40 (Coordinatore).
- **D — sito**: passo del Coordinatore col sì dell'utente: copia online di
  `site/privacy` (già in main) e l'elenco di ciò che la cancellazione toglie
  (gruppi, chat, attrezzatura, sonno, ricette, yoga, partite).
- Poi uno sguardo sul telefono: chiedere la copia, la notifica, il tocco.

## Esito

Fatto: la copia dei propri dati si chiede e si scarica da «Impostazioni»,
la notifica di copia pronta apre le Impostazioni, chi aveva prenotato una
lezione di yoga sa che è annullata, e la privacy dice dove si scarica la
copia. Resta il passo D del Coordinatore.
