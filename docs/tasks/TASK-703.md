# TASK-703 — Chat aperta: i messaggi in mezzo spariscono

**Stato**: Done — PR #2583 in `main` (cb6affd6, 2026-12-26)
**Fase**: 5 · numero dal Coordinatore il 2026-12-25

## Obiettivo

Voce 7 della rilettura del codice del 2026-12-25
(`out/scan-2026-12-25-codice/PROPOSTE.md`; l'utente: «Sì, passalo»).
Chat aperta, telefono bloccato, arrivano 35 messaggi: al ritorno si vedevano
i 20 più nuovi e i vecchi, mai i 15 in mezzo, che risultavano letti.
Tornavano solo chiudendo e riaprendo la chat. Vale per la chat di gruppo e
per la conversazione a due.

## La causa

La pagina riletta (20 messaggi) andava sopra quelli tenuti senza chiedersi se
in mezzo mancava qualcosa, e `next` restava quello vecchio, sotto i messaggi
vecchi: scorrendo in su il buco non si chiedeva mai.

## Cosa fa

- `messages/conversationReading.ts`, `leavesGap(upTo, next)`: la chat ricorda
  fin dove è completa (`latest` dell'ultima risposta). Se la pagina finisce
  sopra quel posto (`next` dopo `latest`, per istante e poi per id) può
  esserci un buco. Un posto che manca o non si legge vale come un buco.
- Con un buco la chat riparte dalla pagina nuova e dal suo `next`, come
  quando si apre. Il resto torna scorrendo, in ordine e senza doppi.
- Chi legge i messaggi vecchi non viene spostato dal taglio: la chat aspetta
  che torni in fondo, poi rilegge la pagina. Intanto non chiede altro e non
  segna letto quello che non mostra.
- Chi scrive va sempre in fondo, anche se la chat non aspettava ancora: la
  pagina del ritorno può essere in viaggio, e il server segna già letto a
  ogni invio. Va in fondo anche la chat aperta di cui si tocca la notifica.
- Nel gruppo, un «letto» che aspetta i suoi 5 secondi parte quando si lascia
  l'app: più tardi segnerebbe anche quello che arriva nel frattempo.
- Una pagina vecchia ancora in viaggio quando la chat riparte si lascia
  cadere (`GroupChat.tsx`, `ConversationScreen.tsx`, `loadOlder`).
- Nessun testo nuovo, nessuna modifica al server: basta un OTA.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- Un messaggio tenuto che è anche nella pagina non prova che non manchi
  nulla: il proprio, appena inviato, sta sopra a tutto. Per questo `latest`.
- Il buco non si riempie da solo con tante richieste (200 messaggi sono 10
  pagine): bastano le pagine che si chiedono già scorrendo.
- Con 20 messaggi esatti il buco non c'è, ma la pagina da sola non lo dice:
  si riparte lo stesso e non si perde nulla.
- L'avviso «nuovi messaggi» dentro la chat non esiste: aspettare il fondo era
  la via più piccola (Coordinatore, 2026-12-26).

## File toccati

- `apps/mobile/src/groups/groupChatReading.ts`, `groupChatReading.test.ts`
- `apps/mobile/src/groups/GroupChat.tsx`, `GroupChat.test.tsx`
- `apps/mobile/src/messages/conversationReading.ts`, `conversationReading.test.ts`
- `apps/mobile/src/messages/ConversationScreen.tsx`, `ConversationReading.test.tsx`
- `docs/tasks/TASK-703.md` (nuovo)

## Prove

Per le due chat, contro un server finto con pagine da 20: 19, 20, 21, 35, 45 e
200 messaggi arrivati; il proprio messaggio in cima; una pagina vecchia in
viaggio; una persa a metà; messaggi cancellati; chi legge in su; un invio
mentre la chat aspetta e uno che risponde prima della pagina del ritorno; la
notifica della chat aperta. Rilettura indipendente:
`out/coordinatore/review-2583.md` (checkout principale).

## Resta fuori

- Fino a 20 messaggi nuovi vanno in cima anche mentre si legge in su, come
  prima: la lista può scorrere della loro altezza.
- Due messaggi nello stesso millisecondo, proprio al bordo della pagina: il
  più vecchio può sparire dalla chat aperta. C'era già: `merged` e
  `mergedGroup` confrontano i millisecondi, il server i microsecondi e poi
  l'id. Rimedio: confrontare con `next`, come `leavesGap`.
- Mentre la chat aspetta il fondo, un messaggio cancellato da altri o una
  live finita restano sullo schermo com'erano.
- Da provare sul telefono: se la lista riportata a 0 dal sistema (tastiera
  chiusa, schermo girato) manda l'evento di scorrimento.

## Esito

Fatto: con la chat aperta, i messaggi arrivati mentre il telefono è via ci
sono tutti, anche oltre i 20, nella chat di gruppo e in quella a due. Esce
con il prossimo OTA; resta la prova sul telefono, nella guida per l'utente.
