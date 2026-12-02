# TASK-510 — Emoji al posto delle icone, secondo giro

**Stato**: Done (2026-12-02) · tutte le parti in `main`: A #1748, B #1757,
B2 #1759, C #1766, D #1835, E #1837; restano l'OTA e uno sguardo sul
telefono (sotto, «Dopo»)
**Fase**: 5 · **Branch**: `docs/TASK-510-part-0` e `docs/TASK-510-progress`
(questo file), poi una PR `feat/TASK-510-…` per zona
**ADR**: nessuno, come la TASK-444 di cui è il secondo giro (la 444 non ha
ADR: le scelte stanno nel task file) · numero di task dal «Coordinatore
(fork 3)» (punto U6 di `out/prova-app-2026-11-23/PROPOSTE.md`)

## Obiettivo

Nella prova nel simulatore del 23 novembre 2026 (schermate s09, s13–s15,
s17, s20, s32) l'app mescolava ancora emoji a colori e icone a linea: la
TASK-444 aveva cambiato Feed, «Guide» e avvisi, ma restavano emoji nel menu
degli sport, nei pulsanti gialli, in «New plan», «Gym calendar», «Find an
exercise», nelle caselle del profilo, sul lucchetto dei badge e in tutte le
righe delle Impostazioni; Escursione e Scialpinismo avevano la stessa
montagna, Ciaspole un fiocco di neve. Alla fine: un solo modo di disegnare
un segno d'interfaccia, a linea e coi colori dei token, come deciso nella
TASK-444.

Solo app (`apps/mobile`): JavaScript e PNG serviti da Metro. Nessuna
dipendenza nuova, niente codice nativo (impronta iOS `5e1b5ce5`).

## Cosa era ancora vero il 28 novembre 2026 (`origin/main` feaa5bc6)

