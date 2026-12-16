# TASK-611 — L'acqua nel diario di «Nutrition»

**Stato**: In corso · parte 0 chiusa il 2026-12-16; parte A = PR #2320
(8b99aead, «pronta» al Coordinatore il 2026-12-16), spenta dietro
`WATER_ON`; prossimo: il merge, poi le foto del simulatore e la parte C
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

## Proposta (approvata dall'utente il 2026-12-16, punti 1–3 e 5)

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
- **B** — non c'è più: la privacy non deve cambiare (l'acqua non lascia
  il telefono). L'utente il 2026-12-16, «Sì, al prossimo giro»: la parola
  «acqua» entra nell'elenco di «Alimentazione» alla prossima modifica della
  privacy di un altro task, senza PR né pubblicazione del sito solo per
  questo.
- **C** — l'accensione (`WATER_ON = true`), dopo le foto del simulatore e
  il sì dell'utente; poi l'OTA del Coordinatore.
- Dopo, fuori da questo task: l'acqua in Apple Health al taglio nativo.

## Esito della parte A (2026-12-16)

PR #2320, i 14 file della lista approvata dal Coordinatore (fork 7). Scelte
tecniche su delega: le misure imperiali sono once intere (8 fl oz =
236,6 ml), così due bicchieri fanno 16 fl oz e non 17; si tiene la lista
dei bicchieri del giorno (il «−» toglie l'ultimo, di qualunque misura);
un giorno senza bicchieri e senza obiettivo mostra «—» come un pasto
vuoto; la scrittura passa da `keptDocument` (copia accanto, poi il file,
TASK-566) come il diario; la barra usa il colore degli sport d'acqua
(`color.liveMap.water`), nessun token nuovo. Spento, il diario è uguale a
prima (test in `WaterCard.test.tsx`).

**Dove si riparte**: dopo il merge, il turno del simulatore dal
Coordinatore per le foto (riga vuota, con bicchieri, con obiettivo, foglio,
in italiano e con le miglia); il sì dell'utente; poi la parte C
(`WATER_ON = true`, un file) e l'OTA del Coordinatore.

## Fuori scope

- Obiettivi, quantità consigliate o promemoria proposti da MuW.
- Bevande con calorie (succhi, bibite): restano cibi del diario.
- Apple Health, Apple Watch, widget.
- Il server e la sincronizzazione tra telefoni.

## Criteri di accettazione

- [x] **0**: le scelte dell'utente scritte qui (bicchiere, dove si tiene,
      obiettivo, testi).
- [x] **A** (#2320): «+ 1 glass» e «−» cambiano il totale del giorno mostrato;
      misura e obiettivo restano dopo un riavvio; senza obiettivo scritto
      non compare nessun numero d'obiettivo; test deterministici verdi.
- [ ] **C**: foto del simulatore approvate dall'utente, interruttore
      acceso.

## Scelte dell'utente (2026-12-16, in chat)

1. **Bicchiere**: «Sì, così» — 250 ml (8 fl oz) di partenza, misure
   150 · 200 · 250 · 330 · 500 ml scelte toccando la riga, «−» per
   l'errore.
2. **Dove**: «Sì, solo telefono» — file `nutrition-water.json`, del
   telefono come il diario (non dell'account); la frase della privacy
   aggiunge l'acqua in una PR a parte (parte B).
3. **Obiettivo**: «Sì, così» — «My daily water» facoltativo, vuoto, senza
   numero suggerito; senza obiettivo solo il totale; nessuna festa, avviso
   o promemoria.
4. **Testi**: «Approvo».

| en | it | de | fr | es |
|---|---|---|---|---|
| Water | Acqua | Wasser | Eau | Agua |
| + 1 glass | + 1 bicchiere | + 1 Glas | + 1 verre | + 1 vaso |
| {done} of {target} {unit} | {done} di {target} {unit} | {done} von {target} {unit} | {done} sur {target} {unit} | {done} de {target} {unit} |
| Glass size | Misura del bicchiere | Glasgröße | Taille du verre | Tamaño del vaso |
| My daily water | La mia acqua del giorno | Mein Wasser pro Tag | Mon eau du jour | Mi agua diaria |
| {unit} a day | {unit} al giorno | {unit} pro Tag | {unit} par jour | {unit} al día |
| Optional. MuW doesn't suggest a number. | Facoltativo. MuW non suggerisce un numero. | Optional. MuW schlägt keine Zahl vor. | Facultatif. MuW ne propose pas de chiffre. | Opcional. MuW no sugiere ninguna cifra. |
| Add a glass of {size} (VoiceOver) | Aggiungi un bicchiere da {size} | Ein Glas mit {size} hinzufügen | Ajouter un verre de {size} | Añadir un vaso de {size} |
| Remove a glass (VoiceOver) | Togli un bicchiere | Ein Glas entfernen | Retirer un verre | Quitar un vaso |

`{unit}` = `ml` o `fl oz`, non tradotti. Riusati: «Save», «Cancel»,
«Remove target». La frase della privacy (parte B) si approva a parte.

## Parte A — lista dei file (mandata al Coordinatore il 2026-12-16)

Nuovi in `apps/mobile/src/nutrition/`, coi test: `waterOn.ts`
(`WATER_ON = false`), `water.ts` + `water.test.ts` (misure, somme,
obiettivo, testo in ml o fl oz), `waterStore.ts` + `waterStore.test.ts`
(il file del telefono), `WaterCard.tsx` + `WaterCard.test.tsx`,
`WaterSheet.tsx` + `WaterSheet.test.tsx`. Esistenti:
`nutrition/DiaryView.tsx` (un import e la riga sotto i pasti, dietro
`WATER_ON`), `i18n/{de,es,fr,it}.ts` (9 chiavi, a turno).
