# TASK-614 — «Recenti» e «Come ieri» nel diario di «Nutrition»

**Stato**: Done · 2026-12-21 · #2329 in `main` (27e7a88f), uscito con
l'OTA 47; resta solo la prova dell'utente sul telefono (qui sotto, «Esito»)
**Fase**: 5 · **Branch**: `docs/TASK-614-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-614-a-recent-foods`
**ADR**: nessuno nuovo: è una parte del diario di ADR-0397 e ne segue le
regole; le scelte tecniche sono qui sotto, «Decise dall'agente»
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA

## Obiettivo

Nel diario di «Nutrition»: aprendo «Add food» senza scrivere niente, i cibi
usati di recente con la porzione dell'ultima volta (un tocco e c'è); su un
pasto vuoto, «Same as yesterday» copia lo stesso pasto del giorno prima.

## Da dove viene

Scansione del 2026-12-12, secondo giro, voce 1 («Alimentazione — Recenti e
Come ieri nel diario», raccomandata «sì, per primo»), scelta dall'utente il
2026-12-12 («Sì, tutte e 4»); numero dal Coordinatore (fork 7).

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Nessun cibo, porzione o pasto proposto da MuW**: i recenti sono solo
  quello che l'utente ha già scritto nel suo diario, con i suoi grammi;
  «Same as yesterday» copia solo quello che l'utente ha scritto il giorno
  prima. Nessuna «porzione consigliata», nessun ordine «più sano».
- Il diario resta **solo sul telefono** e del telefono (ADR-0397,
  precisazione 3): niente esce dal telefono, niente va al server.
- «Same as yesterday» **non toglie mai** quello che l'utente ha scritto a
  mano: come «Eaten as planned», c'è solo su un pasto vuoto.
- Si scrive solo fino a oggi: i giorni dopo oggi non si scrivono (come
  oggi nel diario).

## Cosa c'è oggi (letto su `origin/main` f7966bc3, 2026-12-16)

- `nutrition/AddFoodSheet.tsx`, `foodsFor`: con niente scritto la scheda
  mostra solo i cibi propri dell'utente (`ownFoods.slice(0, 30)`); con
  qualcosa scritto, cerca tra i propri e nella tabella di base.
- `nutrition/plan.ts`: un `Portion` porta il cibo **intero** com'era quando
  è stato scritto (un giorno già nel diario tiene i suoi numeri anche se il
  cibo cambia dopo) e i grammi.
- `nutrition/diary.ts`: il diario è `{ giorno: DayMeals }`, quattro pasti;
  `eatenAsPlanned` scrive tutto il giorno dal piano, offerto solo se il
  giorno è vuoto (`DiaryView.tsx`, `asPlanned`).
- `nutrition/useNutrition.ts`: legge un file per mese
  (`nutrition-diary-YYYY-MM.json`, `nutritionStore.ts`) e li tiene in
  memoria; scrive con `keptDocument` (TASK-566: prima la copia, poi il
  file).
- `nutrition/MealCard.tsx`: ha già due posti liberi, `beside` (accanto ad
  «Add food») e `children` (sotto le porzioni).
- Nessun «recent», «copy meal», «yesterday» in `nutrition/`; nessuna PR,
  branch o sessione su questo (controllo del 2026-12-16).
- `DiaryView.tsx` era nella #2320 (TASK-611, acqua): in `main` dal
  2026-12-16 10:39Z, quindi libero.

## Decise dall'agente su delega dell'utente (tecniche)

1. **I recenti si ricavano dal diario**, non da un file nuovo: gli ultimi
   30 giorni fino al giorno aperto (al più due file di mese, già letti da
   `useNutrition`). Niente file in più, niente copia in più da tenere
   allineata, niente riga nuova nella privacy: cancellato un giorno, i
   suoi cibi escono dai recenti da soli.
2. Un cibo è lo stesso cibo per la sua `key`; vale il `Portion`
   dell'ultima volta (cibo com'era allora e grammi). Un cibo proprio poi
   cancellato dall'utente esce dai recenti (`ownFoods` non lo ha più); un
   cibo proprio cambiato si mostra coi numeri di oggi.
