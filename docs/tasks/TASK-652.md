# TASK-652 — Peso: la linea «Trend»

**Stato**: In corso · parte 0 chiusa il 2026-12-22; parte A in `main`
(PR #2445, merge d3588a14, 2026-12-22), **spenta**; resta la parte B
(foto, sì dell'utente, accensione), che aspetta il turno simulatore del
Coordinatore e si fa in una sessione nuova da questo file
**Fase**: 5 · **Branch**: `docs/TASK-652-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-652-a-weight-trend`
**ADR**: nessuna nuova finora; il modo di calcolo è una scelta tecnica
(voce in `DECISIONS.md`, numero dal Coordinatore se serve)
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA (A spenta), poi B accende

## Obiettivo

Nel grafico della pagina «Weight», sotto i punti delle pesate, una linea
morbida, «Trend», e la cifra «Trend 78.4 kg»: il peso senza i saliscendi
di acqua e sale da un giorno all'altro. Non è un obiettivo né un
consiglio: è lo stesso dato letto meglio, e toglie l'ansia del numero del
giorno (la cautela di TASK-489 sui disturbi alimentari).

## Da dove viene

Studio del 2026-12-22c (Pompo, local_bc1a9101), voce 1 («Peso — la linea
di tendenza»), scelta dall'utente il 2026-12-22; numero dal Coordinatore
(fork 7), dato alla sessione local_97d7dcd3 (quella di 614) dopo il suo
contesto pulito.

## Paletti (da TASK-489 e ADR-0397 precisazione 8, non si discutono)

- Le pesate restano dell'account sul telefono (`weigh-ins.json`), niente
  al server, nessuna frase nuova nella privacy.
- Nessun giudizio e nessun consiglio: la linea non dice «bene» o «male»,
  non propone un obiettivo, non cambia «My goal weight» né il peso delle
  impostazioni (resta l'ultima pesata, come oggi).
- Nessuna AI, nessuna dipendenza nuova: il grafico resta fatto di viste
  (`WeightChart.tsx`).

## Cosa c'è oggi (letto su `origin/main` d2e5c549, 2026-12-22)

- `body/weighIns.ts`: le pesate scritte a mano, **una al giorno** (una
  seconda lo stesso giorno sostituisce la prima), più vecchia prima;
  `weightStats` (inizio, oggi, più alto, più basso, cambio, cambio a
  settimana su tutto il periodo); `valueIn` per le tre letture del
  grafico (kg, «Change», percento); `rangeStart` per «Weeks» (12
  settimane), «Months» (un anno), «All».
- Il promemoria «Time to weigh in» chiede una pesata **ogni 2 settimane**
  di base (scelta dell'utente del 2026-11-24), oppure ogni 1 o 4, o mai.
  Nessuna pesata arriva da Salute o da una bilancia: solo a mano.
- `nutrition/WeightChart.tsx`: `chartPoints` mette i valori tra 0 e 1
  **sul loro minimo e massimo**; la linea si disegna da sinistra con
  «Reduce Motion» rispettato; i punti con `dots`.
- `nutrition/WeightPage.tsx`: in alto «Today», il numero grande
  (`modeLabel`), sotto «−2.8 kg in 12 weeks»; il grafico con almeno 2
  pesate nel periodo; le scelte kg/«Change»/% e «Weeks/Months/All»; le
  caselle (Start, Today, Highest, Lowest, Per week, Weigh-ins); il
  bilancio delle stesse settimane; le misure di 624 (in `main`, #2374).
- Nessuna media mobile o linea di tendenza nel codice; nessun task file,
  PR, branch o sessione «TASK-652» o «trend» (controllo del 2026-12-22).
  Nessuna PR aperta tocca i file del peso.

## Decise dall'agente su delega dell'utente (tecniche)

1. **Il calcolo** (funzione pura nuova `body/weightTrend.ts`): media
   esponenziale che tiene conto dei giorni, come «The Hacker's Diet» —
   ogni giorno la tendenza si avvicina del 10 % al peso. Prima pesata:
   tendenza = pesata. Dopo `g` giorni senza pesate, la nuova pesata pesa
   `1 − 0,9^g` (1 giorno: 10 %; 7 giorni: 52 %; 14 giorni: 77 %). Una
   tendenza per ogni giorno di pesata, calcolata su **tutte** le pesate
   (anche quelle fuori dal periodo mostrato), così «Weeks» e «All» danno
   lo stesso valore lo stesso giorno.
2. **La linea**: un secondo `WeightChart` sopra il primo, stessa scala
   (minimo e massimo presi da pesate **e** tendenza insieme: un argomento
   facoltativo nuovo di `chartPoints`, senza cambiare chi lo usa oggi),
   più spessa, senza punti, in `color.text` (non il giallo: in MuW vuol
   dire «percorso» e su fondo chiaro si legge poco); i punti delle pesate
   restano, più leggeri, in `color.textFaint`. Nelle letture «Change» e % la
   tendenza passa per `valueIn` come le pesate.
3. **La cifra**: `modeLabel` sulla tendenza dell'ultima pesata (kg,
   cambio o percento, come il numero grande).
4. **Interruttore** `WEIGHT_TREND_ON = false` in `body/weightTrendOn.ts`
   (come `measurementsOn.ts`): spento, la pagina è quella di oggi.
5. Nessun file nuovo sul telefono: la tendenza si calcola ogni volta
   dalle pesate.

## Le scelte dell'utente (parte 0, una alla volta)

1. **Per chi.** Con il promemoria di base (una pesata ogni 2 settimane)
   la tendenza sta quasi sopra i punti e non dice niente di nuovo; serve
   a chi si pesa spesso. Proposta: linea e cifra solo quando nelle ultime
   2 settimane (fino all'ultima pesata) ci sono **almeno 3 pesate**;
   altrimenti la pagina resta com'è oggi. Alternativa: sempre, da 3
   pesate in su. **Risposta: «Sì, solo così»** (2026-12-22). Scartata:
   sempre, da 3 pesate in su. Regola: le pesate dei 14 giorni che
   finiscono con l'ultima (ultima compresa) sono almeno 3; vale per la
   pagina intera, qualunque periodo sia scelto (deciso dall'agente).
2. **Dove la cifra.** Proposta: il numero grande resta la pesata di
   oggi (è quello che l'utente ha scritto); sotto, una riga «Trend 78.4
   kg»; la frase che spiega la linea, piccola, sotto il grafico.
   **Risposta: «Sì, così»** (2026-12-22). Scartata: la tendenza come
   numero grande e la pesata di oggi in piccolo. La riga «Trend …» sta
   tra il numero grande e «−2.8 kg in 12 weeks», nella stessa lettura
   del numero grande (kg, «Change» o %).
3. **Linea sempre o con un interruttore nel grafico.** Proposta: sempre
   (quando la regola della scelta 1 vale), nessun comando in più.
   **Risposta: «Sì, sempre»** (2026-12-22). Scartato: un interruttore
   nel grafico.
4. **I testi**, in cinque colonne. **Risposta: «Sì, approvo»**
   (2026-12-22).

Le domande della parte 0 sono finite il 2026-12-22.

## Testi

Approvati dall'utente il 2026-12-22 in chat, in cinque colonne («Sì,
approvo»). Il peso si scrive come oggi (`weightLabel`, o `modeLabel` nelle
letture «Change» e %), uguale in tutte le lingue.

| en | it | de | fr | es |
|---|---|---|---|---|
| Trend {weight} | Tendenza {weight} | Trend {weight} | Tendance {weight} | Tendencia {weight} |
| The trend smooths out day-to-day changes in water and food. | La tendenza attenua i saliscendi di ogni giorno dovuti ad acqua e cibo. | Der Trend glättet die täglichen Schwankungen durch Wasser und Essen. | La tendance lisse les variations d'un jour à l'autre dues à l'eau et à la nourriture. | La tendencia suaviza los cambios de un día a otro por el agua y la comida. |

La prima è la riga sotto il numero grande («Trend 78.4 kg»); la seconda
la frase piccola sotto il grafico. Tutte e due solo quando vale la regola
della scelta 1.

## Le parti

### A — la tendenza, la linea e la cifra (una PR, solo app, spenta)

Lista prevista, da rileggere su `main` del giorno e da far approvare al
Coordinatore:

```
apps/mobile/src/body/weightTrend.ts             (nuovo: la media)
apps/mobile/src/body/weightTrend.test.ts        (nuovo)
apps/mobile/src/body/weightTrendOn.ts           (nuovo: interruttore spento)
apps/mobile/src/nutrition/WeightChart.tsx       (scala comune, facoltativa)
apps/mobile/src/nutrition/WeightChart.test.tsx
apps/mobile/src/nutrition/WeightPage.tsx        (linea, cifra, frase)
apps/mobile/src/nutrition/WeightPage.test.tsx
apps/mobile/src/i18n/{it,de,fr,es}.ts           (i testi, nel turno i18n del Coordinatore)
```

### B — accensione

`WEIGHT_TREND_ON = true`, con le foto dal simulatore (nel turno del
Coordinatore) e il sì dell'utente; poi un OTA.

Passi, in ordine:

1. Aspetta «simulatore tuo» dal Coordinatore. Branch nuovo da `main`
   (`feat/TASK-652-b-weight-trend-on`); per le foto l'interruttore si
   accende solo in locale.
2. Pesate di prova, almeno 3 negli ultimi 14 giorni, per esempio quelle
   di `OFTEN` in `WeightPage.test.tsx`: 80 / 80,8 / 79,6 / 80,2 kg il
   giorno 0, 3, 5 e 7 → «Trend 80.1 kg».
3. Foto della pagina «Weight», chiaro e scuro: lettura in kg e
   «Change», e una con pesate ogni 2 settimane (niente tendenza, la
   pagina resta quella di prima).
4. All'utente, con le foto: la linea **non è gialla** ma del colore del
   testo, perché in MuW il giallo vuol dire «percorso» e su fondo chiaro
   si legge poco. Il colore lo decide lui. Poi si chiede il sì.
5. Dopo il sì: `WEIGHT_TREND_ON = true` in
   `apps/mobile/src/body/weightTrendOn.ts`, unico file previsto (i test
   della pagina scelgono da soli acceso o spento); PR e «pronta <sha>» al
   Coordinatore. L'OTA è del Coordinatore.
6. A fine task: riga in `COMPLETATI.md`, questo file a `Done`,
   «TASK-652 fatto» al Coordinatore.

## Esito

—