Censimento completo, file per file, in `out/TASK-510/PARTE-0.md` (268 righe
con un'emoji in ~130 file, test esclusi; checkout principale). Le zone:

| Zona | Dove | Emoji |
|---|---|---|
| A · segni degli sport | campo `emoji` di `sports/*.ts`; usato da `settings/SportMenu.tsx`, `SportButton.tsx`, `screens/RunNoRouteButton.tsx` (`withoutRouteIcon`: pulsanti gialli di Training e Ski), `activities/ActivityCalendar.tsx`, `gym/SportsDoor.tsx`, caselle `GymTile`/`PoolTile`, righe «🏋️ Gym» e «🏊 Pool swim», avvisi di nuoto, neve e pagaia | 18 sport |
| B · palestra | `trainingmode/TrainingWorkoutsPage.tsx`, `gym/GymDrawGuide.tsx` | 📋 📅 🔍 |
| C · profilo | `profile/ProfileHome.tsx` (caselle), `profile/PhotoRow.tsx` | ❤️ 🏃‍♂️ ⚙️ 📷 |
| D · badge | `profile/BadgesSection.tsx` (badge da prendere) | 🔒 |
| E · meteo | `ski/ResortWeather.tsx`, `feed/PostWeather.tsx`, `feed/postSections.ts` | ☀️ ⛅ 🌧 ❄️ … |
| F · gruppi e attrezzatura | `groups/groupText.ts`, `ExploreGroups.tsx`, `GroupForm.tsx`; `gear/gearKinds.ts` e i suoi punti d'uso | sport e 25 tipi |
| G · Impostazioni | una ventina di righe: `settings/*Setting.tsx`, `social/BlockedPeople.tsx`, `engine/OfflineMapsSetting.tsx`, `stretch/MorningStretchSetting.tsx`, `gear/GearSetting.tsx`, `about/AboutRows.tsx`, `messages/MessagesRow.tsx` | 📱 ✉️ 🚫 🌐 … |

`profile/SettingsPage.tsx` non ha emoji: le righe stanno nei loro file.

## Scelte dell'utente (2026-11-28, una domanda alla volta)

1. **Segni degli sport: «Lucide + 7 disegnati».** Undici sport con
   un'icona di Lucide (Camminata `footprints`, Corsa `sport-shoe`,
   Escursione `backpack`, Bici `bike`, Carrozzina `accessibility`, Pagaia
   `kayak`, Nuoto `waves-horizontal`, piscina `waves-ladder`, Scialpinismo
   `mountain-snow`, Alpinismo `pickaxe`, Palestra `dumbbell`, Stretching
   `person-standing`); Gravel, MTB, Roller, Sci, Sci di fondo, Ciaspole e
   Parapendio disegnati per MuW nello stesso stile (griglia 24, tratto 2,
   punte tonde). Escursione e Scialpinismo non hanno più la stessa
   montagna; le Ciaspole hanno due racchette. Proposte anche: sport
   ancora a emoji (solo l'interfaccia a linea), solo Lucide senza disegni.
2. **Badge: «Premi a colori, lucchetto a linea».** I badge guadagnati, la
   coppa del concorso e gli animali dei livelli della palestra restano
   emoji: sono premi. Il lucchetto dei badge da prendere diventa `lock`,
   in `textMuted`. Proposte anche: tutto a linea, niente cambia.
3. **Impostazioni: «Icona a linea per riga».** Ogni riga tiene un segno,
   di Lucide e in `textMuted`, dopo il restyle di «Settings» (TASK-523 C).
   Proposta anche: nessuna icona.
4. **Cosa resta fuori: meteo, gruppi e attrezzatura entrano.** Su
   proposta di lasciarli fuori, l'utente ha scelto «Aggiungi anche il
   meteo», poi chiarito «Meteo + gruppi e attrezzatura». Restano emoji:
   reazioni, adesivi, emoji e animali del video (contenuti scelti dalle
   persone), anteprime dei messaggi («📷 Photo», che vanno anche nelle
   notifiche), l'Apple Watch, «Nutrition» (TASK-489) e il volo (TASK-479).
   Restano anche i segni tipografici (✓ ✕ ♥ ▶ ⚑ ⚠).
5. **Foglio dei segni: «Sì, vanno bene».** I 78 segni di
   `out/TASK-510/foglio.html`, nei colori dell'app in scuro, approvati
   prima del codice. SVG in `out/TASK-510/icons/` (`lucide/` da
   lucide-static 1.83.0, ISC; `muw/` i sette disegnati).
6. **Ogni parte: «Sì, vanno bene»** sulle schermate prima e dopo del
   simulatore (A il 2026-11-29, B il 2026-11-30, B2 il 2026-12-01; coppie
   in `out/TASK-510/TASK-510-*-prima-dopo*.jpg`, checkout principale).
7. **Meteo: «metti più colori per cortesia ed informazioni»** (2026-12-01,
   sulle prime schermate della parte C), chiarito con due domande:
   - **colori: «Un colore per tipo»** — sole ambra (non il giallo del
     percorso), luna e nuvole grigio chiaro, pioggia e pioviggine azzurro,
     neve e nevischio bianco-ghiaccio (blu acciaio nel tono chiaro, dove il
     bianco non si vedrebbe), temporale viola, nebbia grigio; proposte
     anche: colore solo a sole e pioggia, tornare alle emoji;
   - **informazioni: «Pioggia/neve e vento»** — sotto ogni ora delle
     previsioni delle piste i millimetri di precipitazione (solo se ce
     n'è; pollici con le miglia) e il vento (km/h o mph), e accanto ad
     «adesso» il nome del tempo scritto; proposte anche: solo il nome,
     tutto anche nella card del post. Dati già nelle previsioni che l'app
     riceve (`WeatherHour.precipitation_mm`, `wind_ms`): nessuna API nuova.
   Sulle schermate nuove: «Sì, va bene» (2026-12-02).

## Come (deciso dall'agente su delega dell'utente)

- I segni sono PNG bianchi in `assets/ui/icons/` colorati da `tintColor`
  coi token, come nella TASK-444 (`out/TASK-444/tools/icon.swift`): niente
  `react-native-svg`. I sette disegnati portano il nome del file SVG.
- Una cartella nuova, `src/sportSigns/` (non `src/sports/`, il cui test
  vuole quei file senza React): `sportIcons.ts` dà il segno di ogni sport
  (PNG da 48 pt in `assets/ui/sports/`), `SportIcon.tsx` lo disegna
  (`SportIcon`, `SportLine` per «segno + parole»), `lineIcons.ts` i segni
  dell'interfaccia, `WeatherIcon.tsx` quelli del meteo. Il campo `emoji`
  dei profili resta per il testo puro (Apple Watch, anteprime, notifiche,
  nomi dei gruppi).
- `withoutRouteIcon(sport)` restituisce l'attività dello sport invece
  dell'emoji: `App.tsx` la passa avanti com'era, chi la disegna usa
  `SportIcon`.
- Nel piano della palestra (B2): nelle righe di testo il **nome** dello
  sport («Bike · Wed», «Tomorrow · Swim», come già «Run · Tue»), nei
  quadratini di una lettera il **segno** a linea nel blu `runDay`.
  `SPORT_BADGES` tolto. Corretto anche un difetto che c'era già: in «My
  plans» i giorni d'uscita e a corpo libero mostravano «@» (la lettera
  prima della «A»); ora uscita = segno dello sport, corpo libero = A/B
  come nella procedura guidata (`dayLetter`).
- Meteo (C): i simboli di MET Norway diventano i segni del foglio
  (`weatherKeyOf`; di notte la luna), ognuno col suo nome per VoiceOver
  dove sta da solo (8 testi nuovi in it/de/fr/es; «Clear@@weather»
  perché «Clear» c'era già come verbo, «Snow» riusato). I colori sono un
  gruppo nuovo di token, `color.weather` (sun, cloud, rain, snow, thunder,
  fog) nelle quattro palette, con contrasto ≥3:1 su `surface` e
  `surfaceRaised` in ogni tono e passo (`palettes.test.ts`, minimo 3,78).
  Il campo `sign` della card meteo del post tiene la chiave del segno:
  `PostPage.tsx` non cambia.
- Foto dal simulatore: dove serve un server (previsioni delle piste, card
  meteo) una pagina di prova non committata
  (`out/TASK-510/tools/harness510.tsx`) con dati finti.
- Nessun significato affidato al solo colore: ogni segno ha accanto il suo
  nome, o la label per VoiceOver dove sta da solo.
- Gruppi e attrezzatura (D): il tipo d'attrezzatura porta un `icon` al
  posto dell'`emoji` (`gear/gearKinds.ts`). Un tipo che appartiene a uno
  sport prende il segno di quello sport; gli altri prendono segni Lucide
  in `assets/ui/gear/`: casco, corda, piccozza, vela, maglia, pacco.
  «Watch», tipo arrivato dopo il foglio, prende `watch` di Lucide; l'utente
  l'ha visto nelle foto. Le scelte con un segno usano `sportSigns/IconChip`,
  un `FilterChip` col segno davanti, in un file nuovo: il chip della
  ricerca resta com'era. Gli sport di un gruppo diventano segno + nome
  (`groups/GroupSports.tsx`); VoiceOver legge solo i nomi.
- Impostazioni (E): `sportSigns/rowIcons.ts` dà un segno a ogni riga,
  `RowIcon` lo disegna a 22 pt in `textMuted`, senza leggerlo. Le tre righe
  di posta (email, notifiche email, messaggi) hanno lo stesso `mail`. Due
  righe nate dopo il foglio: «Approve followers» prende `users`, «Photos of
  my activities» (TASK-525 C) prende `camera`. Il «＋» di «Aggiungi un
  posto» resta: è un segno tipografico.
- Foto della D con una seconda pagina di prova non committata
  (`out/TASK-510/tools/harness510d.tsx`), quelle della E sull'app vera;
  iPhone 17, non il 17e (che tiene la corsa di sci di fondo di un altro
  task).

## Parti

Una PR per zona, in quest'ordine; la lista dei file di ciascuna va al
Coordinatore prima del codice.

- **A — segni degli sport** (zona A) · #1748, in `main` (dcbe43cf,
  2026-11-29). Menu degli sport, pulsante in alto, pulsanti gialli,
  calendario, porta di «New plan», caselle Palestra e Piscina, righe
  «Gym»/«Pool swim», «Changeover», avvisi di nuoto, ciaspole e pagaia.
  `gym/GymEnd.tsx` lasciato fuori (altri task in coda).
- **B — palestra, profilo, lucchetto** (zone B, C, D) · #1757, in `main`
  (304b6571, 2026-11-30). Il lucchetto dei badge non si vede in foto senza
  API: lo coprono i test.
- **B2 — i giorni di sport nel piano** · #1759, in `main` (2026-12-01).
- **C — meteo** (zona E) · #1766, in `main` (08e7b3cd, 2026-12-02):
  segni, colori, precipitazioni e vento.
- **D — gruppi e attrezzatura** (zona F) · #1835, in `main` (283ca536,
  2026-12-02). Oltre ai file della lista: `GroupCard.tsx`, `GroupPage.tsx`
  (solo la riga degli sport), `GearRow.tsx` e due test, col sì del
  Coordinatore.
