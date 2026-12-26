# TASK-693 — Pesca sportiva: l'uscita, le catture e i posti segreti

**Stato**: Fermo: non si accende in MuW, deciso il 2026-12-27
**In `main`, spento**: A1 (#2566) e A2 (#2576) · ADR-0501
**Non fatto**: A3, B, C, D

## Obiettivo

Chi pesca al lago registra l'uscita, segna con un tocco dove ha preso un
pesce, ci mette la foto e ritrova i suoi posti la volta dopo, senza che
nessun altro li veda.

## Da dove viene

Richiesta dell'utente (2026-12-23): lo sport «pesca sportiva» sui laghetti,
coi posti dove si è pescato e le foto, più suggerimenti, «poi anche
caccia». Proposta fatta in chat; risposta: «Sì, preparalo».

## Deciso dall'utente (non si richiede)

| # | Scelta |
|---|---|
| D1 | Sport «Fishing», registrato senza forma: tempo, lago e posizione |
| D2 | Bottone «Catch»: un tocco e il posto resta segnato sulla mappa |
| D3 | Scheda del pesce: foto, specie, lunghezza, peso, esca, tenuto o rilasciato. Si completa anche dopo |
| D4 | «I miei posti»: sulla mappa delle uscite dopo, anche senza rete |
| D5 | I posti li vede solo chi li ha segnati. Nel Feed escono la foto, il pesce e il nome del lago (Q4), mai il punto né la mappa |
| D6 | Niente misure minime né periodi di divieto; l'app dice che non sostituisce il libretto |

## Cosa c'è oggi (letto su `origin/main`, 2026-12-23)

- **Nessuna pesca** nell'app, nell'API o nei task.
- **Sport registrati senza forma**: `RecordedSport` (`recordOnly`), per
  esempio `windsurfing`. La ricetta è `docs/sports/COME-AGGIUNGERE.md`.
- **Il post di uno sport col GPS mostra la sua mappa**: cercando nel codice
  non ho trovato un modo di nasconderla. Senza mappa sono i post di sole
  foto (`photo_posts.py`) e gli sport `trackless`. D5 quindi non viene
  gratis: vedi Q1.
- **Segnaposti**: quelli di TASK-687 (`watermarks/`) sono previsti, non
  ancora scritti. Oggi li ha solo il parapendio.
- **Foto**: `social/pickDrawingPhoto.ts` sceglie o scatta, riduce a 1080 px
  e toglie l'EXIF, quindi anche il luogo dello scatto.
- **File sul telefono**: `storage/keptList.ts` per la lista,
  `account/phoneOwners.ts` per i file di un account.

## Scelte dell'agente su delega

- Catture, posti e foto non pubblicate restano sul telefono. Conseguenza da
  dire all'utente: senza una copia del telefono, cambiandolo si perdono.
- «Catch» salva posizione, ora e precisione, vibra e offre «annulla». Senza
  posizione la cattura si salva lo stesso, senza punto, e l'app lo dice.
- Tutti i campi della scheda sono facoltativi.
- Lunghezza e peso si tengono in metri e chilogrammi; si mostrano in cm e
  kg, o in pollici e libbre.

## Punti del Coordinatore (2026-12-23)

**1. Dove stanno i posti.** Solo sul telefono, traccia compresa
(Q1, deciso dall'utente). File per account (`ownedFile`), quindi:
- *esci dall'account*: restano sul telefono, nascosti; tornano rientrando
  con lo stesso account;
- *cancelli l'account*: si cancellano, foto comprese (`forgetPhoneDataOf`
  in `account/phoneOwners.ts`: una riga per file, più le foto).

**2. D5 vale ovunque**, con un test per riga:

| Uscita dei dati | Cosa succede |
|---|---|
| Mappa del percorso condiviso (post, replay, video, immagine) | Non c'è: il post di pesca non ha mappa né traccia, solo il nome del lago (Q4) |
| Foto | Senza EXIF, quindi senza il luogo dello scatto (`shrinkPhoto`); mai offerte in «Photos of my activities» |
| Mappa Live, link dal vivo e tifo | Non offerti durante la pesca |
| Export GPX e Strava | Non offerti per la pesca |
| Copia dei dati (`/me/data-copy`) | La fa il server: contiene solo i post pubblicati. L'app dice che posti e catture stanno sul telefono |

Il check-in di sicurezza (TASK-597) oggi vuole un link dal vivo con la
mappa: in pesca non c'è (Q1).

Il nome del lago nel post è solo testo, mai coordinate. Da verificare nella
parte A da dove prenderlo senza rete e senza mandare la posizione al server;
se il laghetto non ha un nome, lo scrive l'utente o il post non lo dice.

**3. Un solo modulo di segnaposti** con TASK-687, concordato con la sua
sessione il 2026-12-23 (`TASK-687.md`, «Un modulo solo con la pesca», branch
`docs/TASK-687-part-0`, 87137e6d):
- `watermarks/` (687) ha il segno di base: id, sport, punto, precisione,
  istante. Bottone, mappa e lista ricevono sport, testo e icona da chi li
  usa; limite e vista sono per sport.
- `fishing/` (693) ha i dati del pesce, legati all'id del segno. Una
  cattura senza posizione sta solo qui, senza id di segno.
- Toccando un segno il modulo dà l'id e la pesca apre la sua scheda. Se il
  segno si elimina, foto e dati del pesce li toglie la pesca.
- Ogni sport vede solo i suoi segni. Mostrare in pesca quelli della canoa,
  o il contrario, sarebbe una scelta dell'utente.

**4. Niente consigli legali**: né misure, né periodi, né licenze, al lago o
al mare. L'app è un registro (D6). Il promemoria di licenza, fra le idee
per dopo, sarebbe solo una data scritta dall'utente.

**5. Registro degli sport** (TASK-376, `COME-AGGIUNGERE.md`): file
condivisi in «File toccati». Icona a linea nuova nello stile delle altre;
tinta della famiglia «acqua», da far vedere all'utente con le foto (D).

## Le domande e le risposte dell'utente

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | La traccia dell'uscita: dove finisce | Resta sul telefono e al server non va: così il posto non può uscire per errore. Il post è di foto e pesce, senza mappa. In cambio, reinstallando l'app le uscite di pesca non tornano | **«Sì, solo telefono»** (2026-12-23), sapendo che in pesca non ci sono link dal vivo né check-in di sicurezza |
| Q2 | Le specie | Quindici più «altro» a mano: trota fario, iridea, marmorata, lacustre; salmerino, coregone, luccio, persico reale, persico trota, carpa, tinca, cavedano, scardola, anguilla, siluro. Le ultime usate in cima; niente riconoscimento dalla foto | **«Sì, va bene»** (2026-12-23) |
| Q3 | Quante foto per pesce | Fino a 3; la prima è la copertina. Restano sul telefono, ridotte; nel Feed solo quelle scelte, e prima di pubblicare l'app mostra quali (lo sfondo può far riconoscere il posto) | **«Sì, 3 foto»** (2026-12-25) |
| Q4 | Nel post si legge il nome del lago? | No; chi vuole lo scrive nel testo | **«No, mostralo»** (2026-12-25): il post dice il nome del lago. Punto e mappa restano fuori (D5) |
| Q7 | Quante catture al massimo (si chiede prima del bozzetto) | 1000, contate a parte dai 200 segni della canoa; al limite l'app lo dice e non toglie niente da sola | **«Sì, 1000»** (2026-12-25) |
| Q5 | Il bozzetto | Sette schermate: https://claude.ai/artifact/JAh3HXsB9gvAVKBX81p14z (sorgenti in `out/TASK-693/canvas/` del checkout principale): uscita con «Cattura», avviso della prima volta, dopo il tocco, scheda, «I miei posti», cosa vedono gli altri, post. Testi provvisori fino a Q6 | **«Sì, mi piace»** (2026-12-25) |
| Q6 | I testi nelle cinque lingue, compresa la frase sul libretto | In chiaro in chat, dopo il bozzetto; poi i nomi dei 15 pesci | **«Sì, approvo»** due volte (2026-12-25) |

## Testi (approvati dall'utente il 2026-12-25: «Sì, approvo»)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| F1 | Fishing | Pesca | Angeln | Pêche | Pesca |
| F2 | Start fishing | Inizia a pescare | Angeln starten | Commencer à pêcher | Empezar a pescar |
| F3 | Catch | Cattura | Fang | Prise | Captura |
| F4 | Catches | Catture | Fänge | Prises | Capturas |
| F5 | Before your first catch | Prima della prima cattura | Vor deinem ersten Fang | Avant ta première prise | Antes de tu primera captura |
| F6 | MuW is your fishing diary. It does not replace your official catch record or the rules of the lake: check those yourself. | MuW è il tuo diario di pesca. Non sostituisce il libretto né le regole del lago: quelle controllale tu. | MuW ist dein Angeltagebuch. Es ersetzt weder das amtliche Fangbuch noch die Regeln des Sees: Prüfe sie selbst. | MuW est ton carnet de pêche personnel. Il ne remplace ni le carnet de captures officiel ni les règles du lac : vérifie-les toi-même. | MuW es tu diario de pesca. No sustituye el registro oficial de capturas ni las normas del lago: compruébalas tú. |
| F7 | Your spots, catches and photos stay on this phone. If you delete the app or change phone without a backup, you lose them. | Posti, catture e foto restano su questo telefono. Se elimini l'app o cambi telefono senza una copia, li perdi. | Deine Plätze, Fänge und Fotos bleiben auf diesem Handy. Wenn du die App löschst oder das Handy ohne Backup wechselst, sind sie weg. | Tes coins, tes prises et tes photos restent sur ce téléphone. Si tu supprimes l'app ou changes de téléphone sans sauvegarde, tu les perds. | Tus sitios, capturas y fotos se quedan en este teléfono. Si eliminas la app o cambias de teléfono sin una copia, los pierdes. |
| F8 | Catch saved | Cattura segnata | Fang gespeichert | Prise enregistrée | Captura guardada |
| F9 | Fill it in now or at home | Completa adesso o a casa | Jetzt oder zu Hause ergänzen | Complète maintenant ou à la maison | Complétala ahora o en casa |
| F10 | Which fish is it? | Che pesce è? | Welcher Fisch ist es? | Quel poisson est-ce ? | ¿Qué pez es? |
| F11 | All fish | Tutti i pesci | Alle Fische | Tous les poissons | Todos los peces |
| F12 | Another fish | Altro pesce | Anderer Fisch | Autre poisson | Otro pez |
| F13 | Add a photo | Aggiungi una foto | Foto hinzufügen | Ajouter une photo | Añadir una foto |
| F14 | Fish length | Lunghezza | Länge | Longueur | Longitud |
| F15 | Bait | Esca | Köder | Appât | Cebo |
| F16 | Released or kept? | Rilasciato o tenuto? | Zurückgesetzt oder behalten? | Relâché ou gardé ? | ¿Devuelto o guardado? |
| F17 | Released | Rilasciato | Zurückgesetzt | Relâché | Devuelto |
| F18 | Kept | Tenuto | Behalten | Gardé | Guardado |
| F19 | My fishing spots | I miei posti | Meine Angelplätze | Mes coins de pêche | Mis sitios de pesca |
| F20 | What others see | Cosa vedono gli altri | Was andere sehen | Ce que voient les autres | Lo que ven los demás |
| F21 | Choose the photos. Look at the background: it can give the place away. | Scegli le foto. Guarda lo sfondo: può far riconoscere il posto. | Wähle die Fotos. Achte auf den Hintergrund: Er kann den Ort verraten. | Choisis les photos. Regarde l'arrière-plan : il peut révéler l'endroit. | Elige las fotos. Mira el fondo: puede delatar el lugar. |
| F22 | Name of the lake | Nome del lago | Name des Sees | Nom du lac | Nombre del lago |
| F23 | Only for you | Resta solo a te | Nur für dich | Seulement pour toi | Solo para ti |
| F24 | The exact spot and the map | Il punto esatto e la mappa | Der genaue Ort und die Karte | L'endroit exact et la carte | El punto exacto y el mapa |
| F25 | No position yet: the catch is saved without a spot. | Posizione non ancora trovata: la cattura è salvata senza il posto. | Noch keine Position: Der Fang ist ohne Ort gespeichert. | Pas encore de position : la prise est enregistrée sans l'endroit. | Aún no hay posición: la captura se ha guardado sin el sitio. |
| F26 | You already have 1000 catches: delete one to add this. | Hai già 1000 catture: eliminane una per aggiungere questa. | Du hast schon 1000 Fänge: Lösche einen, um diesen hinzuzufügen. | Tu as déjà 1000 prises : supprimes-en une pour ajouter celle-ci. | Ya tienes 1000 capturas: elimina una para añadir esta. |
| F27 | Delete this catch and its photos? | Eliminare questa cattura e le sue foto? | Diesen Fang und seine Fotos löschen? | Supprimer cette prise et ses photos ? | ¿Eliminar esta captura y sus fotos? |

Già nell'app, riusati: «Undo», «Done», «Delete», «Save», «Cancel»,
«Publish», «Got it», «Pause», «Pocket», «Time», «Weight», «Photos»,
«Only you see this». «Fish length» e non «Length»: nell'app «Length» è già
«Durata».

### I nomi dei pesci (approvati dall'utente il 2026-12-25)

| Specie | en | it | de | fr | es |
|---|---|---|---|---|---|
| Salmo trutta | Brown trout | Trota fario | Bachforelle | Truite fario | Trucha común |
| Oncorhynchus mykiss | Rainbow trout | Trota iridea | Regenbogenforelle | Truite arc-en-ciel | Trucha arcoíris |
| Salmo marmoratus | Marble trout | Trota marmorata | Marmorataforelle | Truite marbrée | Trucha marmorata |
| Salmo trutta, forma di lago | Lake brown trout | Trota lacustre | Seeforelle | Truite de lac | Trucha de lago |
| Salvelinus | Char | Salmerino | Saibling | Omble | Salvelino |
| Coregonus | Whitefish | Coregone | Felchen | Corégone | Corégono |
| Esox | Pike | Luccio | Hecht | Brochet | Lucio |
| Perca fluviatilis | Perch | Persico reale | Flussbarsch | Perche | Perca |
| Micropterus salmoides | Largemouth bass | Persico trota | Forellenbarsch | Black-bass | Black bass |
| Cyprinus carpio | Carp | Carpa | Karpfen | Carpe | Carpa |
| Tinca tinca | Tench | Tinca | Schleie | Tanche | Tenca |
| Squalius | Chub | Cavedano | Döbel | Chevesne | Cacho |
| Scardinius | Rudd | Scardola | Rotfeder | Rotengle | Gardí |
| Anguilla anguilla | Eel | Anguilla | Aal | Anguille | Anguila |
| Silurus glanis | Wels catfish | Siluro | Wels | Silure | Siluro |

Controllati sul web i dubbi: «Gardí» (lista del MITECO spagnolo), «Cacho»
(lista commerciale UE; il MITECO dice «Bagre», che in America Latina è il
pesce gatto), «Truite marbrée» (GBIF). Senza una fonte trovata:
«Marmorataforelle», «Trucha marmorata», «Salvelino», «Corégono».

## Cosa fare

- **A**: lo sport nei registri, spento; `fishing/catches.ts` (funzioni
  pure) e `fishing/catchStore.ts`; il bottone «Catch». Si
  controlla se servono contratto, API e migrazione; il numero
  della migrazione si chiede solo allora.
- **B**: la scheda del pesce con le foto; «I miei posti» sulla mappa e in
  una lista.
- **C**: «Cosa vedono gli altri» e il post nel Feed: foto scelte, pesce,
  nome del lago.
- **D**: foto nel simulatore al turno del Coordinatore → sì dell'utente →
  accensione.

## Parte A1 — le catture sul telefono (via del Coordinatore, 2026-12-25)

Spenta e senza schermate. Niente registro degli sport, testi, nativo o
server. Branch `feat/TASK-693-a1-catches`, da `main`; PR normale.

File: nuovi in `apps/mobile/src/fishing/` (`fish.ts`, `catches.ts`,
`catchStore.ts`, `fishingOn.ts`, coi test); esistente solo
`account/phoneOwners.ts`, una riga dopo l'ultima voce della lista.

- `fish.ts`: i 15 pesci come codici, nell'ordine della tabella. I nomi
  arrivano coi testi.
- `catches.ts`, funzioni pure. Una cattura ha id, istante, id del segno
  (null senza posizione) e, facoltativi: pesce, nome scritto a mano per «Altro
  pesce», lunghezza in metri, peso in kg, esca, rilasciato o tenuto, nome del
  lago. Le foto arrivano con la parte B.
- `catchStore.ts`: un file per account (`ownedKept`). Il punto sta solo nel
  segno di `watermarks/marksStore` (sport `fishing`), importato, non copiato.
  Al più 1000 catture, contate qui: anche quelle senza posizione.
- Segnare: se la cattura non si salva, il segno si toglie. Eliminare toglie
  anche il segno. Una cattura il cui segno non c'è più resta, senza posto.
- **Il punto è un dato privato**: niente rete e niente log in `fishing/`,
  provato da un test. Uscendo dall'account le catture restano nascoste;
  cancellandolo si eliminano catture **e** segni. La copia dei dati la fa il
  server, che non le riceve.

**Stato A1 (2026-12-25):** #2566 in `main`
(merge 70c82e70). In
`phoneOwners.ts` le righe sono due: anche `MARKS_FILE`, che mancava dopo
#2540 (sì del Coordinatore; TASK-687 A2 non la aggiunge più).

- Eliminare: prima il segno, poi la cattura. Se la seconda scrittura è
  rifiutata, la cattura resta senza posto e il risultato lo dice.
- Limite noto: se l'app si chiude tra le due scritture di «Segna», resta un
  segno senza cattura. Nessuna pulizia automatica: con il file delle catture
  rotto cancellerebbe posti veri. Da rivedere in B, con la mappa dei posti.
- Prossime: A2 e A3, qui sotto.

## Parte A2 — il bottone «Cattura» (via del Coordinatore, 2026-12-25)

Spento e montato da nessuna parte. Branch `feat/TASK-693-a2-catch-button`,
#2576 in `main`
(merge 22143bdc).

- `watermarks/MarkButton.tsx`: il bottone generico, anche per TASK-687 A2.
- `fishing/CatchButton.tsx` riceve la posizione da chi lo monta e non la
  chiede. Un secondo tocco entro 1 secondo è lo stesso; la riga con «Undo»
  resta 8 secondi; cambiare account chiude avviso, riga e «Undo».
- `fishing/FirstCatchSheet.tsx`: l'avviso finché la lista è vuota, senza un
  file che lo ricordi. Vale il posto del tocco, non di «Got it».
- Sette testi: F3, F5–F8, F25, F26. F9 aspetta la scheda (B). Se il telefono
  rifiuta si riusano due frasi già nell'app.

Icona: `assets/ui/sports/fish.png` (48, 96 e 144 px, bianca), il pesce del
bozzetto rifinito per MuW, griglia 24 e tratto 2 (chiesta dall'utente il
2026-12-25, approvata il 2026-12-26: «Sì, mi piace»; sorgente `out/TASK-693/icon/fish.svg`). In A3 è anche il segno
dello sport. Da rivedere con le foto: la vibrazione, quella leggera delle
scelte.

## Parte A3 — la pesca tra gli sport (non fatta)

Registri, icona, contratto, API se serve, `App.tsx`. Chi monta `CatchButton`
controlla `FISHING_ON`.

## Criteri di accettazione

- [ ] Un tocco su «Catch» salva la cattura alla posizione attuale.
- [ ] In modalità aereo si salva, si completa, si elimina e si rilegge.
- [ ] Chiusa e riaperta l'app, uscita, catture e foto ci sono ancora.
- [ ] La scheda si completa anche a uscita finita.
- [ ] I posti compaiono nelle uscite dopo, solo per lo stesso account.
- [ ] Nessuna coordinata di uscita o cattura in post, GPX, Strava, link dal
      vivo, mappa Live, replay; le foto escono senza EXIF.
- [ ] Il post dice il nome del lago; senza un nome non dice niente.
- [ ] Prima di pubblicare si vedono le foto scelte e cosa resta privato.
- [ ] Al massimo 3 foto per pesce e 1000 catture; al limite niente sparisce
      da solo.
- [ ] La frase sul libretto si vede prima della prima cattura.
- [ ] Con l'interruttore spento l'app è come prima.

## File toccati

Parte 0: `docs/tasks/TASK-693.md` e le voci in `STATUS.md`, `INDEX.md`,
`DECISIONS.md`. Per il codice, previsti e da ricontrollare
su `main` prima di partire; la lista definitiva va al Coordinatore.

```
apps/mobile/src/fishing/                     (nuova, coi suoi test)
apps/mobile/src/sports/fishing.ts            (nuovo)
packages/shared-types/src/sports/fishing.ts  (nuovo)
apps/mobile/assets/ui/sports/                (icona nuova)
```

Condivisi, una riga o poco più ciascuno:

```
packages/shared-types/src/sports/index.ts
packages/shared-types/fixtures/{run-activities,reads}.json
apps/mobile/src/sports/index.ts
apps/mobile/src/settings/sport.ts            (e la famiglia dello sport)
apps/mobile/src/sportmode/sportMode.ts
apps/mobile/src/sportSigns/sportIcons.ts
apps/mobile/src/social/PublicParts.tsx
apps/mobile/src/account/phoneOwners.ts
apps/mobile/src/i18n/{de,es,fr,it}.ts
```

Da verificare all'inizio della parte A: `services/api/shaperoute_api/`
(`sports/`, `activities.py`, `reads.py`) e una migrazione. La traccia non va
al server (Q1), ma uno sport nel contratto oggi esiste anche nell'API: si
cerca la via più piccola.

## Fuori scope

- **Idee per dopo**, proposte in chat e non ancora scelte, in ordine:
  record per specie e per lago; meteo e ora di ogni cattura; i miei laghi;
  promemoria di licenza e permesso; gara tra amici in un gruppo.
- **Caccia**: task a parte, non ancora approvato e senza numero. Proposto
  un diario privato, senza foto di animali abbattuti nel Feed e senza
  posizione in diretta. Da controllare prima le regole di Google Play.
- Regolamenti di pesca, vendita di permessi, posti di altri pescatori.

## Esito

Non si accende in MuW, deciso il 2026-12-27. Nessun lavoro a metà.

- **In `main`, spento**: `apps/mobile/src/fishing/` (catture, limite, bottone
  «Cattura», avviso), `watermarks/MarkButton.tsx`, l'icona
  `assets/ui/sports/fish*.png`, sette testi in quattro lingue.
  `FISHING_ON` è `false`, e nessuna schermata usa `fishing/`.
- `MARKS_FILE` e `CATCHES_FILE` in `account/phoneOwners.ts` restano: il primo
  serve anche a TASK-687, che riusa pure `MarkButton`.
- **Non fatto**: sport nei registri, contratto e API (A3), scheda del pesce e
  «I miei posti» (B), post nel Feed (C), foto e accensione (D). Bozzetto e
  testi approvati restano qui.
- Mai provato su un telefono.
