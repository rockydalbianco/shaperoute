# TASK-694 — «Alimentazione» rifatta attorno al giorno: diario, «Aggiungi cibo», porzioni, obiettivi

**Stato**: parte A finita nel codice. Il Diario nuovo e «Aggiungi cibo»
sono nell'app di prova dell'utente dal 2026-12-25, ore 18:12; lo stesso
giorno ha detto di accenderli per tutti (A3, PR #2565). Il pubblico li vede
col prossimo aggiornamento, che ha un sì suo, chiesto dal Coordinatore.
Poi: B, con una parte 0 sua.
**Origine**: l'utente, 2026-12-23, con 11 foto di un'altra app: «prendi
spunto da queste foto e migliora la ns sezione nutrizione e aggiungi in
caso...». Vista la bozza, alla domanda «Ti va questa direzione, partendo da
Diario e «Aggiungi cibo»?»: **«Sì, parti così»**. Il 2026-12-25, alla
domanda «Approvi i sette testi e i quattro comportamenti per la pagina
«Alimentazione» nuova, oppure vuoi cambiare qualcosa?»: **«Sì, approvo»**.
Lo stesso giorno, verso le 18:14, con le pagine nell'app di prova, alla
domanda «Dopo averle provate, le accendo per tutti?»: **«Sì, accendile»**.
**Fase**: 5 · **Filone**: Allenamento / Alimentazione
**Branch**: `docs/TASK-694-part-0`, poi una PR per parte
**ADR**: ADR-0502. Numeri dal Coordinatore (fork 7), 2026-12-23; nessuna
migrazione.

## Obiettivo

Oggi ogni cibo chiude il foglio e va riaperto per il successivo, e «quanto
mi resta» sta in piccolo in fondo alla card. Alla fine: il giorno si legge
in uno sguardo e un pasto intero si scrive senza chiudere la pagina.

## Contesto da leggere

- `docs/tasks/TASK-489.md`, le parti B, H, K1; ADR-0397 e le precisazioni
  1–17; ADR-0502
- `docs/tasks/TASK-666.md` per i colori; il task file del pezzo che si
  tocca (611, 614, 624, 629, 647, 648, 674)

## La bozza approvata

Cinque schermate (Diario, Aggiungi cibo, Quantità, I miei pasti,
Andamento), disegnate per MuW:

- tela dell'utente: https://claude.ai/artifact/HvdnH1ZUHwBaJ3XNPKamAu
- copia: `out/nutrizione-bozza/bozza-alimentazione.png` (fuori dal repo)

I due sì valgono per la direzione, l'ordine delle parti, i sette testi e i
quattro comportamenti. Accensione per tutti, OTA e build si chiedono uno per
uno: l'accensione per tutti ha il suo sì del 2026-12-25, l'OTA pubblico no.

**Prova sul telefono al posto delle foto** (strada del Coordinatore per
tutte le pagine nuove, 2026-12-25): l'interruttore è `isPreview()`, quindi
le pagine nuove si vedono solo nell'app di prova dell'utente. Per tutti gli
altri resta la pagina di prima fino al suo sì (A3). Il sì è arrivato il
2026-12-25; sui singoli passi della prova (caratteri grandi, chiaro e scuro,
tastiera) l'utente non ha detto niente: se poi trova qualcosa, è un difetto
da correggere.

## Le parti

| Parte | Cosa | Quando |
|---|---|---|
| 678 | Il diario resta fermo a ieri dopo mezzanotte: PR a sé, #2507 | fatta, nell'OTA 49 |
| A1 | Il Diario nuovo, spento: PR #2521 | in `main` (9bba9e8a, 2026-12-25) |
| A1b | Acceso solo nell'app di prova (`isPreview()`): PR #2545 | in `main` (c728d069, 2026-12-25) |
| A2 | «Aggiungi cibo» nuovo, stesso interruttore: PR #2547 | pronta (083e52a3), la mette in `main` il Coordinatore |
| A3 | Acceso per tutti, col sì dell'utente: PR #2565 | aperta, va in `main` dopo A2 |
| — | OTA pubblico | sì a parte, chiesto dal Coordinatore |
| B | Porzioni di casa (uovo, fetta, cucchiaio) e «I miei pasti» | parte 0 sua |
| C | Obiettivi di proteine, carboidrati e grassi; pagina «Andamento» | per ultima, parte 0 sua |

Che cosa della bozza **non** c'è ancora in A: «45 / 120 g» (C: in A i
grammi senza obiettivo), «1 cucchiaio» (B: in A «14 g»), la scheda «I miei
pasti» (B), la card «Andamento» (C: resta «Questa settimana»), il tasto
dell'acqua (quando l'utente accende TASK-611).

