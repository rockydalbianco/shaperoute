# TASK-620 — Il post della palestra nel Feed: riepilogo stile Apple e foto intere

**Stato**: In corso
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
apps/mobile/src/gym/GymFeedSummary.test.tsx   (nuovo)
apps/mobile/src/feed/FeedPost.tsx
apps/mobile/src/gym/GymFeedTile.test.tsx
apps/mobile/src/gym/GymDetailHeart.test.tsx   (testID nuovi)
apps/mobile/src/gym/GymKcalShown.test.tsx     (testID nuovi)
apps/mobile/src/gym/GymNewLevelsPost.test.tsx (testID nuovi)
apps/mobile/src/feed/tracklessFeed.test.tsx   (testID nuovi)
apps/mobile/src/i18n/{it,de,fr,es}.ts         («Lifted»)
```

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

*(a fine task)*
