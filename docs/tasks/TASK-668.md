# TASK-668 — La mappa sotto la traccia nel modulo di «Add past activity»

**Stato**: In lavorazione
**Fase**: app · **Branch**: `feat/TASK-668-import-form-map` · **ADR**: nessuno · **PR**: da aprire

## Obiettivo

Nel modulo che si apre dopo aver scelto un file o un allenamento di Apple
Health, la traccia sta sulla mappa di dove è stata fatta, come un disegno
del Feed, invece che da sola sul fondo scuro.

## Contesto

- Richiesta dell'utente 2026-12-22: scelto un allenamento da «From Apple
  Health», «non c'è la mappa sotto»; alla proposta ha risposto «Sì,
  mettila».
- Numero dato dal Coordinatore (fork 7) il 2026-12-22; solo app, nessun
  ADR: riuso di `useFeedMap` (TASK-332, ADR-0131), come `DrawingsGrid`.
- TASK-642 A aggiunge una voce nello stesso file, su righe diverse: chi
  entra secondo unisce main.

## Cosa fare

1. `AddPastActivity.tsx`: il `RunDrawing` del modulo prende la foto della
   mappa da `useFeedMap` (chiave `import:<id della corsa>`, 160 × 160,
   `RUN_DRAWING_PAD`). Finché la foto non arriva, la linea sul fondo scuro
   come oggi.
2. Con la mappa, sotto il disegno la riga dei crediti (`CardMapsCredit`,
   testo già nell'app).
3. Test in `AddPastActivity.test.tsx`.
4. Foto al simulatore da mostrare all'utente prima di «pronta» (turno dal
   Coordinatore).

## Criteri di accettazione

- [x] Senza foto della mappa il modulo è com'era (linea sul fondo scuro,
      nessun credito).
- [x] Con la foto, la mappa sta sotto la linea e il credito è sotto il
      disegno.
- [x] Nessun testo nuovo, nessun colore scritto a mano.
- [ ] Test del file toccato verdi in locale e CI verde.
- [ ] Foto al simulatore vista dall'utente.

## File toccati

```
apps/mobile/src/imports/AddPastActivity.tsx
apps/mobile/src/imports/AddPastActivity.test.tsx
```

## Fuori scope

- Aggiungere gli allenamenti di Apple Health **senza percorso** (palestra,
  indoor): oggi restano in grigio (scelta del 2026-11-23, TASK-598);
  proposta fatta all'utente il 2026-12-22, in attesa della sua scelta.
- La mappa nelle righe dell'elenco «From Apple Health»: è TASK-621 B
  (#2341).

## Note

- La foto la prende la pagina nascosta di `FeedMapShooter` (in `TabShell`,
  sempre montata): per scaricare le tessere, l'area della traccia va al
  servizio delle mappe **prima di «Save»**, come per ogni mappa dell'app.
  La traccia e il file restano sul telefono fino a «Save».
- Vale anche per «From a file» (GPX, TCX, FIT, IGC): stesso modulo.
- Solo app, nessuna dipendenza nuova: esce con un OTA.

## Dove si riparte

2026-12-22: codice e test sul ramo (296ce572). Mancano: test locale del
file toccato (Mac sotto carico), PR in bozza, turno al simulatore per la
foto, poi «pronta <sha>» al Coordinatore.
