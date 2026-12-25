# TASK-648 — «Send to my dietitian»: la settimana del diario in un CSV

**Stato**: In corso · parte A in `main` (#2427 8ed07843, spenta) e frase
della privacy in `main` (#2473 a4a592f9); resta l'accensione (parte B:
prima l'app di prova dei tester, poi il pubblico col sì dell'utente)
**Fase**: 5 · **Branch**: `docs/TASK-648-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-648-a-diary-csv`
**ADR**: ADR-0397, **precisazione 15** (numero dal Coordinatore): la
scelta 6 di 489 («Chi vede la tabella: solo io, sempre») resta; l'unica
uscita è un file che l'utente crea e manda lui
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo**:
nessuno · **Privacy**: proposta nessuna frase (domanda 5) · **Esce con**:
un OTA (A spenta), poi B accende

## Obiettivo

Nella pagina «Nutrition» una riga «Send to my dietitian»: l'utente sceglie
la settimana, MuW prepara sul telefono un file CSV del diario (giorno,
pasto, cibo, grammi, kcal, macronutrienti) e apre il foglio di
condivisione del telefono (mail, WhatsApp, AirDrop). Chi segue una
dietista oggi le manda le foto dei piatti o il diario scritto a mano:
«My plan» porta il piano della dietista **dentro** MuW (489 B), questa è
la strada **indietro**.

## Da dove viene

Studio del 2026-12-22b (Pompo, local_bc1a9101), voce 3 («Alimentazione —
mandare la settimana alla dietista»), scelta dall'utente il 2026-12-22
(«Sì, tutte e 5»); numero dal Coordinatore (fork 7). Riapre il punto di
489 «Fuori scope»: «Condividere la tabella, il Feed, il profilo pubblico»
— **solo** la prima parte, e solo come file che l'utente manda lui.

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Nessun account della dietista**, nessun legame fra profili, nessun
  invio automatico o a scadenza: il file parte solo quando l'utente tocca
  e sceglie a chi mandarlo nel foglio del telefono.
- **Niente al server**: il CSV si fa sul telefono dal diario del telefono
  (ADR-0397, precisazione 3); MuW non vede né il file né a chi va.
- **Mai nel Feed, nel profilo, in un post**: la scelta 6 di 489 resta per
  tutto il resto.
- Il file scritto per il foglio di condivisione **si cancella appena il
  foglio si chiude**, mandato o no (come il CSV del libretto, TASK-617,
  condizione b).
- Il CSV dice quello che l'utente ha scritto: nessun giudizio, nessun
  «Surplus»/«Deficit» colorato, nessun commento di MuW, nessun obiettivo
  proposto. I numeri sono stime, come nella pagina.

## Cosa c'è oggi (letto su `origin/main` fb6b331f, 2026-12-22)

- **Il diario**: `nutrition/diary.ts`, `Diary = { [LocalDay]: DayMeals }`;
  `nutrition/plan.ts`, `DayMeals` = quattro pasti (`MEALS`: breakfast,
  lunch, dinner, snacks) di `Portion` (`food` intero + `grams` interi
  1–5000). Il cibo porta nome, kcal e macro per 100 g (`nutrition/foods.ts`);
  il nome nella lingua dell'app con `foodNames.ts`.
- **Le macro**: `intake.ts`, `macrosOf` lascia fuori intero un cibo senza
  tutte e tre (un cibo proprio scritto con le sole kcal).
- **«Quick add»** (629, #2401 aperta, spenta): un `Portion` con un cibo
  `source: "quick"` a 100 g fissi; il nome può essere vuoto
  (`isNamelessQuick`). Nel CSV non ha grammi veri: la riga va scritta a
  parte (sotto, «Decise dall'agente» 3).
- **Nessuna nota**: il diario non ha un campo note, né per pasto né per
  giorno. Il CSV non può averle senza inventare un campo nuovo: **fuori**
  da questo task (vedi «Fuori scope»).
- **L'acqua**: `nutrition/waterStore.ts` (611), bicchieri per giorno in
  ml. **Le pesate**: `body/weighIns.ts` (`WeighIn = { day, kg }`), una per
  giorno al massimo.
- **Il CSV e il foglio già fatti**: `air/logbookCsv.ts` (`csvField` RFC
  4180, `separatorOf` — `;` dove i decimali hanno la virgola —, BOM UTF-8,
  `phoneClock`) e `air/logbookExport.ts` (`shareCsv`: `expo-file-system`
  `File` in `Paths.cache`, `expo-sharing` `shareAsync` con
  `text/csv`, cancellato nel `finally`). **Nessuna dipendenza nuova**:
  `expo-sharing` ed `expo-file-system` ci sono già.
- **Dove sta la riga**: `nutrition/NutritionPage.tsx` ha in fondo, sotto
  la vista scelta, «How we calculate» e «How it works» (righe `Tap` con
  `styles.link`): libero oggi. `nutrition/DiaryView.tsx` è di 629 (#2401)
  e vicino a 647.
- **Doppioni**: nessun «export», «csv», «dietitian» che mandi il diario
  nel codice; niente in 611, 614, 624, 629, 637, 647; nessuna PR
  «dietitian» o «export diary»; nessuna voce in DECISIONS o in archivio
  (controllo dello studio 12-22b, ripetuto il 2026-12-22).

## Le scelte dell'utente (parte 0, una alla volta)

1. **Dove sta e cosa dice.** Proposta: una riga «Send to my dietitian» in
   fondo alla pagina «Nutrition», sopra «How we calculate», visibile solo
   nella vista «Diary» (in «My plan» e «Recipes» non avrebbe senso).
   Tocco → un foglio piccolo con la scelta della settimana e il tasto
   «Send». **Risposta: «Sì, così»** (2026-12-22). Scartata: il tasto
   dentro il diario (`DiaryView.tsx`, dopo 629).
2. **Quale settimana.** Proposta: due scelte, «This week» (da lunedì a
   oggi) e «Last week» (lunedì–domenica scorsi); il foglio apre su «Last
   week» il lunedì, su «This week» gli altri giorni. Con la settimana
   vuota il tasto è spento e il foglio lo dice. **Risposta: «Sì, così»**
   (2026-12-22). Scartata: solo la settimana scorsa, senza scelta.
3. **Le righe e le colonne.** Proposta: una riga per cibo, in ordine di
   giorno e di pasto; colonne Date · Meal · Food · Grams · kcal ·
   Protein (g) · Carbs (g) · Fat (g); intestazioni nella lingua dell'app;
   macro vuote per un cibo che non le ha; grammi sempre in g anche con le
   miglia; nessuna riga di totale (la dietista somma nel suo foglio di
   calcolo); i giorni senza niente scritto non compaiono. **Risposta:
   «Sì, così»** (2026-12-22). Scartata: una riga di totale per giorno.
4. **Acqua e pesate.** Proposta: sì, nello stesso file, come righe del
   giorno dopo i pasti: Meal = «Water» con i ml nella colonna dei grammi
   rinominata «Amount» + una colonna «Unit» (g, ml, kg); Meal = «Weight»
   con i kg. **Risposta: «Sì, così»** (2026-12-22). Scartata: solo i
   cibi. Quindi le colonne sono Date · Meal · Food · Amount · Unit · kcal ·
   Protein (g) · Carbs (g) · Fat (g); l'acqua è il totale del giorno in
   ml, la pesata solo nei giorni che ne hanno una (kg, un decimale); un
   giorno con sola acqua o solo peso compare lo stesso.
5. **Nome del file e privacy.** Proposta: `MuW-food-diary-AAAA-MM-GG.csv`
   col lunedì della settimana; nessuna frase nuova nella privacy (il file
   lo fa il telefono e lo manda l'utente, come il CSV del libretto).
   **Risposta: «Sì, così»** (2026-12-22). Scartata: una frase nella
   privacy.

Le domande della parte 0 sono finite il 2026-12-22. Le note non sono una
domanda: il diario non le ha.

Poi i testi nuovi nelle cinque lingue, approvati in chat prima del codice.

## Decise dall'agente su delega dell'utente (tecniche)

1. Funzioni pure in file nuovi di `nutrition/`: `diaryCsv.ts` (le righe,
   le intestazioni passate da fuori, il nome del file) e `diaryWeek.ts`
   (i sette `LocalDay` della settimana scelta, «This week» fino a oggi).
   Il CSV riusa `csvField`, `separatorOf` e il BOM di `air/logbookCsv.ts`
   **importandoli**, senza toccare quel file.
2. La condivisione riusa `shareCsv` di `air/logbookExport.ts` (stessa
   cancellazione nel `finally`); l'unica differenza è il titolo del
   foglio, che oggi è «Export CSV» scritto dentro. Se servisse un titolo
   diverso, la funzione si copia in un file nuovo
   `nutrition/diaryExport.ts` invece di cambiare quella di 617.
3. «Quick add» (quando 629 è in `main`): riga col suo nome, o «Quick add»
   senza nome; grammi vuoti (i 100 g sono finti); kcal e macro come
   scritte.
4. I numeri: kcal e macro interi come nella pagina; i kg delle pesate con
   un decimale; decimali con la virgola dove la lingua la scrive (il
   separatore segue, come nel libretto). Cibi nell'ordine in cui sono
   stati scritti nel pasto (l'ordine della pagina).
5. **Interruttore** `DIARY_CSV_ON` in un file nuovo
   (`nutrition/diaryCsvOn.ts`), spento in A: spento, la riga non c'è.

## Testi

Approvati dall'utente il 2026-12-22 in cinque colonne («Sì, approvo»).
Francese col «tu» (TASK-590 B1); «dietista» come nei testi di 489
(it «dietista», de «Ernährungsfachkraft», fr «diététicien», es
«dietista»). Già nell'app e riusati: «Send», «This week», «Date»,
«Water», «Weight», «Protein», «Carbs», «Fat», i quattro pasti; «Quick
add» arriva con 629. Le intestazioni delle macro sono «{Protein} (g)»
fatte nel codice, senza chiavi nuove; le unità «g», «ml», «kg» uguali in
tutte le lingue. «Food» oggi è tradotto «Gastronomie» in francese (un
altro uso): l'intestazione ha la sua chiave `Food@@csv`. Il nome del file
è in inglese in tutte le lingue.

| en | it | de | fr | es |
|---|---|---|---|---|
| Send to my dietitian | Invia al mio dietista | An meine Ernährungsfachkraft senden | Envoyer à mon diététicien | Enviar a mi dietista |
| Last week | Settimana scorsa | Letzte Woche | Semaine dernière | Semana pasada |
| Meal (CSV) | Pasto | Mahlzeit | Repas | Comida |
| Food (CSV, `Food@@csv`) | Cibo | Lebensmittel | Aliment | Alimento |
| Amount (CSV) | Quantità | Menge | Quantité | Cantidad |
| A CSV file with your diary, water and weight, day by day. You choose who gets it: MuW never sees it. | Un file CSV col tuo diario, l'acqua e il peso, giorno per giorno. Scegli tu a chi mandarlo: MuW non lo vede mai. | Eine CSV-Datei mit deinem Tagebuch, Wasser und Gewicht, Tag für Tag. Du wählst, wer sie bekommt: MuW sieht sie nie. | Un fichier CSV avec ton journal, l'eau et le poids, jour par jour. Tu choisis à qui l'envoyer : MuW ne le voit jamais. | Un archivo CSV con tu diario, el agua y el peso, día a día. Tú eliges a quién enviarlo: MuW nunca lo ve. |
| Nothing to send: your diary is empty for these days. | Niente da mandare: il tuo diario è vuoto in questi giorni. | Nichts zu senden: Dein Tagebuch ist für diese Tage leer. | Rien à envoyer : ton journal est vide pour ces jours. | Nada que enviar: tu diario está vacío en estos días. |

## La frase della privacy (approvata dall'utente il 2026-12-22)

Il grep chiesto dal Coordinatore ha trovato nel primo paragrafo di
«Nutrition» dell'informativa (`about/content/*.ts`, `site/privacy/**`)
«…they do not reach our server and nobody else can see them»: col file
mandato dall'utente la seconda metà non è più vera alla lettera. Mostrata
all'utente in cinque lingue: **«Sì, correggi così»**. Si cambia solo
questo pezzo; la riga di «How we calculate» resta com'è (parla della
pagina). PR a parte `chore/TASK-648-privacy` (cinque `about/content`,
`site/privacy`, la data dell'informativa) **solo al «privacy tuo» del
Coordinatore**; la copia sul sito la chiede il Coordinatore all'utente.

| | Oggi | Corretta |
|---|---|---|
| en | they do not reach our server and nobody else can see them. | they do not reach our server, and nobody else sees them unless you send them yourself with «Send to my dietitian». |
| it | non arrivano al nostro server e nessun altro può vederli. | non arrivano al nostro server e nessun altro li vede, a meno che tu non li mandi con «Invia al mio dietista». |
| de | Sie erreichen unseren Server nicht, und niemand sonst kann sie sehen. | Sie erreichen unseren Server nicht, und niemand sonst sieht sie, außer du schickst sie selbst mit «An meine Ernährungsfachkraft senden». |
| fr | ils n'arrivent pas sur notre serveur et personne d'autre ne peut les voir. | ils n'arrivent pas sur notre serveur et personne d'autre ne les voit, sauf si tu les envoies toi-même avec «Envoyer à mon diététicien». |
| es | no llegan a nuestro servidor y nadie más puede verlos. | no llegan a nuestro servidor y nadie más los ve, salvo que los envíes tú con «Enviar a mi dietista». |

Ordine dell'accensione: A in `main` → foto dal simulatore → sì
dell'utente → privacy in `main` e sul sito → interruttore.

## Le parti

### A — Il CSV, il foglio, la riga (una PR, solo app, spenta)

File previsti (lista al Coordinatore prima del codice; 629 e 647 sono
vicini al diario, non si toccano):

- nuovi: `apps/mobile/src/nutrition/diaryCsv.ts` (+ `.test.ts`),
  `diaryWeek.ts` (+ `.test.ts`), `DiarySendSheet.tsx` (+ `.test.tsx`),
  `diaryCsvOn.ts`;
- cambiati: `apps/mobile/src/nutrition/NutritionPage.tsx`
  (+ `NutritionPage.test.tsx`), `apps/mobile/src/i18n/{it,de,fr,es}.ts`
  (al turno i18n).

Criteri di accettazione:

- [ ] La settimana scelta: «This week» lunedì→oggi, «Last week»
      lunedì→domenica; il fuso del telefono (`LocalDay`).
- [ ] Una riga per cibo in ordine di giorno e pasto; macro vuote dove
      mancano; acqua e pesate come scelto alla domanda 4.
- [ ] CSV come il libretto: BOM, `;` con la virgola decimale, campi fra
      virgolette quando serve; si apre in Numbers, Google Sheets, Excel.
- [ ] Dopo il foglio nessun file resta nella cache, mandato o no.
- [ ] Settimana vuota: tasto spento e frase; nessun foglio vuoto.
- [ ] Interruttore spento: nessuna riga nella pagina.
- [ ] Test deterministici; guardie di `i18n/` verdi.

**Esito di A** (2026-12-23): #2427 in `main` a 8ed07843, spenta; la
frase della privacy è #2473 (armata dal Coordinatore). Nel CSV anche il
«Quick add» di 629: col suo nome, o «Quick add» senza nome, senza grammi.

### B — Accensione

**Ordine nuovo (Coordinatore, 2026-12-25)**: niente turno al simulatore.
1. Accensione **solo nell'app di prova dei tester**, con una PR della
   sessione «Chiudere task»; l'utente la giudica sul telefono.
2. Accensione **pubblica** solo col «sì» dell'utente e con la pagina
   della privacy già online (copia del sito, la chiede il Coordinatore
   insieme a quella del calendario) → PR di una riga
   `DIARY_CSV_ON = true` → OTA del Coordinatore.

Sulla prova al telefono, da guardare: dopo «Send» e la chiusura del
foglio non resta nessun `MuW-food-diary-*.csv` nell'app (il file si
cancella nel `finally` di `shareCsv`, coperto dai test ma mai visto su
un telefono vero); il file aperto in «File» o Numbers ha colonne, `;` e
virgola dei decimali in italiano, acqua, peso e «Quick add».

L'ordine di prima (2026-12-23: foto al simulatore → sì → sito → PR →
OTA) è superato; i passi qui sotto restano solo come traccia, se
servisse guardare un dubbio al simulatore.

**I passi delle foto** (superati il 2026-12-25; solo se serve un dubbio):

1. Copia di lavoro da `origin/main` (con #2427 e #2473); solo lì, senza
   commit, `DIARY_CSV_ON = true` e, per vedere le righe dell'acqua,
   `WATER_ON = true` (spento in `main`, TASK-611).
2. Dati di prova scritti dall'app: questa settimana due giorni (avena
   60 g a colazione, petto di pollo 150 g a cena, un cibo proprio senza
   macro, un «Quick add» «Pizza out» 850 kcal), tre bicchieri d'acqua,
   una pesata; la settimana scorsa un giorno.
3. Le foto, in inglese e poi in italiano:
   a. «Nutrition», vista «Diary», in fondo: la riga «Send to my
      dietitian» sopra «How we calculate»;
   b. vista «My plan»: la riga non c'è;
   c. il foglio su «This week» (un mercoledì) — e, se si può spostare
      la data, su «Last week» il lunedì;
   d. una settimana vuota: la frase e «Send» spento;
   e. «Send»: il foglio di condivisione di iOS col file
      `MuW-food-diary-AAAA-MM-GG.csv`;
   f. il file salvato in «File» e aperto (anteprima o Numbers): colonne,
      `;` e virgola dei decimali in italiano, acqua, peso, «Quick add».
4. Controllo: chiuso il foglio, nessun `MuW-food-diary-*.csv` resta nella
   cache dell'app (`xcrun simctl get_app_container … data`, `Library/Caches`).
5. Tolte le due modifiche locali, simulatore spento.

All'utente con le foto: la domanda dell'accensione («Accendo «Send to my
dietitian»?») e il CSV di prova. La frase della privacy è già decisa
(«Sì, correggi così», #2473).

## Fuori scope

- Account della dietista, profili legati, invii automatici o a scadenza.
- Note per pasto o per giorno (il diario non le ha: sarebbe un task suo).
- Un PDF o una tabella impaginata; il piano («My plan») nel file.
- Il bilancio con le attività (`dayBalance`) nel file: solo quello che
  l'utente ha mangiato, bevuto e pesato.

## Esito

—