- **E — righe delle Impostazioni** (zona G) · #1837, in `main` (ed0f58c4,
  2026-12-02). Comprende la riga «Sport» (`settings/SportSetting.tsx`), la
  riga nuova di 459 B (`ApproveFollowersSetting.tsx`) e quella di 525 C
  (`TrackPhotosRow.tsx`). Le icone delle righe sono di questo task: il
  «quadratino» di 523 C2 non si fa (Coordinatore). La riga «Strava» non
  aveva emoji e resta senza segno.

Fuori dal task, fatto su richiesta del Coordinatore mentre si lavorava
alla B2: #1761 (TASK-506), l'orologio fisso in `gym/PlanTable.test.tsx`,
che dal 2026-11-30 falliva su `main` per la data.

## Criteri di accettazione

- [x] Nessuna emoji a colori nelle zone A–G, fuori da quelle che la scelta
      4 tiene.
- [x] I 18 sport hanno segni diversi tra loro; ogni segno ha il nome
      accanto o una label di accessibilità.
- [x] Colori solo dai token. Nel simulatore guardato solo il tono scuro (il
      passaggio al chiaro non rispondeva); il chiaro lo coprono i token e
      `palettes.test.ts`, da guardare sul telefono.
- [x] Impronta iOS invariata (`5e1b5ce5`), nessuna dipendenza nuova.
- [x] Test dei file toccati verdi, CI verde.
- [x] Schermate prima e dopo dal simulatore (turno del Coordinatore)
      approvate dall'utente: A, B, B2, C, D ed E.

## Esito

Tutte le zone A–G hanno segni a linea coi colori dei token al posto delle
emoji: sport, palestra, profilo, lucchetto dei badge, meteo (coi colori per
tipo, pioggia e vento), gruppi, attrezzatura e righe delle Impostazioni.
Restano emoji i premi e i contenuti scelti dalle persone (scelta 4).

## Dopo

- **OTA**: del Coordinatore, col sì dell'utente.
- **Uno sguardo sul telefono**: menu degli sport, profilo, Impostazioni,
  meteo delle piste, gruppi, attrezzatura; anche nel tono chiaro.
