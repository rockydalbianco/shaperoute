# TASK-635 — Gli allenamenti nel calendario del telefono

**Stato**: In corso · parte 0 chiusa il 2026-12-21 (scelte, dipendenza,
testi e privacy approvati) · prossimo: parte A, in bozza fino al taglio nativo
**ADR**: ADR-0482 (Accettata, 2026-12-21)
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

### 2b. Dipendenza nuova

`expo-calendar` (nativa, modulo ufficiale di Expo): **sì dell'utente il
2026-12-21** («Sì, aggiungilo»), detto che arriva solo con un build nuovo e
che porta un permesso in più.

### 2c. Testi (approvati dall'utente il 2026-12-21, «Approvo»)

| # | Dove | en | it | de | es | fr |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Voce in «Apps and devices» | Calendar | Calendario | Kalender | Calendario | Calendrier |
| 2 | Sotto la voce | Your plans and activities in your phone's calendar | I tuoi piani e le tue attività nel calendario del telefono | Deine Pläne und Aktivitäten im Kalender deines Handys | Tus planes y actividades en el calendario del teléfono | Tes plans et activités dans le calendrier du téléphone |
| 3 | Interruttore | Add to calendar | Aggiungi al calendario | Zum Kalender hinzufügen | Añadir al calendario | Ajouter au calendrier |
| 4 | Spiegazione | MuW creates a calendar called «MuW» and writes only there. It doesn't touch your other calendars. | MuW crea un calendario chiamato «MuW» e scrive solo lì. Non tocca gli altri tuoi calendari. | MuW legt einen Kalender namens «MuW» an und schreibt nur dort. Deine anderen Kalender bleiben unberührt. | MuW crea un calendario llamado «MuW» y solo escribe ahí. No toca tus otros calendarios. | MuW crée un calendrier appelé «MuW» et n'écrit que là. Il ne touche pas à tes autres calendriers. |
| 5 | Pulsante storico | Add past activities too | Aggiungi anche le attività passate | Auch frühere Aktivitäten hinzufügen | Añadir también las actividades pasadas | Ajouter aussi les activités passées |
| 6 | Conferma storico | Add {n} activities to the calendar? | Aggiungere {n} attività al calendario? | {n} Aktivitäten zum Kalender hinzufügen? | ¿Añadir {n} actividades al calendario? | Ajouter {n} activités au calendrier ? |
| 7 | Bottone della conferma | Add | Aggiungi | Hinzufügen | Añadir | Ajouter |
| 8 | Dopo | {n} activities added | {n} attività aggiunte | {n} Aktivitäten hinzugefügt | {n} actividades añadidas | {n} activités ajoutées |
| 9 | Togliere tutto | Remove everything from the calendar | Togli tutto dal calendario | Alles aus dem Kalender entfernen | Quitar todo del calendario | Tout retirer du calendrier |
| 10 | Conferma togliere | Remove the «MuW» calendar and all its events? Your activities stay in MuW. | Togliere il calendario «MuW» e tutti i suoi eventi? Le tue attività restano in MuW. | Den Kalender «MuW» und alle seine Termine entfernen? Deine Aktivitäten bleiben in MuW. | ¿Quitar el calendario «MuW» y todos sus eventos? Tus actividades siguen en MuW. | Retirer le calendrier «MuW» et tous ses événements ? Tes activités restent dans MuW. |
| 11 | Permesso negato | MuW can't write to the calendar. Allow it in Settings › MuW › Calendars. | MuW non può scrivere nel calendario. Consentilo in Impostazioni › MuW › Calendari. | MuW kann nicht in den Kalender schreiben. Erlaube es unter Einstellungen › MuW › Kalender. | MuW no puede escribir en el calendario. Permítelo en Ajustes › MuW › Calendarios. | MuW ne peut pas écrire dans le calendrier. Autorise-le dans Réglages › MuW › Calendriers. |
| 12 | Permesso del calendario (iOS) | MuW adds your plan days and your finished activities to a calendar called «MuW» on this phone. It uses only that calendar. | MuW aggiunge i giorni dei tuoi piani e le attività fatte a un calendario chiamato «MuW» su questo telefono. Usa solo quel calendario. | MuW trägt deine Plantage und deine abgeschlossenen Aktivitäten in einen Kalender namens «MuW» auf diesem Handy ein. Es nutzt nur diesen Kalender. | MuW añade los días de tus planes y tus actividades terminadas a un calendario llamado «MuW» en este teléfono. Solo usa ese calendario. | MuW ajoute les jours de tes plans et tes activités terminées à un calendrier appelé «MuW» sur ce téléphone. Il n'utilise que ce calendrier. |

