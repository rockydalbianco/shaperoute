# TASK-525 — La traccia gialla sopra una foto, da condividere fuori dall'app

**Stato**: Proposta · parte 0 chiusa il 2026-11-29 (tre scelte dell'utente)
· il codice resta **in coda dopo i tre filoni** (scelta dell'utente del
2026-11-28, «Sì, in coda»); ogni parte parte col via del Coordinatore sulla
sua lista dei file
**Fase**: 5 · **Branch**: `docs/TASK-525-part-0` (questo file), poi
`feat/TASK-525-a-track-photos-api`, `feat/TASK-525-b-track-photo-app`,
`feat/TASK-525-c-friends-track-photo`, `docs/TASK-525-privacy`
**Dipende da**: TASK-455 (il foglietto «Share» e «Links to my posts»,
ADR-0382), TASK-348 A (la foto con la linea nel post, ADR-0330), TASK-208
(«Poster and video»)
**ADR**: ADR-0422 · numero di task e di ADR dal «Coordinatore (fork 3)»

## Obiettivo

Chi ha finito un'attività, o guarda l'attività di un amico, sceglie una
foto (dal rullino o scattata al momento) e la condivide fuori dall'app
(Instagram, WhatsApp, Messaggi…) con sopra la traccia gialla, come fa
Strava. Sulla foto c'è sempre il «@nome» di chi ha fatto l'attività.

La richiesta dell'utente, il 2026-11-28: «Dare la possibilità di
condividere la traccia gialla come filtro da mettere su una foto… come con
strava tipo in primo piano ad un attività completata o anche ad un attività
di un amico ma deve esserci il nome del proprietario dell'attività».

## Cosa c'era già il 2026-11-29 (`origin/main` 758d78a3)

| Cosa | Dove | Perché non basta |
|---|---|---|
| La foto con la linea, quattro impaginazioni | `social/composer/ComposedPhoto.tsx` (TASK-348 A) | resta dentro il post del Feed |
| «Poster and video», con adesivi | `share/SharePost.tsx` (TASK-208) | solo sui propri post (testo approvato in TASK-455); niente foto dell'utente |
| «Send to a friend», «Share link» | `feed/PostShareSheet.tsx` (TASK-455) | nessuna immagine da portare fuori |
| La linea del post | `share/postRun.ts` `postLine` | si riusa |
| Scegliere una foto | `social/composer/pickPhotos.ts` (`expo-image-picker`) | si riusa |
| Fare l'immagine e condividerla | `react-native-view-shot`, `expo-sharing` | si riusano: nessuna dipendenza nuova |
| Un interruttore dell'account sui propri post | `users.post_links`, `GET/PUT /me/post-links` (migrazione 0078) | il modello da copiare |

**Proprietari dei file** (2026-11-29): nessuna PR aperta né voce «In
lavorazione» tocca `share/SharePost.tsx` o
`social/composer/ComposedPhoto.tsx`. TASK-348 elenca `ComposedPhoto.tsx`
ma è Fermo dal 2026-11-24; TASK-385 elenca `SharePost.tsx` in una sua
parte: da ricontrollare col Coordinatore con la lista dei file. Il
disegno qui sotto non li modifica: usa file nuovi e tocca
`feed/PostShareSheet.tsx`.

## Le scelte dell'utente (parte 0, 2026-11-29)

Una domanda per volta, con una proposta già pronta.

1. **Le attività degli amici** — «Anche «Followers»». Non solo i post
   «Everyone» (la proposta) ma ogni post che chi legge può vedere, anche
   quelli per i soli follower.
2. **Il proprietario può dire di no** — «Sì, interruttore nuovo». Un
   interruttore suo in «Settings», acceso all'inizio; spento, gli altri non
   vedono più l'opzione sui suoi post. Serve una frase nuova nella privacy,
   nelle cinque lingue e sul sito, approvata a parte.
3. **Cosa c'è sulla foto** — «Distanza e tempo». Traccia gialla, «@nome»,
   distanza e tempo in piccolo e il marchio MuW. Sui post degli amici solo
   i numeri che il post già mostra.

## Il disegno tecnico (deciso dall'agente su delega dell'utente)

- **Dove si apre**: una riga nuova «Photo with track» nel foglietto
  «Share» di `feed/PostShareSheet.tsx`, sui propri post e su quelli degli
  altri quando il proprietario non l'ha spenta; per le proprie attività
  anche dal foglietto «Share» della scheda dell'attività, che usa lo stesso
  foglietto.
- **La foto**: un componente nuovo `share/TrackPhoto.tsx` (non si tocca
  `ComposedPhoto.tsx`): la foto a tutto campo, ritagliata 9:16 (il formato
  delle Storie), la linea di `postLine` adattata con `fitLines` in un
  riquadro in basso, il «@nome», distanza e tempo, il marchio MuW. Colori
  solo da `theme/tokens.ts`: la linea è il giallo che la linea ha già.
  Il «@nome» non si toglie, nemmeno sui propri post.
- **Uno schermo nuovo** `share/TrackPhotoSheet.tsx`: «Choose a photo» o
  «Take a photo», l'anteprima, «Share» che fa l'immagine con `view-shot`
  e apre il foglio di condivisione del telefono con `expo-sharing`.
- **La foto non va al server**: si compone sul telefono e lascia il
  telefono solo dentro l'immagine condivisa, come «My image» (ADR-0345).
- **I numeri degli amici**: solo quelli che il post mostra a chi legge; se
  il post non ha il tempo, la foto non lo ha.
- **L'interruttore**: una colonna `users.track_photos boolean NOT NULL
  DEFAULT true` (migrazione: il primo numero libero, dal Coordinatore
  all'avvio di A), `GET/PUT /me/track-photos` come `/me/post-links`, e un
  campo `track_photos` dell'autore nelle risposte dei post, così l'app
  nasconde la riga. L'app è l'unico controllo possibile: lo schermo di un
  amico resta fotografabile, e la privacy lo dice.
- **Gioco e concorso**: non c'entrano; condividere la foto non cambia
  niente sul server.

## I testi (proposta, da approvare dall'utente con le schermate prima di B e C)

| Dove | Testo |
|---|---|
| Foglietto «Share» | «Photo with track» |
| Schermo della foto | «Choose a photo» · «Take a photo» · «Share» · «Change photo» |
| Errore | «We couldn't prepare this photo. Try again.» (c'è già, TASK-348) |
| «Settings», interruttore (acceso all'inizio) | «Photos of my activities» · «People who can see your posts can share a photo with your track, your username, the distance and the time. Turn this off and they can't.» |

Tedesco, francese, spagnolo e italiano con ogni parte, dall'agente.

## Cosa fare (le parti)

Ogni parte ha la sua PR, parte da `main` solo col via del Coordinatore e
solo dopo i tre filoni.

- **A — API**: migrazione `track_photos`, `GET/PUT /me/track-photos`, il
  campo nelle risposte dei post, `docs/API.md`, test. Sul server col passo
  del Coordinatore e il sì dell'utente.
- **P — Privacy**: la frase nuova nelle cinque lingue e sul sito,
  approvata dall'utente, online prima dell'OTA di C.
- **B — App, i propri post**: `TrackPhoto.tsx`, `TrackPhotoSheet.tsx`, la
  riga nel foglietto «Share» sui propri post. Con un OTA, impronta iOS
  invariata.
- **C — App, i post degli amici e l'interruttore**: la riga sui post degli
  altri quando `track_photos` è acceso, l'interruttore in «Settings»
  (turno di `SettingsPage.tsx` dal Coordinatore). Dopo A sul server e P
  online.

## Criteri di accettazione

- Su un proprio post, «Photo with track» → scelta della foto → anteprima
  con linea gialla, «@nome», distanza, tempo e marchio → foglio di
  condivisione del telefono.
- Su un post di un altro, «Everyone» o «Followers», la riga c'è solo se il
  proprietario ha l'interruttore acceso, e la foto porta il suo «@nome».
- Spento l'interruttore, la riga sparisce dai suoi post per tutti.
- La foto non arriva mai al server (test sulle chiamate).
- Test deterministici per la composizione (posizione della linea, numeri
  mostrati e nascosti), per l'API e per la migrazione.
- Nessuna dipendenza nuova; nessun colore scritto a mano.

## File toccati

Elenco di partenza, da confermare col Coordinatore parte per parte.

- Parte 0: `docs/tasks/TASK-525.md`, `docs/DECISIONS.md`, `docs/STATUS.md`.
- A: `services/api/migrations/00NN_track_photos.sql` (nuovo), il modello
  dell'utente, la rotta di `/me/post-links` (accanto), lo schema dei post,
  i loro test, `docs/API.md`, `packages/shared-types` (il tipo
  dell'interruttore).
- B: `apps/mobile/src/share/TrackPhoto.tsx`, `TrackPhotoSheet.tsx`,
  `trackPhoto.ts` e i loro test (nuovi), `feed/PostShareSheet.tsx`,
  `i18n/*.ts`.
- C: `feed/PostShareSheet.tsx`, `api/trackPhotos.ts` (nuovo),
  `settings/SettingsPage.tsx`, `i18n/*.ts`.
- P: `apps/mobile/src/about/content/*.ts`, le pagine della privacy in
  `site/`.

## Fuori scope

- Video con la traccia sopra (c'è «Poster and video» per i propri post).
- Più foto in una o un carosello.
- Filtri, ritocchi, adesivi sulla foto (TASK-348 B, Fermo).
- Togliere il «@nome» o il marchio.
- Condividere fuori dall'app attività che chi legge non può vedere.

## Esito

—
