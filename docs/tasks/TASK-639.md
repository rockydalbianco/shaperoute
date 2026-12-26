# TASK-639 — «My takeoffs»: i decolli preferiti in cima alla mappa (parapendio)

**Stato**: Done · 2026-12-26: stella (A, #2414) e fila «My takeoffs» (B,
#2451) accese per tutti (C, #2570, `91c20a5d`) col sì dell'utente; resta
solo l'OTA, del Coordinatore col sì dell'utente
**Fase**: 5 · **Branch**: `docs/TASK-639-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-639-<parte>-…` per ogni parte
**ADR**: nessuna nuova (Coordinatore fork 7, 2026-12-22) · precisazione C
di ADR-0400 (vedi `DECISIONS.md`, «ADR-0400, precisazione C (TASK-639)»).
Nessuna migrazione, nessun server, nessun nativo, nessuna frase della
privacy (risposta 1: i preferiti stanno solo sul telefono).
**Dipende da**: TASK-493 C (la mappa e la scheda dei decolli) e TASK-609
(il vento sulla scheda, acceso con #2337), in `main`.

## Da dove viene

Proposta 3 del quinto studio di prodotto (12-21 bis, voce «## 3.»,
filone Parapendio). L'utente: «Sì, tutte e 5». Numero 639 dal Coordinatore
(fork 7, 2026-12-22). Controllo dei doppioni (studio e qui, `main`
dc28c4ad): «favorite» nell'app esiste solo per i percorsi (`favorites/`,
TASK-171, sul server) e per gli spot d'acqua sul server (migrazione 0119);
niente in `takeoffs/` né in `air/`; nessun task, ADR, PR o branch su un
«decollo preferito» (solo come premessa dell'avviso serale «il vento
cambia», idea in riserva dello studio del 12-18).

## Obiettivo

Un pilota vola quasi sempre da tre o quattro decolli. Oggi, per guardare
il vento di domani alla Panarotta, deve trascinare la mappa, aspettare che
carichi e toccare il punto giusto. Con 639:

- sulla scheda di un decollo una **stella** «Add to my takeoffs» (piena:
  «Remove from my takeoffs»);
- sopra la mappa dei decolli una **fila «My takeoffs»** (Panarotta,
  Bondone…): un tocco porta la mappa sul decollo e apre la sua scheda,
  col vento previsto di TASK-609.

Solo fatti, come tutta la mappa (ADR-0400): la stella dice «è mio», mai
«è buono».

## Cosa c'è già (letto nel codice, `main` dc28c4ad)

- **La mappa** `takeoffs/TakeoffsMap.tsx` (`TakeoffsPage`): la stessa nel
  Modal della riga «Takeoffs» e nella scheda «Takeoffs» della modalità
  parapendio (`sportmode/TakeoffsTabPage.tsx`, TASK-526 C). In alto il ✕
  (solo nel Modal) e il titolo; `chosen` è l'id del sito aperto; la scheda
  si apre in basso. La pagina `takeoffs/takeoffsMapPage.ts` ha già
  `window.takeoffs.center(lat, lon, zoom)` e `select(id)`.
- **La scheda** `takeoffs/TakeoffSheet.tsx`: chiede `GET /flying-sites/{id}`
  (`fetchFlyingSite`) e mostra nome, quota, orientamento, atterraggi
  vicini, storico, e sui decolli il vento (`TakeoffWind.tsx`).
- **I siti** (`services/api/shaperoute_api/flying_sites.py`): `id` del
  nostro database, che resta lo stesso a ogni aggiornamento da
  OpenStreetMap (`ON CONFLICT (osm_type, osm_id, kind)`); un sito tolto da
  OSM sparisce col `--clean` dell'estrazione (`delete_older`) e il suo id
  risponde 404. Per questo il preferito tiene anche nome e punto.
- **Il salvataggio per account sul telefono**: `storage/ownedKept.ts`
  (ADR-0446), come `air/logbookData.ts` (`logbook.json`, TASK-617); ogni
  file così sta nella lista di `account/phoneOwners.ts` (file a turno: lo
  si chiede al Coordinatore alla parte A).
- **L'interruttore**: come `takeoffs/takeoffWindSwitch.ts`.

## Domande all'utente (una alla volta, con la proposta)

1. **Dove stanno i preferiti**: proposta **solo sul telefono**, per
   account (come il libretto di volo): niente server, niente migrazione,
   niente frase della privacy. Con un telefono nuovo si rimettono le
   stelle (pochi tocchi). In alternativa sul server: segue l'account su
   ogni telefono, ma migrazione, endpoint e una frase della privacy.
2. **Quanti al massimo**: proposta **10**. All'undicesimo la stella dice
   «You can keep up to 10 takeoffs.» e non aggiunge.
3. **L'ordine della fila**: proposta **nell'ordine in cui sono stati
   aggiunti** (il primo resta primo: il decollo di casa non si sposta). In
   alternativa il più vicino al telefono per primo (ma senza posizione
   l'ordine cambia o non c'è).
4. **Cosa mostra la fila**: proposta **solo il nome** (pastiglie da
   toccare, una riga che scorre di lato); il vento lo dà la scheda appena
   aperta. Con il vento anche nella fila servirebbe una richiesta di
   `GET /winds` per ogni preferito a ogni apertura della mappa.
5. **Fila vuota**: proposta **nessuna fila** finché non c'è una stella; la
   stella sulla scheda si spiega da sola. In alternativa una riga «Tap ☆
   on a takeoff to keep it here.».
6. **Un decollo tolto da OpenStreetMap**: proposta: resta nella fila col
   suo nome; toccato, la mappa va al punto salvato e la scheda dice «This
   takeoff is no longer on OpenStreetMap.» con la stella per toglierlo.
7. **Anche in «Ready to fly»**: proposta **no** in 639 (solo la mappa dei
   decolli); eventuale task a sé dopo.
8. **I testi**: la tabella sotto, nelle cinque lingue.

## Testi (approvati dall'utente il 2026-12-22, cinque colonne)

Il testo 5 (fila vuota) è uscito con la risposta 5; il 6 resta (risposta 6).

| # | Dove | en | it | de | fr | es |
|---|---|---|---|---|---|---|
| 1 | Stella vuota (etichetta per l'accessibilità) | Add to my takeoffs | Aggiungi ai miei decolli | Zu meinen Startplätzen hinzufügen | Ajouter à mes décos | Añadir a mis despegues |
| 2 | Stella piena (etichetta) | Remove from my takeoffs | Togli dai miei decolli | Aus meinen Startplätzen entfernen | Retirer de mes décos | Quitar de mis despegues |
| 3 | La fila sopra la mappa | My takeoffs | I miei decolli | Meine Startplätze | Mes décos | Mis despegues |
| 4 | Al limite | You can keep up to 10 takeoffs. | Puoi tenere al massimo 10 decolli. | Du kannst bis zu 10 Startplätze behalten. | Tu peux garder jusqu'à 10 décos. | Puedes guardar hasta 10 despegues. |
| 6 | Decollo tolto da OSM | This takeoff is no longer on OpenStreetMap. | Questo decollo non è più su OpenStreetMap. | Dieser Startplatz ist nicht mehr auf OpenStreetMap. | Ce déco n'est plus sur OpenStreetMap. | Este despegue ya no está en OpenStreetMap. |

Già tradotti e riusati: «Unnamed takeoff», «Takeoffs». Le parole dei
decolli di oggi nelle tabelle: «Startplatz/Startplätze» (de), «déco/décos»
(fr, il gergo dei piloti), «despegue/despegues» (es). Francese col «tu»
(TASK-590 B1).

## Come si fa (deciso dall'agente su delega dell'utente)

- File nuovo `takeoffs/myTakeoffs.ts`: la lista in `my-takeoffs.json`
  (`ownedKept`), ogni voce `{ id, name, lat, lon }` (il nome può essere
  `null`: «Unnamed takeoff»), al più 10; `has`, `toggle`, un hook come
  `glidePrefs` (`useSyncExternalStore`). Una voce si riconosce dall'`id`
  del sito.
- La stella solo sui decolli, mai sugli atterraggi; quando la scheda
  carica un decollo già preferito, nome e punto si aggiornano da OSM.
- Toccando una voce della fila: `center(lat, lon, NAMES_ZOOM)` e
  `setChosen(id)`; la scheda si apre come per un tocco sulla mappa.
- La fila (B) è nella `TakeoffsPage`, sotto il titolo: così c'è sia nel
  Modal sia nella scheda «Takeoffs» della modalità parapendio senza
  toccare `sportmode/`. Senza preferiti non c'è (risposta 5).
- Un preferito il cui id risponde 404: la scheda mostra il nome salvato,
  il testo 6 e la stella piena per toglierlo (risposta 6); un errore di
  rete resta «Not available» / «Try again» come oggi, mai «non c'è più».
- Dietro `MY_TAKEOFFS_ON = false` in `takeoffs/myTakeoffsSwitch.ts`;
  spento non c'è né stella né fila.

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A** — il file dei preferiti e la stella sulla scheda (spenta).
- **B** — la fila sopra la mappa e il salto al decollo (spenta).
- **C** — accensione, col sì dell'utente; poi l'OTA dal Coordinatore.

## File toccati

Parte 0 (`docs/TASK-639-part-0`): `docs/tasks/TASK-639.md` (nuovo),
`docs/STATUS.md` (la voce di 639); alla chiusura `docs/INDEX.md` (una
riga) e `docs/DECISIONS.md` (la precisazione di ADR-0400 e la sua riga).

Parte A (lista mandata al Coordinatore prima del codice; tutti sotto
`apps/mobile/src/`):

- nuovi: `takeoffs/myTakeoffs.ts`, `takeoffs/myTakeoffs.test.ts`,
  `takeoffs/myTakeoffsSwitch.ts`, `takeoffs/MyTakeoffStar.tsx`,
  `takeoffs/MyTakeoffStar.test.tsx`,
  `account/phoneOwnersMyTakeoffs.test.ts`;
- modificati: `takeoffs/TakeoffSheet.tsx`, `takeoffs/TakeoffSheet.test.tsx`,
  `account/phoneOwners.ts` (una riga, a turno: c'è anche #2400),
  `i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco «TASK-639» in fondo,
  a turno).

Parte B: nuovi `takeoffs/MyTakeoffsRow.tsx`, `MyTakeoffsRow.test.tsx`;
modificati `takeoffs/TakeoffsMap.tsx`, `TakeoffsMap.test.tsx`.

Controllato il 2026-12-22: nessuna PR su TASK-639; nessuna PR aperta tocca
`takeoffs/`; `account/phoneOwners.ts` è anche in #2400 (TASK-637), quindi a
turno.

## Test

Deterministici (`docs/TESTING.md`): `myTakeoffs.test.ts` (aggiungi,
togli, al più 10, ordine, file per account, nome e punto aggiornati);
`MyTakeoffStar.test.tsx` (vuota/piena, etichette, il limite);
`TakeoffSheet.test.tsx` (spento: niente stella; acceso: sui decolli sì,
sugli atterraggi no); `MyTakeoffsRow.test.tsx` e `TakeoffsMap.test.tsx`
(fila, tocco → `center` e scheda, fila vuota, sito tolto). In locale solo i
test toccati, `tsc` e le guardie dei testi; la suite intera in CI.

## Stato delle parti

- **A** (2026-12-22): PR #2414 (`feat/TASK-639-a-star`), in `main`
  (`db2e7545`). `myTakeoffs.ts`, `MyTakeoffStar.tsx`, la stella sulla
  scheda, `my-takeoffs.json` nella lista di `phoneOwners.ts`, blocco i18n
  «TASK-639 A». Il testo del limite ha il 10 scritto («You can keep up to
  10 takeoffs.», come approvato): la guardia dei plurali non vuole un
  numero variabile con `t`. Un 404 si riconosce dal messaggio del server
  (`NO_FLYING_SITE`), solo per un decollo tenuto (deciso dall'agente).
- **B** (2026-12-23): PR #2451 (`feat/TASK-639-b-my-takeoffs-row`),
  «pronta» `39b63d1f`. `MyTakeoffsRow.tsx` e la fila in `TakeoffsMap.tsx`
  in una View a sé, solo acceso e con almeno un preferito: spento la
  pagina è identica (condizione del Coordinatore, provata da un test). Un
  tocco prima che la mappa sia pronta la porta lì appena lo è, non
  all'ultimo punto del telefono. Chiave «My takeoffs» dopo
  `// end of TASK-629` (posto fisso dato dal Coordinatore).
- **B**, esito: in `main` il 2026-12-23. La CI ha chiesto anche la riga
  nella lista degli scorrimenti orizzontali (`tabs/TabSwipeOwners.test.ts`,
  file aggiunto alla lista col via del Coordinatore).
- **C** (deciso dal Coordinatore il 2026-12-25): niente foto al simulatore.
  «My takeoffs» si accende solo nell'app di prova dei tester
  (`MY_TAKEOFFS_ON = isPreview()`, PR #2525 della sessione «Chiudere
  task», insieme ad altre funzioni finite) e l'utente lo giudica sul
  telefono. L'accensione per tutti (`true`) resta al suo sì; poi l'OTA dal
  Coordinatore.
- **C**, esito (2026-12-25/26): l'utente ha detto «Accendilo già» prima
  della prova sul telefono. PR #2570 (`feat/TASK-639-c-switch-on`):
  `MY_TAKEOFFS_ON = true` e la sua voce tolta da
  `updates/previewOnly.test.ts` (un merge di `main` per la voce di 642,
  tolta accanto). In `main` `91c20a5d` il 2026-12-26.

## Esito

Fatto. Sul telefono, nella mappa dei decolli: la stella sulla scheda di un
decollo lo tiene fra «My takeoffs» (al più 10, in ordine di aggiunta, solo
sul telefono e dell'account); la fila sopra la mappa porta al decollo e ne
apre la scheda col vento di 609; un decollo tolto da OpenStreetMap resta
con la sua riga finché lo si toglie. Resta: l'OTA (Coordinatore, col sì
dell'utente) e la prova sul telefono.

## Criteri di accettazione

- [ ] Sulla scheda di un decollo, acceso, la stella aggiunge e toglie;
      sugli atterraggi non c'è.
- [ ] La fila sopra la mappa mostra i preferiti nell'ordine scelto; un
      tocco porta al decollo e ne apre la scheda col vento di 609.
- [ ] Al più il numero scelto di preferiti; oltre, il testo del limite.
- [ ] I preferiti sono dell'account (lista di `phoneOwners.ts`).
- [ ] Interruttore spento in `main` fino alla C; testi nelle cinque lingue
      approvati dall'utente.

## Fuori scope

- L'avviso serale «il vento cambia» sul decollo preferito (idea in
  riserva).
- Preferiti per gli atterraggi; note o soprannomi sui decolli.
- Giudizi sulle condizioni (ADR-0400).

## Risposte dell'utente

1. **Dove stanno** (2026-12-22): «Sì, solo telefono» — per account sul
   telefono (`ownedKept` + `phoneOwners.ts`), come il libretto di volo:
   niente server, migrazione, ADR nuova né frase della privacy.
2. **Quanti** (2026-12-22): «Sì, 10» — al più 10; all'undicesimo la stella
   non aggiunge e mostra il testo 4 («You can keep up to 10 takeoffs.»).
3. **Ordine** (2026-12-22): «Sì, ordine di aggiunta» — il primo aggiunto
   resta primo; togliere e rimettere un decollo lo porta in fondo.
4. **Cosa mostra la fila** (2026-12-22): «Sì, solo il nome» — pastiglie
   col nome (o «Unnamed takeoff»), una riga che scorre di lato; nessuna
   richiesta di vento per la fila: il vento resta sulla scheda.
5. **Fila vuota** (2026-12-22): «Sì, nessuna fila» — senza preferiti la
   fila non c'è e la mappa resta com'è oggi; il testo 5 esce dalla tabella.
6. **Decollo tolto da OSM** (2026-12-22): «Sì, resta con la riga» — resta
   nella fila col nome salvato; toccato, la mappa va al punto salvato e la
   scheda (404 da `GET /flying-sites/{id}`) mostra il testo 6 e la stella
   per toglierlo.
7. **«Ready to fly»** (2026-12-22): «Sì, solo mappa» — la fila solo sulla
   mappa dei decolli (Modal e scheda «Takeoffs» della modalità parapendio);
   in «Ready to fly» eventualmente un task a sé.
8. **Testi** (2026-12-22): «Sì, approvo» — i testi 1, 2, 3, 4 e 6 della
   tabella, nelle cinque lingue.

Parte 0 chiusa il 2026-12-22. Prossimo: A (`feat/TASK-639-a-star`) dopo il
via del Coordinatore sulla lista dei file.