3. «Same as yesterday» copia i `Portion` così com'erano, come «Eaten as
   planned» copia il piano: un cambio successivo al giorno prima non
   raggiunge il giorno copiato.
4. Il tasto sta nella `MealCard` attraverso `beside`, accanto ad «Add
   food» e con lo stesso aspetto, così `MealCard.tsx` non cambia.
5. Funzioni pure in file nuovi (`recentPortions.ts`, `sameAsDayBefore.ts`)
   coi loro test; `diary.ts` non cambia. Il nome non è `recentFoods.ts`:
   su un disco del Mac che ignora le maiuscole si scambierebbe con
   `RecentFoods.tsx` e jest non troverebbe il componente.
6. **Nessun interruttore**: la parte aggiunge e non toglie niente, e
   «Nutrition» è già accesa; esce con l'OTA del Coordinatore.

## Le scelte dell'utente (parte 0, una alla volta)

1. **Il tocco su un recente.** Proposta: un tocco aggiunge subito il cibo
   al pasto coi grammi dell'ultima volta e chiude la scheda; i grammi si
   cambiano toccando la porzione nel pasto, come oggi. **Risposta:
   «Aggiunge subito».** Scartata: un tocco apre il passo dei grammi già
   scritti, poi «Add».
2. **Quali recenti.** Proposta: dagli ultimi 30 giorni del diario fino al
   giorno aperto, al più 10 cibi: prima quelli mangiati nello stesso pasto
   (dal più recente), poi quelli degli altri pasti; ogni cibo una volta
   sola, coi grammi dell'ultima volta; sotto, i cibi propri come oggi.
   **Risposta: «Pasto prima, poi gli altri».** Scartate: solo quel pasto;
   tutti dal più recente senza guardare il pasto.
3. **Su quali giorni «Same as yesterday».** Proposta: su ogni giorno che
   si scrive; oggi dice «Same as yesterday», su un giorno passato «Same as
   the day before» e copia il giorno prima di quello aperto. **Risposta:
   «Ogni giorno, due testi».** Scartate: solo oggi; un testo solo («Same
   as the day before») anche oggi.

Le domande della parte 0 sono finite il 2026-12-16.

## Testi

