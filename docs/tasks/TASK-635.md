# TASK-635 — Gli allenamenti nel calendario del telefono

**Stato**: In corso · parte 0 aperta (scelte di forma chiuse; mancano il sì
alla dipendenza, i testi nelle 5 lingue e la riga di privacy)
**ADR**: ADR-0482 (da scrivere alla chiusura della parte 0)
**Branch**: `docs/TASK-635-part-0` (solo documenti, nessuna PR: la raccoglie
il lotto documenti del giorno)

## Obiettivo

Chi usa MuW può accendere, nelle Impostazioni, il collegamento al calendario
del telefono: i giorni dei suoi piani e le attività fatte compaiono come
eventi in un calendario «MuW», accanto agli altri impegni.

## Da dove viene

Chiesto dall'utente il 2026-12-21, parole sue: «Fai un'impostazione che ti
colleghi anche al calendario dell'iPhone … la possibilità di inserire i tuoi
allenamenti in calendario, sia in precedenza che in futuro, se hai un piano
puoi fare tutto il calendario». Numeri dal Coordinatore (fork 7) il
2026-12-21: task nuovo, non una parte di TASK-607 (chiuso); nessuna
migrazione.

## Parte 0 — le scelte (2026-12-21)

Solo documenti, nessun codice.

### 1. Cosa c'è già (visto su `origin/main`, 2026-12-21)

- Nessun accesso al calendario del telefono: `expo-calendar` non è tra le
  dipendenze, nessun documento ne parla.
- La pagina «Apps and devices» delle Impostazioni (TASK-607, ADR-0472) è il
  posto dove stanno i collegamenti ad altre app e dispositivi.
- I giorni futuri esistono già nell'app: piani di palestra (TASK-433) e
  pianificatore (TASK-461, ADR-0371). Le attività fatte, di ogni sport, sono
  quelle del calendario attività (TASK-462, ADR-0372).

### 2. Scelte dell'utente

| # | Domanda | Risposta | Scartato |
| --- | --- | --- | --- |
| 1 | La forma di base | «Sì, così»: voce «Calendario» con un interruttore in «Apps and devices». MuW crea un calendario suo, «MuW», e scrive solo lì: non legge e non tocca gli altri calendari; spegnendo si può togliere tutto. Futuro: tutti i giorni dei piani (palestra e pianificatore) per l'intera durata, aggiornati quando il piano cambia. Passato: ogni attività fatta è un evento (sport, durata, km), più un pulsante «Aggiungi anche le attività passate». | Solo i piani |
| 2 | L'orario dei giorni di piano | «Sì, tutto il giorno»: i giorni futuri sono eventi «tutto il giorno» col nome dell'allenamento («Push · Palestra», «Lungo · 12 km»). Le attività fatte hanno ora di inizio e durata vere. Fatto l'allenamento del piano, l'evento «tutto il giorno» di quel giorno è sostituito da quello vero: niente doppioni. | Un orario scelto dall'utente |
| 3 | Quanto passato | «Sì, tutto»: il pulsante porta dentro tutto lo storico, di ogni sport (anche quelli senza percorso). Prima mostra il numero e chiede conferma. Si può rifare senza doppioni. | Solo gli ultimi 12 mesi |

### 3. Ancora aperto

- **Dipendenza `expo-calendar`** (nuova, nativa): chiesto il sì all'utente
  il 2026-12-21, risposta attesa.
- **Testi nelle 5 lingue**, in chiaro in tabella: voce delle Impostazioni,
  interruttore, pulsante dello storico e sua conferma, togliere tutto, nomi
  degli eventi, e il **testo del permesso del calendario** (iOS).
- **Riga di privacy**: scrivere nel calendario del telefono è un dato che
  esce dall'app verso un'altra app del telefono (e, se l'utente sincronizza
  i calendari, verso il suo account). Testo da approvare; la modifica alla
  pagina di privacy va a turno (Coordinatore).

### 4. Vincoli tecnici (dal Coordinatore, 2026-12-21)

- `expo-calendar` e il testo di permesso in `app.json` spostano il
  fingerprint: il codice resta in **bozza fino al taglio nativo**, come
  TASK-627 A.
- File occupati oggi: `app.json` e `AppsDevicesPage` dalla bozza #2378
  (TASK-627 A), ferma fino al taglio nativo; #2341 (TASK-621 B) è bozza
  nella stessa zona. Prima del codice: lista dei file al Coordinatore, che
  mette in ordine.
- Si prevedono **file nuovi** del task e **una sola riga** in
  `AppsDevicesPage`.
- Solo telefono: nessun server, nessuna migrazione, nessun dato nuovo
  sull'account.

## Cosa fare

1. Chiudere la parte 0: sì alla dipendenza, testi, privacy, ADR-0482.
2. Parte A (codice, in bozza fino al taglio nativo): da definire a parte 0
   chiusa, con lista dei file al Coordinatore.

## Criteri di accettazione

Da scrivere alla chiusura della parte 0.

## File toccati

Parte 0:

```
docs/tasks/TASK-635.md
```

## Fuori scope

- Leggere gli altri calendari dell'utente (per esempio per proporre l'ora
  dell'allenamento).
- Un orario scelto dall'utente per i giorni di piano (scartato, scelta 2).
- Qualsiasi sincronizzazione lato server (Google Calendar, link `.ics`).

## Esito

*(a fine task)*
