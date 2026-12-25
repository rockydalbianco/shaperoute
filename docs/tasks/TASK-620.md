# TASK-620 — Il post della palestra nel Feed: riepilogo stile Apple e foto intere

**Stato**: Done · 2026-12-25 · A #2314, B #2354, C #2418, D #2487; con l'OTA 49 è
tutto sui telefoni, parte D provata dall'utente («Sì, funziona»)
**Fase**: app (solo JS, OTA) · **Branch**: `feat/TASK-620-gym-feed-summary`
(documenti su `docs/TASK-620-part-0`) · ADR-0474 · numero dal Coordinatore
(fork 7), 2026-12-16

## Obiettivo

Nel Feed il post di un allenamento in palestra mostra un riepilogo che
attira l'occhio, con tutti gli esercizi animati e le loro serie, e le sue
foto si vedono intere.

## Le parole dell'utente (2026-12-16)

«Il riepilogo nel feed palestra non mi piace, deve esserci il riepilogo
esercizi fatto meglio e le foto sono tagliate, e nelle foto ci devono essere
più animazioni di tutti gli esercizi»; sul primo bozzetto: «Sì, procedi»;
poi «però falla stile Apple e aggiungi qualcos'altro, deve attirare
l'attenzione»; sul secondo bozzetto (stile Apple Fitness): «Sì, questa».

## Cosa c'era

- Il riquadro giallo di TASK-385 (ADR-0327, «Prima foto, se no
  riquadro»): 🏋️, «Gym», il tempo, le kcal e al massimo 3 nomi di esercizi.
- Le foto in una pagina alta 0,62 × larghezza, ritagliate con `cover`: una
  foto verticale perde più di metà.

## Cosa fare (approvato dall'utente col secondo bozzetto)

1. **Pagina del riepilogo** (`gym/GymFeedSummary.tsx`, file nuovo) al
   posto del riquadro giallo nel Feed:
   - in alto «🏋️ Gym», poi la sagoma coi muscoli lavorati (`MuscleMap`,
     `workedBy`) accanto ai numeri grandi colorati: **Time** (tempo),
     **Energy** (kcal, rosso `energy`), **Lifted** (kg sollevati, solo se
     ce ne sono), **Avg heart rate** (solo se mostrato, TASK-385 G);
   - i livelli nuovi raggiunti (`new_levels`, il testo già approvato «New
     level: …») in una capsula gialla con la coppa;
   - un esercizio per riga: l'omino animato (`ExerciseFigure`, fermo con
     «Riduci movimento») in un quadrato arrotondato, il nome intero (va a
     capo, mai tagliato), le serie in capsule (`setLabel`), la serie più
     pesante evidenziata;
   - al massimo 5 esercizi, poi «+ N more» (testo già tradotto); il post
     si apre col tocco come oggi.
   - Senza esercizi (nascosti dal proprietario, post vecchio, esempio):
     il riepilogo coi soli numeri che ha, l'emoji al posto della sagoma.
2. **Foto intere**: nei post della palestra ogni pagina è almeno 4:5
   (altezza = 1,25 × larghezza); la foto `contain` su fondo scuro, mai
   tagliata, verticale, orizzontale o quadrata.
3. I colori solo da `theme/tokens.ts`; nessun colore a mano.

## Testi

Nuovo solo «Lifted». Riusati: «Time», «Energy», «Avg heart rate», «+ 1 more», «+ {n} more»,
«New level: {figure} · {exercise} {value}». Le cinque colonne approvate
dall'utente il 2026-12-16 («Sì, approvo»):

| en | it | de | fr | es |
|---|---|---|---|---|
| Lifted | Sollevati | Gehoben | Soulevés | Levantados |

## Criteri di accettazione

- [ ] Il post della palestra nel Feed mostra il riepilogo: muscoli, tre
      numeri, livelli nuovi, esercizi animati con le serie.
- [ ] Con più di 5 esercizi: i primi 5 e «+ N more».
- [ ] Nomi lunghi in tutte le lingue: vanno a capo, nessun «…».
- [ ] Post senza dettagli degli esercizi: tempo e kcal, nessun errore.
- [ ] Foto verticale, orizzontale e quadrata: intere nella pagina 4:5.
- [ ] Nessun colore a mano (guard), test dei file toccati, guard e `tsc`
      verdi.

## File toccati

```
apps/mobile/src/gym/GymFeedSummary.tsx        (nuovo)
apps/mobile/src/feed/FeedPost.tsx
apps/mobile/src/gym/GymFeedTile.test.tsx
apps/mobile/src/gym/GymDetailHeart.test.tsx   (testID nuovi)
apps/mobile/src/gym/GymKcalShown.test.tsx     (testID nuovi)
apps/mobile/src/gym/GymNewLevelsPost.test.tsx (testID nuovi)
apps/mobile/src/feed/tracklessFeed.test.tsx   (testID nuovi)
apps/mobile/src/i18n/{it,de,fr,es}.ts         («Lifted»)
```

Parte A = #2314 (riepilogo nel Feed e foto intere). I test del riepilogo
stanno in `GymFeedTile.test.tsx`, non in un file nuovo.

Parte B (#2354, richiesta dell'utente del 2026-12-17: «anche se uno entra
nell'attività dell'utente deve poter vedere tutti gli esercizi che ha
fatto», con le animazioni):