## Come funziona la parte A

Il Diario (A1):

1. In alto il giorno («‹ Oggi, venerdì 18 dicembre ›») e la settimana da
   lunedì a domenica. Ogni giorno è un anello verde: quanto si è mangiato
   del proprio obiettivo; senza obiettivo, di quanto si è consumato
   (stima). Mai rosso, mai un voto. I giorni dopo oggi non si toccano.
2. Al centro degli anelli grandi **«Restano»**; senza un obiettivo scritto
   dall'utente, «Mangiate». Accanto Mangiate, Consumate (stima), Bilancio.
3. Sotto, proteine, carboidrati e grassi in grammi con la barra di oggi, e
   la riga dell'obiettivo (con «Training day» quando TASK-647 è acceso).
4. «Oggi l'energia a riposo è contata finora.» esce dalla card: resta nel
   foglio «Consumate (stima)», che la dice già (`EnergySheet.tsx`).
5. Il peso in un tasto col «+» per una pesata; accanto, l'acqua quando è
   accesa.
6. I quattro pasti in una card sola, con icone disegnate al posto degli
   emoji. Sotto il nome la riga dei cibi; un tocco apre l'elenco con
   grammi e kcal. «+» apre «Aggiungi cibo» su quel pasto; «Come ieri» solo
   su un pasto vuoto.
7. Un solo tasto giallo, «Aggiungi cibo»: apre sul pasto dell'ora (prima
   delle 11 colazione, delle 15 pranzo, delle 18 spuntini, poi cena); in un
   giorno passato, sul primo pasto vuoto.

«Aggiungi cibo» (A2):

8. Il titolo «Aggiungi a cena ⌄» si tocca per cambiare pasto. È la frase
   intera già approvata, una per pasto: spezzata non reggerebbe in tedesco.
   In un giorno passato, sotto c'è il nome del giorno.
9. Tre tasti: Aggiunta rapida, Codice a barre, Cibo mio. La foto è il
   quarto quando `FOOD_PHOTO_ON` è acceso.
10. Tre schede: Recenti, I miei cibi, Ricette.
11. **«+» scrive subito il cibo coi grammi dell'ultima volta** (gli ultimi
    30 giorni, come «Recenti» oggi). Un cibo mai scritto non ha «+»: si
    apre e si scrivono i grammi. MuW non propone porzioni (ADR-0397).
12. La riga dice «✓ Aggiunto»; toccando di nuovo il segno il cibo si
    toglie, toccando il nome si cambiano i grammi.
13. La pagina resta aperta. In basso «Cena · 2 cibi», le kcal e «Fatto».
    Quello che si aggiunge è già scritto: chiudere con ✕ non perde niente.
14. Nelle ricette «+» aggiunge una porzione (i suoi ingredienti, come oggi
    «Aggiungi al diario»); il nome apre la ricetta.

I punti 2 (senza obiettivo), 7, 11 e 12 non erano disegnati nella bozza:
l'utente li ha approvati insieme ai testi il 2026-12-25.

Scelte di A1 decise dall'agente su delega dell'utente:

- Tazza, mela, goccia e «+» sono disegnate da noi sulla griglia di Lucide (24
  unità, linea 2, estremi tondi), dai tracciati della bozza: quelle di Lucide
  andavano scaricate. Posate, luna e bilancia sono di Lucide, già nel repo.
- Accanto ai grammi resta la percentuale dell'energia, come nella card di
  oggi: senza un obiettivo la barra da sola non direbbe di che cosa è.
