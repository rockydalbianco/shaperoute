# TASK-611 — L'acqua nel diario di «Nutrition»

**Stato**: In corso · parte 0 (solo documenti) aperta il 2026-12-16;
prossimo: le risposte dell'utente alle domande qui sotto, poi la lista dei
file al Coordinatore
**Fase**: 5 · **Branch**: `docs/TASK-611-part-0` (spinto senza PR, nel
lotto del Coordinatore)
**ADR**: nessuno nuovo per ora: è una parte del diario di ADR-0397 e ne
segue le regole; se serve, una precisazione di ADR-0397 col numero dal
Coordinatore (fork 7)
**Dimensione**: S · **Migrazione**: nessuna (l'acqua resta sul telefono,
proposta 2)

## Obiettivo

Nel diario del giorno di «Nutrition» una riga «Water» con un tasto
«+ 1 glass» e il totale del giorno. Un obiettivo d'acqua c'è solo se lo
scrive l'utente: MuW non ne propone mai uno.

## Da dove viene

Scansione del 2026-12-12, voce 5 («Alimentazione — l'acqua nel diario»),
scelta dall'utente il 2026-12-12 («Sì, le 5 dei filoni»); numero dal
Coordinatore. TASK-489 aveva lasciato l'acqua «fuori scope» come parte
dopo, non scartata («Acqua, peso nel tempo, digiuno, …»).

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Nessun obiettivo, consiglio o quantità «giusta» proposti da MuW**,
  nemmeno dall'AI: niente «2 litri al giorno», niente stime dal peso o
  dagli allenamenti, niente promemoria «bevi».
- Il diario è **solo sul telefono** e del telefono, non dell'account
  (ADR-0397, precisazione 3).
- Scrivere l'acqua in Apple Health (`DietaryWater`) aspetta il taglio
  nativo: non è in questo task.

## Cosa c'è oggi (letto su `origin/main` 25ca2618)

- Nessun tracciamento dell'acqua in `apps/mobile/src/nutrition/` (solo
  cibi con «water» nel nome).
- Il diario: `DiaryView.tsx` disegna i pasti (`MEALS.map` → `MealCard`),
  poi `MacroBars`, `WeekStrip`, `WeightRow`. I file del telefono sono in
  `nutritionStore.ts` (un file al mese per il diario,
  `nutrition-settings.json` per l'obiettivo di kcal). Le foto dei pasti
  (parte M) hanno un file loro (`nutrition-meal-photos.json`) per non
  cambiare il formato del diario: l'acqua fa lo stesso.
- Le unità dell'app (`units/useUnits.ts`): metriche o imperiali.

## Proposta (in attesa delle risposte dell'utente)

1. **Il bicchiere**: 250 ml di partenza (8 fl oz con le unità imperiali).
   Toccando la riga si apre un foglio con le misure 150 · 200 · 250 ·
   330 · 500 ml (5 · 6 · 8 · 12 · 16 fl oz); la scelta vale per i giorni
   dopo. «+ 1 glass» aggiunge la misura scelta; «−» toglie l'ultimo
   bicchiere del giorno (per un tocco sbagliato).
2. **Dove si tiene**: solo sul telefono, come il resto di «Nutrition»; un
   file nuovo `nutrition-water.json` (giorno → ml, misura del bicchiere,
   obiettivo). Nessun server, nessuna migrazione. La frase della privacy
   che elenca cosa resta sul telefono prende anche l'acqua, in una PR a
   parte su `about/content/**` e `site/privacy/**`, a turno.
3. **L'obiettivo**: nello stesso foglio un campo facoltativo «My daily
   water» in ml (o fl oz), vuoto di partenza, senza un valore suggerito.
   Senza obiettivo la riga mostra solo il totale («1,250 ml»); con
   l'obiettivo «1,250 of 2,000 ml» e una barra sottile. Nessuna festa,
   nessun avviso quando si arriva o non si arriva.
4. **Dove sta la riga**: sotto i pasti, sopra le barre dei macronutrienti,
   su ogni giorno del diario (anche i giorni passati, come i pasti).
5. **Testi** in en/it/de/fr/es: da approvare in chat, in cinque colonne.

## Parti

- **0** — questo file e le risposte dell'utente. Nessun codice.
- **A** — l'app, dietro `WATER_ON` spento: la matematica, il file del
  telefono, la riga e il foglio, coi test; i testi in `i18n/{de,es,fr,it}.ts`
  a turno dal Coordinatore. Lista dei file al Coordinatore prima del
  codice.
- **B** — la frase della privacy (se l'utente dice sì alla proposta 2).
- **C** — l'accensione (`WATER_ON = true`), dopo le foto del simulatore e
  il sì dell'utente; poi l'OTA del Coordinatore.
- Dopo, fuori da questo task: l'acqua in Apple Health al taglio nativo.

## Fuori scope

- Obiettivi, quantità consigliate o promemoria proposti da MuW.
- Bevande con calorie (succhi, bibite): restano cibi del diario.
- Apple Health, Apple Watch, widget.
- Il server e la sincronizzazione tra telefoni.

## Criteri di accettazione

- [ ] **0**: le scelte dell'utente scritte qui (bicchiere, dove si tiene,
      obiettivo, testi).
- [ ] **A**: «+ 1 glass» e «−» cambiano il totale del giorno mostrato;
      misura e obiettivo restano dopo un riavvio; senza obiettivo scritto
      non compare nessun numero d'obiettivo; test deterministici verdi.
- [ ] **C**: foto del simulatore approvate dall'utente, interruttore
      acceso.

## Scelte dell'utente

(vuoto: le domande sono in corso)
