# TASK-706 — «Download my data» anche per chi ha una foto

**Stato**: Done (2026-12-26, #2584) · arriva alle persone col passo 55 del
server (sì dell'utente, lo chiede il Coordinatore)
**Fase**: correzione · **Branch**: `fix/TASK-706-data-copy-photos` · numero
dal Coordinatore (fork 7), 2026-12-25 · solo server, nessuna migrazione,
nessun testo nuovo

## Obiettivo

La copia dei propri dati arriva anche a chi ha una foto, e non contiene
messaggi di gruppo che la persona non può leggere.

## Da dove viene

Voce 13 della revisione del codice del 2026-12-25; l'utente ha scelto il
gruppo del server lo stesso giorno: «Sì, passale». La copia è promessa dalla
pagina privacy (ADR-0447, TASK-574).

- **Le foto.** `write_table` teneva aperto nello ZIP il JSON della tabella e
  intanto aggiungeva le foto: uno ZIP ha un solo file aperto alla volta,
  quindi `ValueError`, copia buttata, nessuna notifica. Bastava una foto del
  profilo, di un post, di un attrezzo, o essere in un gruppo con la foto.
- **I messaggi di gruppo.** Entravano tutti quelli dei gruppi in cui si è:
  anche di prima dell'ingresso, nascosti dopo una segnalazione, di persone
  bloccate. La scelta dell'utente del 2026-12-02 è un'altra (`GRUPPI.md` §15).

## Cosa cambia (deciso dall'agente su delega dell'utente)

1. **Il JSON aspetta accanto** (`Archive.beside`): un file senza nome nella
   cartella della copia, copiato nello ZIP quando le foto sono dentro. Vale
   per tutte le tabelle: una strada sola, che ogni copia percorre.
2. **Le righe che possono tenere una foto o un percorso si leggono 5 alla
   volta** (`HEAVY_ROWS`), non 500: un blocco sta in memoria tutto insieme e il
   server non ha swap. Una foto arriva a 2 MB, un messaggio può portare un
   percorso di 20.000 punti. Chi ha una foto arriva alle sue corse per la
   prima volta: misurate 500 corse da 10 km, da +168 MB a +4 MB.
3. **Dei messaggi degli altri, quelli che la chat mostra adesso**:
   `group_chat.seen_media_sql`, la regola già usata per le foto della chat.
   Contiene `SEEN` (ingresso, nascosti, blocchi) e la regola del gruppo: se
   l'admin è bloccato la chat risponde 404, e qui non entra nessun messaggio
   degli altri di quel gruppo (la riga del gruppo e la sua foto sì, come
   prima: si è ancora membri). I propri messaggi restano sempre, anche dei
   gruppi lasciati.
4. **Il tipo `time`** (`_plain`): chi ha creato un'uscita di gruppo che si
   ripete (`group_run_series.local_time`) non riceveva la copia, con o senza
   foto. L'ha trovato la revisione; «Repeats» oggi è solo nell'app di prova.
   Una prova passa in rassegna i tipi di tutte le colonne copiate: un tipo
   nuovo che il JSON non conosce si ferma in CI, non sul server.

I messaggi privati restano come sono: cambiarli è una scelta dell'utente.

## File toccati

```
services/api/shaperoute_api/data_copy.py
services/api/tests/test_data_copy.py
docs/tasks/TASK-706.md
```

`data_copy.py` era anche nella #2539 (TASK-597 A5), entrata per prima: questo
branch parte da un `main` che la contiene.

## Criteri di accettazione

- [x] Un account con foto del profilo, foto in un post, foto di un attrezzo e
      un gruppo con la foto riceve la copia; ogni nome scritto nel JSON è
      nello ZIP, ed è la foto della sua riga.
- [x] Una foto oltre il limite è `null` nel JSON e sta in `left_out`; la copia
      arriva lo stesso.
- [x] Non ci sono messaggi di prima dell'ingresso, nascosti, di una persona
      bloccata (nei due sensi), di un gruppo con l'admin bloccato. Ci sono i
      propri e quelli dopo l'ingresso.
- [x] Ogni tipo di colonna che la copia incontra si scrive nel JSON.

## Dopo il passo 55

- Prova: un account con una foto del profilo chiede la copia e la riceve.
- Chi l'ha chiesta prima non lo sa e deve richiederla: la riga non c'è più.
  Almeno quante sono fallite lo dice il registro del contenitore
  **vecchio**, da leggere prima di sostituirlo (tiene gli ultimi 30 MB):
  `data copies: the copy … was not written`.

## Fuori scope

- Cose di prima, trovate rileggendo:
  - la copia mostra all'autore `hidden_at`, la data in cui un suo post, un
    commento, un messaggio di gruppo o il profilo è stato nascosto dopo una
    segnalazione. ADR-0251 dice che l'autore «non si accorge di niente».
    Decide l'utente se toglierla;
  - una copia interrotta da un riavvio lascia il suo `.part` fino a 7 giorni:
    `keep_only` lo tiene, perché ha l'id di una copia viva, e `_room` non lo
    conta;
  - degli oggetti taggati sulle foto dei post (`drawing_outfit_tags`) entrano
    solo quelli legati a un attrezzo (`gear_id`). Quelli scritti a mano no: la
    chiave verso la foto è su due colonne, e la copia segue le chiavi su una.

## Esito

In `main` con la #2584 (`60fa3ef4`), CI verde. La copia si scrive anche con le
foto di profilo, post, attrezzi e gruppi, e per chi ha creato un'uscita che si
ripete; dei messaggi di gruppo degli altri ha solo quelli che la chat mostra.
Sei prove nuove, che sul codice di prima falliscono tutte. Precisazione in
ADR-0447 e in `docs/API.md`. Restano il passo 55 con la prova qui sopra e le
tre cose di prima in «Fuori scope», ancora senza numero.
