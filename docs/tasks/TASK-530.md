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

Chiesta dall'utente il 2026-12-02 («pensa di essere capo del marketing»);
dopo due giri («più colore», «più foto di sport», l'immagine con tutti gli
sport «più aesthetic» e per ultima) l'utente ha approvato la versione 3
(«Sì, vanno bene»). Otto immagini 1320×2868, ognuna in un colore dell'app
(`src/theme/tokens.ts`: `stretch.*`, `section.*`, `accent`):

| # | File | Titolo | Schermata |
|---|---|---|---|
| 1 | `iphone-69-v5-1-draw.jpg` | Draw a shape. Run it. | corsa sul disegno (2026-11-04) |
| 2 | `iphone-69-v5-2-ski.jpg` | Ski days, in numbers. | pagina «Data» di una giornata di sci |
| 3 | `iphone-69-v5-3-gym.jpg` | Gym plans, made for you. | il piano della palestra |
| 4 | `iphone-69-v5-4-stretch.jpg` | Stretch it out. | la pagina dello stretching |
| 5 | `iphone-69-v5-5-sports.jpg` | Pick your sport. | il pannello «Sport» |
| 6 | `iphone-69-v5-6-ride.jpg` | Ride it. Paddle it. | cuore in bici (2026-11-04) |
| 7 | `iphone-69-v5-7-crew.jpg` | Move with your crew. | Feed (2026-11-04) |
| 8 | `iphone-69-v5-8-all-sports.jpg` | One app. Every sport. | i 18 sport, senza telefono |

Le schermate 2–5 sono del 2026-12-02 (simulatore iPhone 17, Expo Go, codice
di `main`); la discesa di sci è simulata. Le tre del 2026-11-04 hanno
l'aspetto di prima della 1.2.0: rifarle chiede un turno di simulatore con
API e database locali. Compositore e sorgenti nel checkout principale,
`out/TASK-530/posters/` (non nel repository).

Foto, tutte da Pexels con la **Pexels License** (uso libero anche
commerciale, senza attribuzione: https://www.pexels.com/license/), scelte
senza marchi in vista:

| Immagine | Pagina della foto |
|---|---|
| 1 | https://www.pexels.com/photo/33995259/ (già nel set v4) |
| 2 | https://www.pexels.com/photo/20225388/ (scaricata il 2026-12-02) |
| 3 | https://www.pexels.com/photo/29228559/ (scaricata il 2026-12-02) |
| 6 | https://www.pexels.com/photo/39103371/ (già nel set v4) |
| 7 | https://www.pexels.com/photo/5319371/ (già nel set v4) |

La scheda italiana non ha immagini sue: App Store Connect mostra quelle
inglesi. I sette file `iphone-69-1…7` del set precedente restano nel
repository, non più elencati.

**In App Store Connect (2026-12-02, su parola dell'utente):** versione 1.2.1
«Prepare for Submission» con nome, sottotitolo, categoria Sport, parole
chiave, testo promozionale, descrizione, «What's New» (en, it), le note per
la revisione (3997 caratteri su 4000) e le otto immagini nel set iPhone
6,9" inglese; il set 6,1"/6,3" e la scheda italiana usano le stesse. Le
immagini v4 di prima sono state tolte solo dalla bozza: restano nella
Libreria di risorse. Mancano la build 1.2.1 e l'invio ad Apple.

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
- [ ] `store.config.json` elenca le otto immagini `iphone-69-v5-*` e un test
      controlla che ogni file elencato esista.
- [x] L'utente ha approvato le immagini (2026-12-02, versione 3).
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
