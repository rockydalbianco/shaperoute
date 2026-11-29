# TASK-526 — Una modalità per ogni sport senza «Disegna»

**Stato**: In corso · parte 0 (domande all'utente, nessun codice)
**Fase**: 5 · **Filone**: Allenamento (tocca anche Parapendio)
**Branch**: parte 0 `docs/TASK-526-part-0`; poi una PR per parte
**ADR**: ADR-0421 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-11-28
**Dipende da**: TASK-490 (la modalità Allenamento della palestra,
ADR-0398: il modello), TASK-429 (la modalità sci, ADR-0357), TASK-520 (la
home dello stretching, ADR-0415)
**Si incrocia con**: TASK-466 E (`apps/mobile/src/stretch/**`, non
iniziata: le sue liste di file passano dal Coordinatore), TASK-479 F (il
parapendio dopo il volo: F3 «Flight analysis» in corso, F4 Feed dopo),
TASK-523 (il restyle: C1 Settings è il prossimo), TASK-510 (le icone),
`App.tsx` e i gusci `trainingmode/` e `skimode/` (i turni di `App.tsx` li
dà il Coordinatore)

## Obiettivo

L'utente il 2026-11-28: «La schermata dello stretching deve essere rivista
prendendo spunto da quella della palestra, deve essere personalizzata;
fai lo stesso anche per tutti gli altri sport nei quali non si usa la
modalità disegno, però Explore tienilo e la Home anche».

Come la palestra (ADR-0398) e lo sci (ADR-0357), ogni sport che non
disegna percorsi diventa, scelto nel pannello degli sport, un'app sua con
la sua barra in basso; scegliendo un altro sport torna l'app di sempre.

Sport senza «Disegna» in `main` (9e084617, nessun `drawKm` nel profilo):
**Stretching**, **Sci di fondo** (`xc_ski`), **Scialpinismo** (`skimo`),
**Parapendio**, **Alpinismo**. Sci e Palestra hanno già la loro modalità
e restano come sono.

## Le scelte dell'utente

1. **La barra** (2026-11-28, «Sì, così»): **Home · Oggi · [pagina dello
   sport] · Explore · Profilo**; Messaggi dal pulsante in alto, come in
   Palestra e Sci. A differenza di Palestra e Sci, Explore resta e Home
   (il Feed) resta per prima. Le pagine dello sport proposte:
   Stretching «Routine», Parapendio «Decolli», Fondo / Scialpinismo /
   Alpinismo «Uscite».
2. **Stretching, Oggi e Routine** (2026-11-29, «Oggi = adesso»): come la
   Palestra, «Oggi» è quello che si fa adesso: la settimana, la routine
   consigliata con «Inizia», le mie routine (TASK-466 E), l'ultima
   sessione. «Routine» è tutto il resto: le categorie Corpo (12), Momenti
   (7), Sport (14, Prima/Dopo) della home di TASK-520.
3. **Parapendio, Oggi e Decolli** (2026-11-29, «Decolli = mappa»): «Oggi»
   ha «Registra il volo», «Pronto al volo», l'ultimo volo, i voli del mese
   e i migliori voli (quello che oggi è `FlightPage` sotto il pulsante);
   «Decolli» è la mappa dei decolli col vento a pagina intera (TASK-493),
   un tocco apre la scheda del decollo.
4. **Fondo, Scialpinismo, Alpinismo** (2026-11-29, «Stessa struttura»):
   una struttura comune con i numeri di ogni sport. «Oggi»: «Registra»,
   l'ultima uscita, la settimana. «Uscite»: i totali della stagione, il
   calendario del mese, le migliori, lo storico; km e passo per il fondo,
   dislivello e quota massima per scialpinismo e alpinismo.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] La barra — scelta 1.
- [x] Cosa mostra «Oggi» e la pagina dello sport nello Stretching (la home
      di TASK-520 divisa tra le due) — scelta 2.
- [x] Cosa mostrano «Oggi» e «Decolli» nel Parapendio — scelta 3.
- [x] Cosa mostrano «Oggi» e «Uscite» in Fondo, Scialpinismo, Alpinismo
      (una pagina comune o una per sport) — scelta 4.
- [ ] Bozza delle schermate (canvas) e sì dell'utente — bozza:
      https://claude.ai/artifact/PHJxEQKc72CFBXqxvCsu37 (sorgenti in
      `out/TASK-526/canvas/` nel checkout principale); in attesa del sì.
- [ ] Testi in inglese dei tab e delle pagine.
- [ ] Ordine delle parti e lista dei file al Coordinatore.

## Ordine proposto (da confermare col Coordinatore)

- **A — il guscio**: un `AppMode` per sport (o uno «sport mode» comune)
  in un file nuovo accanto a `trainingmode/trainingMode.ts`, la barra con
  Explore; poche righe in `App.tsx` al suo turno. Non tocca le cartelle
  degli sport.
- **B — Stretching**: dopo TASK-466 E, perché tocca `src/stretch/**`.
- **C — Fondo, Scialpinismo, Alpinismo**: pagine nuove, nessun file
  occupato noto.
- **D — Parapendio**: dopo TASK-479 F (F3, F4).

## File toccati

Da definire a fine parte 0; la lista va al Coordinatore prima di ogni
codice. Parte 0: solo `docs/tasks/TASK-526.md`, poi `docs/STATUS.md`,
`docs/DECISIONS.md` (ADR-0421), `docs/INDEX.md` nella PR della parte 0.

## Fuori scope

- Cambiare le modalità Sci e Palestra.
- Dare «Disegna» a uno di questi sport.
- Nuove misure o nuovi dati sul server (migrazione libera: 0092, se mai
  servisse, col sì del Coordinatore).

## Esito

*(a fine task)*
