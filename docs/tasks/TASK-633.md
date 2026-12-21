# TASK-633 — L'allenamento in palestra ridotto a barra

**Stato**: Done (2026-12-22, PR #2386)
**Fase**: app (solo JS, OTA) · **Branch**: `feat/TASK-633-gym-workout-bar`
(documenti su `docs/TASK-633-part-0`) · ADR-0479 · numeri dal Coordinatore
(fork 7), 2026-12-21 · filone Training

## Obiettivo

Durante un allenamento in palestra si può usare il resto dell'app (Feed,
profilo, messaggi): l'allenamento si riduce a una barra in alto, resta vivo,
e un tocco lo riapre dov'era.

## Le parole dell'utente (2026-12-21)

«Possibilità mentre faccio una registrazione in palestra, volendo, di uscire
e guardare l'app, magari il Feed… e l'allenamento rimane in alto più o
meno»; sulla proposta qui sotto: «Sì, apri il task».

## Cosa c'è oggi

- `gym/GymWorkoutHost.tsx` monta l'allenamento in un `Modal` a tutto schermo
  sopra l'intera app, da «Start workout» fino a «Save» o «Discard»
  (TASK-385 parte B): finché è in corso non si vede altro.
- Lo stato dell'allenamento vive fuori dallo schermo (`useWorkout`), e
  l'allenamento sa già «farsi da parte» (`useSignUpAside`, TASK-453:
  `visible={!aside}`) per la pagina di accesso. La barra riusa quell'idea.

## Cosa fare (approvato dall'utente il 2026-12-21)

1. **Riduci**: un tasto in alto nello schermo dell'allenamento lo abbassa;
   sotto c'è l'app normale, con le sue schede.
2. **Barra in alto** (file nuovo, `gym/WorkoutBar.tsx`), sotto l'area
   sicura, sopra ogni pagina dell'app finché l'allenamento è ridotto; corta
   e a sinistra, per lasciare liberi «Messages» e lo sport (correzione del
   2026-12-22 dopo le prime foto, «Sì, correggi»):
   - l'icona della palestra, l'esercizio in corso con «Set {n}», il tempo
     che scorre;
   - durante il recupero, «Rest» e il conto alla rovescia al posto del tempo;
   - in pausa, «Paused».
3. **Un tocco sulla barra** riapre l'allenamento dov'era.
4. Da ridotto continuano a valere il timer di recupero, «Still training?» e
   la fine automatica: quando serve una risposta (fine del recupero, «Still
   training?», fine dell'allenamento) l'allenamento si riapre da solo.
5. L'app chiusa e riaperta con un allenamento in corso si apre
   sull'allenamento intero, come oggi (non ridotto).
6. Lo stato «ridotto» sta in un file nuovo (`gym/useWorkoutMinimized.ts`),
   non dentro `workout.ts`: non si salva e non va al server.
7. I colori solo da `theme/tokens.ts`.

## Testi

Riusati: «Gym», «Paused», «Set {n}», «Rest». Nuovi, due, letti dal lettore di
schermo sui tasti — le cinque colonne approvate dall'utente il 2026-12-21
(«Sì, approvo»):

| en | it | de | fr | es |
|---|---|---|---|---|
| Minimize workout | Riduci allenamento | Training minimieren | Réduire l'entraînement | Minimizar entrenamiento |
| Back to workout | Torna all'allenamento | Zurück zum Training | Revenir à l'entraînement | Volver al entrenamiento |

## Criteri di accettazione

- [x] Con un allenamento in corso, «Minimize workout» mostra l'app e la
      barra; il Feed si scorre e le schede si cambiano.
- [x] La barra mostra tempo, esercizio e serie; in recupero il conto alla
      rovescia; in pausa «Paused».
- [x] Un tocco sulla barra riapre l'allenamento con gli stessi dati.
- [x] Alla fine del recupero, a «Still training?» e alla fine
      dell'allenamento lo schermo si riapre da solo.
- [x] Senza allenamento in corso la barra non c'è.
- [x] Riaprendo l'app l'allenamento è intero, non ridotto.
- [x] Test deterministici sulla barra e sullo stato «ridotto»; test di
      guardia dell'app verdi (noToFixed, textGuards, noHandFontSize…).

## File toccati

Prima del codice la lista va al Coordinatore: dà lui il turno su `App.tsx`
e su i18n. `WorkoutScreen.tsx` è caldo (623 B, 613): lì solo il tasto.

```
apps/mobile/src/gym/WorkoutBar.tsx            (nuovo)
apps/mobile/src/gym/useWorkoutMinimized.ts    (nuovo)
apps/mobile/src/gym/WorkoutBar.test.tsx       (nuovo)
apps/mobile/src/gym/useWorkoutMinimized.test.ts  (nuovo)
apps/mobile/src/liveShare/useLiveShareNumbers.ts       (in più, con l'ok del Coordinatore)
apps/mobile/src/liveShare/useLiveShareNumbers.test.tsx (nuovo)
apps/mobile/src/gym/GymWorkoutHost.tsx
apps/mobile/src/gym/WorkoutScreen.tsx
apps/mobile/App.tsx                           (una riga: monta la barra)
apps/mobile/src/i18n/…                        (due chiavi, cinque lingue)
```

## Fuori scope

- Gli sport con GPS e gli altri sport senza forma: solo palestra.
- Live Activity / Dynamic Island per la palestra (nativo).
- L'orologio.
- Cambi al server, migrazioni.

## Dove si riparte

Il codice è in #2386. Resta, fuori da questa sessione: l'OTA (lo chiede il
Coordinatore all'utente) e la prova dell'utente sul telefono in palestra.
Idee non fatte, da decidere con l'utente se servono: la stessa barra per
gli altri sport senza GPS; una Live Activity per la palestra (nativa).

## Esito

Fatto in #2386 (2026-12-22): «Minimize workout» abbassa l'allenamento, la
barra corta in alto a sinistra lo tiene in vista e un tocco lo riapre; a
fine recupero, a «Still training?» e alla fine torna da solo. Provato al
simulatore (foto in `out/TASK-633/`, ok dell'utente sulle foto il
2026-12-22). Emerso: il `Modal` nascosto smonta lo schermo, quindi il link
«Share live» si chiudeva e le caselle scritte si perdevano; sistemati
entrambi (ADR-0479, punti 2b e 2c). Non provato sullo schermo: un nome di
esercizio lungo (viene troncato). Rimandato: OTA e prova sul telefono.
