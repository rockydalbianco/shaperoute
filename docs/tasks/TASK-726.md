# TASK-726 — MuW per soli percorsi (versione 1.2.3)

**Stato**: In lavorazione — codice nella PR #2613 (bozza); sito unito (#2614)
**Fase**: prodotto · **Branch**: `feat/TASK-726-routes-only` · ADR-0512 ·
numero dal Coordinatore (fork 7), 2026-12-27

## Obiettivo

MuW torna a fare una cosa sola: percorsi che disegnano. L'app pubblica offre
camminata, corsa, bici e canoa, e niente altro.

## Le scelte dell'utente (2026-12-27)

1. Restano quattro sport: camminata, corsa, bici e canoa. La corsa anche
   senza percorso; gli altri tre solo lungo un percorso disegnato.
2. Lo stretching resta solo dopo un'attività.
3. Sonno, piani, voli, lezioni di yoga, palestra, alimentazione e «Il mio
   ciclo» non si offrono più.
4. Nel Feed restano solo corse e disegni. Gli altri post si nascondono, non
   si cancellano.
5. Percorsi disegnati per uno sport tolto: escursione e ciaspole si seguono
   come camminata; gravel e MTB (e l'e-bike) come bici; nuoto, pattini e
   carrozzina si vedono e si esportano in GPX, senza «Start». Anche
   sull'orologio.
6. Versione nuova sull'App Store, non solo un aggiornamento via rete.
7. Il sito parla solo di percorsi: corsa, bici, canoa.
8. Dopo l'uscita le versioni vecchie si bloccano, con un preavviso.

## Come è fatto

- Un interruttore solo: `ROUTES_ONLY` in `apps/mobile/src/routesOnly/`. Il
  codice degli altri sport resta; le prove di prima girano con l'interruttore
  spento (`jest.setup.ts`), quelle della cartella con l'interruttore acceso.
- Il server non cambia: l'app non dice più di saper leggere quei tipi
  (`X-MuW-Reads`). Quello che il server non distingue lo lascia fuori l'app
  (`routePosts.ts`).
- Una registrazione cominciata prima dell'aggiornamento finisce col suo sport
  (`goneSport.ts`, `goingOn.ts`); ogni nuova è di uno dei quattro.
- Lungo un percorso orologio, live, calorie e fine attività prendono lo sport
  del percorso, non quello delle Impostazioni.
- Quello che nessuna lista mostra parte da «Solo io», e il modulo lo dice.
  Nessun bottone dello sport cambia chi vede un post già pubblico.
- «Altri post», in «Le mie attività», fa trovare al solo proprietario i post
  nascosti, per eliminarli o renderli privati.
- Orologi: `sports.json` ha due chiavi facoltative nuove, `free` (parte senza
  percorso) e `follows` (di quali sport tolti segue i percorsi).

## Fatto

- Tre letture del Coordinatore (`out/coordinatore/review-2613*.md`):
  bloccanti e importanti chiusi.
- Testi per lo store, note per Apple ed elenco delle sei schermate approvati.

## Manca

- [ ] CI verde sull'ultimo commit e lettura del delta.
- [ ] Sguardo all'app nel simulatore e sei schermate, approvate dall'utente.
- [ ] Build, invio ad Apple, sito online: ogni passo col suo sì.
- [ ] Testi della scheda di Google Play, che parlano ancora di tutti gli
      sport.
- [ ] Guida e testo sulla privacy riletti con la versione finale.

## Dopo l'uscita

Difetti minori trovati nelle letture e lasciati fuori apposta:

- le uscite passate di un gruppo o di un profilo possono sparire quando le
  ultime venti sono di sport tolti (`shownOutings`);
- «Altri post» non dice niente se la prima lettura fallisce;
- «Solo il telefono che ha pubblicato questo post può eliminarlo» non è vero
  dopo una reinstallazione: serve una frase giusta, o la chiave dal server;
- un Feed già pieno può fermarsi dopo cinque pagine senza niente da mostrare;
- una live programmata per bici, camminata o canoa non viene proposta alla
  partenza (`usePlannedStart` sta solo nella scheda senza percorso);
- `useLiveMapAtStart` deve prendere lo sport del percorso prima di accendere
  la mappa Live;
- il voto di una giornata sugli sci tolto senza rete non arriva al server;
- una registrazione vecchia col suo sport tolto non offre «Corsa» accanto;
- le lezioni di yoga già prenotate non si possono annullare dall'app;
- sulla pagina di un percorso il cuore copre il tasto del tipo di mappa
  (Standard, Satellite, 3D): da lì non si può toccare (visto il 27-12, c'era
  già prima della 1.2.3).

Ritocchi visti al simulatore e corretti: #2616, solo JavaScript, per
un'uscita OTA dopo la 1.2.3.

Blocco delle versioni vecchie: due o tre settimane di preavviso, il server
accetta la chiave nuova e la vecchia insieme, poi spegne la vecchia. Prima va
provato che ciò che aspetta sul telefono parte dopo l'aggiornamento. Android,
orologi e web usano la stessa chiave: si cambiano insieme.
