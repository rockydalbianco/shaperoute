# TASK-668 — La mappa sotto la traccia nel modulo di «Add past activity»

**Stato**: In lavorazione
**Fase**: app · **Branch**: `feat/TASK-668-import-form-map` · **ADR**: nessuno · **PR**: #2422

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
- [x] Test del file toccato verdi in locale (12-22) e CI verde (12-25).
- [ ] Prova di Luca sul telefono con l'app di prova (al posto della foto al
      simulatore), poi il suo sì per accenderla a tutti.

## File toccati

```
apps/mobile/src/imports/AddPastActivity.tsx
apps/mobile/src/imports/AddPastActivity.test.tsx
apps/mobile/src/imports/importFormMapOn.ts        (nuovo)
apps/mobile/src/updates/previewOnly.test.ts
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

2026-12-25: niente foto al simulatore (scelta del Coordinatore dopo il
riavvio del Mac). La mappa sta dietro `IMPORT_FORM_MAP_ON`
(`imports/importFormMapOn.ts`, nuovo; in lista in
`updates/previewOnly.test.ts`): accesa solo nell'app di prova. PR #2422 a
1b1e13f4, main unito, CI dell'app verde, «pronta» mandata al Coordinatore.
Mancano: merge, app di prova, la prova di Luca sul telefono (passi in
`out/coordinatore/prova-app-prossima.md`), poi il suo sì e l'accensione
per tutti (una riga: l'interruttore a `true`, fuori dalla lista
`previewOnly`).
