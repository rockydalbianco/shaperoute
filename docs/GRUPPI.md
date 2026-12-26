# GRUPPI — I gruppi per uscire insieme («Groups»)

> Regole dei gruppi di MuW (TASK-495, ADR-0402). Il perché sta in
> `DECISIONS.md`, i passi in `tasks/TASK-495.md`, i contratti esatti in
> `API.md` quando la parte A li scrive. Le uscite di un gruppo sono le
> corse di gruppo di `EVENTI.md`: qui c'è solo quello che cambia.

## 1. Cos'è

Un **gruppo** è una comunità che resta nel tempo, per uscire insieme a
camminare, in bici, in gravel, in alpinismo e negli altri sport di MuW. Ha
una pagina, dei membri e le sue **uscite**: le corse di gruppo di TASK-309
legate al gruppo. È il pezzo che `EVENTI.md` §13 lasciava fuori («I club,
con una pagina propria»).

Richiesta dell'utente del 2026-11-23: «poter fare dei gruppi dentro l'app
per andare a camminare insieme, in bici insieme e in alpinismo insieme».
La proposta con i default ha avuto il sì dell'utente, punto per punto, lo
stesso giorno: sono le regole qui sotto.

## 2. Il gruppo

| Campo | Regola |
|---|---|
| nome | obbligatorio, una riga, al più **40** caratteri |
| foto | facoltativa, JPEG o PNG come la foto del profilo (TASK-178); senza, l'icona del primo sport |
| descrizione | facoltativa, al più **500** caratteri, a capo compresi |
| sport | da **1 a 3** fra gli sport di MuW (hike, walk, bike, gravel, MTB, alpinismo, corsa, …) |
| zona | una **città**, scelta da una lista o dalla mappa: si tiene il nome e un punto arrotondato a ~1 km; **mai un indirizzo** |
| ingresso | **Public**, **Request** (di partenza) o **Invite only** (§3); si cambia dopo |

- Nome e descrizione passano dal **filtro dei testi** (TASK-213,
  `comment_filter.check_comment`): un testo rifiutato non si salva.
- **Al più 5 gruppi** di cui un account è admin; **al più 300 membri** per
  gruppo.
- Chi crea il gruppo vede, sopra «Create», l'avviso di sicurezza di
  `EVENTI.md` §10; per un gruppo con l'alpinismo anche quello del §9.

## 3. Come si entra

- **Public**: «Join» e si è dentro.
- **Request**: «Join» manda una richiesta; admin e co-admin la accettano o
  la rifiutano. Chi chiede vede «Requested» e può ritirarla.
- **La domanda per entrare** (TASK-656, ADR-0490): in un gruppo Request
  l'admin può scrivere una domanda (al più 120 caratteri, una riga); «Join»
  apre un foglio con la domanda e la risposta, obbligatoria (al più 200,
  una riga). La risposta la leggono solo admin e co-admin, in «Requests»;
  mai nella push, mai ai membri. Si cancella con la decisione (accettata,
  rifiutata, ritirata, invito, gruppo Public), col gruppo e con l'account.
  La domanda passa dal filtro dei testi e non può chiedere contatti o dati
  personali.
- **Invite only**: il gruppo non compare in Explore né nella ricerca; si
  entra solo su invito di admin o co-admin (cercando il nome della persona,
  o mandando il gruppo in chat come lo «Share» di un post, TASK-455).
  L'invitato accetta o rifiuta.
- **Un gruppo con l'alpinismo è solo Request o Invite only**, mai Public.
- **Un blocco** fra chi chiede e l'admin (`follows.apart_sql`, nei due
  sensi) nasconde il gruppo del tutto: non si vede, non si apre, non si
  entra; risponde come un id che non c'è. Un iscritto nascosto
  (`users.hidden_at`) è lontano da tutti, come oggi.

## 4. I ruoli