I titoli degli eventi riusano nomi che l'app ha già (nome
dell'allenamento · sport): nessun testo nuovo.

**Nota sul permesso (da verificare in parte A).** Per creare un calendario
proprio e aggiornare o togliere i suoi eventi iOS chiede l'accesso
«completo» ai calendari, non quello di sola scrittura: la finestra di iOS
dirà quindi «accesso completo». Per questo i testi 4 e 12 promettono ciò
che MuW fa («usa solo quel calendario»), non ciò che iOS tecnicamente
concede.

### 2d. Riga di privacy (approvata dall'utente il 2026-12-21, «Approvo»)

Sezione nuova della pagina di privacy (`site/privacy/**`), dopo «Apple
Health and Health Connect». La modifica alla pagina va a turno
(Coordinatore).

| Lingua | Titolo | Testo |
| --- | --- | --- |
| en | Your phone's calendar | Once you turn on «Add to calendar», MuW creates a calendar called «MuW» on your phone and writes there the days of your plans and the activities you saved: the sport, the name of the workout, when it started and ended, and the distance. Nothing new goes to our server. MuW uses only that calendar: it does not read or change your other events. If your phone keeps its calendars in iCloud, Google or another account, the «MuW» calendar goes there too and follows that account's rules. «Remove everything from the calendar» deletes the calendar and all its events. |
| it | Il calendario del telefono | Quando accendi «Aggiungi al calendario», MuW crea sul telefono un calendario chiamato «MuW» e ci scrive i giorni dei tuoi piani e le attività che hai salvato: lo sport, il nome dell'allenamento, quando è iniziato e finito, e la distanza. Al nostro server non va niente di nuovo. MuW usa solo quel calendario: non legge e non cambia gli altri tuoi eventi. Se il telefono tiene i calendari su iCloud, Google o un altro account, anche il calendario «MuW» va lì e segue le regole di quell'account. «Togli tutto dal calendario» cancella il calendario e tutti i suoi eventi. |
| de | Der Kalender deines Handys | Sobald du «Zum Kalender hinzufügen» einschaltest, legt MuW auf deinem Handy einen Kalender namens «MuW» an und trägt dort die Tage deiner Pläne und deine gespeicherten Aktivitäten ein: die Sportart, den Namen des Trainings, Beginn und Ende sowie die Distanz. An unseren Server geht nichts Neues. MuW nutzt nur diesen Kalender: Deine anderen Termine liest und ändert es nicht. Wenn dein Handy seine Kalender in iCloud, Google oder einem anderen Konto führt, landet auch der Kalender «MuW» dort und folgt den Regeln dieses Kontos. «Alles aus dem Kalender entfernen» löscht den Kalender und alle seine Termine. |
| es | El calendario de tu teléfono | Cuando activas «Añadir al calendario», MuW crea en tu teléfono un calendario llamado «MuW» y escribe ahí los días de tus planes y las actividades que has guardado: el deporte, el nombre del entrenamiento, cuándo empezó y terminó, y la distancia. A nuestro servidor no va nada nuevo. MuW solo usa ese calendario: no lee ni cambia tus otros eventos. Si tu teléfono guarda sus calendarios en iCloud, Google u otra cuenta, el calendario «MuW» también va allí y sigue las reglas de esa cuenta. «Quitar todo del calendario» borra el calendario y todos sus eventos. |
| fr | Le calendrier de ton téléphone | Quand tu actives «Ajouter au calendrier», MuW crée sur ton téléphone un calendrier appelé «MuW» et y écrit les jours de tes plans et les activités que tu as enregistrées : le sport, le nom de l'entraînement, le début et la fin, et la distance. Rien de nouveau ne part vers notre serveur. MuW n'utilise que ce calendrier : il ne lit pas et ne modifie pas tes autres événements. Si ton téléphone garde ses calendriers dans iCloud, Google ou un autre compte, le calendrier «MuW» y va aussi et suit les règles de ce compte. «Tout retirer du calendrier» supprime le calendrier et tous ses événements. |

