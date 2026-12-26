# TASK-724 — La copia dei propri dati, completa

**Stato**: Todo · numero dal Coordinatore (fork 7), 2026-12-27 · una PR sola,
si unisce **dopo il passo 55** del server, esce col passo 56
**Fase**: correzione · **Branch**: `fix/TASK-724-complete-data-copy` · solo
server, senza migrazione se possibile, nessun testo nuovo

## Obiettivo

«Download my data» contiene tutto quello che la persona ha scritto. Di ogni
tabella del database è scritto se entra o perché resta fuori, e una prova
diventa rossa quando una migrazione nuova non lo decide.

## Contesto da leggere

- `docs/tasks/TASK-706.md`: la correzione di prima e le tre cose lasciate.
- ADR-0447 in `docs/DECISIONS.md` (`grep -n "ADR-0447"`): cosa entra e perché.
- `services/api/shaperoute_api/data_copy.py`: `USER_COLUMNS`,
  `SKIPPED_TABLES`, `EXTRA`, `conditions`, `Archive`, `make_next`, `sweep`.

## Com'è oggi (letto su `main` b48eb473, migrazioni fino alla 0140)

102 tabelle: 88 nella copia, 4 in `SKIPPED_TABLES` col motivo, **10 fuori
senza che sia scritto da nessuna parte**. Una sola entra a metà.

- **A metà: `drawing_outfit_tags`**, gli oggetti che uno tagga sulle foto dei
  suoi post. `conditions` ci arriva solo da `gear_id`, che può essere vuoto:
  entrano quelli legati a un attrezzo, non quelli scritti a mano (marca,
  modello, link). La chiave vera, `(drawing_id, n)` verso `drawing_photos`, è
  su due colonne, e `read_catalog` legge solo quelle su una. Con loro mancano i
  conteggi in `outfit_tag_clicks`.
- **Fuori senza motivo scritto**, con la proposta di motivo:

| Tabella | Perché resta fuori |
|---|---|
| `drawn_routes` | i percorsi disegnati dal motore, senza chi li ha chiesti (ADR-0086, ADR-0256) |
| `email_stops` | l'impronta SHA-256 di un indirizzo che non vuole email: non dice di quale account è, può essere di chi non usa MuW |
| `report_links_used` | i numeri dei link firmati già usati |
| `outfit_blocked_domains` | i siti vietati nei link, scritti da chi gestisce MuW |
| `style_posts`, `post_product_tags`, `product_tag_clicks` | MuW Style: post di MuW e conteggi al giorno, nessun account (ADR-0326) |
| `ski_resorts`, `flying_sites`, `water_sport_spots` | luoghi, da OpenStreetMap e altre fonti |

- Già a posto, controllato: nessuna colonna che parla di una persona è senza
  chiave verso `users`, tranne indirizzi email già copiati o segreti; l'altra
  chiave su due colonne (`game_contributions`) ha il suo `user_id`; sul disco
  ci sono solo i file dei messaggi, privati e di gruppo, già copiati.

## Cosa fare

1. **Gli oggetti taggati, tutti.** Strada consigliata: una riga in `EXTRA` per
   `drawing_outfit_tags`, i disegni dell'account. `outfit_tag_clicks` segue da
   sola. In alternativa, `read_catalog` impara le chiavi su due colonne.
2. **Un motivo per ogni tabella fuori.** Le dieci in `SKIPPED_TABLES`, col
   motivo; il commento sopra parla solo di tabelle con una colonna su `users`,
   va allargato.
3. **La prova che decide.** Rossa quando una tabella del catalogo non è né in
   `conditions` né in `SKIPPED_TABLES`, quando una è in tutte e due, e quando
   una tabella senza colonne su `users` si raggiunge solo da chiavi che possono
   essere vuote (è il caso di oggi). Il messaggio dice cosa scrivere e dove.
4. **I `.part` rimasti.** Una copia interrotta da un riavvio lascia
   `.<id>.zip.<hex>.part`: `keep_only` lo tiene finché vive la riga (7 giorni),
   `_room` non lo conta, con le foto può arrivare a 2 GB. Il lavoratore è uno
   solo: all'inizio di `make_next` nessuna copia è in corso, quindi ogni
   `.part` nella cartella è un resto e si può togliere. `keep_only` è anche dei
   messaggi: non cambiarlo.
   Da valutare nello stesso punto: una copia che fa morire il processo
   riparte da capo a ogni avvio, per sempre. Fermarsi dopo qualche tentativo,
   se si riesce senza una colonna nuova.
5. **`hidden_at`, solo se l'utente dice di toglierla.** Domanda fatta
   all'utente il 2026-12-27, risposta non ancora arrivata; proposta: lasciarla.
   Se dice di toglierla: `SECRET_COLUMNS` per ciò che l'app nasconde in
   silenzio (`drawings`, `comments`, `users`: ADR-0251; `group_messages`,
   `messages`, `group_runs`: da leggere uno per uno). Non per gli oggetti
   taggati, che nell'app il proprietario vede sbiaditi, né per gli attrezzi:
   l'API gli dice già `hidden`. Senza risposta, la PR va avanti senza questo
   punto.

## Criteri di accettazione

- [ ] Un account con un oggetto taggato a mano e uno legato a un attrezzo li
      trova tutti e due nella copia, coi loro conteggi; quelli di un altro no.
- [ ] Ogni tabella del catalogo entra o ha un motivo scritto; la prova è rossa
      con una tabella nuova non decisa (provarlo con una tabella finta).
- [ ] Un `.part` lasciato da un riavvio non c'è più dopo la copia seguente, che
      arriva lo stesso; il file di una copia pronta resta.
- [ ] Le prove nuove falliscono sul codice di `main`, per il motivo giusto.

## File toccati

```
services/api/shaperoute_api/data_copy.py
services/api/tests/test_data_copy.py
docs/tasks/TASK-724.md
```

Se ne serve un altro, chiedere al Coordinatore. DECISIONS (una precisazione in
fondo ad ADR-0447), API.md e COMPLETATI vanno su un ramo documenti, dopo.

## Attenzioni

- **Migrazioni in arrivo**: 0141 (TASK-692 A), 0142 (TASK-709), 0143 (TASK-690
  C2, solo una colonna `jsonb` in `gym_plans`), 0144 (TASK-597 A6). Prima del
  push unire `main` e guardare i rami che non sono ancora dentro: chi aggiunge
  una tabella dopo questa PR deve deciderla nella propria.
- **I messaggi privati non si toccano** (`EXTRA["messages"]`): è una scelta
  dell'utente. Oggi contengono anche quelli nascosti dopo una segnalazione.
- Una colonna `bytea` viene scritta come foto `.jpg`: per questo `email_stops`
  non si copia «così com'è».
- `test_data_copy.py` intero col database: 25 prove, circa 95 s sul Mac, solo
  con `pesante.sh`. Per provarle contro il modulo di `main` senza un altro
  checkout: la nota di memoria `python-tests-in-worktree`.

## Fuori scope

- I messaggi privati nascosti o di prima di un blocco.
- Il limite di una copia al giorno, i tetti in GB, l'app.
- Un «leggimi» nello ZIP: sarebbe un testo da approvare (ADR-0447, punto 6).

## Esito

*(si compila a fine task)*
