# TASK-678 — Il diario non resta più fermo a ieri

**Stato**: Done · #2507 in main dal 2026-12-23, nell'OTA 49 (2026-12-25);
resta la prova dell'utente sul telefono
**Origine**: difetto D1 dello studio del 2026-12-23, messo in coda
dall'utente («Sì, mettili in coda tutti e sei»). Numero e ordine del
Coordinatore (fork 7): prima di TASK-694, dalla stessa sessione.
**Fase**: 5 · **Filone**: Allenamento / Alimentazione
**Branch**: `fix/TASK-678-diary-today`

## Obiettivo

Con l'app lasciata aperta la notte, la mattina il diario è sul giorno
nuovo. Prima restava su quello del giorno prima, chiamandolo «Oggi», e la
colazione finiva a ieri.

## Che cosa cambia

- Il giorno si rilegge quando la pagina torna davanti e, se è aperta, a
  mezzanotte. Fuori dalla vista non gira nessun timer.
- Chi guardava un altro giorno resta lì.
- **Chi sta scrivendo non si vede cambiare la pagina sotto le dita**: con un
  foglio aperto, o dopo un cibo scritto in quella visita, resta sul suo
  giorno, che ora si chiama «Ieri», finché non torna alla pagina. Così il
  secondo cibo di una cena tarda va con il primo.
- «Bilancio delle calorie» nel profilo aveva lo stesso difetto a fine
  settimana (visto da una prova): il lunedì passa alla settimana nuova.
- «Il mio piano» non è toccato: va per giorno della settimana, scelto a
  mano, senza date.

## Il come (deciso dall'agente su delega dell'utente)

- `nutrition/dayClock.ts`, senza React: guarda l'orologio a mezzanotte,
  contata sul calendario, e comunque ogni quarto d'ora. Il quarto d'ora
  serve a chi atterra in un altro fuso con la pagina aperta.
- `nutrition/useToday.ts`: `useToday` (il giorno del telefono, con
  `useOnScreen`) e `useShownDay` (il giorno su cui sta una pagina).

## Criteri di accettazione

- [x] A pagina aperta, a mezzanotte il diario passa al giorno nuovo.
- [x] App dietro tutta la notte: la mattina è sul giorno nuovo e la
      colazione va lì.
- [x] Un altro giorno guardato resta; un foglio aperto scrive nel giorno in
      cui è stato aperto.
- [x] Ora legale (notti di 23 e 25 ore), un fuso senza mezzanotte (Cile),
      atterraggio a est e a ovest: provati in un Node avviato nel fuso.
- [x] Fuori dalla vista nessun timer.
- [x] CI verde, unita, OTA 49.
- [ ] Prova dell'utente.

## File toccati

`nutrition/{dayClock,useToday}.ts` e i test (nuovi),
`nutrition/{NutritionPage,DiaryView,OwnBalance}.tsx`.

## Fuori scope

- Il giorno scritto nel foglio «Aggiungi cibo» quando non è oggi: arriva con
  TASK-694 A2.

## Prova dell'utente (con l'OTA 49)

1. La sera apri «Alimentazione» e lascia l'app lì, senza chiuderla.
2. La mattina riaprila: in alto c'è «Oggi» e i pasti sono vuoti.
3. Tocca «‹»: i cibi della sera sono in «Ieri».

## Esito

2026-12-23, #2507 (`e4a530f5`): a mezzanotte, e quando si torna all'app, il
diario è sul giorno nuovo; la settimana di «Bilancio delle calorie» cambia di
lunedì. Solo app, nessun testo nuovo.