### 3. Ancora aperto

Niente: la parte 0 è chiusa. La pagina di privacy vera (`site/privacy/**`)
si tocca al turno dato dal Coordinatore, col testo di §2d.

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

Parte A (codice, **bozza fino al taglio nativo**; lista dei file al
Coordinatore prima di scrivere):

1. Aggiungere `expo-calendar` e il testo di permesso (§2c, riga 12) in
   `app.json` e nei `locales/*.json`.
2. `src/calendar/` (file nuovi): il calendario «MuW», la lista degli eventi
   voluti (giorni dei piani + attività fatte), il confronto con quelli
   scritti, come da ADR-0482. Logica pura provata senza il modulo nativo.
3. La pagina «Calendar» (interruttore, storico con conferma, togliere
   tutto, permesso negato) e una riga in `AppsDevicesPage`.
4. Testi di §2c nelle cinque lingue (turno i18n).
5. Sezione di privacy di §2d (turno privacy).
6. Compilazione sul Mac, foto dal simulatore all'utente, prova sul telefono.

## Criteri di accettazione

- [ ] Con l'interruttore spento l'app non chiede il permesso e non scrive
      niente nel calendario.
- [ ] Acceso: esiste un solo calendario «MuW»; ogni giorno futuro di ogni
      piano attivo ha un evento «tutto il giorno» col nome dell'allenamento.
- [ ] Ogni attività salvata da quel momento ha un evento con inizio e
      durata veri; il giorno di piano fatto non ha più l'evento «tutto il
      giorno».
- [ ] Cambiare o cancellare un piano aggiorna o toglie i suoi eventi futuri.
- [ ] «Add past activities too» mostra il numero, chiede conferma e,
      rifatto, non crea doppioni.
- [ ] «Remove everything from the calendar» toglie il calendario «MuW» e
      nessun altro evento del telefono.
