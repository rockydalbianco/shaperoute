# TASK-530 — La scheda App Store per tutti gli sport

**Stato**: In corso · testi approvati dall'utente il 2026-12-02 («Sì, testi
ok», poi al Coordinatore «Sì, testi e 1.2.1») e in `main` con #1801;
versione 1.2.1 «solo scheda» in questa PR; poi parte B (immagini)
**Fase**: 5 · **Branch**: `chore/TASK-530-store-listing` (testi, #1801),
`chore/TASK-530-version-1-2-1` (versione), poi la parte B
**ADR**: nessuno · numero di task dal «Coordinatore (fork 3)», 2026-12-02

## Obiettivo

Chi cerca sull'App Store un'app per lo sci, la palestra o un altro sport
trova MuW: la scheda si presenta come app per tutti gli sport, non solo
come app per disegnare percorsi di corsa.

La richiesta dell'utente, il 2026-12-02: «Modifica le impostazioni di Apple
App Store Connect per far sì che sia un'app categorizzata anche per lo sci,
palestra, tutti gli sport», poi «punta però a sponsorizzarsi come app per
tutti gli sport».

## Cosa c'era il 2026-12-02

Letto in App Store Connect e uguale a `apps/mobile/store.config.json`
(`origin/main` fed1cb1b):

- categorie Salute e benessere + Navigazione;
- nome «MuW», sottotitolo «Draw a shape, then run it»;
- parole chiave solo per corsa, bici, pagaia e GPS art;
- una sola lingua, Inglese (Stati Uniti);
- **1.2.0 «Pronta per la distribuzione»**: tutti i campi bloccati. Apple:
  «Per modificare il nome, la categoria o l'informativa sulla privacy
  dell'app devi creare una nuova versione dell'app».

## Cosa fare

1. Elenco prima/dopo dei testi all'utente, tramite il Coordinatore
   (`out/TASK-530/SCHEDA.md` nel checkout principale; il «dopo» è il
   contenuto di `store.config.json` in questo branch).
2. Dopo il sì: PR con `store.config.json` e questo file.
3. I testi arrivano sull'App Store **solo con una versione nuova** (es.
   1.2.1) e la sua build, mandata in revisione: quando e come lo decide il
   Coordinatore con l'utente (precedente: 1.0.2 «solo store», TASK-407).
   A versione creata, `eas metadata:push` dalla copia pulita (DEPLOY.md A.7)
   oppure i campi a mano in App Store Connect.
4. Controllo sulla pagina pubblica dell'App Store, in italiano e in inglese.

### Versione 1.2.1 «solo scheda» (scelta dell'utente, 2026-12-02)

`version` passa a 1.2.1 in `app.json` e in `store.config.json` (il test
`appConfig` le lega). Nessun cambio nativo: l'impronta resta quella della
1.2.0, quindi gli aggiornamenti OTA raggiungono anche la 1.2.1. Misurata
su una copia pulita (`APP_VARIANT=production npx expo-updates
runtimeversion:resolve --workflow managed`), prima e dopo il cambio:

| | prima (1.2.0) | dopo (1.2.1) |
|---|---|---|
| iOS | `8abaeb9226a59757fdd01d3d72c67fb8b96fc617` | uguale |
| Android | `3e94d1b9bcea64205facd5c65f7210b80a4a00e4` | uguale |

Creare la 1.2.1 in App Store Connect, salvare i testi, fare la build e
mandarla ad Apple restano passi separati, ognuno con il sì dell'utente
dato al Coordinatore.

### Parte B — le immagini dello store

Chiesta dall'utente il 2026-12-02 («pensa di essere capo del marketing»).
Otto immagini 1320×2868 nello stile bianco e nero + giallo già approvato
(v4), la prima con tutti gli sport. Bozza e compositore nel checkout
principale, `out/TASK-530/posters/`. Le schermate nuove (menu sport, sci,
palestra, stretching) si catturano nel turno del simulatore dato dal
Coordinatore. PR a parte: `apps/mobile/store/screenshots/*` +
`store.config.json`. Caricarle in App Store Connect è un passo col sì
dell'utente.

## Criteri di accettazione

- [ ] `store.config.json`: categorie `HEALTH_AND_FITNESS` + `SPORTS`, testi
      en-US nuovi, localizzazione `it`; nome e sottotitolo ≤ 30 caratteri,
      parole chiave ≤ 100, testo promozionale ≤ 170.
- [ ] `apps/mobile/__tests__/appConfig.test.ts` verde: `apple.version` resta
      uguale ad `app.json`, e un test nuovo controlla i limiti di lunghezza
      di ogni lingua.
- [x] L'utente ha detto sì ai testi esatti (2026-12-02, «Sì, testi ok»).
- [ ] `app.json` e `store.config.json` a 1.2.1 con l'impronta iOS e Android
      invariata (valori sopra).
- [ ] La pagina pubblica dell'App Store mostra nome, sottotitolo e categoria
      nuovi, e la scheda italiana.

## File toccati

```
apps/mobile/store.config.json
apps/mobile/app.json
apps/mobile/__tests__/appConfig.test.ts
apps/mobile/store/screenshots/*   (parte B, file nuovi)
docs/tasks/TASK-530.md
```

## Fuori scope

- La parola «slopes» (nome di un'altra app) nelle parole chiave: linea
  guida 2.3.7 di Apple.
- Apple Search Ads (a pagamento): scelta dell'utente, non fatta qui.
- La build 1.2.1 e l'invio ad Apple: passi dell'utente col Coordinatore.
- Google Play.

## Esito

*(a fine task)*
