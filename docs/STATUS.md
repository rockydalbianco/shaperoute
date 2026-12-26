# STATUS — Dove siamo adesso

> **Unica fonte di verità sullo stato del progetto.** Primo file da leggere,
> ultimo da aggiornare. Deve restare corto: lo storico è in `docs/archive/`
> (si cerca con grep, non si legge intero).

**Ultimo aggiornamento**: 2026-12-25 (lotto dei documenti dal 2026-12-23: voci dei task chiusi fuori, righe in `archive/COMPLETATI.md`) · **Fase corrente**: 5 — Sport e piattaforme

---

## In una riga

MuW è sull'App Store (la 1.2.2 con l'app per Apple Watch, dal 2026-12-06;
OTA di produzione fino al 49, del 2026-12-25 da `d62ca915`: i cinque sport
di campo accesi per tutti; server al passo 53) e su Google Play dal
2026-12-16 (la 1.2.0, in 178 paesi).
L'API gira sul server Hetzner (`api.getmuw.app`) con PostgreSQL; il sito è
`getmuw.app`. L'app disegna forme, parole, foto e disegni a mano come
percorsi veri a piedi, in bici, in canoa e a nuoto; registra anche gli sport
senza forma (sci, palestra, yoga, parapendio, sport d'acqua e di campo). Ha
un lato social: Feed, profili, messaggi, gruppi, badge, MuW Style; i
concorsi sono usciti dall'app (TASK-578). In corso: gli sport di campo e
d'acqua, l'Apple Watch, la mappa Live col tifo, MuW nel browser
(`AGENTI.md`, «Task 578–597»). Gli OTA di produzione e il server si toccano solo col sì
dell'utente, una pubblicazione alla volta, dal Coordinatore (`AGENTI.md`).

## Prossimo passo

**TASK-600 D** (piani a forme): l'utente prova la bozza #2251 coi passi in
`tasks/TASK-600.md` e dice sì al Coordinatore.
**TASK-622** (tramonto, chiuso): resta l'OTA col sì dell'utente, poi la
prova in volo (`tasks/TASK-622.md`, «Esito»).
**La prova generale sul telefono** fatta dall'utente il 2026-11-26
sull'OTA 25: 18 controlli «ok», nessun «no»; chiusi 355, 417, 424, 431.
Poi, lo stesso giorno, anche 466, 214 e 496 «ok». Restano da provare,
dopo l'OTA 26: 450, 506, 486, 490 D, 297 C2, 479 D3.
OTA di produzione e aggiornamenti del server in sospeso per task già Done:
li tiene il Coordinatore (`AGENTI.md`, «L'albero»), col sì dell'utente.
**Usciti con l'OTA 28** (2026-12-01, sulla 1.2.0; visto su EAS il
2026-12-02): 448, 449, 451, 509, 512, 518, 519; e, già Done con
l'OTA in sospeso, 343, 408 D2, 410 E, 442, 455 E, 459, 475, 476, 478, 488,
490–493, 496, 497, 499, 500, 505, 506, 508, 520, 522. Dove non è già
fatta, resta la prova dell'utente sul telefono, coi passi nel task file.
**TASK-534 Done** (2026-12-03, A–C in `main`): resta l'OTA, poi la prova
dell'utente in volo coi passi in `tasks/TASK-534.md`, «Esito».
**TASK-531 Done** (2026-12-05, 0–D in `main`): resta l'OTA, poi la prova
dell'utente coi passi in `tasks/TASK-531.md`, «Esito».
**Usciti con l'OTA 29** (2026-12-02, da `225cd916`, sulla 1.2.0; visto su
EAS): 503 B–D, 520 G, 523 D ed E, 525 B e C, 528 A, 510 C, 479 F3c e F4a,
504 A. Resta la prova dell'utente sul telefono. Non nel 29: 526 A3 (#1828).
**TASK-525** (chiuso, uscito con l'OTA 29): sul telefono una foto con la
traccia e uno Sticker incollato in una Storia di Instagram.
**TASK-294** (chiuso, su Google Play): la prossima build Android con R8
acceso, entro febbraio 2027 (riga in `archive/COMPLETATI.md`).
**Nell'app di prova** (delega dell'utente del 2026-12-25): dopo il prossimo
OTA su `preview`, l'utente guarda 610, 611, 615, 638, 639, 645, 647, 648,
652, 655, 659, 669, 674, le nuove 640, 653, 664, 665 e quelle delle altre
sessioni, coi passi in `PROVE-APP-DI-PROVA.md`; per ognuna un sì prima di
accenderla a tutti.
**TASK-680, 682, 679** (chiusi): dopo il prossimo OTA, sul telefono, i passi
«Da provare» nei loro task file.
**TASK-620** (chiuso, OTA 49): sul telefono, un post della palestra con
tanti esercizi: «+ N more» li apre tutti (`tasks/TASK-620.md`).
**TASK-547** (chiuso): sul telefono, il menu «…» di una corsa già su Strava.
**Le prove sul campo** (neve, volo, corsa vera): una riga per prova in
`docs/PROVE-SUL-CAMPO.md` (406 E, 429, 375 E, 415, 305, 479), da
fare quando capita; i task con solo quella prova sono chiusi.
**TASK-501** (chiuso): dopo l'OTA con la parte C, la prova sul telefono
di Coach e di un post aperto con la sua mappa.
**TASK-459** (chiuso): dopo l'OTA, sul telefono, con «Approve followers»
spento un altro account segue subito e arriva «… ha iniziato a seguirti.»;
acceso, la richiesta come prima.
**TASK-410** (chiuso): la prima corsa vera col meteo sul server (una
query in sola lettura dell'utente, `tasks/TASK-410.md`) e, dopo l'OTA,
la card «Weather» sul telefono.
**TASK-469** (chiuso): con la 1.2.0 su un telefono vero, uno sguardo al
vetro di barra, header e fogli, anche con «Aumenta contrasto», e alle
schede di sci e allenamento (`tasks/TASK-469.md`, «Cosa resta»).
**TASK-521** (chiuso): sul telefono, uno sguardo a «Explore» col catalogo
nuovo (4782 percorsi, sul server dal passo 32).
**TASK-544** (chiuso): dopo l'OTA 32, sul telefono, la mappa dei decolli
trascinata a scatti carica i siti appena si ferma.
**TASK-577** (chiuso): l'utente crea il segreto `MIRROR_TOKEN` in
LPPL1316/MUW, spinge una volta il `main` di MUW in avanti e attiva le
istantanee dello Storage Box (`tasks/TASK-577.md`, «Esito»).
**TASK-560** (chiuso): dopo l'OTA 37, sul telefono con le miglia, i piani
di corsa in mi e min/mi (passi in `tasks/TASK-560.md`, «Esito»).
**TASK-549** (chiuso): dopo l'OTA 35, sul telefono, in modalità sci:
«Giornate» con la mappa, le stazioni e la classifica delle serate; un voto
condiviso da una giornata pubblicata che entra in classifica.

## In lavorazione

Al massimo 5 righe per task: stato, «File toccati» occupati adesso (branch o
PR aperti; «—» se nessuno), task file. I dettagli stanno nel task file.

- **TASK-664 — «New best» e «vs last time» a fine allenamento** ·
  precisazione di ADR-0392; A e A2 in #2541, accese solo nell'app di
  prova. Prossimo: la prova dell'utente, poi B (accensione) col suo sì.
  File: — · `tasks/TASK-664.md`
- **TASK-653 — Gli esercizi recenti in cima a «+ Exercise»** · precisazione
  di ADR-0392; A in #2536, accesa solo nell'app di prova. Prossimo: la
  prova dell'utente, poi B (accensione) col suo sì. File: — ·
  `tasks/TASK-653.md`
- **TASK-640 — La tabella dei carichi per ripetizioni in «History»** ·
  precisazione di ADR-0392; A in #2531, accesa solo nell'app di prova.
  Prossimo: la prova dell'utente, poi B (accensione) col suo sì. File: — ·
  `tasks/TASK-640.md`
- **TASK-665 — I record del volo a fine volo** · precisazione di ADR-0375;
  A in #2533, accesa solo nell'app di prova. Prossimo: la prova
  dell'utente, poi B (accensione) col suo sì. File: — · `tasks/TASK-665.md`
- **TASK-656 — La domanda per chi chiede di entrare in un gruppo** ·
  ADR-0490; parte 0 (soli documenti) chiusa il 2026-12-22: sei scelte,
  testi e privacy approvati. Prossimo: A (server, migrazione 0133, modulo
  nuovo + aggancio a `groups.py`) al via del Coordinatore, dopo #2420, 626
  B, 632 e 641. File: — · `tasks/TASK-656.md`
- **TASK-690 — «I miei piani» più intuitivo e tasti di vetro in
  registrazione** · ADR-0441 per l'aspetto; A (palestra) nella bozza #2491,
  spenta: restano foto e sì dell'utente. B (corsa) dopo #1798; C (piani)
  parte 0 da aprire. File: `gym/WorkoutScreen.tsx`, `RestPanel.tsx`,
  `SetFields.tsx`, `screens/HoldButton.tsx` (#2491) · `tasks/TASK-690.md`
- **TASK-667 — La pagina Live col video esterno, i dati e la chat** ·
  ADR-0486; parte 0 chiusa il 2026-12-22 (video su YouTube/Twitch dentro la
  pagina Live, chat solo da chi ti segue, video solo con la conferma 18+).
  Parte A (prova del lettore) in `main` (#2439), esito provvisorio del 12-23:
  YouTube sì, Twitch pulsante; restano iPhone e Android. File: — · `tasks/TASK-667.md`
- **TASK-630 — «My setup»: una nota fissa per esercizio della palestra** ·
  nessuna ADR (solo sul telefono, per account); parte 0 chiusa il 2026-12-21;
  A (#2392, riga in «History») e B (#2596, riga nell'allenamento), accese
  solo nell'app di prova. Prossimo: la prova, poi C col sì dell'utente.
  File: — · `tasks/TASK-630.md`
- **TASK-634 — «Prevenzione»: routine per zona e consigli per evitare
  infortuni** · ADR-0481, migrazione 0131; parte 0 chiusa il 2026-12-21
  (scelte e testi approvati). In corso A: le due rotazioni della spalla nel
  catalogo, `feat/TASK-634-a-shoulder-rotations`. File: `gym/catalog.ts`,
  `moves.ts`, `muscles.ts`, `guides/*`, fixture, `gym_catalog.py` · `tasks/TASK-634.md`
- **TASK-635 — Gli allenamenti nel calendario del telefono** · ADR-0482;
  parte 0 (soli documenti) chiusa il 2026-12-21: scelte, `expo-calendar`,
  testi e privacy approvati. Prossimo: A, in bozza fino al taglio nativo
  (lista file al Coordinatore). File: — · `tasks/TASK-635.md`
- **TASK-627 — I sensori di movimento degli AirPods (prova)** · nessuna
  ADR per ora; parte 0 (soli documenti) scritta il 2026-12-21: prova di
  fattibilità (orecchio, tasca, scarpone da sci), tutto nascosto. Prossimo:
  A, modulo locale + schermata di prova, bozza fino al taglio nativo
  (lista file al Coordinatore). File: — · `tasks/TASK-627.md`
- **TASK-610 — Le uscite di gruppo che si ripetono** · ADR-0473; A e B1
  sul server (0126), B2 (app, `GROUP_SERIES_ON` spento) in `main` con #2420
  (`2f83e516`, 2026-12-22), nell'OTA 49. Accesa nell'app di prova con
  #2525. Prossimo: la prova, poi C (accensione) col sì dell'utente.
  File: — · `tasks/TASK-610.md`
- **TASK-616 — Il meteo dell'uscita di gruppo** · ADR-0477; A (server,
  #2360) in produzione col passo 53; B (app) nella #2551, accesa solo
  nell'app di prova. Prossimo: la prova, poi C (accensione) col sì
  dell'utente. File: — · `tasks/TASK-616.md`
- **TASK-674 — Le misure del corpo una volta al mese** · ADR-0397,
  precisazione 17; allarga 624; parte 0 chiusa il 2026-12-23: notifica il
  1° del mese e scheda nel diario, peso e altezza nel modulo, tabella per
  mese, riepilogo solo numeri. A, B, C in `main` (#2486, #2498, #2504,
  #2511); accesa nell'app di prova con #2525. Prossimo: la prova, poi
  l'accensione col sì dell'utente. File: — · `tasks/TASK-674.md`
- **TASK-612 — «Who was there»: l'uscita di gruppo tiene le attività di chi
  è venuto** · ADR-0476; A (server, #2364), la privacy (#2359) e B (app,
  #2376, `WHO_WAS_THERE_ON` spento) in `main`. Prossimo: la frase della
  privacy sul sito, poi C (accensione) col sì dell'utente. File: — ·
  `tasks/TASK-612.md`
- **TASK-615 — «Sono atterrato»: il punto per il recupero** (parapendio) ·
  precisazione di ADR-0388; parte 0 chiusa il 2026-12-16; A in `main`
  (#2327, 029938f7); accesa nell'app di prova con #2525. Resta
  l'accensione per tutti col sì dell'utente. File: — · `tasks/TASK-615.md`
- **TASK-605 — Sport nuovi adatti alla forma** · ADR-0471; e-bike A1, A1b,
  A2, A2b in `main` (spenta). Prossimo: passi 52 (0120) e 53, poi la PR di
  accensione col sito e il sì dell'utente. File: — · `tasks/TASK-605.md`
- **TASK-639 — «My takeoffs»: i decolli preferiti in cima alla mappa** ·
  precisazione C di ADR-0400; parte 0 chiusa il 2026-12-22 (otto risposte,
  testi approvati): stella sulla scheda, fila sopra la mappa, solo sul
  telefono, al più 10. A (#2414) e B (#2451) in `main`; accesa nell'app di
  prova con #2525. Prossimo: la prova, poi C (accensione) col sì
  dell'utente. File: — · `tasks/TASK-639.md`
- **TASK-645 — Il libretto di volo: i voli di prima di MuW** · precisazione
  di ADR-0388; voli e ore di prima solo in «In totale» con «incl. … before
  MuW», riga in cima al CSV; solo telefono. A, B in `main`; accesa
  nell'app di prova con #2525. Prossimo: la prova, poi C col sì
  dell'utente. File: — · `tasks/TASK-645.md`
- **TASK-655 — Il libretto di volo: il mio obiettivo dell'anno** ·
  precisazione di ADR-0388; ore e/o voli del pilota, barra nella pagina e
  sulla scheda, solo telefono. A (#2459) e B (#2484) in `main`; accese
  nell'app di prova con #2525. Prossimo: la prova, poi C (accensione)
  col sì dell'utente. File: — · `tasks/TASK-655.md`
- **TASK-659 — La nota del volo** · precisazione di ADR-0388; parte 0
  chiusa il 2026-12-23 (quattro risposte, testi approvati): 280 caratteri
  a fine volo e in «My activities», ottava colonna del CSV; solo telefono,
  per account, mai nel post. A, B e la riga di `phoneOwners` in `main`
  (#2455, #2466, #2481); accesa nell'app di prova con #2525. Prossimo:
  la prova, poi C. File: — · `tasks/TASK-659.md`
- **TASK-600 — I piani a forme** · ADR-0466; 0, A, B, C in `main`, A sul
  server (passo 49). D (interruttore acceso + nota alla prima apertura) in
  bozza #2251: aspetta la prova dell'utente e il suo sì al Coordinatore,
  poi l'OTA. File: `gym/shapePlansOn.ts`, `gym/shapeNoteSeen.ts`,
  `gym/GymDrawGuide.tsx` · `tasks/TASK-600.md`
- **TASK-597 — Il controllo di sicurezza per chi esce da solo** · ADR-0463;
  parte 0 chiusa il 2026-12-08; il lato server A1–A4 e A3b (#2398) in
  `main`, spento, con le condizioni dell'accensione scritte nel task file.
  Prossimo: B e C (l'app), la lista dei file al Coordinatore. File: — ·
  `tasks/TASK-597.md`
- **TASK-592 — La mappa Live e il tifo dal vivo** · ADR-0456; A–D, E1–E3,
  E4a (#2471) ed E4c (#2497) in `main`, spente; E4b nella bozza #2501, testi
  approvati il 2026-12-25. Prossimo: il giro del simulatore, il sì
  dell'utente sulle foto e il passo server 54. File: `outingInvites/*`
  (#2501) · `tasks/TASK-592.md`
- **TASK-528 — La pagina «Data» della corsa a riquadri colorati** · ADR-0424;
  0, A (riquadri) e C (guida) in `main` il 2026-12-02 (#1780, #1788); OTA
  dal Coordinatore. B (i riquadri nella Live Activity, anche corsa libera)
  nella bozza #1798, da unire al taglio nativo. File: `useFreeRun.ts`,
  `RunDashboard.tsx`, `modules/live-activity/**` (#1798) · `tasks/TASK-528.md`
- **TASK-527 — L'app per Wear OS** · ADR-0423; codice completo il
  2026-12-02 (A1–A3, B1–B3 in `main`, provati nell'emulatore, nessun
  effetto sugli utenti). Resta la build Wear dopo il taglio nativo, col sì
  dell'utente, e la prova su un orologio vero. File: — · `tasks/TASK-527.md`
- **TASK-533 — Gli sport d'acqua: vela, windsurf, kitesurf, surf** ·
  ADR-0428; 0, A, B1–B3, B2b, C in `main` (OTA 35 fino a C). D tutta in
  `main` (D1a/D1b sul server, step 43/44; D1c ICON-EU #2101 allo step 45;
  D2 scheda «Wind» #2109 nell'OTA 38, provata sul telefono); poi E.
  File: lista nel task file · `tasks/TASK-533.md`
- **TASK-548 — Lezioni di yoga online tenute da insegnanti** · ADR-0432;
  parte 0 chiusa il 2026-12-03: dal vivo sul link dell'insegnante, pagate
  in-app (80 % all'insegnante), niente vendita prima della società. Le
  lezioni di prova gratuite (A–D) sono in `main` e accese dal 2026-12-05
  (#2008). Restano gli insegnanti da accendere, uno per uno, col sì
  dell'utente; E (il pagamento) dopo la società. File: — ·
  `tasks/TASK-548.md`
- **TASK-552 — Gli sport di campo: calcio, calcetto, basket, golf, tennis,
  padel** · ADR-0436. I cinque sport sono accesi per tutti con l'OTA 49
  (2026-12-25). Restano: il controllo dei set di padel sul telefono, il golf
  (acceso nell'app di prova; per tutti con la bozza #2510), F al polso con
  la build nativa 1.3.0, I3 (app) dopo il passo server 54. File: — ·
  `tasks/TASK-552.md`
- **TASK-565 — Una richiesta non deve poter fermare il server** (scansione
  del 2026-12-05, gruppo 1) · ADR-0443; C1, C2, A+B+D, E (file del repo) e
  F2 (app) in `main` il 2026-12-05; passo 43 e OTA 37 fatti. Restano il
  Caddyfile vivo (sì dell'utente) e F1 server qualche giorno dopo l'OTA
  37. File: — · `tasks/TASK-565.md`
- **TASK-494 — Le scadenze della vela** (ADR-0401) · parte 0 il
  2026-11-23: revisione, riserva e imbrago sull'attrezzatura di 486, con
  l'avviso; scelte dell'utente fatte. File: — · `tasks/TASK-494.md`
- **TASK-489 — «Alimentazione»: diario dei pasti e bilancio delle calorie** ·
  ADR-0397; A1–L in `main`; **accesa** il 2026-12-02 (#1849), senza Salute
  né lettore di codici, uscita con l'OTA 30 (2026-12-03): resta la prova
  sul telefono. M (foto del cibo): server #1872 e conti dell'app #1878 in
  `main`, spenti. Nativa: G2, C2b. File: `nutrition/*` · `tasks/TASK-489.md`
- **TASK-513 — «Longevity»: cinquanta storie animate** · ADR-0407; parte 0
  chiusa il 2026-11-24, nessun codice; il codice in una sessione sua.
  File: — · `tasks/TASK-513.md`
- **TASK-514 — La modalità «Nutrition»** · ADR-0408; parte 0 chiusa il
  2026-11-24; parte dopo TASK-490 D ed E, in una sessione sua. File: — ·
  `tasks/TASK-514.md`
- **TASK-507 — I dati del telefono restano di chi li ha fatti** · ADR-0406;
  A + C, D, B1 e B2 in `main` (#1533, #1545, #1546, #1573), il 2026-11-26
  la PR di documenti. Resta la prova dell'utente con due account dopo
  l'OTA (`PROVA-GENERALE.md`, sezione 2), poi la chiusura.
  File: — · `tasks/TASK-507.md`
- **TASK-214 — Il motore dei percorsi sul telefono** · A, B, C, A2, B2 in
  `main`; restano tempi e memoria su un iPhone vero e le zone dove il server
  dà 404. File: — · `tasks/TASK-214.md`
- **TASK-309 — Le corse di gruppo** · A (API), B1 (#1369) e B2 (la fila
  nel Feed, #1654) in `main` e in produzione; resta C (i commenti).
  File: — · `tasks/TASK-309.md`
- **TASK-316 — Explore pronto prima** · A e B in `main`; C (server,
  `draw_examples`) col sì dell'utente. File: — · `tasks/TASK-316.md`
- **TASK-321 — L'attività in Apple Salute e Health Connect** · A e B
  (#620) in `main`, B nella 1.0.1 e nella 1.1.0; restano la prova
  sull'iPhone e C (Android) al taglio nativo. File: — · `tasks/TASK-321.md`
- **TASK-322 — Entrare con Apple e Google** · A (API) in `main`; prossima B
  (app), C (chiavi sul server) col sì. File: — · `tasks/TASK-322.md`
- **TASK-347 — Il disegno libero ancorato alle strade** · A, B, C1–C3b in
  `main`. D (la linea a tocchi e le forme ancorate, solo app) parte 0 il
  2026-12-04: quattro scelte e la lista dei file; E (foto e strumenti)
  dopo. File: — · `tasks/TASK-347.md`
- **TASK-370 — L'app per Apple Watch** · A e B nella 1.1.0 (build 14,
  sullo Store dal 2026-11-11; #1116 in `main`); resta C, sport per sport,
  alla prossima build dell'orologio. File: — · `tasks/TASK-370.md`
- **TASK-374 — Il mio corpo: calorie e zone del battito** · A e B in
  produzione; C e D al prossimo taglio nativo, col testo del permesso di
  Salute insieme a 345 C, 397 C, 467 C. File: — · `tasks/TASK-374.md`
- **TASK-385 — «Gym», la palestra** · A–G in `main` (G1 sul server col
  passo 20, G2 con l'OTA 25); la privacy di G3 (#1486) è online; restano
  la prova sul telefono e H (nativa). File: — · `tasks/TASK-385.md`
- **TASK-397 — Il VO₂ max nel profilo** · A e B in produzione; C al
  prossimo taglio nativo (con 374 C), D dopo 321 C. File: — ·
  `tasks/TASK-397.md`
- **TASK-479 — Il parapendio completo, strumento di volo** (ADR-0388) ·
  A1, B1–B3, C, D1–D6, D6b, E1–E3, H1, H2 in `main`; E2b #1711 al
  Coordinatore. **F** completa nel codice (F4a sul server, passo 31;
  F4b #1842, #1854): restano l'OTA sulla 1.2.0 e la prova sul telefono;
  G ferma. File: — · `tasks/TASK-479.md`
- **TASK-467 — Il punteggio del sonno MuW, da pubblicare** · parte 0 chiusa
  (scelte e testi dell'utente, 2026-11-11); poi A (calcolo sul telefono),
  B (post), C (nativa, dopo la 1.1.0). File: — · `tasks/TASK-467.md`
  **2026-11-12**: A in `main` (#1193, ADR-0379). Poi B1 (server, tabella
  `sleep_nights`, ADR-0380), B2 e B3 (app), C prima dell'OTA di B2.
  **B1 in `main`** (#1211, `71e24188`, ADR-0380: migrazione `0072`, endpoint
  del sonno), sul server col passo dell'aggiornamento completo. Poi B1b
  (il campo `sleep` nel disegno visto) e B2, in una sessione a parte.
  **B1 sul server** dal passo 10 del 2026-11-12. **B1b** (#1227,
  `3c513355`) e **B2** (#1236, `627767a5`: il sonno nel post, spenta da
  `SLEEP_POSTS_ON`) in `main`; B1b sul server col passo dopo, col sì. Poi
  B2b (palestra e vasca), B3, C.
  **B2b in `main`** (#1244, `bb3d3457`: il sonno a fine palestra e a fine
  vasca, spenta). Prossima B3 (la scheda «Sleep» del profilo), poi C.
  **B3 in `main`** (#1292, `b6e36fcb`: la scheda «Sleep» del profilo,
  spenta). **C avviata il 2026-11-21**: bozza #1334 da non unire (lettore
  vero, sonno acceso) e build di prova per il solo iPhone dell'utente.
  **E1 in `main`** (#1373, `f38b1980`: il post del sonno da solo, server e
  contratto, migrazione `0082`); sul server col passo 17, col sì. E2 (app)
  dopo TASK-312 C2 e TASK-481 A.
  **2026-11-22**: E1 sul server (passo 17). E2: file nuovi pronti senza
  PR, agganci dopo TASK-312 C2 e TASK-481 A. C: frase della privacy
  approvata, sulla bozza #1334 (verde, da non unire).
  **2026-11-23**: **E2 in `main`**, spenta: il post del sonno nel Feed,
  nella sua pagina e nella griglia (#1419, `d0b89470`) e la voce «Sleep»
  del «+» (#1441, `57e4d4b4`). Poi una build di prova nuova, poi la C.
  **2026-11-23**: **C0 in `main`** (#1458, `cffb2c4d`): il sonno acceso solo
  sul canale di prova `preview`, spento negli store. Arriva sulla build di
  prova con la prossima pubblicazione su `preview`; poi la prova e la C.
  **2026-11-27**: **C in `main`** (#1334, `7e2813ce`) nel taglio nativo:
  sonno acceso con la build nuova; App Privacy e build dal Coordinatore. Poi D.

- **TASK-466 — Lo stretching nuovo** (ADR-0378) · A–D in `main`; E (routine
  proprie e pubblicate): EA sul server (passo 39), EB1, EB2 (#1982) e
  privacy (#1999) in `main`, nell'OTA 35; EC (post routine dal profilo) in
  `main` (#2019, `2b4b8af7`). Restano: OTA di EC, riga nel riepilogo dopo
  511 B, prove sul telefono. File: — · `tasks/TASK-466.md`

- **TASK-482 — Il link di un post apre l'app** (ADR-0391) · B2 e A in
  produzione (OTA 21), provate dall'utente; C: i due file `.well-known`
  online. D (link verificati in `app.json`): bozza #1461, da unire solo al
  taglio della build nativa; poi la prova dell'utente sul telefono. Sessione
  archiviata: chi riprende legge il Registro. File: — · `tasks/TASK-482.md`
- **TASK-594 — MuW nel browser: la stessa app su web e desktop** · ADR-0460;
  chiesto dall'utente il 2026-12-08. A1, A2a e tutto il lato server in
  `main`, spenti; A2b nella bozza #2433, senza build nativa. Prossimo: il
  turno per i file in comune, poi le fette B–E. Annunci spenti fino alla
  società. File: — · `tasks/TASK-594.md`
- **TASK-564 — Le ricette degli utenti: scriverle, pubblicarle nel Feed,
  mandarle agli amici** · richiesta dell'utente del 2026-12-05. A, B, B0,
  C1, C2 e D in `main`, spente (`USER_RECIPES_ON`). Prossimo: E
  (l'accensione): le foto della scheda in chat, una prova con una ricetta
  vera, il sì dell'utente. File: — · `tasks/TASK-564.md`
- **TASK-670 — La mappa sotto le miniature di «My activities» e della
  ricerca** · nessuna ADR; due sì dell'utente del 2026-12-22. Bozza #2425
  (solo app, senza interruttore); resta la foto al simulatore per l'utente,
  poi «pronta». File: `ActivityRow.tsx`, `ActivitiesList.tsx`,
  `feed/PastActivityPost.tsx`, `search/` (card, griglia, inizio) · `tasks/TASK-670.md`
- **TASK-673 — «My cycle»** (gravidanza = TASK-686, bambino = TASK-691) ·
  ADR-0491, nessuna migrazione; parte 0 chiusa il 2026-12-23: dati solo sul
  telefono e fuori dal backup, 59 testi e privacy approvati, lista A1–A6
  approvata. In corso A1 (registro e stime, spenta); esce con la build
  nativa dopo la 1.3.0. File: — · `tasks/TASK-673.md`
- **TASK-676 — Pilates come sport a sé** · ADR-0492; parte 0 chiusa il
  2026-12-23: tappetino e quattro attrezzi, 27 esercizi, 10 sessioni. P (la
  prova del disegno, tre figure) in `main` (#2493), nessuna schermata la apre.
  Poi A–E; prima dell'accensione la prova su un Android vero e il sì
  dell'utente. File: — · `tasks/TASK-676.md`

In attesa (Fermo — in attesa nel task file, nessun file occupato; si
riprendono col sì dell'utente). Aspettano la società o servizi esterni:
TASK-153 AdMob vero, 237 B il merch, 312 D ed E (le attività da Apple Salute e
Health Connect con la build nativa, gli accordi con Garmin, Suunto, Coros,
Komoot). Idee approvate e mai partite: 279 B
frasi a penna alzata, 282 il percorso dove sta la figura, 305 il
pianificatore del parapendio, 311 C e D parole scritte meglio, 336 video
nei post, 339 E «Draw» e il risultato col look nuovo, 341 badge sul
profilo, 345 calorie e battito nel Feed, 348 B–D il compositore del post,
384 «MuW Style», 427. Fino
all'inverno: 415 B2, C, D lo scialpinismo (la prova sulla neve è in
`docs/PROVE-SUL-CAMPO.md`).
- **TASK-687 — Segnaposti in canoa e paddle** · ADR-0497; parte 0 chiusa
  il 2026-12-23: bozzetto e testi approvati dall'utente. Codice dopo
  i cinque sport e la build 1.3.0, al via del Coordinatore. File: — ·
  `tasks/TASK-687.md`
- **TASK-688 — Uscite in canoa e paddle più belle** · ADR-0498; parte 0
  chiusa il 2026-12-25: ordine A–E, bozzetto e testi di A («Torna a riva»)
  approvati. Prossimo: A, solo JS e spenta, dopo TASK-687, al via del
  Coordinatore. File: — · `tasks/TASK-688.md`

## Bloccato

Niente.

---

## Come si aggiorna

- **Task nuovo**: una voce in «In lavorazione», al massimo 5 righe.
- **Task che avanza**: si **riscrive** la sua voce, non si aggiunge sotto.
  La cronologia va nel task file.
- **Task chiuso**: la voce **esce** da qui e diventa **una riga** in fondo a
  `docs/archive/COMPLETATI.md`
  (`TASK-NNN — titolo · data · PR · esito in una frase`). Quello che resta
  da fare (OTA, server, prova) va nel task file; se aspetta l'utente, una
  riga in «Prossimo passo».
- **In una riga** e **Prossimo passo** si riscrivono, non si allungano.
- Se il file supera i 12 KB qualcosa è andato storto: si accorcia.
- Lo `STATUS.md` fino al 2026-11-08 è intero in
  `docs/archive/STATUS-fino-al-2026-11.md`.
