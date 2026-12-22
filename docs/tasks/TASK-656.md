# TASK-656 — La domanda per chi chiede di entrare in un gruppo

**Stato**: In corso · parte 0 (solo documenti) chiusa il 2026-12-22: le sei
scelte dell'utente, i nove testi e la frase della privacy approvati sono
scritti qui; prossimo: la parte A (server, migrazione 0133) al via del
Coordinatore sulla lista dei file, dopo #2420 (610 B2), 626 B, 632 e 641 su
`groups.py`.
**Fase**: 5 · **Branch**: `docs/TASK-656-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0490 (accettata il 2026-12-22; numero dal Coordinatore, fork 7) ·
**Migrazione**: `0133` per la parte A, solo additiva (riservata dal
Coordinatore il 2026-12-22; il file si scrive solo nella PR della parte A)
**Rimanda a**: TASK-495 / ADR-0402 (i gruppi, `GRUPPI.md` §2, §3, §4, §8,
§11, §12), TASK-213 (il filtro dei testi), TASK-482 (gli inviti), TASK-610,
TASK-612, TASK-626, TASK-632 (le uscite: altra fila di file).
**Vengono dopo, sugli stessi file**: TASK-657 «Join with a code» e TASK-660
«Our routes» (`groups.py`).

## Obiettivo

In un gruppo **Request**, l'admin scrive **una domanda** («What pace do you
usually run?»). Chi tocca «Join» la vede e risponde in una riga; admin e
co-admin leggono la risposta accanto al nome, in «Requests». La risposta la
vedono **solo admin e co-admin** e **si cancella** quando la richiesta è
accettata, rifiutata o ritirata.

## Da dove viene

Lo studio del 2026-12-22c sui tre filoni (item 5, «Gruppi — la domanda per
entrare»); l'utente il 2026-12-22: «Sì, tutte e 5». Sessione avviata da
Pompo (local_bc1a9101).

**Perché**: un run club o un gruppo di volo accetta chi è del livello
giusto; oggi l'admin vede solo un nome e deve scrivere in privato a ognuno.

**Doppioni** (ricontrollati il 2026-12-22 su `origin/main` d2e5c549): nel
codice `group_requests` ha solo `(group_id, user_id, created_at)` e `POST
/groups/{id}/join` non ha corpo; nessuna stringa «join question» nelle
traduzioni; nessun task file, PR o branch «TASK-656» o «join question».
`GRUPPI.md` §13 non la esclude.

**Da non fare** (dallo studio): una domanda che chiede **dati personali**
(telefono, indirizzo, email, salute), e risposte visibili ai membri.

## Cosa vede l'utente (proposta, da confermare con le domande)

- **L'admin**, in «Edit» (`GroupForm.tsx`), solo con ingresso **Request**:
  il campo «Question for who asks to join», facoltativo, una riga, e sotto
  la riga «Don't ask for phone numbers or addresses.».
- **Chi chiede**: tocca «Join» → un foglio con la domanda e il campo «Your
  answer» → «Send request». Sotto: «Only the group's admins see your answer.
  It's deleted once they decide.». Poi «Requested», come oggi.
- **Admin e co-admin**, in «Requests» (`GroupRequests.tsx`): sotto il nome
  di chi chiede, «Answer: {text}».
- La push `group_join_request` resta com'è: **senza** la risposta (si
  legge sulla schermata bloccata).
- Un gruppo senza domanda funziona come oggi: «Join» manda la richiesta
  subito.

## Come funziona oggi (da riusare)

- `groups.py`: `join` (Public o invitato → dentro; altrimenti
  `INSERT INTO group_requests` + push `group_join_request` ad admin e
  co-admin), `requests` (la pagina «Requests», solo admin e co-admin,
  `_admin_or_co`), `accept` (`_add`, che cancella richiesta e invito),
  `refuse` (`DELETE`), `leave` (ritira la richiesta, `_forget`), `invite`
  (chi aveva chiesto entra), `change` (un gruppo che diventa Public fa
  entrare chi aveva chiesto).
- **Ogni decisione cancella già la riga** di `group_requests`: una risposta
  tenuta su quella riga se ne va con lei, senza codice in più.
- Il filtro dei testi: `comment_filter.check_comment` (TASK-213), già usato
  per nome e descrizione del gruppo (`checked`).
- Account cancellato: `ON DELETE CASCADE`; copia dei dati:
  `data_copy.py` (`("group_requests", "user_id"): "own"`).
- App: `groups/GroupForm.tsx`, `groups/GroupPage.tsx` («Join»),
  `groups/GroupRequests.tsx`, `groups/groupsApi.ts`, i tipi in
  `packages/shared-types` e la fixture `group-request.json`.

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 0. Forma del codice (indicazione del Coordinatore, 2026-12-22)

`groups.py` ha davanti #2420 (610 B2), 626 B, 632 e 641: la parte A mette
domanda e risposta in un **modulo nuovo** del server (lettura, scrittura,
regole, filtro) e l'aggancio a `groups.py` (`join`, `change`, `requests`,
il dettaglio) in **un commit finale**, piccolo, al via del Coordinatore
con la lista dei file.

### 1. Dati (migrazione 0133, solo additiva)

```
groups          + join_question  text NULL   una riga, al più N caratteri
group_requests  + answer         text NULL   una riga, al più M caratteri
```

- La risposta vive **sulla riga della richiesta**: accetta, rifiuta,
  ritira, invito, gruppo che diventa Public, gruppo cancellato, account
  cancellato la portano via tutti, come oggi.
- Le richieste di prima restano senza risposta (`NULL`).

### 2. Rotte

- `PUT /groups/{id}/membership` («Join») accetta un corpo facoltativo
  `{ "answer": "…" }`.
  Senza corpo (l'app di prima) la richiesta parte **senza risposta**, come
  oggi: un'app vecchia non resta chiusa fuori. Con il corpo e una domanda
  sul gruppo, le regole della risposta (domanda 2) valgono; il testo passa
  dal filtro (422 `comment_rejected`).
- `PUT /groups/{id}/join-question` `{ "question": … }`, solo l'admin;
  `null` o vuoto = tolta. Passa dal filtro e dalla regola sui dati
  personali (domanda 6). **Una rotta a sé** (scelta della parte A, al
  posto del campo in `PUT /groups/{id}`): un'app di prima che modifica il
  gruppo non può cancellare la domanda, e `group.json` / `GroupDetail`
  restano com'erano.
- `GET /groups/{id}/join-question`: la domanda a chi vede il gruppo e può
  chiedere (Request, non membro) e ad admin e co-admin; agli altri `null`.
- `GET /groups/{id}/requests`: ogni persona porta `answer` (o `null`).
  Solo admin e co-admin, come oggi.
- La push `group_join_request` non cambia.

### 3. App

`GroupForm.tsx` (il campo), `GroupPage.tsx` (il foglio della risposta
prima di «Join»), `GroupRequests.tsx` (la riga «Answer»), `groupsApi.ts`,
tipi e fixture. Nessun modulo nativo: esce con un OTA. La lista esatta dei
file va al Coordinatore prima della parte B (`GroupPage.tsx` è anche delle
foto del gruppo).

### 4. Privacy

La risposta è testo libero di chi chiede, letto dagli amministratori del
gruppo. Da scrivere nella frase (dopo le scelte):

- **chi la vede**: solo admin e co-admin del gruppo, in «Requests»; mai i
  membri, mai chi è fuori, mai nella push;
- **per quanto resta**: finché la richiesta è in attesa;
- **richiesta accettata, rifiutata o ritirata** (e invito, gruppo che
  diventa Public o cancellato): la risposta si cancella con la richiesta;
- **account cancellato**: si cancella con l'account (`ON DELETE CASCADE`).

Una frase nuova nel paragrafo «Groups» (`about/content/*`,
`site/privacy`), nelle cinque lingue, approvata dall'utente e online
**prima** dell'accensione. La copia dei dati: la risposta è di chi chiede
(già «own» su `group_requests`); la domanda è del gruppo.

## Le parti

**0** questo file, le scelte, i testi → **A** server: migrazione, rotte,
fixture, test (dopo 610 B2, 626 B, 632, 641 su `groups.py`, al via del
Coordinatore) + il passo sul server col sì dell'utente → **B** app (spenta)
→ **privacy** (frase online) → **C** accensione col sì dell'utente.

## Scelte dell'utente

1. **Risposta obbligatoria** (2026-12-22, «Sì, obbligatoria»): se il gruppo
   ha una domanda, «Send request» resta spento finché il campo è vuoto e il
   server risponde 422 a un corpo senza risposta. Le richieste delle app di
   prima (senza corpo) passano senza risposta.
2. **Lunghezze** (2026-12-22, «Sì, 120 e 200»): domanda al più **120**
   caratteri, risposta al più **200**, una riga ciascuna (niente a capo).
3. **Chi la vede** (2026-12-22, «Sì, solo loro»): solo admin e co-admin,
   in «Requests», sotto il nome. Mai nella push `group_join_request`, mai
   ai membri né a chi è fuori, mai dopo l'ingresso.
4. **Quando si cancella** (2026-12-22, «Sì, si cancella»): alla decisione,
   senza copia: accettata, rifiutata, ritirata, invito di chi aveva
   chiesto, gruppo che diventa Public, gruppo cancellato, account
   cancellato. Se l'admin cambia o toglie la domanda, le risposte già date
   restano fino alla decisione.
5. **Cosa vede chi chiede** (2026-12-22, «Sì, così»): «Join» apre un foglio
   dal basso con la domanda, il campo «Your answer», la riga «Only the
   group's admins see your answer. It's deleted once they decide.» e
   «Send request» (spento col campo vuoto); poi «Requested» come oggi. La
   risposta non si modifica: si ritira e si rimanda. La domanda non compare
   sulla pagina del gruppo prima di «Join». Senza domanda, «Join» come
   oggi.
6. **Guardia sui dati personali** (2026-12-22, «Sì, tutte e tre»): (a) la
   riga sotto il campo dell'admin; (b) il filtro dei testi (TASK-213) su
   domanda e risposta; (c) sul server, **solo per la domanda**, un
   controllo deterministico senza AI: rifiutata (422) se contiene un
   numero di telefono, un'email, un link o una parola di una lista corta
   nelle cinque lingue (telefono, indirizzo, email, data di nascita e
   simili). Il resto si segnala con «Report» sul gruppo.

## Testi e privacy (cinque lingue, da approvare)

Approvati dall'utente il 2026-12-22 («Sì, approvati»), nelle cinque
lingue scritte in chat; francese col «tu» (TASK-590 B1). La frase P va nel
paragrafo «Groups» di `about/content/*` e `site/privacy`, online prima
dell'accensione (turno privacy del Coordinatore).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 campo dell'admin | Question for people asking to join | Domanda per chi chiede di entrare | Frage an alle, die beitreten möchten | Question pour qui demande à rejoindre | Pregunta para quien pide unirse |
| 2 esempio nel campo | e.g. What pace do you usually run? | es. A che ritmo corri di solito? | z. B. In welchem Tempo läufst du meistens? | ex. À quelle allure cours-tu d'habitude ? | p. ej. ¿A qué ritmo sueles correr? |
| 3 riga sotto il campo | Don't ask for phone numbers, addresses, emails or health details. | Non chiedere numeri di telefono, indirizzi, email o dati sulla salute. | Frag nicht nach Telefonnummern, Adressen, E-Mails oder Gesundheitsdaten. | Ne demande pas de numéros de téléphone, d'adresses, d'e-mails ni d'informations de santé. | No pidas números de teléfono, direcciones, correos ni datos de salud. |
| 4 domanda rifiutata | Questions can't ask for contact or personal details. | La domanda non può chiedere contatti o dati personali. | Die Frage darf nicht nach Kontaktdaten oder persönlichen Daten fragen. | La question ne peut pas demander de coordonnées ni de données personnelles. | La pregunta no puede pedir datos de contacto ni personales. |
| 5 campo di chi chiede | Your answer | La tua risposta | Deine Antwort | Ta réponse | Tu respuesta |
| 6 riga nel foglio | Only the group's admins see your answer. It's deleted once they decide. | Solo gli admin del gruppo vedono la tua risposta. Si cancella appena decidono. | Nur die Admins der Gruppe sehen deine Antwort. Sie wird gelöscht, sobald sie entschieden haben. | Seuls les admins du groupe voient ta réponse. Elle est supprimée dès qu'ils ont décidé. | Solo los admins del grupo ven tu respuesta. Se borra en cuanto decidan. |
| 7 bottone | Send request | Invia richiesta | Anfrage senden | Envoyer la demande | Enviar solicitud |
| 8 in «Requests» | Answer: {text} | Risposta: {text} | Antwort: {text} | Réponse : {text} | Respuesta: {text} |
| 9 richiesta da app vecchia | No answer | Nessuna risposta | Keine Antwort | Pas de réponse | Sin respuesta |
| P privacy, «Groups» | If a group asks a question of people who ask to join, your answer is kept on our server with your request. Only the group's admin and co-admins see it: never other members, never in a notification. We delete it as soon as your request is accepted, refused or withdrawn, or the group is deleted, and when you delete your account. | Se un gruppo fa una domanda a chi chiede di entrare, la tua risposta resta sul nostro server con la tua richiesta. La vedono solo l'admin e i co-admin del gruppo: mai gli altri membri, mai in una notifica. La cancelliamo appena la richiesta è accettata, rifiutata o ritirata, o il gruppo è cancellato, e quando cancelli il tuo account. | Wenn eine Gruppe allen, die beitreten möchten, eine Frage stellt, speichern wir deine Antwort mit deiner Anfrage auf unserem Server. Nur der Admin und die Co-Admins der Gruppe sehen sie: nie andere Mitglieder, nie in einer Benachrichtigung. Wir löschen sie, sobald deine Anfrage angenommen, abgelehnt oder zurückgezogen oder die Gruppe gelöscht wird, und wenn du dein Konto löschst. | Si un groupe pose une question à qui demande à le rejoindre, ta réponse est conservée sur notre serveur avec ta demande. Seuls l'admin et les co-admins du groupe la voient : jamais les autres membres, jamais dans une notification. Nous la supprimons dès que ta demande est acceptée, refusée ou retirée, ou que le groupe est supprimé, et quand tu supprimes ton compte. | Si un grupo hace una pregunta a quien pide unirse, tu respuesta se guarda en nuestro servidor con tu solicitud. Solo el admin y los co-admins del grupo la ven: nunca los demás miembros, nunca en una notificación. La borramos en cuanto tu solicitud se acepta, se rechaza o se retira, o el grupo se borra, y cuando borras tu cuenta. |

## Criteri di accettazione (parte 0)

- [x] Le sei scelte dell'utente scritte qui.
- [x] Testi visibili e frase della privacy approvati in chat nelle cinque
      lingue (2026-12-22).
- [x] ADR e numero di migrazione dal Coordinatore scritti qui (ADR-0490, 0133).
- [x] `GRUPPI.md` aggiornato (§3, §11, §12) nel lotto docs; ADR-0490 in
      `DECISIONS.md`; riga in `INDEX.md` e in `STATUS.md`.

## File toccati (parte 0)

```
docs/tasks/TASK-656.md   (nuovo)
docs/DECISIONS.md        (ADR-0490: voce e riga nell'indice)
docs/GRUPPI.md           (§3 la domanda, §11 la privacy, §12 i dati)
docs/INDEX.md            (una riga)
docs/STATUS.md           (la voce del task)
```