- Il «+» del peso c'è solo su oggi: una pesata è del giorno in cui si fa. La
  seconda dello stesso giorno prende il posto della prima.
- Toccando l'acqua si apre la card di oggi in un foglio: «−», la barra e il
  bicchiere non stanno in un tasto. Da solo il peso è largo quanto la pagina
  e tiene la sua linea.
- «Aggiungi cibo» è agganciato in fondo alla pagina, come «Disegna percorso».
- Dove le parole non ci stanno niente sta più affiancato: decide una misura
  (`useRoomBeside` in `dayLook.ts`: i punti fissi della riga più le parole
  per la grandezza del testo), non un modello di telefono. Oltre 1,3 volte
  la grandezza normale del testo, sempre. Le parole misurate sono le più
  lunghe delle cinque lingue («Consumate», «Gewicht», «Mittagessen»).
- Gli anelli grandi sono di 144 punti (nella bozza 148): così «Consumate»
  sta accanto anche su 320 punti. Lì gli anelli della settimana sono di 35
  invece di 40, per non toccarsi.

Scelte di A2 decise dall'agente su delega dell'utente:

- «Aggiunto» si legge dal pasto del titolo, anche per quello che c'era già
  prima di aprire la pagina: niente elenco a parte che possa dire altro.
- Sotto il dito non si sposta niente: finché si resta su un pasto le righe
  di «Recenti» sono quelle dell'apertura. Un cibo tolto tiene la sua riga,
  col «+» e i suoi grammi; uno nuovo va in cima.
- Lo stesso cibo due volte nel pasto: il segno toglie l'ultimo.
- Gli ingredienti di una ricetta aggiunta sono cibi del pasto come gli
  altri e hanno la loro riga in «Recenti». «✓» sulla ricetta toglie solo
  quello che ha portato lei: l'olio dell'insalata resta. Una riga che c'era
  solo per la ricetta se ne va con lei. Vale anche se la si aggiunge dalla
  sua pagina («Aggiungi al diario»), che scrive sul giorno mostrato.
- Un'aggiunta rapida non ha grammi: il nome fa come il «+» e, se è già nel
  pasto, apre i suoi numeri. Il lettore di schermo sente un tasto solo.
- Cercando: prima i cibi, poi le ricette con quel nome, poi i tre tasti,
  che partono dal nome scritto. Dopo un'aggiunta fatta a mano la ricerca si
  svuota; dopo un «+» resta.
- Un cibo proprio riscritto conta com'è adesso; uno cancellato lascia gli
  elenchi, non i pasti in cui è già.
- «−» e «+» dei grammi: di 5 fino a 50 g, poi di 10, sempre su un numero
  tondo. Il campo di un cibo mai scritto parte vuoto.
- «I miei cibi» in ordine alfabetico, trenta alla volta. I gruppi delle
  ricette partono da quelli del pasto (a cena primi e secondi).
- I passi (grammi, codice, cibo mio, aggiunta rapida, foto) coprono gli
  elenchi senza chiuderli: «‹» torna allo stesso punto. La tastiera copre
  il piede degli elenchi e alza il tasto giallo dei passi.
- Un cibo toccato nel Diario si apre sulla stessa pagina dei grammi
  (`EditPortion.tsx`), con «✕» e basta: dietro c'è il Diario.
- I tre tasti hanno tre colori diversi anche nel «nero e giallo» (666).
- Su un telefono stretto una parola non si spezza: il nome del pasto si
  rimpicciolisce, e nel piede il numero va a capo con la sua parola. In
  tedesco i tre elenchi stanno su due righe: meglio che nasconderne uno.

## Dove finisce quello che c'è già

