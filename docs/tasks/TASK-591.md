# TASK-591 — Permessi iOS: testi tradotti e con lo scopo di oggi

**Stato**: In corso — codice in `main` (#2191, f7db3e1b, 2026-12-08); resta la prossima build nativa coi due controlli sull'`.ipa`
**Fase**: 5 · **Branch**: `docs/TASK-591-part-0` (parte 0); parte A `fix/TASK-591-a-permission-texts`
**Esce con**: la prossima build nativa (Info.plist), che decide il Coordinatore

## Obiettivo

Ogni avviso di permesso che iOS mostra per l'app MuW è nella lingua del
telefono (en, it, de, es, fr) e dice a cosa serve davvero oggi. Un test
impedisce che un permesso nuovo resti solo in inglese.

## Origine

- Lettura serale del 2026-12-05 (finita il 2026-12-07), gruppo T2:
  `out/scan-2026-12-05-sera/PROPOSTE.md` e `lettura/traduzioni.md` §4
  (non in git). L'utente: «Sì, tutti e 7» (2026-12-07); numero dal
  Coordinatore (fork 5). Francese col «tu» (scelta 2 dell'utente,
  2026-12-07, TASK-590).
- I testi dei permessi sono testi visibili: **li approva l'utente**.

## Ricontrollo su `origin/main` 1651c8f9 (2026-12-08)

Dove nascono le voci dell'Info.plist dell'iPhone:

| Chiave | Da dove | en | it/de/es/fr | Stato |
|---|---|---|---|---|
| `NSLocationWhenInUseUsageDescription` | `app.json` expo-location | sì | sì | ok |
| `NSMicrophoneUsageDescription` | `app.json` expo-audio | sì | sì | ok |
| `NSHealthUpdateUsageDescription` | `app.json` `ios.infoPlist` | sì | sì | ok |
| `NSHealthShareUsageDescription` | `app.json` `ios.infoPlist` | sì | sì | ok |
| `NSCameraUsageDescription` | `app.json:98` expo-image-picker | sì, superato | **manca** | da fare |
| `NSPhotoLibraryUsageDescription` | `app.json:97` expo-image-picker | sì, superato | **manca** | da fare |
| `NSContactsUsageDescription` | `app.json:119` expo-contacts | sì | **manca** | da fare |
| `NSLocationAlwaysAndWhenInUseUsageDescription` | testo **predefinito** del plugin expo-location | «Allow $(PRODUCT_NAME) to access your location» | manca | da fare (trovato ora) |
| `NSLocationAlwaysUsageDescription` | come sopra | come sopra | manca | da fare (trovato ora) |
| `NSMotionUsageDescription` | testo **predefinito** del plugin expo-location | «Allow $(PRODUCT_NAME) to detect your current motion activity» | manca | da fare (trovato ora) |
| `NSUserTrackingUsageDescription` | — (AdMob senza l'opzione) | — | — | assente: va scritto solo quando arrivano gli annunci |

Note:

- **I tre testi predefiniti di expo-location** finiscono nell'Info.plist
  sempre: `createPermissionsPlugin` di `@expo/config-plugins` scrive ogni
  chiave che non riceve un testo (né `false`). L'app non chiede mai
  «Sempre» né il movimento (nessun `requestBackgroundPermissionsAsync`,
  nessun `Pedometer`), quindi gli avvisi non compaiono; ma il codice
  nativo di expo-location usa CoreMotion e `requestAlwaysAuthorization`,
  per cui toglierle (`false`) rischia l'avviso ITMS-90683 al caricamento.
  **Deciso dall'agente su delega dell'utente**: si tengono, con testi
  veri e tradotti. Da verificare sull'Info.plist della build (passo del
  Coordinatore), come già chiedeva la lettura.
- **Fotocamera** (`launchCameraAsync`): immagine da trasformare in percorso
  (`route/pickImage.ts`), foto di una corsa per il post
  (`social/pickDrawingPhoto.ts`), foto del profilo (`profile/pickPhoto.ts`),
  la propria immagine da condividere (`share/myImage.ts`).
- **Foto** (`launchImageLibraryAsync`): le stesse, più le foto dei post
  (`social/composer/pickPhotos.ts`), del cibo e delle ricette
  (`nutrition/photo/`, `nutrition/userRecipes/`), dell'attrezzatura
  (`gear/GearEditor.tsx`), dei gruppi (`groups/`) e foto **o video** nei
  messaggi (`messages/pickMessageMedia.ts`). Il selettore di sistema non
  chiede il permesso, quindi questo avviso si vede di rado; il testo
  però è quello che legge la revisione Apple (5.1.1).
- **Orologio** (`targets/watch/*.lproj/InfoPlist.strings`, da
  `src/watch/watchTexts.ts`): salute e posizione in 5 lingue, ok; l'unico
  difetto è il «vous» del francese nella posizione, che corregge
  **TASK-590 B2**. Qui non si tocca.
- Wear OS e Android: nessun testo di permesso da tradurre qui.

## Testi approvati (l'utente: «Sì, approvati», 2026-12-08)

Stile dei testi già approvati: soggetto «MuW», scopo concreto, niente
promesse in più. Francese col «tu».

**1. Fotocamera** (`NSCameraUsageDescription`, sostituisce «MuW uses the
photo you take to trace the outline your route will draw.»)

- en: MuW uses the camera only when you choose to take a photo: to turn a picture into a route, for your profile photo, or for a photo of your activity to post or share.
- it: MuW usa la fotocamera solo quando scegli di scattare una foto: per trasformare un'immagine in un percorso, per la foto del profilo o per la foto di un'attività da pubblicare o condividere.
- de: MuW nutzt die Kamera nur, wenn du ein Foto aufnehmen möchtest: um ein Bild in eine Route zu verwandeln, für dein Profilbild oder für ein Foto deiner Aktivität zum Posten oder Teilen.
- es: MuW usa la cámara solo cuando eliges hacer una foto: para convertir una imagen en una ruta, para tu foto de perfil o para una foto de tu actividad que quieras publicar o compartir.
- fr: MuW utilise l'appareil photo seulement quand tu choisis de prendre une photo : pour transformer une image en parcours, pour ta photo de profil ou pour une photo de ton activité à publier ou à partager.

**2. Foto** (`NSPhotoLibraryUsageDescription`, sostituisce «MuW uses the
picture you choose to trace the outline your route will draw.»)

- en: MuW uses only the photos and videos you choose: a picture to turn into a route, your profile photo, photos for posts, meals, recipes, gear and groups, and photos or videos to send in messages.
- it: MuW usa solo le foto e i video che scegli: un'immagine da trasformare in percorso, la foto del profilo, le foto di post, pasti, ricette, attrezzatura e gruppi, e le foto o i video da mandare nei messaggi.
- de: MuW nutzt nur die Fotos und Videos, die du auswählst: ein Bild, das zur Route wird, dein Profilbild, Fotos für Beiträge, Mahlzeiten, Rezepte, Ausrüstung und Gruppen sowie Fotos oder Videos für Nachrichten.
- es: MuW usa solo las fotos y los vídeos que eliges: una imagen para convertirla en ruta, tu foto de perfil, fotos de publicaciones, comidas, recetas, equipo y grupos, y fotos o vídeos para enviar en mensajes.
- fr: MuW utilise seulement les photos et vidéos que tu choisis : une image à transformer en parcours, ta photo de profil, des photos pour tes publications, repas, recettes, équipement et groupes, et des photos ou vidéos à envoyer dans tes messages.

**3. Contatti** (`NSContactsUsageDescription`: l'inglese resta com'è,
solo tradotto; il nome del pulsante è quello già in `i18n/*.ts`)

- en (invariato): MuW reads only the phone numbers of your contacts, when you tap «Find friends in your contacts», to find friends who are on MuW. The numbers leave the phone coded and the server keeps none.
- it: MuW legge solo i numeri di telefono dei tuoi contatti, quando tocchi «Trova amici nella rubrica», per trovare gli amici che sono su MuW. I numeri escono dal telefono in codice e il server non ne tiene nessuno.
- de: MuW liest nur die Telefonnummern deiner Kontakte, wenn du auf «Freunde in deinen Kontakten finden» tippst, um Freunde zu finden, die bei MuW sind. Die Nummern verlassen das Handy verschlüsselt, und der Server behält keine.
- es: MuW lee solo los números de teléfono de tus contactos, cuando tocas «Buscar amigos en tus contactos», para encontrar a los amigos que están en MuW. Los números salen del teléfono cifrados y el servidor no conserva ninguno.
- fr: MuW lit seulement les numéros de téléphone de tes contacts, quand tu touches « Trouver des amis dans tes contacts », pour trouver les amis qui sont sur MuW. Les numéros quittent le téléphone codés et le serveur n'en garde aucun.

**4. Posizione «Sempre»** (`NSLocationAlwaysAndWhenInUseUsageDescription`
e `NSLocationAlwaysUsageDescription`): **lo stesso testo, già approvato,
di «Mentre usi l'app»** in ogni lingua (`locales/*.json`), perché l'app
la usa solo durante un'attività. Nessun testo nuovo.

**5. Movimento** (`NSMotionUsageDescription`, oggi il predefinito inglese;
l'avviso non compare mai)

- en: MuW does not read your motion and fitness data: it records your activities with your location.
- it: MuW non legge i tuoi dati di movimento e fitness: registra le tue attività con la posizione.
- de: MuW liest deine Bewegungs- und Fitnessdaten nicht: MuW zeichnet deine Aktivitäten mit deinem Standort auf.
- es: MuW no lee tus datos de movimiento y actividad física: registra tus actividades con tu ubicación.
- fr: MuW ne lit pas tes données de mouvement et de forme : MuW enregistre tes activités avec ta position.

## Parte A — codice (via del Coordinatore 2026-12-08) — PR #2191

**Scelta B, decisa dal Coordinatore su delega dell'utente (2026-12-08)**:
`app.json` **non si tocca** (diff zero anche su `app.config.ts`,
`fingerprint.config.js`, `package*.json`). La prima versione (1a0e4a60)
cambiava le opzioni dei plugin in `app.json`: la sorgente `expoConfig` è
comune alle due impronte, quindi si spostava anche l'impronta **Android**.
Ora i testi approvati, inglese compreso, stanno solo in
`locales/{en,it,de,es,fr}.json`, che @expo/fingerprint non conta: attese
invariate le due impronte (iOS 8abaeb92…, Android 3e94d1b9…), le misura il
Coordinatore sulla copia pulita.

1. `locales/{en,it,de,es,fr}.json`: `NSCameraUsageDescription`,
   `NSPhotoLibraryUsageDescription`, `NSContactsUsageDescription`,
   `NSLocationAlwaysAndWhenInUseUsageDescription`,
   `NSLocationAlwaysUsageDescription`, `NSMotionUsageDescription`.
2. `src/i18n/permissionLocales.test.ts` (di TASK-590 A, esteso): niente
   lista d'attesa; conta anche le chiavi che un plugin scrive col suo testo
   predefinito inglese (le 4 di expo-location, foto/fotocamera di
   expo-image-picker, microfono, contatti; `false` la toglie) e vuole ognuna
   in ogni `locales/*.json`.
3. Nessuna dipendenza nuova. In locale: quel test e i due d'impronta
   (16/16); il resto in CI.

**Limite noto**: il testo **base** dell'Info.plist resta quello di
`app.json` (fotocamera/foto vecchi) o il predefinito del plugin
(«Allow $(PRODUCT_NAME)…» per Sempre/Movimento). Non si vede mai, perché
ogni lingua, inglese compreso e il ripiego sull'inglese, ha il suo
`InfoPlist.strings`. Da verificare nell'`.ipa` alla prossima build:
10 chiavi × 5 lingue.

**Quando si unisce**: se le due impronte risultano uguali, la PR non
aspetta il taglio: esce da bozza, «#2191 pronta <sha>», entra in `main` ed
esce con la prossima build nativa (gli `InfoPlist.strings` sono nativi, gli
OTA non li portano). Se un'impronta si muove, resta bozza fino al taglio.
Incroci su `locales/*.json`: 590 B2 e forse 586 C; chi entra secondo fa
merge di `main`.

## File toccati

A: `apps/mobile/locales/{en,it,de,es,fr}.json`,
`apps/mobile/src/i18n/permissionLocales.test.ts`.
Parte 0: `docs/tasks/TASK-591.md`.

## Criteri di accettazione

- [x] Testi approvati dall'utente (1, 2, 3, 5; il 4 riusa un testo già approvato) — «Sì, approvati», 2026-12-08.
- [ ] Le 10 chiavi hanno un testo in tutte e 5 le lingue (`InfoPlist.strings`); nessun «Allow $(PRODUCT_NAME)» visibile.
- [x] `permissionLocales.test.ts` senza lista d'attesa, con le chiavi predefinite dei plugin; CI verde.
- [x] Impronte iOS e Android invariate (misura del Coordinatore).
- [ ] PR in `main`; Info.plist e `InfoPlist.strings` dell'`.ipa` controllati dopo la build.

## Misura delle impronte (Coordinatore, 2026-12-08)

Copia pulita a `9bdedd2e`: iOS `8abaeb9226a59757fdd01d3d72c67fb8b96fc617`,
Android `3e94d1b9bcea64205facd5c65f7210b80a4a00e4`, **uguali a quelle
della 1.2.2**. La PR non sposta il runtime: esce da bozza, entra in `main`
a CI verde ed esce con la prossima build nativa (gli OTA non portano gli
`InfoPlist.strings`).

**Cosa guardare nell'`.ipa` della prossima build** (`Payload/MuW.app`):
- `{en,it,de,es,fr}.lproj/InfoPlist.strings`: ognuno con le 10 chiavi
  (`NSLocationWhenInUse…`, `NSLocationAlwaysAndWhenInUse…`,
  `NSLocationAlways…`, `NSMotion…`, `NSMicrophone…`, `NSHealthUpdate…`,
  `NSHealthShare…`, `NSCamera…`, `NSPhotoLibrary…`, `NSContacts…`), coi
  testi di `locales/*.json`;
- `Info.plist`: le stesse 10 chiavi presenti (il testo base può essere
  quello vecchio o il predefinito: limite noto);
- sul telefono in italiano: l'avviso della fotocamera (per esempio «Foto
  del profilo» → scatta) mostra il testo italiano nuovo.

## Risposte del Coordinatore (2026-12-08)

1. Via ad A dopo il sì dell'utente; prima in bozza, poi scelta B (sopra).
2. Niente ADR: basta la nota «deciso dall'agente su delega dell'utente» qui.

## Esito

- 2026-12-08: #2191 in `main` (f7db3e1b), unita dal Coordinatore a CI
  verde; impronte iOS e Android invariate. Testi in `locales/*.json`,
  `app.json` intatto.
- Resta (lista del taglio del Coordinatore): la prossima build nativa, poi
  i due controlli sopra («Cosa guardare nell'`.ipa`»: 10 chiavi × 5
  `InfoPlist.strings`, avviso della fotocamera in italiano). Fatti quelli,
  il task passa a `Done` con la riga in `archive/COMPLETATI.md`.