```
apps/mobile/src/gym/ExerciseFigureBox.tsx     (nuovo, l'omino nel quadrato)
apps/mobile/src/gym/GymFeedSummary.tsx        (lo usa)
apps/mobile/src/gym/ExerciseList.tsx          (omino accanto a ogni esercizio)
apps/mobile/src/gym/ExerciseList.test.tsx
```

La lista compare nell'attività aperta dal Feed (`GymDetail`) e a fine
allenamento (`WorkoutScreen`). Si muovono i primi 8 omini, gli altri restano
fermi (`MOVING_FIGURES`) perché un allenamento lungo scorra fluido; con
«Riduci movimento» sono tutti fermi. Nessun testo nuovo.

In sola lettura: `gym/moves.ts`, `gym/ExerciseFigure.tsx` (TASK-618),
`gym/muscles.ts`, `gym/MuscleMap.tsx` (TASK-619).

## Fuori scope

- L'immagine condivisa del post (`GymSharePicture`, `GymTile`): resta il
  riquadro giallo; eventualmente un task a parte.
- Le foto degli altri sport: restano come sono (scelta da fare
  dall'utente dopo aver visto la palestra).
- Record personali calcolati dal server: si usano i livelli già dati
  dall'API.
- La pagina del post (`PostPage`).

## Esito

- Parte A: #2314 in main (cbbad7da, 2026-12-17). Foto dal simulatore
  approvate dall'utente («Sì, vai»).
- Parte B: #2354 pronta 1f4303b5 (2026-12-21), foto approvate dall'utente.
- Resta: l'OTA (la chiede il Coordinatore all'utente), poi la prova sul
  telefono. Nessun interruttore: il cambiamento è visibile da subito.

## Parte C — foto alta quanto la foto, niente «New level» sul post (2026-12-22)

Parole dell'utente, dal telefono (OTA 47): «la foto nel feed della palestra
ora è troppo grande, sistema» e «non mi piace vedere i nuovi livelli come ad
esempio Bear · Hammer curl 15 kg, toglili dal post».

- **Causa**: la pagina della foto prendeva l'altezza della pagina più alta
  accanto, il riepilogo con gli esercizi: sotto una foto orizzontale restava
  un grande vuoto scuro.
- **Fatto** (PR #2418, `fix/TASK-620-c-gym-photo-size`, 636efd3f): in
  palestra le pagine sono alte quanto quella mostrata; la pagina di una foto
  è alta quanto la foto sulla larghezza della pagina (`gymPhotoHeight`: al
  massimo 4:5, almeno 3:4 della larghezza; 4:5 se la foto non ha misure), e
  la foto resta intera. I «New level» escono dal riepilogo del Feed
  (`GymFeedSummary`) e dalla scheda (`GymDetail`); i livelli sul profilo
  (`GymLevels`) restano. `NewLevels.tsx` e il suo testo restano nel codice,
  non usati, per non toccare i file i18n.
- **File toccati**: `feed/FeedPost.tsx`, `gym/GymFeedSummary.tsx`,
  `gym/GymDetail.tsx`, `gym/GymFeedTile.test.tsx`,
  `gym/GymNewLevelsPost.test.tsx`.
- **Resta**: merge (Coordinatore), OTA, prova sul telefono. Non visto nel
  simulatore.


## Parte D — «+ N more» apre tutti gli esercizi (2026-12-23)

Parole dell'utente: «quando clicco su + 2 more negli esercizi fatti sul feed
non me li fa vedere, mi entra nell'allenamento e mi dà poche informazioni
senza le animazioni»; sulla proposta (Feed e pagina del post): «Sì, fai così».

- **Causa**: «+ N more» era solo un testo, e il tocco apriva `PostPage`, che
  non aveva la lista degli esercizi (la parte B la metteva solo in
  `DrawingCard`).
- **Fatto** (`feat/TASK-620-d-all-exercises`): nel Feed «+ N more» è un
  bottone che apre gli altri esercizi sotto di sé e li richiude; in
  `PostPage` una scheda con la lista intera (`GymDetail`).
- **Deciso dall'agente su delega dell'utente**: il bottone resta sotto il
  quinto esercizio, così quello che sta sopra non si muove; lo stato aperto
  resta finché l'app gira, così la lista non salta quando una scheda viene
  ricostruita; le figure dopo la quinta si muovono solo dentro lo schermo.
- **Approvato dall'utente sulle foto** («Sì, va bene», 2026-12-23): si chiude
  con una freccia in una capsula (quella di «indietro», girata), senza parole
  nuove; VoiceOver la legge «Close», già tradotta.
- **Visto nel simulatore**: la lista non salta aprendo e chiudendo; 20
  esercizi aperti scorrono a circa 60 fotogrammi al secondo; scuro, chiaro con
  caratteri grandi, nero e giallo, post con foto.
- **File toccati**: `gym/GymFeedSummary.tsx`, `feed/FeedPost.tsx`,
  `feed/PostPage.tsx`; nuovi `gym/openExercises.ts`, `ui/useInWindow.ts`,
  `ui/useInWindow.test.tsx`, `gym/GymFeedMore.test.tsx`.
- **Pubblicata**: #2487 in main (07ebf71f), OTA 49 del 2026-12-25 da d62ca915
  (iOS e Android).
- **Prova sul telefono**: «Sì, funziona» (utente, 2026-12-25).