| Oggi | Con A acceso |
|---|---|
| «Quick add» (629) | primo dei tre tasti di «Aggiungi cibo» |
| Lista della spesa (637) | in «Il mio piano», non toccata |
| Foto del cibo (489 M, spenta) | quarto tasto di «Aggiungi cibo»; la lettura in corso e «Check the list» nella riga del pasto |
| Codice a barre (489 G1), cibi propri (489 B) | secondo e terzo tasto; i cibi propri anche nella scheda «I miei cibi» |
| «Come ieri», «Recenti» (614) | nel pasto vuoto; prima scheda di «Aggiungi cibo» |
| «Eaten as planned» (489 B) | sopra i pasti, finché il giorno è vuoto |
| Pesata, congratulazioni (489 K1), scheda del mese (674) | in cima, solo oggi, come adesso |
| Pagina del peso con le misure (624, 674) | si apre dal tasto del peso |
| Due obiettivi (647, spento), acqua (611, spenta) | nella riga dell'obiettivo; nel tasto accanto al peso |
| Energia da Salute (489 C2a, spenta) | dentro «Consumate (stima)», non toccata |
| «Questa settimana» (489 H) | in fondo, come adesso, fino alla parte C |
| «Send to my dietitian» (648, spento), «How we calculate», «How it works» | in fondo alla pagina, come adesso |
| Il foglio «Add food» di «Il mio piano» e delle ricette | resta quello di oggi |

## Testi della parte A (approvati dall'utente, 2026-12-25)

Tutto il resto riusa parole già approvate e già tradotte.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Added (di un cibo) | Aggiunto | Hinzugefügt | Ajouté | Añadido |
| 2 | My foods | I miei cibi | Meine Lebensmittel | Mes aliments | Mis alimentos |
| 3 | 1 food | 1 cibo | 1 Lebensmittel | 1 aliment | 1 alimento |
| 4 | {count} foods | {count} cibi | {count} Lebensmittel | {count} aliments | {count} alimentos |
| 5 | Foods you add to your diary show up here. | Qui trovi i cibi che aggiungi al diario. | Hier findest du die Lebensmittel aus deinem Tagebuch. | Tu retrouves ici les aliments de ton journal. | Aquí encuentras los alimentos de tu diario. |
| 6 | No foods of yours yet. Add the first one. | Ancora nessun cibo tuo. Aggiungi il primo. | Noch kein eigenes Lebensmittel. Trag das erste ein. | Pas encore d'aliment à toi. Ajoute le premier. | Todavía no tienes alimentos tuyos. Añade el primero. |
| 7 | Remove {name} (lettore di schermo, di un cibo) | Togli {name} | {name} entfernen | Retirer {name} | Quitar {name} |

1 e 7 hanno una chiave propria (`Added@@food`, `Remove {name}@@food`):
«Added» oggi è «Aggiunta», di una ricetta, e in spagnolo «Remove {name}» è
«Quitar a {name}», di una persona.

## Paletti (Coordinatore, 2026-12-23)

- 678 prima di A, da questa sessione, in una PR piccola con la prova del
  cambio di giorno a pagina aperta (`tasks/TASK-678.md`). La pagina nuova
  prende il giorno da `useToday` e `useShownDay`, che nascono lì.
- A in due PR con lo stesso interruttore. **Spento, la pagina è identica a
  oggi, con una prova.**
- Pagina nuova in file nuovi; nei file di oggi solo la scelta fra le due.
- Solo token del tema: il «nero e giallo» (666) è spento ma arriva.
- Il selettore «Diario / Il mio piano / Ricette» resta dov'è e com'è. Se la
  voce aperta diventa gialla lo decide l'utente in 666. Con il suo sì, 666
  porta la prop facoltativa (`pageTabs`, nome previsto) in
  `screens/Segmented.tsx` e **la riga in `NutritionPage.tsx` la mette questo
  task** rifacendo la pagina: in A1, o nella PR dopo se la prop arriva più
  tardi (accordo del 2026-12-23 con 666 e col Coordinatore). **Fatto in A1**:
  l'utente ha detto «Sì, gialle» il 2026-12-25 (scelta 9 di 666); con
  `BLACK_YELLOW_ON` spento non cambia niente.
- Dalle foto si prende lo spunto, non l'aspetto: niente testi, icone o
  disposizione copiati. Le icone sono di Lucide, come nel resto dell'app.
