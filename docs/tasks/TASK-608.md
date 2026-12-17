# TASK-608 — «Share MuW» e «Rate MuW» nelle Impostazioni

**Stato**: Done · 2026-12-12 · #2300 (`0b138851`)
**ADR**: nessuno (solo questa nota; se diventa una scelta vera, numero da fork 6)
**Branch**: `docs/TASK-608` (documenti, senza PR: lo raccoglie il lotto del
giorno) · codice `feat/TASK-608-share-rate`

## Obiettivo

Nelle Impostazioni ci sono due righe nuove: «Share MuW» apre il foglio di
condivisione del telefono col link https://getmuw.app, «Rate MuW» apre la
pagina dello store dove si scrive una recensione. Nessuna promessa, niente
in cambio.

## Da dove viene

TASK-294 (richiesta di produzione su Google Play): il 2026-12-12 l'utente ha
scelto «Prima le modifiche». Il rapporto di Testers Community suggeriva
«Share» e «Rate» nelle Impostazioni. La richiesta di produzione aspetta che
questo task arrivi col prossimo OTA. Numero dal Coordinatore (fork 6).

## Regole del Coordinatore

- Solo JS, nessuna dipendenza nuova; `app.config.*` e `package*` non si
  toccano: il fingerprint del runtime non si muove.
- «Share MuW»: `Share` di React Native, link https://getmuw.app.
- «Rate MuW»: `Linking.openURL`.
  - Android: `market://details?id=app.getmuw.android` subito (niente
    `canOpenURL` su `market://`); se fallisce,
    `https://play.google.com/store/apps/details?id=app.getmuw.android`.
  - iOS: `https://apps.apple.com/app/id6820961883?action=write-review`.
- `SettingsPage.tsx` è a turno: oggi è di TASK-607 (#2296). Si tocca solo
  dopo il merge di #2296, **una riga per voce**; i componenti in file nuovi
  in `apps/mobile/src/settings/`; i testi in un blocco TASK-608 a sé in
  fondo ai file delle lingue.
- «Rate MuW» non compare prima che esista la pagina dello store di quella
  piattaforma. Su Android la pagina Play è aperta a tutti solo dopo la
  promozione in produzione.

## Scelte dell'utente (2026-12-12, 03:42Z)

- Testi e posizione: «Approvo» (come sotto).
- «Rate MuW» su Android: **«Mostrala già ora»** (la proposta era
  nasconderla fino alla produzione). `RATE_ON_ANDROID = true`: finché l'app
  è in test chiuso, la pagina Play si apre solo per i tester; per gli altri
  arriva con la promozione in produzione.

## Proposta approvata

**Posizione.** Nel gruppo «ABOUT», dopo «Privacy»: Help, Terms, Privacy,
**Share MuW**, **Rate MuW**. Sono righe che portano fuori dall'app, come le
pagine di «ABOUT» portano a un testo; stanno sopra «Log out».

**Android.** Proposta: «Rate MuW» nascosta su Android fino alla
produzione. Scelta dell'utente: visibile subito (vedi sopra). Su iOS si
vede subito; «Share MuW» ovunque.

**Testi** (en + it/de/fr/es). Il messaggio condiviso riusa la descrizione
breve dello store di ogni lingua (`out/TASK-294/produzione/3-PIANO-BUILD.md`)
seguita dal link.

| en | it | de | fr | es |
|---|---|---|---|---|
| Share MuW | Condividi MuW | MuW teilen | Partager MuW | Compartir MuW |
| Rate MuW | Valuta MuW | MuW bewerten | Noter MuW | Valorar MuW |
| One app for every sport. Or draw a heart or a word as a real route near you. | Un'app per tutti gli sport. O disegna un cuore o una parola sulle strade vicine. | Eine App für jeden Sport. Oder zeichne ein Herz oder ein Wort als echte Route. | Une appli pour tous les sports. Ou dessine un cœur ou un mot en vrai parcours. | Una app para cada deporte. O dibuja un corazón o una palabra en tus calles. |

## Cosa fare

1. File nuovi `settings/ShareMuwRow.tsx` e `settings/RateMuwRow.tsx`: righe
   come le altre delle Impostazioni (`useSettingsGroup`, `RowIcon`, freccia
   «›»), le funzioni di apertura iniettabili per i test.
2. Due segni in `sportSigns/rowIcons.ts`: `share` (`share.png`) e `rate`
   (`heart.png`), PNG Lucide già nel repo: nessun asset nuovo.
3. Blocco «TASK-608» in fondo a `i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts`.
4. Dopo il merge di #2296: due righe in `profile/SettingsPage.tsx` (più i
   due import).
5. Test deterministici, `tsc`, test di guardia dell'app (noToFixed,
   textGuards, noHandFontSize…), poi «pronta» a fork 6.

## Criteri di accettazione

- [x] «Share MuW» chiama `Share.share` con il messaggio della lingua e
      https://getmuw.app.
- [x] «Rate MuW» su iOS apre l'indirizzo App Store `?action=write-review`.
- [x] «Rate MuW» su Android (quando accesa) apre `market://…`; se fallisce,
      l'indirizzo https di Google Play.
- [x] `RATE_ON_ANDROID = true` (scelta dell'utente); spenta, su Android la riga non c'è.
- [x] `app.config.*` e `package*` non toccati; nessuna dipendenza nuova.
- [x] Testi e posizione approvati dall'utente (2026-12-12).

## File toccati

```
apps/mobile/src/settings/ShareMuwRow.tsx            (nuovo)
apps/mobile/src/settings/ShareMuwRow.test.tsx       (nuovo)
apps/mobile/src/settings/RateMuwRow.tsx             (nuovo)
apps/mobile/src/settings/RateMuwRow.test.tsx        (nuovo)
apps/mobile/src/sportSigns/rowIcons.ts
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
apps/mobile/src/profile/SettingsPage.tsx            (dopo il merge di #2296)
apps/mobile/src/profile/SettingsPage.test.tsx       (dopo il merge di #2296: 17 → 19 bottoni; ok fork 6)
docs/tasks/TASK-608.md                              (branch docs)
docs/archive/COMPLETATI.md                          (branch docs, a fine task)
```

## Fuori scope

- La richiesta in-app di recensione (`StoreReview`): dipendenza nativa nuova.
- Chiedere la recensione da soli (popup, promemoria), premi o altro in
  cambio.
- La descrizione ricca dello store (TASK-294).

## Esito

In main con #2300 (`0b138851`, merge armato da fork 6). Le due righe
chiudono il gruppo «ABOUT»; «Rate MuW» su iOS e Android
(`RATE_ON_ANDROID = true`). Solo JS: fingerprint invariato. Toccato in più
`profile/SettingsPage.test.tsx` (bottoni 17 → 19, ordine in ABOUT), col sì
di fork 6.

**Approvazione del messaggio di condivisione.** Nel messaggio in chat
prima della domanda la tabella in cinque colonne aveva tre righe, e la
terza era il messaggio di condivisione in en/it/de/fr/es. La finestra
della domanda («Approvo», 03:43:09Z) mostrava il messaggio solo in
inglese. Fork 6 ha preso per buoni it/de/fr/es perché sono, parola per
parola, la descrizione breve della scheda Play nominata nella domanda, e
li rimostra lui all'utente.

Resta: l'OTA (fork 6, col sì dell'utente); la prova sul telefono delle due
righe (foglio di condivisione, pagina App Store / Play).