Approvati dall'utente il 2026-12-16 in chat, in cinque colonne («Sì,
approvo»). La riga di un recente è «Banana · 120 g · 107 kcal», uguale in
tutte le lingue (nome del cibo nella lingua dell'app).

| en | it | de | fr | es |
|---|---|---|---|---|
| Recent | Recenti | Zuletzt gegessen | Récents | Recientes |
| Same as yesterday | Come ieri | Wie gestern | Comme hier | Como ayer |
| Same as the day before | Come il giorno prima | Wie am Vortag | Comme la veille | Como el día anterior |

Per chi legge con VoiceOver o TalkBack:

| en | it | de | fr | es |
|---|---|---|---|---|
| Add {food}, {grams} g, {kcal} | Aggiungi {food}, {grams} g, {kcal} | {food} hinzufügen, {grams} g, {kcal} | Ajouter {food}, {grams} g, {kcal} | Añadir {food}, {grams} g, {kcal} |
| {meal}: same as yesterday | {meal}: come ieri | {meal}: wie gestern | {meal} : comme hier | {meal}: como ayer |
| {meal}: same as the day before | {meal}: come il giorno prima | {meal}: wie am Vortag | {meal} : comme la veille | {meal}: como el día anterior |

## Le parti

### A — Recenti e «Same as yesterday» (una PR, solo app)

File previsti (lista da mandare al Coordinatore prima del codice):

```
apps/mobile/src/nutrition/recentPortions.ts       (nuovo)
apps/mobile/src/nutrition/recentPortions.test.ts  (nuovo)
apps/mobile/src/nutrition/sameAsDayBefore.ts      (nuovo)
apps/mobile/src/nutrition/sameAsDayBefore.test.ts (nuovo)
apps/mobile/src/nutrition/RecentFoods.tsx         (nuovo: la lista nella scheda)
apps/mobile/src/nutrition/RecentFoods.test.tsx    (nuovo)
apps/mobile/src/nutrition/AddFoodSheet.tsx
apps/mobile/src/nutrition/AddFoodSheet.test.tsx
apps/mobile/src/nutrition/useNutrition.ts
apps/mobile/src/nutrition/useNutrition.test.ts
apps/mobile/src/nutrition/DiaryView.tsx
apps/mobile/src/nutrition/DiaryView.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts   (al turno della coda)
```

## Criteri di accettazione

- [ ] Con niente scritto, «Add food» del diario mostra «Recent» (dal
      diario, fino a 30 giorni prima del giorno aperto, al più 10, prima lo
      stesso pasto poi gli altri) sopra i cibi propri; scrivendo, la
      ricerca è quella di oggi.
- [ ] Un tocco su un recente aggiunge il cibo coi grammi dell'ultima volta
      e chiude la scheda; un cibo proprio cancellato non c'è.
- [ ] «Same as yesterday» (oggi) / «Same as the day before» (giorno
      passato) c'è solo su un pasto vuoto di un giorno che si scrive, solo
      se lo stesso pasto del giorno prima ha qualcosa, e copia quelle
      porzioni.
- [ ] Niente va al server; nessun file nuovo sul telefono.
- [ ] Test deterministici per le funzioni pure e per i due tocchi nel
      diario; `tsc` e i test dei guardiani dei testi verdi.

## Fuori scope

- Recenti nel piano della settimana e negli ingredienti delle ricette.
- «Copia tutto il giorno di ieri» (c'è già «Eaten as planned» per il
  piano) e copia da un giorno scelto a mano.
- Pasti «preferiti» o salvati con un nome.
- Qualsiasi ordine o suggerimento che non sia «l'ultima volta».

### Diario della parte A

- 2026-12-16: via del Coordinatore (fork 7) alla lista, con quattro
  condizioni: nessun file nuovo (rispettata: i recenti vengono dal diario);
  «Come ieri» senza doppioni e senza acqua né foto (rispettata: solo su un
  pasto vuoto, solo le porzioni); recenti per account (segnalato al
  Coordinatore: il diario è del telefono per ADR-0397 precisazione 3, i
  recenti non mostrano niente più del diario; il Coordinatore l'ha
  ritirata lo stesso giorno); guardie dei testi verdi.
- 2026-12-16: bozza #2329 (c74d16b1). Test toccati, guardie, tsc, eslint
  e prettier verdi in locale; `tables.test.ts` aspetta le chiavi.
- 2026-12-17…21: chiavi i18n al turno (681fd332); `main` unito più volte
  per i blocchi i18n degli altri task (tenuti tutti, 614 per ultimo).
- 2026-12-21: foto dal simulatore (iPhone 17, turno del Coordinatore) in
  `out/TASK-614/foto/`: «Recenti» it/en, «Come ieri» it/en, colazione dopo
  il tocco. Approvate dall'utente («Sì, approvo»). Bozza tolta: #2329
  pronta a 26d6a789. Restano il merge, l'OTA col sì dell'utente e la prova
  sul telefono (un pasto vuoto il giorno dopo uno scritto: «Come ieri»;
  «Aggiungi cibo» senza scrivere: «Recenti»).
- 2026-12-21: #2329 in `main` (27e7a88f); l'OTA 47 del Coordinatore parte
  da quel commit (col sì dell'utente).

## Esito

Fatto: «Recenti» in «Add food» e «Come ieri» sul pasto vuoto, solo app,
#2329, uscito con l'OTA 47. Resta la prova dell'utente sul telefono:

1. Un giorno con almeno un pasto scritto; il giorno dopo apri «Nutrition»:
   sul pasto vuoto c'è «Come ieri»; un tocco copia i cibi con i loro grammi
   e il bottone sparisce.
2. «Aggiungi cibo» senza scrivere niente: sotto la ricerca c'è «Recenti»,
   prima i cibi dello stesso pasto; un tocco aggiunge la porzione.
3. Su un giorno passato il bottone dice «Come il giorno prima».

**Prova sul telefono (2026-12-22)** — l'utente, sull'iPhone con l'OTA 47:
«Add food» senza scrivere mostra i recenti con l'ultima porzione, un tocco
li aggiunge, «Same as yesterday» copia il pasto di ieri. Esito: «Sì,
funzionano». Nessun lavoro rimasto.