- `MeasurementsForm.tsx` e `MonthBodyBoxes` sono di 674 B (#2498).
- i18n: il blocco va dopo «// end of TASK-674 A».
- `npm ci` e simulatore solo al turno. Le icone nuove cambiano gli asset:
  con le prove girano anche `androidFingerprint` e `iosOnlyFingerprint`.
- C confrontata con 689, 652 e 648; obiettivi scritti dall'utente, nessun
  consiglio dell'app, e le regole sui limiti già decise in 489.

## File

- **Parte 0**: questo file, `docs/DECISIONS.md` (ADR-0502), `docs/INDEX.md`,
  `docs/STATUS.md`.
- **A1**, nuovi, coi loro test: `nutrition/nutritionLookOn.ts`,
  `nutrition/day/{DayPage,DayHero,WeekDays,DayTiles,MealsCard}.tsx`,
  `nutrition/day/{AddButton,AddFoodDock,Chevron,WaterDaySheet,WeighInSheet}.tsx`,
  `nutrition/day/{mealAt,mealIcons,dayLook,dayTarget}.ts`,
  `nutrition/day/day.testing.ts`, le icone `plus`, `cup`, `apple`, `drop` in
  `assets/ui/icons/`, `nutrition/nutritionLookOff.test.tsx`. A turno:
  `nutrition/NutritionPage.tsx` (la scelta fra le due pagine). Nessun testo
  nuovo, quindi niente i18n.
- **A1b**: `nutrition/nutritionLookOn.ts`, `nutrition/nutritionLookOff.test.tsx`
  e una voce in `updates/previewOnly.test.ts`.
- **A2**, nuovi, coi loro test: `nutrition/add/` (la pagina `AddFoodPage`,
  la cornice `AddFrame`, titolo, tasti, elenchi, righe, piede, i passi
  `AddStep` e `GramsStep`, `EditPortion`; le regole `addedNow.ts`,
  `lastPortions.ts`, `useMealRows.ts`) e l'icona `barcode`. Di A1:
  `day/{DayPage,AddButton}.tsx`, `day/mealIcons.ts` e due test. A turno:
  `i18n/{it,de,fr,es}.ts` e `nutrition/NutritionWindow.tsx`: la finestra
  (aperta dal pannello degli sport e dal profilo) eredita il posto della
  barra in basso, che lì non c'è, e «Aggiungi cibo» starebbe troppo in alto.
  Legata all'interruttore, con una prova che da spento non cambia niente.
- **A3**: `nutrition/nutritionLookOn.ts` (`true` per tutti: la riga da
  rimettere a `false` per tornare indietro) e `updates/previewOnly.test.ts`,
  da cui esce la voce. Prove: `nutrition/{nutritionLookOff,NutritionPage,NutritionInvite}.test.tsx`
  seguono la pagina nuova; `nutrition/dayTurns.test.tsx` (678) resta sulla
  pagina di prima e le sue notti si provano anche sulla nuova, in
  `day/NutritionPageLook.test.tsx`. In `day/DayPage.tsx` e
  `add/AddFoodPage.tsx` cambiano solo i commenti.
- **Non si toccano**: `DiaryView.tsx` (l'ha cambiato 678), `AddFoodSheet.tsx`,
  `MealCard.tsx`, `EnergyRings.tsx`, `PlanView.tsx`, `RecipeSheet.tsx`.

L'elenco esatto di ogni PR va al Coordinatore prima del codice.

## Cosa vede il pubblico di diverso dall'app di prova

Con A3 si accende solo la pagina. Gli altri interruttori della sezione sono
ancora `isPreview()` e nell'app degli store restano spenti: niente tessera
dell'acqua (611), niente secondo numero per i giorni di allenamento (647),
niente «Send to my dietitian» (648), niente «Trend» del peso (652), niente
scheda del mese (674). Il tasto del peso, da solo, prende tutta la riga e
tiene la sua linea.

La riga del «cosa cambia» per l'OTA pubblico, **proposta**: la conferma
l'utente insieme alle altre, quando il Coordinatore gli chiede l'OTA. Usa le
parole che l'app ha già («Restano», «Segna quello che mangi», «Il mio
obiettivo del giorno»); parla dell'obiettivo perché senza un obiettivo al
centro c'è «Mangiate», non «Restano».

- **en**: Nutrition: a new Diary, with the week at the top, the calories left
  of your daily target and the four meals on one card. The «Add food» page
  now stays open, so you can log a whole meal in one go.
- **it**: Alimentazione: un Diario nuovo, con la settimana in alto, le
  calorie che restano del tuo obiettivo del giorno e i quattro pasti in una
  sola scheda. La pagina «Aggiungi cibo» ora resta aperta: così segni un
  pasto intero in una volta.
- **de**: Ernährung: ein neues Tagebuch mit der Woche ganz oben, den
  Kalorien, die von deinem Tagesziel noch übrig sind, und den vier Mahlzeiten
  auf einer Karte. Die Seite «Lebensmittel hinzufügen» bleibt jetzt offen: So
  trägst du eine ganze Mahlzeit auf einmal ein.
- **fr**: Nutrition : un nouveau Journal, avec la semaine en haut, les
  calories qui te restent sur ton objectif du jour et les quatre repas sur
  une seule carte. La page «Ajouter un aliment» reste maintenant ouverte : tu
  notes un repas entier en une fois.
- **es**: Nutrición: un Diario nuevo, con la semana arriba, las calorías que
  te quedan de tu objetivo diario y las cuatro comidas en una sola tarjeta.
  La página «Añadir alimento» ahora se queda abierta: así apuntas una comida
  entera de una vez.

## Criteri di accettazione della parte A

- [x] Interruttore spento: `NutritionPage` mostra la pagina di prima (prova).
- [x] Ogni riga di «Dove finisce quello che c'è già» ha una prova.
- [x] Tre cibi aggiunti di fila senza chiudere la pagina: sono nel pasto
      giusto, e toglierne uno lascia gli altri due com'erano.
- [x] Un cibo mai scritto non ha «+» e apre i grammi.
- [x] I numeri della pagina sono quelli di prima: stesse funzioni
      (`intakeOf`, `macrosOf`, `balanceOf`, `leftKcal`), nessun conto nuovo.
- [x] Senza obiettivo, sopra l'obiettivo, giorno vuoto, giorno passato e due
      obiettivi: una prova ciascuno.
- [x] Ogni tasto ha un nome per il lettore di schermo e almeno 44 punti; con
      i caratteri grandi niente si taglia (prove e disegni, non un telefono).
      Nessun colore scritto a mano.
- [x] Il sì dell'utente con le pagine nell'app di prova (2026-12-25). Il
      tedesco è stato guardato disegnato, non sul telefono.

## Fuori scope

- Il lettore di codici a barre con la fotocamera (489 G2) e la scrittura dei
  cibi in Salute: build nativa, un sì a parte.
- Le parti di quell'app che MuW non vuole: abbonamento, giorni di fila,
  «perderai X kg entro il…», domande sul perché.
- La modalità «Nutrition» con la sua barra (TASK-514), ferma.
- Togliere la pagina di prima (`DiaryView.tsx` e quello che usa solo lei):
  PR a sé, dopo l'OTA pubblico. `AddFoodSheet.tsx` resta: lo usano «Il mio
  piano» e le ricette.

## Dove si riparte

La parte A è finita; A3 è la PR #2565, dal worktree `tmp/task-694-a1`. Il
prossimo passo è **B**, con una parte 0 sua: quali porzioni di casa (la
tabella USDA ne ha una per 313 cibi su 314, in unità americane: una per cibo
si sceglie a mano) e come si salva «I miei pasti». Poi C.

Qui non si è potuto vedere, e l'utente non ne ha detto niente: le parole che
si rimpiccioliscono da sole («Petit-déjeuner» su 360 punti, «Carbohidratos»
su 320), i caratteri grandi, la tastiera nei passi di «Aggiungi cibo». Se
arriva una segnalazione, si guarda prima lì. Per guardare e provare le pagine
senza simulatore e senza jest: `out/TASK-694/tools/light/LEGGIMI.md` nel
checkout principale (`draw-day.cjs` disegna la pagina come la vede il
pubblico). Chi riprende legge «Come funziona la parte A», «Dove finisce
quello che c'è già» e i paletti.

## Esito

*(a fine task)*