- Chi crea è **admin**. C'è sempre un admin, e uno solo.
- L'admin nomina **fino a 3 co-admin**. Admin e co-admin accettano le
  richieste, invitano, creano e annullano le uscite del gruppo, rimuovono i
  membri. Solo l'admin cambia nome, foto, descrizione, sport, zona e
  ingresso, nomina e toglie i co-admin, rimuove un co-admin.
- **Uscire**: ogni membro, in ogni momento. L'admin, per uscire, passa il
  ruolo a un altro membro; se è l'ultimo membro, il gruppo si cancella.
- **Account cancellato**: se era l'admin, il ruolo passa al co-admin più
  vecchio nel ruolo, poi al membro più vecchio nel gruppo; un gruppo senza
  membri si cancella.
- **Rimuovere** un membro: non vede più quello che è dei soli membri; può
  chiedere di nuovo di entrare (l'admin può bloccarlo, come oggi).
- **«Delete group»** (parte A3, scelta dell'utente del 2026-11-24): l'admin
  cancella il gruppo anche con membri dentro, dopo una conferma («Delete
  {name}? Its members, requests and invites go with it. This can't be
  undone.»). I membri ricevono la push «{name} deleted the group {title}.»,
  che non apre niente. Non si annulla.

## 5. La pagina del gruppo

In alto: foto, nome, sport, zona, quanti membri, il bottone «Join» /
«Requested» / «Member». Per i membri (TASK-537, scelta U6 dell'utente del
2026-12-03) in cima ci sono solo **«Chat»** e **«Invite»**; «Mute», «Edit»
e «Requests ({count})» stanno nel menu **«⋯»** in alto a destra, che è lo
stesso di «Report» (ultima voce, per chi non è admin) e porta come numero le
richieste in attesa. «Leave group» e «Delete group» sono in fondo alla
pagina. L'admin con altri membri, per uscire, prima nomina un nuovo admin
(«Before you leave, make another member the admin.» → «Choose admin» apre
l'elenco dei membri); l'admin rimasto solo è avvisato che uscire cancella il
gruppo («Leave and delete»).

La pagina chiede **5 membri e 3 post** (il resto con «All members» e «See
all activity») e dopo «Mute», «Join» o una nuova uscita si aggiorna da sola,
senza rileggere tutto il gruppo.

Sotto, nell'ordine:

1. **Next outings** — le uscite in arrivo del gruppo;
2. **Members** — l'elenco, admin e co-admin in cima, con nome e foto
   piccola, mai l'email;
3. **Recent activity** — i post dei membri negli sport del gruppo, ultimi
   **14 giorni**, solo quelli che chi guarda vede già nel Feed;
4. **Past outings**.

**Chi vede che cosa:**

| | Membro | Non membro, Public | Non membro, Request | Non membro, Invite only |
|---|---|---|---|---|
| intestazione e descrizione | sì | sì | sì | solo se invitato |
| uscite «Everyone» | sì | sì | — (non ce ne sono) | — |
| uscite dei soli membri | sì | no | no | no |
| elenco dei membri, Recent activity | sì | no | no | no |

Chi non è membro vede solo **quanti** sono i membri: l'appartenenza è un
dato personale (§11).

## 6. Le uscite del gruppo

- Sono **le corse di gruppo di `EVENTI.md`** con il gruppo accanto (un
  campo `group_id`): stessi campi, stesso «I'm going», stesso promemoria,
  stessi cambi e annullamento, stessi limiti e avviso di sicurezza.
- **Due tipi**:
  - **con percorso**, come oggi: da Draw, Explore o un Preferito (hike,
    walk, bike, gravel, corsa, …);
  - **senza percorso**, per l'alpinismo e gli sport registrati senza
    percorso (`recordOnly`, ADR-0373): il **punto di ritrovo** scelto sulla
    mappa, giorno e ora, una **«Destination»** scritta (al più 80 caratteri:
    «Cima Tosa, normal route»), note e descrizione. «Start» apre la
    registrazione dello sport, senza percorso.
- **Le crea ogni membro**; admin e co-admin possono annullare quelle degli
  altri. Chi esce dal gruppo o è rimosso: le sue uscite in arrivo si
  annullano, con la push di sempre a chi va.
- **Chi le vede**: di partenza **solo i membri**; in un gruppo Public chi
  crea può scegliere **Everyone**. «Followers» non c'è nelle uscite di un
  gruppo.
- Per dire «I'm going» a un'uscita dei soli membri bisogna essere membri.
- **Nell'app** (parte C2, scelte dell'utente del 2026-11-27 e del
  2026-11-28): «New outing» nella pagina del gruppo, per i membri, con
  «With a route» (uno dei Preferiti) e «Without a route» (quando il gruppo
  ha uno sport registrato all'aperto); nel modulo «Create group run» sotto
  il cuore una riga «Group» coi miei gruppi. Il ritrovo senza percorso si
  sceglie come «Pick on map» di Draw: la mappa parte dalla zona del gruppo,
  il segnaposto resta al centro e sotto si sposta la mappa. Le schede delle
  uscite, nella pagina del gruppo (due per riga) e nella fila del Feed,
  sono quelle di TASK-309 B2; senza percorso hanno l'icona dello sport al
  posto della linea e la «Destination» al posto dei km. La pagina
  dell'uscita dice il gruppo, che si apre con un tocco; «Start» di
  un'uscita senza percorso sceglie lo sport e apre la sua registrazione,
  mai sopra un'attività in corso.
- **Il modulo dell'uscita senza percorso** (TASK-537 C, scelta U4
  dell'utente del 2026-12-03): gli sport hanno l'icona a tratto; il
  segnaposto della «Destination» dipende dallo sport («e.g. Riverside loop,
  10 km» per la corsa, «e.g. Lake loop, 60 km» per bici e roller, «e.g.
  Cima Tosa, normal route» per l'alpinismo, …). Il giorno si sceglie da un
  **calendario del mese** che si apre toccando la data: frecce per i mesi
  fra il primo e l'ultimo giorno possibili, i giorni fuori dai limiti
  spenti, l'ora tenuta; l'ora resta su −/+. Sotto «Publish» spento una riga
  dice cosa manca («Still missing: Title, Destination, Meeting point»); lo
  stesso fa «Create» in «New group» («Still missing: Name, Sports, City»).
  In entrambi i moduli la tastiera non copre più i campi.

## 7. Trovare i gruppi

- **Explore**: una sezione **«Groups»** con i gruppi Public e Request la
  cui zona è **entro 50 km** dal telefono (`FEED_NEAR_M`, la regola del
  Feed), filtro per sport e ricerca per nome (la ricerca per nome vale
  ovunque). Senza la posizione del telefono, solo la ricerca. Gli Invite
  only non compaiono mai. **Dove** (parte D, scelta dell'utente del
  2026-11-27): una fila «GROUPS NEAR YOU» **in fondo a Explore**, dopo
  tutto il catalogo, coi gruppi vicini al punto di partenza, il più vicino
  per primo; «See all» apre la pagina «Groups» con la ricerca per nome
  (almeno 2 lettere) e un chip per sport. Senza account la fila non c'è.
- **Feed**: le uscite in arrivo dei miei gruppi entrano nella fila «Group
  runs» (`EVENTI.md` §5) quando la fila c'è (TASK-309 B2). Niente gruppi
  suggeriti nel Feed.
- **Profilo**: una riga **«Groups»** coi gruppi dell'account, **visibile
  solo a sé**.

## 8. Notifiche

| Tipo | Quando | A chi |
|---|---|---|
| `group_outing_new` | un membro crea un'uscita nel gruppo | i membri, non chi la crea, non chi ha messo «Mute» |
| `group_run_soon`, `group_run_changed`, `group_run_cancelled` | come `EVENTI.md` §8 | chi va |
| `group_join_request` | qualcuno chiede di entrare | admin e co-admin |
| `group_join_accepted` | la richiesta è accettata | chi l'ha fatta |
| `group_invite` | admin o co-admin invita | l'invitato |
| `group_deleted` | l'admin cancella il gruppo (parte A3) | i membri; non apre niente |
| `group_message` | un membro scrive nella chat del gruppo (parte E) | i membri, non chi scrive, non chi ha messo «Mute»; al più una ogni 5 minuti per gruppo finché non si legge |

- Valgono l'interruttore «Push notifications» e i blocchi (TASK-262 A).
- **«Mute»**, per ogni gruppo, zittisce `group_outing_new` e, dalla parte E
  (scelta dell'utente del 2026-12-02), `group_message` di quel gruppo.
  Nessun interruttore nuovo nelle impostazioni.
- Nessuno di questi tipi entra nell'email del giorno (TASK-262 B).
- La push porta `{ kind, group_id }` o `{ kind, group_run_id }` e apre la
  pagina del gruppo o dell'uscita; `group_message` apre la chat del gruppo.
- I push di una richiesta (un messaggio, un'uscita nuova o annullata, un
  gruppo cancellato) partono **dopo la risposta**, tutti insieme in un solo
  compito: chi scrive o pubblica non aspetta i membri, fino a 300
  (TASK-543, ADR-0429).

## 9. Alpinismo

- Sempre visibile, sopra «Create» del gruppo e sopra «Publish»
  dell'uscita, quando c'è l'alpinismo (testo approvato dall'utente il
  2026-11-23):

  > Mountaineering is dangerous. MuW doesn't organise, guide or check
  > groups, outings, routes or difficulty, and isn't a mountain guide.
  > Everyone is responsible for their own experience, gear and safety.

- **Nessuna difficoltà né grado dall'app**: solo il testo di chi crea.
- Un gruppo con l'alpinismo è solo Request o Invite only (§3).

## 10. Segnalare, bloccare, sicurezza

- Un gruppo si segnala (`POST /reports`, il tipo nuovo `group`) e la
  segnalazione arriva per email con «Hide it from everyone else»
  (TASK-291): nascosto, lo vedono solo i membri; non entra nessuno di
  nuovo e non compare in Explore. Le uscite si segnalano come oggi
  (`group_run`).
- Blocchi: §3; fra due membri, un blocco toglie l'uno dall'elenco e dalle
  uscite dell'altro, come in `EVENTI.md` §14.
- Ritrovi dal vivo: `EVENTI.md` §10 vale tutto (luogo pubblico, mai a
  casa; MuW non organizza né controlla; tutti su MuW hanno 16 anni o più).

## 11. Privacy

L'appartenenza a un gruppo, il ruolo, le richieste e gli inviti sono dati
nuovi. L'elenco dei membri lo vedono solo i membri; chi non è membro vede
il numero. La riga del profilo la vede solo l'account. Gruppi creati,
appartenenze, richieste e inviti si cancellano con l'account (`ON DELETE
CASCADE`, con il passaggio del ruolo del §4). La riga dell'informativa,
in inglese, da approvare con l'utente nella parte «privacy» prima
dell'OTA:

> If you join or create a group, its members see your name, your photo,
> your role and your posts in the group's sports that they can already
> see. We delete your groups, memberships, requests and invites when you
> delete your account.

La **chat del gruppo** (parte E) aggiunge messaggi e foto che vedono i
membri, da quando sono entrati; si cancellano con l'account e con il
gruppo. Serve una frase nuova nelle cinque lingue, approvata dall'utente e
online **prima dell'OTA** della chat, in una PR a parte.

La **domanda per entrare** (TASK-656) aggiunge la risposta di chi chiede,
letta solo da admin e co-admin e cancellata alla decisione. La frase,
approvata dall'utente il 2026-12-22 nelle cinque lingue
(`tasks/TASK-656.md`), è online prima dell'accensione:

> If a group asks a question of people who ask to join, your answer is
> kept on our server with your request. Only the group's admin and
> co-admins see it: never other members, never in a notification. We
> delete it as soon as your request is accepted, refused or withdrawn, or
> the group is deleted, and when you delete your account.

## 12. I dati

Le tabelle dei gruppi sono della migrazione `0087_groups.sql` (parte A,
`DATABASE.md`); le colonne nuove di `group_runs` sono della
`0090_group_outings.sql` (parte C1).

```
groups
  id            uuid, primaria
  name          text, 1–40
  description   text, al più 500, facoltativo
  sports        text[], 1–3 nomi di runs.activity
  city          text
  area          geography(Point), arrotondato a ~1 km, indice GIST
  access        'public' | 'request' | 'invite'
  created_at, updated_at, hidden_at

group_photos     (group_id, jpeg, updated_at) — quadrata, 256 px

group_members
  group_id → groups ON DELETE CASCADE, user_id → users ON DELETE CASCADE
  role          'admin' | 'coadmin' | 'member'   (un solo admin: indice unico parziale)
  muted         boolean
  joined_at, role_since
  primaria (group_id, user_id)

group_requests   (group_id, user_id, created_at)              — chi chiede

groups, in più (TASK-656, migrazione 0133): join_question  text, al più 120, facoltativo
group_requests, in più (0133):              answer         text, al più 200, facoltativo
group_invites    (group_id, user_id, invited_by, created_at)  — chi è invitato

group_runs (TASK-309), in più:
  group_id      → groups ON DELETE CASCADE, facoltativo
  visibility    anche 'group'
  destination   text, al più 80, facoltativo
  il percorso   facoltativo, solo per le uscite senza percorso

group_messages (parte E, migrazione dal Coordinatore)
  group_id → groups ON DELETE CASCADE, sender_id → users ON DELETE CASCADE
  text (al più 1000), attachment 'photo' o NULL, created_at, hidden_at
group_members, in più: chat_read_at, chat_pushed_at
message_media, in più: group_message_id → group_messages ON DELETE CASCADE
```

Il ruolo di admin passa prima che il suo account si cancelli
(`groups.before_account_delete`, §4); tutto il resto va con l'account
(`ON DELETE CASCADE`).

**Scelte della parte A** (dell'agente, su delega dell'utente; ADR-0402,
precisazione A):

- la foto del gruppo è quadrata, 256 px, come quella del profilo; nelle
  schede una copia piccola;
- passato il ruolo, l'admin di prima diventa membro;
- un gruppo che diventa Public fa entrare chi aveva chiesto (fino a 300);
- invitare chi ha già chiesto lo fa entrare, come una richiesta accettata;
- un co-admin toglie i membri, non gli altri co-admin né l'admin;
- in Explore la ricerca per nome vuole almeno 2 caratteri e vale ovunque;
  senza nome serve la posizione del telefono;
- un admin nascosto da una segnalazione (`users.hidden_at`) è lontano da
  tutti: il suo gruppo non lo vede più nessuno, membri compresi, finché
  resta nascosto;
- «Recent activity» (parte A2) tiene solo i post di una corsa di uno sport
  del gruppo: non i post di sole foto, del sonno o di una scheda;
- la push di una nuova uscita (`group_outing_new`) arriva con le uscite,
  nella parte C.

**Scelte della parte C1** (dell'agente, su delega dell'utente; ADR-0402,
precisazione C):

- un'uscita senza percorso è uno sport registrato all'aperto (non la
  palestra né lo stretching), con la città del gruppo e la
  «Destination» obbligatoria; con un percorso non ha «Destination»;
- un'uscita «Everyone» si vede da fuori finché il gruppo è Public e non
  nascosto: se il gruppo cambia ingresso, torna ai soli membri;
- l'organizzatore riceve `group_run_cancelled` quando la sua uscita la
  annulla l'admin o un co-admin;
- la fila del Feed e il profilo danno le uscite senza percorso e quelle
  dei soli membri solo all'app che lo chiede (`outings=true`): un'app di
  prima non le saprebbe leggere;
- `GET /groups/{id}/outings` dà «Next outings» e «Past outings» come il
  profilo: in arrivo dalla più vicina, le ultime 20 finite.

## 13. Fuori da questa versione

Gruppi a pagamento o quote; classifiche e statistiche di gruppo; badge di
gruppo; uscite che si ripetono; posti limitati e liste d'attesa; uscite di
più giorni; «Add to calendar» (modulo nativo); sottogruppi; gruppi
verificati o di società; il link d'invito che apre l'app (aspetta TASK-482
D e la build nativa). La **chat di gruppo** non è fuori: è la parte E,
dopo le altre (§14, §15).

## 14. Le parti

0 documenti (#1515) → **A** API e migrazione (gruppi, membri, richieste,
inviti, segnalazioni, push; #1538) → **A2** «Recent activity» (#1543) →
**B** app: crea, entra, pagina del gruppo → **C**
uscite di gruppo per più sport, anche senza percorso (tocca i file di
TASK-309: la lista al Coordinatore prima) → **D** Explore e notifiche →
**privacy** (prima dell'OTA) → **E** chat di gruppo: testo e foto, filtro
dei testi su ogni messaggio, segnalazione del messaggio, l'admin cancella.
Nessun modulo nativo: tutto esce con un OTA.

## 15. La chat del gruppo (parte E)

Scelte dell'utente del 2026-12-02 (una domanda alla volta, sì alla
proposta di ognuna); il disegno tecnico è in `tasks/TASK-495.md`, sezione
«Parte E», e in ADR-0402, precisazione E.

- **Una chat per gruppo**, solo per i membri. Si apre dal bottone «Chat»
  della pagina del gruppo e dalla scheda «Messages», dove la chat del
  gruppo sta in mezzo alle conversazioni a due, con la foto del gruppo; i
  non letti entrano nel bollino come oggi.
- **Testo e foto.** Niente video, disegni, post o live in questa versione.
  Ogni testo passa dal **filtro dei testi** (TASK-213): un testo rifiutato
  non parte.
- **Chi entra** vede i messaggi da quando è entrato, non quelli di prima;
  chi è rimosso e rientra riparte da quando rientra. Chi esce o è rimosso
  non legge più; i suoi messaggi restano col suo nome.
- **Notifiche**: `group_message` (§8), al più una ogni 5 minuti per gruppo
  finché non si apre la chat; «Mute» del gruppo la zittisce.
- **Cancellare**: ognuno i suoi messaggi; admin e co-admin quelli di tutti.
  Il messaggio sparisce per tutti, senza segnaposto.
- **Segnalare** un messaggio: il tipo `group_message`, con «Hide it from
  everyone else» nell'email come gli altri (TASK-291). Un blocco fra due
  membri toglie i messaggi dell'uno all'altro, nei due sensi.
- Nessuna ricevuta di lettura, niente «sta scrivendo», niente WebSocket:
  la chat si legge come quella a due (ADR-0279, TASK-498), anche quando ne
  arrivano più di una pagina mentre il telefono è via (TASK-703).
- **Nell'app** (parte E2): la chat aperta dalla pagina del gruppo torna
  alla pagina; aperta da «Messages» o dalla push torna dove si era, e il
  suo titolo apre la pagina del gruppo. Tenendo premuto un messaggio:
  «Delete this message for everyone?» quando si può cancellare, «Report
  this message» per quelli degli altri. Sotto «Mute» la pagina dice «Mute
  stops the news of new outings and of the chat.».