- [ ] Nessun evento è scritto fuori dal calendario «MuW» (prova sulla
      logica: ogni scrittura porta l'id di quel calendario).
- [ ] Nessuna chiamata nuova al server.

## File toccati

Parte 0:

```
docs/tasks/TASK-635.md
docs/DECISIONS.md   (ADR-0482)
docs/STATUS.md      (la voce del task)
```

Parte A (previsione, da confermare col Coordinatore):

```
apps/mobile/package.json, package-lock.json
apps/mobile/app.json                      (occupato da #2378)
apps/mobile/locales/{en,it,de,es,fr}.json
apps/mobile/src/calendar/**               (nuovi)
apps/mobile/src/settings/AppsDevicesPage.tsx  (una riga; occupato da #2378)
apps/mobile/src/i18n/{it,de,es,fr}.ts     (a turno)
site/privacy/**                           (a turno)
```

## Parte A — stato e scelte del 2026-12-22

- **Aspetto approvato** dall'utente sulle 5 foto del simulatore («Approvo»).
- **Forme al singolare approvate** («Approvo»): «Add 1 activity to the
  calendar?» / «1 activity added» nelle cinque lingue, via `tPlural`.
- **Acceso già nella 1.3.0**: parole dell'utente nella sessione del taglio
  nativo, riferite dal Coordinatore («No, acceso subito»). `PHONE_CALENDAR_ON`
  resta `false` in #2402; l'accensione è una PR a parte, di una riga, dopo
  «#2402 in main» e prima della PR di versione: un difetto trovato su
  TestFlight si toglie con un revert senza toccare il nativo.
- **Privacy**: PR #2438 (sezione di §2d, cinque lingue, app + sito). Deve
  essere online prima dell'invio ad Apple.
- Scelte dell'agente su delega: i piani senza fine si scrivono 182 giorni
  avanti, a scorrere; un giorno con un'attività fatta perde l'evento «tutto
  il giorno» del piano; togliere i dati dell'account dal telefono cancella
  quello che MuW ricorda del calendario, non il calendario «MuW», che resta
  finché l'utente usa «Remove everything from the calendar»; il calendario
  si riallinea da solo all'apertura dell'app, al cambio dei piani e delle
  attività (`CalendarInStep`, montato in `App.tsx`), senza mai chiedere il
  permesso.
- **Binario senza il modulo nativo** (1.2.2 o precedente): `calendarAvailable()`
  usa `requireOptionalNativeModule("CalendarNext")`; se manca, la voce non si
  vede e `CalendarInStep` non fa niente. Coperto dalle prove.
- **Plugin di expo-calendar**: non si usa. Aggiunge sempre le chiavi dei
  Promemoria su iOS e `READ_CALENDAR` / `WRITE_CALENDAR` su Android. Le chiavi
  del calendario vanno scritte a mano in `app.json` (`ios.infoPlist`).

- **Anche Android** (scelta dell'utente, 2026-12-22, «Anche Android», alla
  proposta «solo iPhone nella 1.3.0»): la funzione vale su tutte e due le
  piattaforme. Nel manifest Android entrano `READ_CALENDAR` e
  `WRITE_CALENDAR`, scritti a mano in `app.json` (`android.permissions`).
  Su Android il calendario «MuW» è un calendario locale del telefono. Non è
  mai stato provato su un telefono vero: la prova qui sotto va fatta prima
  che la build Android arrivi al pubblico.
- **Promemoria su iOS**: il binario di expo-calendar contiene comunque le
  API dei Promemoria; per non rischiare ITMS-90683 al caricamento si mettono
  a mano anche `NSRemindersUsageDescription` e
  `NSRemindersFullAccessUsageDescription`, col testo approvato dall'utente.
  MuW non chiede mai quell'accesso: la frase non compare.
  Testo approvato dall'utente il 2026-12-23 («Approvo»), uguale per le due
  chiavi, in `app.json` (en) e `locales/{it,de,es,fr}.json`:

  | en | it | de | es | fr |
  | --- | --- | --- | --- | --- |
  | MuW can add your planned workouts to your reminders if you turn that on. | MuW può aggiungere ai tuoi promemoria gli allenamenti in programma, se lo attivi. | MuW kann deine geplanten Trainings zu deinen Erinnerungen hinzufügen, wenn du das einschaltest. | MuW puede añadir tus entrenamientos previstos a tus recordatorios si lo activas. | MuW peut ajouter tes entraînements prévus à tes rappels si tu l'actives. |

### Prova sul telefono (TestFlight) — per l'utente

1. Impostazioni › «Apps and devices»: c'è la voce «Calendar», spenta.
2. Accendi «Add to calendar»: l'iPhone chiede l'accesso ai calendari col
   testo approvato. Tocca «Consenti accesso completo».
3. App Calendario dell'iPhone › «Calendari»: c'è un calendario «MuW».
4. Con un piano attivo: i giorni di allenamento dei prossimi mesi compaiono
   come eventi «tutto il giorno», col nome dell'allenamento.
5. Salva un'attività (anche breve): torna nel Calendario, c'è l'evento con
   l'ora vera di inizio e fine; se quel giorno aveva l'evento del piano,
   quello è sparito.
6. Tocca «Add past activities too»: l'app dice quante sono e chiede
   conferma; dopo «Add» compaiono nel Calendario nei giorni giusti.
7. Tocca di nuovo «Add past activities too»: nessun doppione.
8. Cancella un'attività in MuW, riapri l'app: l'evento sparisce.
9. Spegni «Add to calendar» e riaccendi: nessun doppione.
10. «Remove everything from the calendar» › «Remove»: il calendario «MuW»
    e tutti i suoi eventi spariscono; gli altri tuoi calendari sono intatti.
11. Permesso negato: Impostazioni dell'iPhone › MuW › Calendari › «Nessuno»,
    poi accendi l'interruttore in MuW: compare la frase che manda alle
    Impostazioni e l'interruttore resta spento. L'app non cade.
12. Chiudi e riapri l'app più volte: gli eventi non si moltiplicano.

### Prova su un telefono Android

1. Accendi «Add to calendar»: Android chiede il permesso del calendario.
2. Google Calendar (o l'app calendario del telefono) › elenco dei
   calendari: c'è «MuW»; se è nascosto, si può mostrare.
3. Passi 4–12 della prova iPhone, uguali.
4. Permesso negato due volte: compare la frase che manda alle Impostazioni.

## Fuori scope

- Leggere gli altri calendari dell'utente (per esempio per proporre l'ora
  dell'allenamento).
- Un orario scelto dall'utente per i giorni di piano (scartato, scelta 2).
- Qualsiasi sincronizzazione lato server (Google Calendar, link `.ics`).

## Esito

*(a fine task)*
