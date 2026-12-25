# TASK-687 — Segnaposti in canoa e paddle

**Stato**: Parte 0 chiusa il 2026-12-23 (bozzetto, limite, frase e testi approvati); A1 in `main` il 2026-12-25 (#2540, spenta); A2 dopo la build 1.3.0, al via del Coordinatore
**Fase**: 0 documenti · A segnaposti nell'uscita (solo JS, spenta) · B tocco lungo, tipo e nota · C foto, sì dell'utente, accensione
**Branch**: documenti su `docs/TASK-687-part-0` · ADR-0497 · numeri dal
Coordinatore (fork 7) · il codice parte quando lo dice il Coordinatore
(dopo i cinque sport e la build 1.3.0)

## Obiettivo

Durante un'uscita in canoa o paddle si lascia un segnaposto sulla mappa con
un tocco, e lo si ritrova nelle uscite successive, anche senza rete.

## Da dove viene

Richiesta dell'utente (2026-12-23): «mentre faccio paddle e canoa sulla
mappa dai la possibilità di lasciare dei segnaposti». Proposta fatta in
chat e approvata lo stesso giorno: «Sì, preparalo».

## Deciso dall'utente (non si richiede)

| # | Scelta |
|---|---|
| D1 | Bottone grande «Mark» durante l'uscita: un tocco, il segnaposto resta dove sei. Per mani bagnate e telefono nella custodia |
| D2 | Tenere premuto sulla mappa lo mette in un altro punto |
| D3 | Sei tipi con icona: spiaggetta, bel posto, bagno, sosta, pericolo, altro. Tipo e nota si possono aggiungere anche dopo, a riva |
| D4 | Toccandolo: quanto dista e in che direzione, in linea d'aria |
| D5 | Restano sulla mappa nelle uscite successive e funzionano senza rete |
| D6 | Privati, solo sul telefono. La condivisione, semmai, dopo |
| D7 | Sia seguendo una forma sia registrando un'uscita libera |

Dal Coordinatore, coerente con D6: non entrano nel post né nel GPX se
l'utente non lo chiede.

## Cosa c'è oggi (letto su `origin/main` 197d35a7, 2026-12-22)

- **Solo il parapendio ha segnaposti** (TASK-479 D5, ADR-0388):
  `air/manualWaypoints.ts` (file sul telefono, al più 50, il più vecchio
  esce), `air/MapPointSheet.tsx` (foglio a tre bottoni), il tocco lungo in
  `air/flightMapPage.ts`. La mappa di volo è una pagina sua: il codice del
  tocco lungo si copia nella mappa comune, non si importa.
- **La mappa dell'uscita** è `navigation/LiveRunViews.tsx` (`LiveRunMap`)
  sopra `map/MapView.tsx`: una WebView con MapLibre. L'app le parla con i
  messaggi di `map/messages.ts` (`ToPage`), la pagina è `map/mapPage.ts`.
  Il doppio tocco è già preso (`setDoubleTap`); il tocco lungo no.
- **I due modi dell'uscita**: forma seguita (`LiveNavigationCard`) e libera
  (`LiveFreeRunCard`, `screens/FreeRunScreen.tsx`), messi in `App.tsx`.
  In canoa la registrazione libera usa la scheda comune (`RunCard`):
  `isWaterSport` è solo vela, windsurf, kitesurf e surf.
- **Distanza e direzione** ci sono: `metresBetween` (`map/coordinates.ts`),
  `bearingDeg` e `compassPoint` (`navigation/runStats.ts`).
- **I file sul telefono**: `storage/keptList.ts` per la lista,
  `storage/ownedKept.ts` e `account/phoneOwners*` per i file di un account.

- **Le «Offline maps»** (ADR-0177) sono le strade per il motore, non lo
  sfondo: senza rete lo sfondo può mancare, e una mappa aperta già senza
  rete può non comparire (`MapView.tsx`, ricarica al ritorno della rete).
- **Vibrazione**: `haptics/haptics.ts` (`expo-haptics`) c'è già. **Tasca**:
  `usePocketMode` ha lo schermo nero che ignora i tocchi.
- **Precisione**: ogni punto del GPS ha `accuracyM`; oltre 40 m la
  navigazione lo dice scarso (`POOR_FIX_M`).

## Punti del Coordinatore (2026-12-23), decisi dall'agente su delega

- **Un tocco**: salva l'ultima posizione al momento del tocco, vibra, il
  tipo si sceglie dopo. In «tasca» il bottone non si può premere; fuori,
  «annulla» toglie il segno messo per sbaglio.
- **Precisione**: si salva con il punto. Oltre 40 m il segno è disegnato e
  scritto come approssimativo. Senza nessuna posizione non salva e lo dice.
- **Senza rete**: salvare, cambiare, eliminare e leggere distanza e
  direzione non dipendono dalla mappa. La parte A prova in modalità aereo
  anche l'uscita aperta già senza rete; se la mappa non compare, i segni
  si leggono da una lista.
- **Il motore non si tocca**: i segni non cambiano il percorso.
- **Per account**: una riga in `account/phoneOwners.ts`, al turno.
- **Cambio telefono**: il file sta nei documenti dell'app, che nessuna
  impostazione di MuW esclude dalla copia del telefono: ripristinando da
  quella copia dovrebbe tornare (da provare); senza, i segni si perdono.
- **Ritrovarli**: sulla mappa delle uscite dopo. Modifica ed eliminazione
  dal foglio del segno.

## Un modulo solo con la pesca (TASK-693), deciso dall'agente su delega

Chiesto dal Coordinatore, concordato fra le due sessioni il 2026-12-23. Per
canoa e paddle non cambia niente di ciò che l'utente ha approvato.

- **`watermarks/` tiene il segno di base**: id, sport, punto, precisione,
  istante; la lista per account; il livello `showMarks`; il bottone. Tipo e
  nota sono di canoa e paddle, i dati del pesce stanno in `fishing/`,
  legati dall'id.
- **Lo sport è un parametro**, mai `paddling` scritto nel modulo: bottone,
  mappa e lista ricevono sport, testo e icona. Ogni sport vede solo i suoi.
- **Il limite è per sport** e lo passa chi usa il modulo: 200 per canoa e
  paddle. Quello della pesca si decide in TASK-693.
- **Toccare un segno** dice l'id a chi usa il modulo, che apre il suo
  foglio. Eliminare un segno toglie anche i dati legati: li toglie lo sport
  che li ha.
- **Una cattura senza posizione** non è un segno: resta in `fishing/`.

## Cosa fare

**Parte 0** (documenti): bozzetto delle schermate (bottone nell'uscita,
foglio del segnaposto, segnaposti sulla mappa) → sì dell'utente; poi i
testi nelle cinque lingue, scritti in chiaro in chat → sì dell'utente.

**A — segnare e rivedere** (spenta, `WATER_MARKS_ON = false`)
1. `watermarks/marks.ts`: tipo `Mark` (id, sport, punto `(lat, lon)`,
   precisione in metri, istante; per la canoa anche tipo e nota), aggiungi / cambia / togli, funzioni pure.
2. `watermarks/marksStore.ts`: la lista sul telefono, per account.
3. `watermarks/MarkButton.tsx`: il bottone, solo con `paddling` e uscita in
   corso: grande, un tocco, vibrazione, conferma breve con «annulla».
4. Messaggio `showMarks` in `map/messages.ts`, livello in `map/mapPage.ts`,
   proprietà `marks` in `MapView`, passata da `LiveRunMap`.

**B — tipo, nota, tocco lungo**
1. Tocco lungo nella pagina della mappa (un dito, annullato da movimento o
   secondo dito), acceso solo con `paddling`.
2. `watermarks/MarkSheet.tsx`: tipo, nota, distanza e direzione, elimina con conferma.
   A uscita finita lo stesso foglio si apre dalla mappa della fine.

**C** — foto nel simulatore (turno del Coordinatore) → sì dell'utente →
accensione.

## Le scelte della parte 0 (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | Il bozzetto | Sei schermate: https://claude.ai/artifact/FYR3JqKVWDQhU7aKhxWi3B (sorgenti in `out/TASK-687/canvas/` del checkout principale). Bottone giallo sopra la scheda dei numeri, a destra; foglio dal basso; lista quando la mappa manca | **Sì** (utente, 2026-12-23: «Sì, va bene») |
| Q2 | Quanti al massimo | 200; al limite si dice di eliminarne uno, senza togliere il più vecchio di nascosto | **Sì, 200** (utente, 2026-12-23) |
| Q3 | La frase breve: MuW non è uno strumento di navigazione né di sicurezza, un segno di pericolo non garantisce niente | «I segnaposti sono tuoi promemoria. MuW non è uno strumento di navigazione né di sicurezza: controlla sempre con i tuoi occhi.» Una volta, **dopo** il primo segno già salvato (il tocco resta uno solo), e piccola nel foglio di «pericolo» | **Sì** (utente, 2026-12-23: «Sì, va bene») |
| Q4 | I testi nelle cinque lingue, frase compresa | I venti qui sotto | **Sì** (utente, 2026-12-23: «Sì, approvo») |

I testi nel bozzetto sono provvisori: valgono quelli qui sotto.

## Testi (approvati dall'utente il 2026-12-23: «Sì, approvo»)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| T1 | Mark | Segna | Markieren | Marquer | Marcar |
| T2 | Marked here | Segnato qui | Hier markiert | Marqué ici | Marcado aquí |
| T3 | Choose the type now or back on shore | Scegli il tipo adesso o a riva | Wähle die Art jetzt oder am Ufer | Choisis le type maintenant ou à terre | Elige el tipo ahora o en la orilla |
| T4 | Small beach | Spiaggetta | Kleiner Strand | Petite plage | Playita |
| T5 | Nice spot | Bel posto | Schöner Ort | Bel endroit | Lugar bonito |
| T6 | Swim spot | Bagno | Badestelle | Baignade | Baño |
| T7 | Rest stop | Sosta | Pause | Pause | Parada |
| T8 | Danger | Pericolo | Gefahr | Danger | Peligro |
| T9 | Something else | Altro | Sonstiges | Autre | Otro |
| T10 | Change type | Cambia tipo | Art ändern | Changer le type | Cambiar tipo |
| T11 | In a straight line | In linea d'aria | Luftlinie | À vol d'oiseau | En línea recta |
| T12 | Marked on {date} | Segnato il {date} | Markiert am {date} | Marqué le {date} | Marcado el {date} |
| T13 | about {distance} | circa {distance} | etwa {distance} | environ {distance} | unos {distance} |
| T14 | Approximate position, ±{distance} | Posizione approssimativa, ±{distance} | Ungefähre Position, ±{distance} | Position approximative, ±{distance} | Posición aproximada, ±{distance} |
| T15 | Your marks | I tuoi segnaposti | Deine Markierungen | Tes repères | Tus marcas |
| T16 | The map does not load without a connection. | La mappa non si carica senza rete. | Ohne Netz lädt die Karte nicht. | La carte ne se charge pas sans réseau. | El mapa no se carga sin conexión. |
| T17 | No position yet: nothing was marked. | Posizione non ancora trovata: non ho segnato niente. | Noch keine Position: Es wurde nichts markiert. | Pas encore de position : rien n'a été marqué. | Aún no hay posición: no se ha marcado nada. |
| T18 | You already have 200 marks: delete one to add this. | Hai già 200 segnaposti: eliminane uno per aggiungere questo. | Du hast schon 200 Markierungen: Lösche eine, um diese hinzuzufügen. | Tu as déjà 200 repères : supprimes-en un pour ajouter celui-ci. | Ya tienes 200 marcas: elimina una para añadir esta. |
| T19 | Delete this mark? | Eliminare questo segnaposto? | Diese Markierung löschen? | Supprimer ce repère ? | ¿Eliminar esta marca? |
| T20 | Your marks are your own reminders. MuW is not a navigation or safety device: always check with your own eyes. | I segnaposti sono tuoi promemoria. MuW non è uno strumento di navigazione né di sicurezza: controlla sempre con i tuoi occhi. | Deine Markierungen sind deine eigenen Erinnerungen. MuW ist kein Navigations- oder Sicherheitsgerät: Schau immer selbst genau hin. | Tes repères sont tes propres aide-mémoire. MuW n'est pas un instrument de navigation ni de sécurité : vérifie toujours de tes propres yeux. | Tus marcas son tus propios recordatorios. MuW no es un instrumento de navegación ni de seguridad: comprueba siempre con tus propios ojos. |

Già nell'app, riusati: «Undo», «Cancel», «Done», «Delete», «Note», «Got it»,
«Mark this place», le otto direzioni. Distanza e direzione si scrivono
«620 m · sud-ovest»: nessuna preposizione da accordare nelle lingue.
«Something else» e non «Other»: in spagnolo «Other» è già «Otra».

## Criteri di accettazione

- [ ] Con `paddling`, un tocco salva un segnaposto alla posizione attuale,
      sia con una forma sia in un'uscita libera.
- [ ] In modalità aereo si salva, si cambia, si elimina e si leggono
      distanza e direzione, anche se lo sfondo della mappa manca.
- [ ] Un segno preso con precisione oltre 40 m si vede come approssimativo.
- [ ] I segni non cambiano il percorso: nessun file del motore nel diff.
- [ ] Chiusa e riaperta l'app, i segnaposti ci sono ancora.
- [ ] Il tocco lungo salva nel punto premuto; spostare o ingrandire la
      mappa non ne crea.
- [ ] Con 200 segni, al successivo l'app chiede di eliminarne uno; nessuno sparisce
      da solo.
- [ ] Un segno di un altro sport non si vede in canoa e non conta nei 200.
- [ ] Tipo e nota si cambiano durante e dopo l'uscita; si può eliminare.
- [ ] Il foglio dice distanza (km o miglia) e direzione in linea d'aria.
- [ ] Nessun segnaposto nelle richieste al server, nel post, nel GPX.
- [ ] I segnaposti di un account non si vedono con un altro.
- [ ] Con gli altri sport, o con l'interruttore spento, mappa e schermate
      sono come prima.

## File toccati

Previsti; da ricontrollare su `main` prima di partire.

```
apps/mobile/src/watermarks/            (nuova, coi suoi test)
apps/mobile/src/navigation/LiveRunViews.tsx
apps/mobile/src/map/MapView.tsx
apps/mobile/src/map/messages.ts
apps/mobile/src/map/mapPage.ts
apps/mobile/App.tsx                    (bottone e foglio, poche righe)
apps/mobile/src/account/               (il file per account, un test)
apps/mobile/src/i18n/{de,es,fr,it}.ts  (al turno dei testi)
docs/tasks/TASK-687.md, docs/UI.md
```

## Fuori scope

- **Le sei idee per l'acqua**: TASK-688, qui sotto.
- Gli altri sport, d'acqua e di terra; l'Apple Watch.
- Condivisione dei segnaposti, server, copia fra telefoni.
- Avvisi quando ci si avvicina a un «pericolo»: il segno è un promemoria
  dell'utente, MuW non promette sicurezza.
- I segnaposti del parapendio, che restano come sono.

## Dopo questo: le sei idee per l'acqua (TASK-688, ADR-0498)

Presentate con la proposta dei segnaposti; l'utente, il 2026-12-23:
«bellissime idee». Gli piacciono tutte e sei; ordine e dettagli **non** li
ha ancora scelti. Un task solo a parti, in coda dopo questo: la parte 0 si
apre in una sessione nuova quando è chiusa quella di 687.

1. **Foto sulla mappa**: scatti durante l'uscita, la foto nel punto giusto,
   anche nel riepilogo finale.
2. **Vento sull'acqua** anche in canoa, con una freccia che dice se al
   ritorno sarà contro.
3. **«Torna a riva»**: distanza e direzione dalla partenza, sempre visibili.
4. **I miei laghi**: laghi e spiagge dove si è pagaiato, uscite e km.
5. **Giro del lago**: la riva costeggiata colorata, la percentuale, un
   badge al 100%.
6. **Mappa e replay a tema acqua**: la scia e i colori del lago.

Ordine proposto dal Coordinatore, da chiedere all'utente con una domanda:

- **A** = 3: stessa distanza e direzione dei segnaposti.
- **B** = 1: guardare prima cosa c'è (foto nel post, mappa del riepilogo);
  la posizione di una foto non esce nel post senza volerlo.
- **C** = 4 e 5 insieme, stessi dati per lago: come si riconoscono lago e
  riva senza rete e senza toccare il motore; il badge solo se la
  percentuale è onesta (GPS largo, rive private, canneti). Modello: «My
  takeoffs» (TASK-639).
- **D** = 2: riusa il vento degli sport d'acqua; mai «puoi uscire» o «è
  sicuro».
- **E** = 6: dopo la grafica nuova (TASK-666).

## Esito

*(a fine task)*

- **A1** (2026-12-25, PR #2540, merge 4fe92395, CI verde): `marks.ts`,
  `marksStore.ts`, `marksMapData.ts`, `marksOn.ts` coi loro test, tutti nuovi
  in `apps/mobile/src/watermarks/`; `WATER_MARKS_ON = false` e nessuna
  schermata li usa. Il file sul telefono è `map-marks.json`, uno per account,
  con i segni di ogni sport. Chi aggiunge un segno passa il limite
  (`addMark(place, MAX_PADDLE_MARKS)`) e riceve `marked`, `full` o `refused`
  (telefono che non salva: il segno non c'è e l'app lo deve dire).
- **Resta A2**: bottone, mappa, testi nelle cinque lingue e la riga di
  `map-marks.json` in `account/phoneOwners.ts`, prima che una schermata scriva
  quel file. Poi B, foto, sì dell'utente e accensione.
