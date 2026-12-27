import type { Table } from "./translate";

/**
 * The app's texts in Italian, by their English text (ADR-0172), in the
 * order of the files that show them. To confirm with someone who speaks it
 * (docs/UI.md).
 */
export const IT: Table = {
  // src/about/AboutPage.tsx
  "Draft — not final yet.": "Bozza — non ancora definitiva.",
  "Last updated: {date}": "Ultimo aggiornamento: {date}",

  // src/account/fields.ts
  "You must be at least 16 to sign up.": "Per iscriverti devi avere almeno 16 anni.",
  "Enter the email of your account.": "Scrivi l'email del tuo account.",
  "Enter your password.": "Scrivi la password.",
  "A username is 3 to 20 letters, digits, _ or . (no spaces).":
    "Un nome utente ha da 3 a 20 fra lettere, cifre, _ o . (niente spazi).",
  "Enter an email address, like name@example.com.":
    "Scrivi un indirizzo email, come nome@example.com.",
  "A password is at least {min} characters.":
    "La password deve avere almeno {min} caratteri.",
  "A password is at most {max} characters.":
    "La password può avere al massimo {max} caratteri.",

  // src/account/messages.ts (TASK-256: words for whoever uses the phone)
  "The app cannot reach the service. Update the app.":
    "L'app non riesce a raggiungere il servizio. Aggiorna l'app.",
  "Your session has ended. Log in again.": "La sessione è scaduta. Accedi di nuovo.",
  "Something went wrong on our side. Try again in a moment.":
    "Qualcosa è andato storto da parte nostra. Riprova fra un momento.",
  "No connection. Check the network and try again.":
    "Nessuna connessione. Controlla la rete e riprova.",
  "This email already has an account. Log in instead.":
    "Questa email ha già un account. Accedi.",
  "This username is taken. Try another one.":
    "Questo nome utente è già preso. Provane un altro.",
  "Wrong email or password.": "Email o password sbagliate.",
  "Accounts are not available right now. Try again later.":
    "Gli account non sono disponibili adesso. Riprova più tardi.",
  "This version of the app is no longer allowed in. Update the app.":
    "Questa versione dell'app non può più entrare. Aggiorna l'app.",
  "Too many tries. Wait a minute and try again.":
    "Troppi tentativi. Aspetta un minuto e riprova.",
  "Too many tries. Wait {minutes} minutes and try again.":
    "Troppi tentativi. Aspetta {minutes} minuti e riprova.",

  // src/activities/ActivitiesList.tsx
  "{count} run is on this phone, waiting for a connection.":
    "{count} corsa è su questo telefono, in attesa di connessione.",
  "{count} runs are on this phone, waiting for a connection.":
    "{count} corse sono su questo telefono, in attesa di connessione.",
  "Loading…": "Caricamento…",
  "Show more": "Mostra altro",
  "Loading your activities…": "Carico le tue attività…",
  "Your activities could not load.": "Non è stato possibile caricare le tue attività.",
  "Try again": "Riprova",
  "No activities yet. Save a run when you finish it, and it is kept here.":
    "Ancora nessuna attività. Salva una corsa quando la finisci e la ritrovi qui.",
  "No activities yet": "Ancora nessuna attività",
  "When you finish an activity and save it, you find it here.":
    "Quando finisci un'attività e la salvi, la ritrovi qui.",
  "{when}, {where}, {facts}, public, open on the map":
    "{when}, {where}, {facts}, pubblica, apri sulla mappa",
  "{when}, {where}, {facts}, open on the map":
    "{when}, {where}, {facts}, apri sulla mappa",
  "Opening…": "Apertura…",
  Public: "Pubblica",
  "Delete this run? It cannot be undone.":
    "Eliminare questa corsa? Non si può annullare.",
  // «Keep it» answers two questions (a run, Strava): a word that fits both.
  "Keep it": "Annulla",
  "Delete run": "Elimina corsa",
  Delete: "Elimina",
  // A run the API will not take (TASK-257).
  "The server could not take this run: {message}":
    "Il server non ha potuto accettare questa corsa: {message}",
  "Discard this run? It will not be saved.":
    "Scartare questa corsa? Non verrà salvata.",
  "Discard run": "Scarta corsa",
  "Send the run of {when} again": "Rimanda la corsa di {when}",
  "Discard the run of {when}": "Scarta la corsa di {when}",
  Discard: "Scarta",

  // src/activities/ActivityCard.tsx
  "Yellow: the route. White: what you ran.":
    "Giallo: il percorso. Bianco: quello che hai corso.",
  "White: what you ran.": "Bianco: quello che hai corso.",
  "Back to the list": "Torna all'elenco",
  "Edit post": "Modifica post",

  // src/activities/ActivityPost.tsx (TASK-546)
  "Post to Feed": "Pubblica nel Feed",

  // src/share/SharePost.tsx («Post to Feed» in the editor, TASK-546 part B)
  "Added to your post.": "Aggiunta al tuo post.",
  "Your post has {count} photos already. Remove one first.":
    "Il tuo post ha già {count} foto. Prima togline una.",
  "Could not add it to your post. Try again.":
    "Non è stato possibile aggiungerla al tuo post. Riprova.",

  // src/activities/activitiesDoor.ts
  "Sign up or log in to keep your runs and share them as drawings.":
    "Iscriviti o accedi per tenere le tue corse e condividerle come disegni.",
  "This run is no longer in your activities.":
    "Questa corsa non è più fra le tue attività.",

  // src/activities/activityText.ts
  Sun: "Dom",
  Mon: "Lun",
  Tue: "Mar",
  Wed: "Mer",
  Thu: "Gio",
  Fri: "Ven",
  Sat: "Sab",
  Jan: "gen",
  Feb: "feb",
  Mar: "mar",
  Apr: "apr",
  May: "mag",
  Jun: "giu",
  Jul: "lug",
  Aug: "ago",
  Sep: "set",
  Oct: "ott",
  Nov: "nov",
  Dec: "dic",
  "{weekday} {day} {month} {year}": "{weekday} {day} {month} {year}",
  Run: "Corsa",

  // src/activities/RunEnd.tsx
  "The phone holds {count} runs not sent yet. Discard one in My activities first.":
    "Sul telefono ci sono già {count} corse non ancora inviate. Prima scartane una in Le mie attività.",
  "The phone holds {count} runs not sent yet. They go when there is a connection; then save this one.":
    "Sul telefono ci sono già {count} corse non ancora inviate. Partono quando c'è connessione; poi salva questa.",

  // src/api/comments.ts
  "A comment needs some words.": "Un commento ha bisogno di qualche parola.",
  "A comment is at most {max} characters.":
    "Un commento può avere al massimo {max} caratteri.",
  "Too many comments in a minute. Wait a moment and try again.":
    "Troppi commenti in un minuto. Aspetta un momento e riprova.",
  "The comments of this drawing are not available.":
    "I commenti di questo disegno non sono disponibili.",

  // src/api/reactions.ts
  "At least 2 characters": "Almeno 2 caratteri",
  "Your reaction wasn't saved. Check the connection.":
    "La tua reazione non è stata salvata. Controlla la connessione.",

  // src/api/strava.ts
  "No connection. Try again when you are online.":
    "Nessuna connessione. Riprova quando sei online.",
  "Strava is taking no more runs for now. Try again later.":
    "Per ora Strava non accetta altre corse. Riprova più tardi.",
  "Strava could not read this run.": "Strava non è riuscito a leggere questa corsa.",
  "Strava is not connected. Connect it and try again.":
    "Strava non è collegato. Collegalo e riprova.",
  "Strava is not available on this API.": "Strava non è disponibile su questa API.",
  "Strava did not answer. Try again in a while.":
    "Strava non ha risposto. Riprova fra un po'.",

  // src/engine/OfflineMapsSetting.tsx
  "Offline maps: {size}": "Mappe offline: {size}",
  "Maps download on Wi-Fi and mobile data.":
    "Le mappe si scaricano con il Wi-Fi e con i dati mobili.",
  "Add a place": "Aggiungi un posto",
  "Preparing the map…": "Preparo la mappa…",
  "Trying again later": "Riprovo più tardi",
  "Up to {count} places.": "Fino a {count} posti.",
  "Places you add stay on the phone, so shapes there are drawn faster, even without signal.":
    "I posti che aggiungi restano sul telefono: lì le forme si disegnano più in fretta, anche senza segnale.",
  // TASK-565 part F2: offline maps need an account for a new map
  "Sign in to get this map": "Accedi per avere questa mappa",
  "To ask for a new map, sign in. Maps already ready download anyway.":
    "Per chiedere una mappa nuova, accedi. Quelle già pronte si scaricano comunque.",

  // src/engine/ZoneNotice.tsx
  "Downloading the maps of your area ({size}) so routes work without signal.":
    "Sto scaricando le mappe della tua zona ({size}) perché i percorsi funzionino anche senza segnale.",

  // src/engine/sizeText.ts
  "{size} MB": "{size} MB",
  "{size} GB": "{size} GB",

  // src/favorites/FavoriteHeart.tsx
  "Remove from favorites": "Togli dai preferiti",
  "Add to favorites": "Aggiungi ai preferiti",

  // src/favorites/FavoritesList.tsx
  "Kept {day} {month} {year}": "Salvato il {day} {month} {year}",
  "{title}, open on the map": "{title}, apri sulla mappa",
  "Remove {title} from favorites": "Togli {title} dai preferiti",
  "Loading your favorites…": "Carico i tuoi preferiti…",
  "Your favorites could not load.": "Non è stato possibile caricare i tuoi preferiti.",
  "No favorites yet": "Ancora nessun preferito",
  "Tap {heart} on a route on the map to keep it here.":
    "Tocca {heart} su un percorso sulla mappa per tenerlo qui.",

  // src/favorites/favoriteRoute.ts
  Route: "Percorso",

  // src/favorites/favoritesDoor.ts
  "Sign up or log in to keep your favorite routes.":
    "Iscriviti o accedi per tenere i tuoi percorsi preferiti.",

  // src/feed/FeedAd.tsx
  Sponsored: "Sponsorizzato",

  // src/feed/FeedPost.tsx
  "OpenFreeMap © OpenMapTiles\nData from OpenStreetMap":
    "OpenFreeMap © OpenMapTiles\nDati da OpenStreetMap",
  "{user} in {city}: {title}. {facts}.": "{user} a {city}: {title}. {facts}.",
  "Opens the route on the map": "Apre il percorso sulla mappa",

  // src/health/HealthRunEnd.tsx (TASK-321: Apple Health and Health Connect)
  "Save to Apple Health": "Salva in Apple Salute",
  "Save to Health Connect": "Salva in Health Connect",
  "Your activities also go to the Fitness app, with the route.":
    "Le tue attività vanno anche nell'app Fitness, con il percorso.",
  "Your activities also go to Health Connect, with the route.":
    "Le tue attività vanno anche in Health Connect, con il percorso.",
  "Also to Apple Health, with Save.": "Con Salva va anche in Apple Salute.",
  "Also to Health Connect, with Save.": "Con Salva va anche in Health Connect.",
  "MuW can't write to Apple Health. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW non può scrivere in Apple Salute. Consentilo nell'app Salute: il tuo profilo › App › MuW.",
  "MuW can't write to Health Connect. Allow it in Health Connect › App permissions › MuW.":
    "MuW non può scrivere in Health Connect. Consentilo in Health Connect › Autorizzazioni app › MuW.",

  // src/i18n/shapeNames.ts
  Circle: "Cerchio",
  Heart: "Cuore",
  Star: "Stella",
  Horse: "Cavallo",
  Moon: "Luna",
  Cat: "Gatto",
  Fish: "Pesce",
  Butterfly: "Farfalla",
  Snail: "Lumaca",
  "Dog head": "Testa di cane",
  "Rabbit head": "Testa di coniglio",
  Pumpkin: "Zucca",
  "Christmas tree": "Albero di Natale",
  Smiley: "Faccina",
  Ghost: "Fantasmino",
  Donut: "Ciambella",
  "The sun": "Sole",
  Airplane: "Aereo",
  Anchor: "Ancora",
  "Bear head": "Testa d'orso",
  Bicycle: "Bicicletta",
  Cherries: "Ciliegie",
  "Espresso cup": "Tazzina di caffè",
  "Four-leaf clover": "Quadrifoglio",
  "Leaning Tower": "Torre di Pisa",
  "Music note": "Nota musicale",
  Pear: "Pera",
  Sailboat: "Barca a vela",
  Swan: "Cigno",
  Windmill: "Mulino a vento",
  "Wine glass": "Calice",
  // TASK-516 (ADR-0411)
  Football: "Pallone",
  Bell: "Campana",
  "Candy cane": "Bastoncino di zucchero",
  Colosseum: "Colosseo",
  Croissant: "Cornetto",
  Dolphin: "Delfino",
  Dome: "Cupola",
  "Easter egg": "Uovo di Pasqua",
  Flower: "Fiore",
  "Fox head": "Testa di volpe",
  Gift: "Regalo",
  Infinity: "Infinito",
  "Light bulb": "Lampadina",
  Medal: "Medaglia",
  Mountain: "Montagna",
  Owl: "Gufo",
  Padlock: "Lucchetto",
  "Peace sign": "Simbolo della pace",
  Penguin: "Pinguino",
  "Pizza slice": "Fetta di pizza",
  "Tennis racket": "Racchetta",
  Reindeer: "Renna",
  "Santa hat": "Cappello di Babbo Natale",
  Scooter: "Scooter",
  Snowflake: "Fiocco di neve",
  Snowman: "Pupazzo di neve",
  "Christmas stocking": "Calza di Natale",
  Strawberry: "Fragola",
  "Triumphal arch": "Arco di trionfo",
  Turtle: "Tartaruga",
  Umbrella: "Ombrello",

  // src/explore/NearbyTowns.tsx
  "NEARBY TOWNS": "PAESI VICINI",
  "{town}, {km} km away": "{town}, a {km} km",
  "{mi} mi away": "a {mi} mi",
  "{town}, {mi} mi away": "{town}, a {mi} mi",

  // src/explore/CityWords.tsx
  WORDS: "PAROLE",

  // src/intro/AppBoundary.tsx
  "Something went wrong.": "Qualcosa è andato storto.",

  // src/map/MapView.tsx
  "The map could not be loaded. Check the network.":
    "La mappa non si è caricata. Controlla la rete.",
  Retry: "Riprova",

  // src/map/NorthArrow.tsx
  "North arrow": "Freccia del nord",
  "Turns the map north up": "Mette il nord in alto",
  "Turns the map like the drawing": "Gira la mappa come il disegno",
  "Turns the map where you face": "Gira la mappa dove sei rivolto",

  // src/map/MapKindButton.tsx
  "Map type": "Tipo di mappa",
  Standard: "Normale",
  Satellite: "Satellite",
  "3D": "3D",

  // src/paddle/PaddleExplore.tsx
  Next: "A seguire",
  "Drawing…": "Disegno in corso…",
  "Your start": "La tua partenza",
  "On the water": "Sull'acqua",
  "Shapes to paddle, within 1 km of the shore":
    "Forme da pagaiare, entro 1 km dalla riva",
  // The swim's (TASK-323 C4).
  "Shapes to swim, within 150 m of the shore":
    "Forme da nuotare, entro 150 m dalla riva",
  "LAKES AND SEA": "LAGHI E MARE",
  "Near me": "Vicino a me",
  "Choose a lake or a beach: eight shapes on its water, from the shore.":
    "Scegli un lago o una spiaggia: otto forme sulla sua acqua, partendo dalla riva.",
  "Choose a start in Draw first: the shapes start from the shore nearest to it.":
    "Prima scegli una partenza in Draw: le forme partono dalla riva più vicina.",
  "Near your start": "Vicino alla tua partenza",
  "{km} km away": "a {km} km",
  "Type a lake or a beach": "Scrivi un lago o una spiaggia",
  "No lake or beach matches “{typed}”.":
    "Nessun lago o spiaggia corrisponde a «{typed}».",
  "{shape}, {km} km, on the water": "{shape}, {km} km, sull'acqua",
  "{shape}, {mi} mi, on the water": "{shape}, {mi} mi, sull'acqua",
  "Not drawn": "Non disegnato",

  // src/paddle/placeSpots.ts
  "Lake, beach, city or street": "Lago, spiaggia, città o via",

  // src/paddle/PaddleNotice.tsx
  "Before you paddle": "Prima di andare in acqua",
  "Wear a life jacket.": "Indossa il giubbotto salvagente.",
  "Check the weather and the wind before you go out.":
    "Controlla il meteo e il vento prima di uscire.",
  "Follow the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Rispetta le regole del posto: zone di balneazione, corridoi di lancio, porti. MuW non le conosce.",
  "The route stays within 1 km of the shore. That does not make it safe or allowed.":
    "Il percorso resta entro 1 km dalla riva. Questo non lo rende sicuro né permesso.",
  "I understand": "Ho capito",
  "Not now": "Non ora",

  // src/swim/SwimNotice.tsx, src/swim/SwimRouteNote.tsx (TASK-323 C: the swim's
  // notice and the line under every swim, approved by the user in English)
  "Before you swim": "Prima di nuotare",
  "Never swim alone. Tow a bright swim buoy and wear a bright cap.":
    "Non nuotare mai da solo. Porta con te una boa di sicurezza ben visibile e indossa una cuffia colorata.",
  "Check the water, the weather, the flags and the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Controlla l'acqua, il meteo, le bandiere e le regole del posto: zone di balneazione, corridoi di lancio, porti. MuW non le conosce.",
  "The route stays between 20 and 150 m from the shore. That does not make it safe or allowed.":
    "Il percorso resta fra 20 e 150 m dalla riva. Questo non lo rende sicuro né permesso.",
  "If you feel tired or cold, head for the shore at once.":
    "Se ti senti stanco o hai freddo, torna subito verso riva.",
  "Within 150 m of the shore. Never swim alone.":
    "Entro 150 m dalla riva. Non nuotare mai da solo.",

  // src/swim/SwimTurns.tsx, src/swim/turns.ts (TASK-323 C: the turns of a
  // swim before «Start», the place's name as OpenStreetMap writes it)
  TURNS: "CURVE",
  "Turn left": "Gira a sinistra",
  "Turn right": "Gira a destra",
  "Turn left · {place}": "Gira a sinistra · {place}",
  "Turn right · {place}": "Gira a destra · {place}",
  "{distance} from the start": "A {distance} dalla partenza",
  "The same turns every lap, {laps} laps, then back to the shore.":
    "Le stesse curve a ogni giro, {laps} giri, poi di nuovo a riva.",

  // src/swim/SwimResult.tsx, src/route/RoutePanel.tsx, src/settings/sport.ts
  // (TASK-323 C2: the laps of a swim, its size, the way out with the track)
  "Swim without a route": "Nuota senza percorso",
  "{count} lap of {distance}": "{count} giro da {distance}",
  "{count} laps of {distance}": "{count} giri da {distance}",
  "Bigger shape": "Forma più grande",
  "Smaller shape": "Forma più piccola",
  "{drawn} km of drawing + {between} km swimming between the parts":
    "{drawn} km di disegno + {between} km a nuoto fra una parte e l'altra",
  "{drawn} mi of drawing + {between} mi swimming between the parts":
    "{drawn} mi di disegno + {between} mi a nuoto fra una parte e l'altra",

  // src/paddle/MoveShape.tsx, src/route/RoutePanel.tsx
  "Move the shape": "Sposta la forma",
  "Drag the shape where you want it, then let go.":
    "Trascina la forma dove la vuoi, poi lasciala.",
  "It stays on the water, off the shore, where it fits.":
    "Resta sull'acqua, lontana dalla riva, dove ci sta.",
  "The shape does not fit there: this is the nearest place.":
    "Lì la forma non ci sta: questo è il posto più vicino.",

  // src/paddle/waterPlaces.ts
  "from Riva del Garda": "da Riva del Garda",
  "from Como": "da Como",
  "from the beach": "dalla spiaggia",

  // src/places/PlaceSearch.tsx
  "City or street": "Città o via",
  Search: "Cerca",
  "Searching…": "Cerco…",
  "No place found. Try adding the city.":
    "Nessun luogo trovato. Prova ad aggiungere la città.",
  "The search failed. Check the connection and try again.":
    "La ricerca non è riuscita. Controlla la connessione e riprova.",
  "© OpenStreetMap contributors": "© contributori di OpenStreetMap",

  // src/profile/EditProfile.tsx
  USERNAME: "NOME UTENTE",
  "3 to 20 letters, digits, _ or .": "Da 3 a 20 fra lettere, cifre, _ o .",
  BIO: "BIO",
  "A few words about you": "Qualche parola su di te",
  "{length} of {max} characters": "{length} di {max} caratteri",
  "Saving…": "Salvataggio…",
  Save: "Salva",
  Saved: "Salvato",

  // src/profile/PhotoChoices.tsx
  "Removing…": "Rimozione…",
  "Choose a picture": "Scegli una foto",
  "Take a photo": "Scatta una foto",
  "Remove picture": "Togli la foto",

  // src/profile/PhotoRow.tsx
  "Profile picture": "Foto del profilo",

  // src/profile/ProfileHome.tsx
  "Edit profile": "Modifica profilo",
  Favorites: "Preferiti",
  "My activities": "Le mie attività",
  Settings: "Impostazioni",

  // src/settings/EmailSetting.tsx, PhoneSetting.tsx, contactFields.ts (TASK-183)
  "NEW EMAIL": "NUOVA EMAIL",
  "PHONE NUMBER": "NUMERO DI TELEFONO",
  Add: "Aggiungi",
  "Remove number": "Togli il numero",
  "Only you see your number. Friends who already have it will be able to find you on MuW.":
    "Il numero lo vedi solo tu. Gli amici che lo hanno già potranno trovarti su MuW.",
  "Changing the email is not available on this API yet.":
    "Su questa API non si può ancora cambiare l'email.",
  "The phone number is not available on this API yet.":
    "Su questa API il numero di telefono non c'è ancora.",
  "This is already the email of your account.": "È già l'email del tuo account.",
  "Write the number with its country code, like +39 333 123 4567.":
    "Scrivi il numero con il prefisso del paese, come +39 333 123 4567.",
  "Wrong password.": "Password sbagliata.",
  "Another account has this email.": "Un altro account ha questa email.",

  // src/screens/SignInScreen.tsx, ForgotPassword.tsx, src/settings/EmailConfirmation.tsx,
  // src/account/accountEmail.ts (TASK-300: the emails of the account)
  "Forgot password?": "Password dimenticata?",
  "Write the email of your account: we send it a link to choose a new password.":
    "Scrivi l'email del tuo account: le mandiamo un link per scegliere una nuova password.",
  "Send the link": "Manda il link",
  "If an account has this email, a link is on its way. It works for 1 hour; look in spam too.":
    "Se un account ha questa email, il link sta arrivando. Vale 1 ora; guarda anche nello spam.",
  "Back to Log in": "Torna ad Accedi",
  "Too many emails asked: wait a few minutes and try again.":
    "Troppe email chieste: aspetta qualche minuto e riprova.",
  "Email not confirmed": "Email non confermata",
  "Send the link again": "Manda di nuovo il link",
  "Send again": "Manda di nuovo",
  "Cancel change": "Annulla il cambio",
  "Link sent to {email}. Look in spam too.":
    "Link mandato a {email}. Guarda anche nello spam.",
  "We sent a link to {email}. Your email changes when you open it.":
    "Abbiamo mandato un link a {email}. La tua email cambia quando lo apri.",
  "Waiting for {email}: open the link we sent there.":
    "In attesa di {email}: apri il link che abbiamo mandato lì.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts
  "Notifications are not available on this API yet.":
    "Su questa API le notifiche non ci sono ancora.",

  // src/profile/SettingsPage.tsx
  "Change email": "Cambia email",
  "Phone number": "Numero di telefono",
  Units: "Unità di misura",
  NOTIFICATIONS: "NOTIFICHE",
  "Email notifications": "Notifiche email",
  "Push notifications": "Notifiche push",
  ABOUT: "INFORMAZIONI",
  Help: "Aiuto",
  Terms: "Termini",
  Privacy: "Privacy",
  ACCOUNT: "ACCOUNT",
  PREFERENCES: "PREFERENZE",
  "Log out": "Esci",
  "Delete your account? Everything that is yours goes with it, at once. It cannot be undone.":
    "Eliminare il tuo account? Tutto quello che è tuo viene eliminato con lui, subito. Non si può annullare.",
  "Deleting…": "Eliminazione…",
  "Delete my account": "Elimina il mio account",
  "Keep my account": "Tieni il mio account",
  "Delete account": "Elimina account",

  // src/settings/DataCopySetting.tsx (TASK-574 part C)
  "Download my data": "Scarica i miei dati",
  "A copy of everything you have on MuW: activities, photos, messages. We prepare it and let you know when it's ready.":
    "Una copia di tutto ciò che hai su MuW: attività, foto, messaggi. La prepariamo noi e ti avvisiamo quando è pronta.",
  "Prepare the copy": "Prepara la copia",
  "We're preparing your copy. We'll send you a notification when it's ready.":
    "Stiamo preparando la tua copia. Ti mandiamo una notifica quando è pronta.",
  "Your copy is ready · {size} · available until {date}":
    "La tua copia è pronta · {size} · disponibile fino al {date}",
  Download: "Scarica",
  "You can ask for one copy a day. Try again tomorrow.":
    "Puoi chiedere una copia al giorno. Riprova domani.",
  "We couldn't download the copy. Try again.":
    "Non siamo riusciti a scaricare la copia. Riprova.",

  // src/profile/UserProfilePage.tsx
  "Log in to see the profiles of the others.":
    "Accedi per vedere i profili degli altri.",
  "This profile is not available.": "Questo profilo non è disponibile.",
  "{count} drawing": "{count} disegno",
  "{count} drawings": "{count} disegni",
  "Loading the profile…": "Carico il profilo…",
  "{count} follower": "{count} follower",
  "{count} followers": "{count} follower",
  "{count} following": "segue {count}",

  // src/profile/profileFields.ts
  "Editing the profile is not available on this API yet.":
    "Su questa API non si può ancora modificare il profilo.",
  "A bio is at most {max} characters.": "La bio può avere al massimo {max} caratteri.",

  // src/profile/useProfilePhoto.ts
  "The camera is off for this app. Allow it in Settings, or choose a picture instead.":
    "Questa app non ha accesso alla fotocamera. Consentilo nelle Impostazioni, oppure scegli una foto.",
  "This picture is too large. Choose a smaller one.":
    "Questa foto è troppo grande. Scegline una più piccola.",
  "Could not open the picture. Try again.": "Impossibile aprire la foto. Riprova.",
  "This picture cannot be used. Choose another one.":
    "Questa foto non si può usare. Scegline un'altra.",
  "Profile pictures are not available on this API yet.":
    "Su questa API le foto del profilo non ci sono ancora.",

  // src/route/RoutePanel.tsx
  "{letters} km of letters + {between} km riding between them":
    "{letters} km di lettere + {between} km in bici fra una lettera e l'altra",
  "{drawn} km of drawing + {between} km walking between the parts":
    "{drawn} km di disegno + {between} km a piedi fra una parte e l'altra",
  "{drawn} km of drawing + {between} km riding between the parts":
    "{drawn} km di disegno + {between} km in bici fra una parte e l'altra",
  "{drawn} km of drawing + {between} km paddling between the parts":
    "{drawn} km di disegno + {between} km pagaiando fra una parte e l'altra",
  "On the water, the drawing goes where it fits near the start.":
    "Sull'acqua il disegno va dove c'è posto vicino alla partenza.",
  "On the water, a shape of the catalogue.": "Sull'acqua, una forma del catalogo.",
  "{name} · on the water · target {km} km": "{name} · sull'acqua · obiettivo {km} km",
  "{name} · on roads · target {km} km": "{name} · su strada · obiettivo {km} km",
  // «Draw» with «Miles» (TASK-182 part B): src/route/RoutePanel.tsx,
  // DistanceStepper.tsx, wordInput.ts
  "Distance in miles": "Distanza in miglia",
  "Enter a distance between {lowest} and {highest} mi.":
    "Inserisci una distanza fra {lowest} e {highest} mi.",
  "{count} letter: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} lettera: almeno {mi} mi. Per disegnare una parola servono alcuni minuti.",
  "{count} letters: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} lettere: almeno {mi} mi. Per disegnare una parola servono alcuni minuti.",
  "Use {mi} mi": "Usa {mi} mi",
  "{letters} mi of letters + {between} mi riding between them":
    "{letters} mi di lettere + {between} mi in bici fra una lettera e l'altra",
  "{letters} mi of letters + {between} mi walking between them":
    "{letters} mi di lettere + {between} mi a piedi fra una lettera e l'altra",
  "{drawn} mi of drawing + {between} mi walking between the parts":
    "{drawn} mi di disegno + {between} mi a piedi fra una parte e l'altra",
  "{drawn} mi of drawing + {between} mi riding between the parts":
    "{drawn} mi di disegno + {between} mi in bici fra una parte e l'altra",
  "{drawn} mi of drawing + {between} mi paddling between the parts":
    "{drawn} mi di disegno + {between} mi pagaiando fra una parte e l'altra",
  "{name} · on the water · target {mi} mi": "{name} · sull'acqua · obiettivo {mi} mi",
  "{name} · on roads · target {mi} mi": "{name} · su strada · obiettivo {mi} mi",
  "Drawing the picture's outline, {mi} mi…": "Disegno il contorno della foto, {mi} mi…",
  "Drawing “{word}”, {mi} mi…": "Disegno «{word}», {mi} mi…",
  "Drawing a {mi} mi {name}…": "Disegno: {name}, {mi} mi…",
  "At most {most} letters: each needs {each} mi, and the app goes up to {highest} mi.":
    "Al massimo {most} lettere: a ognuna servono {each} mi, e l'app arriva a {highest} mi.",
  "“{word}” needs at least {mi} mi: {each} mi for each letter.":
    "A «{word}» servono almeno {mi} mi: {each} mi per ogni lettera.",

  // src/route/betterDistance.ts
  "This shape comes out better at about {km} km.":
    "Questa forma viene meglio a circa {km} km.",
  "This word comes out better at about {km} km.":
    "Questa parola viene meglio a circa {km} km.",
  "This outline comes out better at about {km} km.":
    "Questo contorno viene meglio a circa {km} km.",
  "Try {km} km": "Prova {km} km",
  "This shape comes out better at about {mi} mi.":
    "Questa forma viene meglio a circa {mi} mi.",
  "This word comes out better at about {mi} mi.":
    "Questa parola viene meglio a circa {mi} mi.",
  "This outline comes out better at about {mi} mi.":
    "Questo contorno viene meglio a circa {mi} mi.",
  "Try {mi} mi": "Prova {mi} mi",

  // src/route/problems.ts
  "The route could not be drawn. Try again, or try another start.":
    "Il percorso non si è potuto disegnare. Riprova, o prova un'altra partenza.",
  "This word cannot be read right now. Try one of these: {list}.":
    "Questa parola non si può leggere adesso. Prova una di queste: {list}.",
  "Drawing this route is taking too long. Try again later, or a shorter distance.":
    "Disegnare questo percorso sta richiedendo troppo tempo. Riprova più tardi, o con una distanza più corta.",
  "This request was lost. Try again.": "Questa richiesta è andata persa. Riprova.",
  "There is no lake or sea near this start. Start from the shore, within 2 km of the water.":
    "Non c'è un lago o il mare vicino a questa partenza. Parti dalla riva, entro 2 km dall'acqua.",
  "This drawing does not fit on the water near this start. Try a shorter distance, or another start.":
    "Questo disegno non sta sull'acqua vicino a questa partenza. Prova una distanza più corta o un'altra partenza.",
  "This drawing does not fit on the water here at this distance. It fits at about {km} km.":
    "Qui questo disegno non sta sull'acqua a questa distanza. Ci sta a circa {km} km.",
  "This drawing does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Qui questo disegno non sta sull'acqua a questa distanza. Ci sta a circa {mi} mi.",
  "This shape does not fit on the water here at this distance. It fits at about {km} km.":
    "Qui questa forma non sta sull'acqua a questa distanza. Ci sta a circa {km} km.",
  "This shape does not fit on the water here. Try a shorter distance, another shape, or another start:":
    "Qui questa forma non sta sull'acqua. Prova una distanza più corta, un'altra forma o un'altra partenza:",
  "This shape does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Qui questa forma non sta sulle strade a questa distanza. Ci sta a circa {mi} mi.",
  "This word does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Qui questa parola non sta sulle strade a questa distanza. Ci sta a circa {mi} mi.",
  "This image does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Qui questa immagine non sta sulle strade a questa distanza. Ci sta a circa {mi} mi.",
  "There is no lake or sea near this start. Start from the shore, within 1 mile of the water.":
    "Non c'è un lago o il mare vicino a questa partenza. Parti dalla riva, entro 1 miglio dall'acqua.",
  "This shape does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Qui questa forma non sta sull'acqua a questa distanza. Ci sta a circa {mi} mi.",

  // src/route/warnings.ts
  "Includes {distance} walking the bike.": "Di cui {distance} con la bici a mano.",

  // src/route/RoutePanel.tsx (TASK-210, «Draw»)
  Shape: "Forma",
  Word: "Parola",
  Image: "Immagine",
  Round: "Tonde",
  Square: "Quadrate",
  LETTERS: "LETTERE",
  DISTANCE: "DISTANZA",
  "heart, star, horse…": "cuore, stella, cavallo…",
  "Lift the pen between parts": "Alza la penna fra le parti",
  "Lift the pen between letters": "Alza la penna fra le lettere",
  "Square letters follow the street grid: best for short words.":
    "Le lettere quadrate seguono la griglia delle strade: meglio per parole corte.",
  "Enter a distance between {lowest} and {highest} km.":
    "Inserisci una distanza fra {lowest} e {highest} km.",
  "Long routes take longer: up to a few minutes.":
    "I percorsi lunghi richiedono più tempo: fino a qualche minuto.",
  "Draw route": "Disegna il percorso",
  "Choose a start first": "Scegli prima la partenza",
  "Choose what to draw first": "Scegli prima cosa disegnare",
  Start: "Parti",
  "Preparing GPX…": "Preparo il GPX…",
  "Export GPX": "Esporta GPX",
  "{letters} km of letters + {between} km walking between them":
    "{letters} km di lettere + {between} km a piedi fra una lettera e l'altra",
  "Press Done and the AI will read it.": "Premi Fine e l'AI lo leggerà.",
  "The AI is reading it…": "L'AI lo sta leggendo…",
  "No shape in the catalogue for “{text}”. Describe what it looks like (“prancing horse”, not “Ferrari badge”), or pick one:":
    "Nessuna forma del catalogo per «{text}». Descrivi com'è fatta («cavallo rampante», non «stemma Ferrari»), o scegline una:",
  "Unknown shape. Try: {list}.": "Forma sconosciuta. Prova: {list}.",
  "{count} letter: at least {km} km. A word takes a few minutes to draw.":
    "{count} lettera: almeno {km} km. Per disegnare una parola servono alcuni minuti.",
  "{count} letters: at least {km} km. A word takes a few minutes to draw.":
    "{count} lettere: almeno {km} km. Per disegnare una parola servono alcuni minuti.",
  "Use {km} km": "Usa {km} km",
  Picture: "Foto",
  "Downloading map data for this area…": "Scarico la mappa di questa zona…",
  "Drawing the picture's outline, {km} km…": "Disegno il contorno della foto, {km} km…",
  "Drawing “{word}”, {km} km…": "Disegno «{word}», {km} km…",
  "Drawing a {km} km {name}…": "Disegno: {name}, {km} km…",

  // src/route/problems.ts (TASK-210, «Draw»)
  "This shape does not fit the roads here at this distance. It fits at about {km} km.":
    "Qui questa forma non sta sulle strade a questa distanza. Ci sta a circa {km} km.",
  "This word does not fit the roads here at this distance. It fits at about {km} km.":
    "Qui questa parola non sta sulle strade a questa distanza. Ci sta a circa {km} km.",
  "This image does not fit the roads here at this distance. It fits at about {km} km.":
    "Qui questa immagine non sta sulle strade a questa distanza. Ci sta a circa {km} km.",
  "This word does not fit the roads here. Try a shorter word, or another start.":
    "Qui questa parola non sta sulle strade. Prova una parola più corta, o un'altra partenza.",
  "This outline does not fit the roads here. Try another distance, another start, or a simpler picture.":
    "Qui questo contorno non sta sulle strade. Prova un'altra distanza, un'altra partenza o una foto più semplice.",
  "This shape does not fit the roads here. Try another shape, or another start:":
    "Qui questa forma non sta sulle strade. Prova un'altra forma, o un'altra partenza:",
  "The map service is busy, so this area could not be loaded. Try again in a few minutes.":
    "Il servizio delle mappe è occupato e questa zona non si è potuta caricare. Riprova tra qualche minuto.",
  "The route engine cannot find one clear outline in this picture.":
    "In questa foto non si trova un contorno chiaro.",
  "Only PNG and JPEG pictures work. Choose another one.":
    "Vanno bene solo foto PNG e JPEG. Scegline un'altra.",
  "This picture could not be read. Choose another one.":
    "Questa foto non si è potuta leggere. Scegline un'altra.",
  "The background is too busy. Use one subject on a plain background, like a drawing on white paper or an object on a bare table.":
    "Lo sfondo è troppo pieno. Usa un solo soggetto su uno sfondo uniforme, come un disegno su un foglio bianco o un oggetto su un tavolo vuoto.",
  "Nothing stands out from the background. Use a subject much darker or brighter than what is around it.":
    "Niente spicca sullo sfondo. Usa un soggetto molto più scuro o più chiaro di ciò che ha intorno.",
  "The picture shows more than 4 separate things. Use a picture with 4 subjects at most.":
    "La foto mostra più di 4 cose separate. Usa una foto con al massimo 4 soggetti.",
  "The subject touches the edge of the picture. Leave some background all around it.":
    "Il soggetto tocca il bordo della foto. Lascia un po' di sfondo tutt'intorno.",
  "The subject is too small. Get closer, or use a bigger picture.":
    "Il soggetto è troppo piccolo. Avvicinati, o usa una foto più grande.",
  "The outline is too jagged to run on roads. Try a simpler subject.":
    "Il contorno è troppo frastagliato per correrlo sulle strade. Prova un soggetto più semplice.",
  "This line cannot be added to the outline. Draw it again.":
    "Questa linea non si può aggiungere al contorno. Disegnala di nuovo.",
  "This line is too short to add. Draw a longer one.":
    "Questa linea è troppo corta per aggiungerla. Disegnane una più lunga.",
  "This part covers where a detail starts. Undo the detail first, or draw the part elsewhere.":
    "Questa parte copre il punto da cui parte un dettaglio. Prima annulla il dettaglio, o disegna la parte altrove.",
  "That is too much for one route. Undo something, or draw simpler lines.":
    "È troppo per un solo percorso. Annulla qualcosa, o disegna linee più semplici.",
  "Too many requests to the API in the last minute. Wait a minute, then try again.":
    "Troppe richieste nell'ultimo minuto. Aspetta un minuto, poi riprova.",
  "This phone cannot open the share sheet.":
    "Questo telefono non può aprire il foglio di condivisione.",
  "The GPX could not be saved on the phone. Try again.":
    "Il GPX non si è potuto salvare sul telefono. Riprova.",
  "This picture is too large: {mb} MB, at most {most} MB. Choose a smaller one.":
    "Questa foto è troppo grande: {mb} MB, al massimo {most} MB. Scegline una più piccola.",
  "The picture could not be opened. Try again, or choose another one.":
    "La foto non si è potuta aprire. Riprova, o scegline un'altra.",

  // src/route/warnings.ts (TASK-210, «Draw»; the direction is the compass word)
  "The route starts {distance} {direction} of your start, where the shape fits the roads. Go to “Start here”.":
    "Il percorso parte {distance} a {direction} dalla tua partenza, dove la forma sta sulle strade. Vai a «Parti da qui».",
  "There are {distance} of steps along the way.":
    "Lungo la strada ci sono {distance} di scale.",
  "{distance} runs along main roads, with traffic.":
    "{distance} corrono su strade principali, con traffico.",
  "{distance} runs through tunnels.": "{distance} passano in galleria.",
  "About {share}% of the route goes over the same roads twice.":
    "Circa il {share}% del percorso passa due volte sulle stesse strade.",
  "About {share}% of the route runs alongside itself.":
    "Circa il {share}% del percorso corre affiancato a se stesso.",
  "The route is {share}% longer than asked.":
    "Il percorso è più lungo del {share}% rispetto a quanto chiesto.",
  "The route is {share}% shorter than asked.":
    "Il percorso è più corto del {share}% rispetto a quanto chiesto.",
  "The roads here follow the shape only roughly.":
    "Qui le strade seguono la forma solo all'incirca.",
  "Few roads here: the route follows the shape loosely.":
    "Poche strade qui: il percorso segue la forma alla larga.",
  "The nearest road is {distance} away: the route begins there.":
    "La strada più vicina è a {distance}: il percorso comincia lì.",
  "A bit of the shape has no road to follow, so the route skips it.":
    "Un pezzo della forma non ha strade da seguire, e il percorso lo salta.",

  // src/route/wordInput.ts (TASK-210, «Draw»)
  "Write a word to draw, with the letters A to Z.":
    "Scrivi una parola da disegnare, con le lettere dalla A alla Z.",
  "One word only, without spaces.": "Una parola sola, senza spazi.",
  "No letter “{letter}”: a word can use only the letters A to Z, without accents.":
    "Niente «{letter}»: una parola può usare solo le lettere dalla A alla Z, senza accenti.",
  "At most {most} letters.": "Al massimo {most} lettere.",
  "At most {most} letters: each needs {each} km, and the app goes up to {highest} km.":
    "Al massimo {most} lettere: a ognuna servono {each} km, e l'app arriva a {highest} km.",
  "“{word}” needs at least {km} km: {each} km for each letter.":
    "A «{word}» servono almeno {km} km: {each} km per ogni lettera.",

  // src/route/ImageChoice.tsx (TASK-210, «Draw»)
  "Choose another": "Scegline un'altra",
  "Choose picture": "Scegli una foto",
  "Take photo": "Scatta una foto",
  "Hide the picture": "Nascondi la foto",
  "Show the picture": "Mostra la foto",
  "Edit the outline": "Modifica il contorno",
  // src/route/ImageChoice.tsx (TASK-297 C2: a picture with the pen up)
  "The yellow lines are what the route will draw: each part on its own, going from one to the next without drawing. If they do not look like the subject, the route will not either: try another picture.":
    "Le linee gialle sono quello che il percorso disegnerà: ogni parte per conto suo, andando dall'una all'altra senza disegnare. Se non somigliano al soggetto, nemmeno il percorso gli somiglierà: prova un'altra foto.",
  "One subject on a plain background works best: a drawing, a logo, an object on a bare table. The route follows its outside line. Up to 4 separate subjects are joined in one line.":
    "Funziona meglio un solo soggetto su uno sfondo uniforme: un disegno, un logo, un oggetto su un tavolo vuoto. Il percorso ne segue la linea esterna. Fino a 4 soggetti separati vengono uniti in una linea sola.",
  "Tracing the outline…": "Traccio il contorno…",
  "The yellow line is what the route will draw. If it does not look like the subject, the route will not either: try another picture, or edit the outline. Separate subjects are joined by a short line, which the route runs there and back.":
    "La linea gialla è quello che il percorso disegnerà. Se non somiglia al soggetto, nemmeno il percorso gli somiglierà: prova un'altra foto, o modifica il contorno. I soggetti separati sono uniti da una linea corta, che il percorso fa all'andata e al ritorno.",

  // src/route/OutlineBoard.tsx (TASK-210, «Draw»)
  "Add a part": "Aggiungi una parte",
  "Add a detail": "Aggiungi un dettaglio",
  "Choose what to add. Two fingers zoom and move the picture.":
    "Scegli cosa aggiungere. Con due dita ingrandisci e sposti la foto.",
  "Draw a closed shape. Across the yellow line it becomes part of the outline; anywhere else it is joined to the nearest yellow line.":
    "Disegna una forma chiusa. Sopra la linea gialla diventa parte del contorno; altrove viene unita alla linea gialla più vicina.",
  "Draw a line anywhere: it is joined to the nearest yellow line, and the route runs along it and back. Close a loop to make an eye.":
    "Disegna una linea dove vuoi: viene unita alla linea gialla più vicina, e il percorso la fa all'andata e al ritorno. Chiudi un anello per fare un occhio.",
  Fit: "Adatta",
  "Adding the part…": "Aggiungo la parte…",
  "Adding the detail…": "Aggiungo il dettaglio…",
  Undo: "Annulla",

  // src/route/LoadingBar.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Still waiting": "Ancora in attesa",
  "Drawing the route": "Disegno del percorso",
  "Reading the shape": "Lettura della forma",
  "Loading the map": "Caricamento della mappa",

  // src/route/DistanceStepper.tsx (TASK-210, «Draw»)
  "Distance in km": "Distanza in km",
  Shorter: "Più corta",
  Longer: "Più lunga",

  // src/route/RouteTiles.tsx, ImagePreview.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Route {label}, {distance}, {likeness} like the shape":
    "Percorso {label}, {distance}, somiglia alla forma al {likeness}",
  "Similarity {percent}%": "Somiglianza {percent}%",
  "The outline traced from the picture": "Il contorno ricavato dalla foto",

  // src/route/RoutePanel.tsx (TASK-435: the first route is shown, the others are coming)
  "Looking for other routes…": "Cerco altri percorsi…",

  // src/screens/PeopleScreen.tsx
  "Find friends": "Trova amici",

  // src/screens/ProfileLayer.tsx
  "Profile, log in again": "Profilo, accedi di nuovo",
  "Profile, {count} follow request": "Profilo, {count} richiesta di seguirti",
  "Profile, {count} follow requests": "Profilo, {count} richieste di seguirti",
  Profile: "Profilo",

  // src/screens/ProfileScreen.tsx
  "Your account and everything that was yours have been deleted.":
    "Il tuo account e tutto quello che era tuo sono stati eliminati.",
  "You are logged out on this phone.": "Hai chiuso la sessione su questo telefono.",
  Back: "Indietro",

  // src/screens/RunDashboard.tsx
  Speed: "Velocità",
  "Kilometre {km}: {speed} km/h": "Chilometro {km}: {speed} km/h",
  Mi: "Mi",
  miles: "miglia",
  kilometres: "chilometri",
  "Your first mile will show here.": "Il tuo primo miglio apparirà qui.",
  "Mile {mile}: {pace}": "Miglio {mile}: {pace}",
  "Mile {mile}: {speed} mph": "Miglio {mile}: {speed} mph",
  "Your first 500 metres will show here.": "I tuoi primi 500 metri appariranno qui.",
  "Your first 100 metres will show here.": "I tuoi primi 100 metri appariranno qui.",
  "{metres} metres: {pace}": "{metres} metri: {pace}",

  // src/screens/RunPanel.tsx
  "Speed now": "Vel. ora",
  "Avg speed": "Vel. media",
  "Last km": "Ultimo km",
  "Last mi": "Ultimo mi",
  "Avg /500 m": "Med. /500 m",
  "Last 500 m": "Ultimi 500 m",
  // A swim's (TASK-323 D).
  "Avg /100 m": "Med. /100 m",
  "Last 100 m": "Ultimi 100 m",

  // src/screens/FreeRunScreen.tsx, SnowFinishCard.tsx (TASK-375 part C)
  "Your day": "La tua giornata",
  "White: where you skied.": "Bianco: dove hai sciato.",
  "Skied: {distance}": "Sciati: {distance}",
  // The word under the ring of a day of skiing (TASK-523 part G2).
  Skied: "Sciati",
  Descents: "Discese",
  Vertical: "Dislivello",
  "Top speed": "Vel. max",
  Lifts: "Risalite",

  // src/social/SkiNamesList.tsx (TASK-375 part D)
  "Lifts and pistes": "Impianti e piste",
  "{name}, {times} times": "{name}, {times} volte",
  "{name}, once": "{name}, una volta",

  // src/screens/SignInScreen.tsx
  "Sign up": "Iscriviti",
  "Log in": "Accedi",
  EMAIL: "EMAIL",
  "name@example.com": "nome@example.com",
  PASSWORD: "PASSWORD",
  "At least 8 characters": "Almeno 8 caratteri",
  "I am at least 16": "Ho almeno 16 anni",
  "Signing up…": "Iscrizione…",
  "Logging in…": "Accesso…",

  // src/settings/LanguageSetting.tsx
  Language: "Lingua",
  "Phone language": "Lingua del telefono",

  // src/settings/UnitsSetting.tsx
  Kilometres: "Chilometri",
  Miles: "Miglia",
  "Phone units": "Unità del telefono",

  // src/settings/BodySetting.tsx, BodyPage.tsx, src/body/bodyFields.ts (TASK-374)
  Body: "Corpo",
  "Not set": "Non impostato",
  "Used only to estimate your calories and heart rate zones. It stays on this phone.":
    "Serve solo a stimare calorie e zone del battito. Resta su questo telefono.",
  Sex: "Sesso",
  Male: "Uomo",
  Female: "Donna",
  "Prefer not to say": "Preferisco non dirlo",
  Weight: "Peso",
  Height: "Altezza",
  "Year of birth": "Anno di nascita",
  "Calories are an estimate. Weight matters most.":
    "Le calorie sono una stima. Conta soprattutto il peso.",
  "Enter a weight between {min} and {max} {unit}.":
    "Scrivi un peso tra {min} e {max} {unit}.",
  "Enter a height between {min} and {max}.": "Scrivi un'altezza tra {min} e {max}.",
  "Enter a year between {min} and {max}.": "Scrivi un anno tra {min} e {max}.",

  // src/settings/HeartZonesPage.tsx, BodyPage.tsx (TASK-374 part B)
  "Heart rate zones": "Zone del battito",
  "Max heart rate": "Frequenza cardiaca massima",
  "Estimated from your age": "Stimata dalla tua età",
  "Set by you": "Impostata da te",
  "Resting heart rate": "Frequenza cardiaca a riposo",
  "Zone 1 Recovery": "Zona 1 Recupero",
  "Zone 2 Endurance": "Zona 2 Fondo",
  "Zone 3 Tempo": "Zona 3 Ritmo",
  "Zone 4 Threshold": "Zona 4 Soglia",
  "Zone 5 Max": "Zona 5 Massimo",
  "Back to calculated zones": "Torna alle zone calcolate",
  "Add your year of birth or your max heart rate to see your zones.":
    "Aggiungi l'anno di nascita o la frequenza massima per vedere le zone.",
  "Enter a heart rate between {min} and {max} bpm.":
    "Scrivi una frequenza tra {min} e {max} bpm.",

  // src/settings/ToneSetting.tsx
  Tone: "Tono",
  Dark: "Scuro",
  Light: "Chiaro",
  Brightness: "Luminosità",
  "Brightness {step} of {count}": "Luminosità {step} di {count}",
  Darker: "Più scuro",
  Brighter: "Più chiaro",
  "Preview of the tone": "Anteprima del tono",
  Apply: "Applica",
  "MuW opens again in the new tone.": "MuW si riapre con il nuovo tono.",
  "The phone did not keep the tone. Try again.":
    "Il telefono non ha salvato il tono. Riprova.",
  "Close MuW and open it again to see the new tone.":
    "Chiudi MuW e riaprila per vedere il nuovo tono.",

  // src/settings/sport.ts
  "Ride without a route": "Pedala senza percorso",
  "Paddle without a route": "Pagaia senza percorso",
  "Walk without a route": "Cammina senza percorso",
  "Hike without a route": "Escursione senza percorso",
  "Skate without a route": "Pattina senza percorso",
  "Record your day": "Registra la giornata",
  "Run without a route": "Corri senza percorso",

  // src/share/PostImage.tsx
  "Drag it to move it. Tap it to take it off.":
    "Trascinala per spostarla. Toccala per toglierla.",

  // src/share/SharePost.tsx
  "Drag the emoji to move them. Tap one to take it off.":
    "Trascina le emoji per spostarle. Toccane una per toglierla.",
  "Add {emoji}": "Aggiungi {emoji}",
  "Up to {count} emoji: tap one on the post to take it off.":
    "Al massimo {count} emoji: toccane una sul post per toglierla.",
  "Making the picture…": "Preparo l'immagine…",
  Share: "Condividi",

  // src/share/editor/ (TASK-529: the share page as one editor)
  Background: "Sfondo",
  "Not available on this background": "Non disponibile su questo sfondo",
  Poster: "Poster",
  Colour: "Colore",
  Orange: "Arancione",
  Purple: "Viola",
  Blue: "Blu",
  Black: "Nero",
  Thin: "Sottile",
  Thick: "Spessa",

  // src/share/StravaPostRow.tsx
  "To send this post to Strava, save the run, then share it from «My activities».":
    "Per mandare questo post a Strava, salva la corsa e poi condividila da «Le mie attività».",
  "Update on Strava": "Aggiorna su Strava",
  "The activity on Strava has this post's text now.":
    "Ora l'attività su Strava ha il testo di questo post.",
  "Strava did not let MuW change this activity. Change its text on Strava.":
    "Strava non ha permesso a MuW di cambiare questa attività. Cambia il testo su Strava.",
  "Strava takes no pictures from other apps: keep this one in Photos with «Save Image» and add it there.":
    "Strava non accetta immagini da altre app: tieni questa in Foto con «Salva immagine» e aggiungila lì.",

  // src/share/postRun.ts
  Distance: "Distanza",
  Time: "Tempo",
  Pace: "Passo",

  // src/share/sharePicture.ts
  "The picture could not be made. Try again.":
    "Non è stato possibile creare l'immagine. Riprova.",

  // src/social/DrawingCard.tsx
  "Back to the profile": "Torna al profilo",

  // src/social/DrawingComments.tsx
  "Opens the comments of this drawing.": "Apre i commenti di questo disegno.",
  Comments: "Commenti",
  "Delete this comment?": "Eliminare questo commento?",
  Cancel: "Annulla",
  "Close the comments": "Chiudi i commenti",
  Close: "Chiudi",
  "Add a comment…": "Aggiungi un commento…",
  Comment: "Commento",
  Post: "Pubblica",
  "{count} of {max} characters": "{count} di {max} caratteri",
  "Loading the comments…": "Carico i commenti…",
  "No comments yet. Be the first.": "Ancora nessun commento. Scrivi il primo.",
  "Show more comments": "Mostra altri commenti",
  "{name}, {ago}: {text}": "{name}, {ago}: {text}",
  "Touch and hold to delete.": "Tieni premuto per eliminare.",
  Reply: "Rispondi",
  "Replying to {name}": "Risposta a {name}",
  "View {count} more reply": "Vedi {count} altra risposta",
  "View {count} more replies": "Vedi altre {count} risposte",

  // src/social/DrawingReactions.tsx
  React: "Reagisci",
  "Your reaction: {name}": "La tua reazione: {name}",
  "{count} reaction": "{count} reazione",
  "{count} reactions": "{count} reazioni",

  // src/social/DrawingsGrid.tsx
  Drawings: "Disegni",
  "No public drawings yet. Make a run public in My activities.":
    "Ancora nessun disegno pubblico. Rendi pubblica una corsa in Le mie attività.",
  "No drawings yet.": "Ancora nessun disegno.",

  // src/profile/ProfileStats.tsx, src/profile/ProfileGallery.tsx (TASK-324)
  Likes: "Mi piace",
  Photos: "Foto",
  "No photos yet.": "Ancora nessuna foto.",
  "No photos yet. Add some to a public drawing in My activities.":
    "Ancora nessuna foto. Aggiungine a un disegno pubblico in Le mie attività.",

  // src/profile/PersonalBests.tsx (TASK-368)
  "Personal bests": "Record personali",
  "Half marathon": "Mezza maratona",
  Marathon: "Maratona",

  // src/social/SuperLikeSheet.tsx
  "Super like": "Super like",
  "Write a comment to send your super like":
    "Scrivi un commento per inviare il tuo super like",
  Send: "Invia",
  "A super like comes with a comment. Everyone who sees the post can read it.":
    "Un super like arriva con un commento. Chi vede il post può leggerlo.",

  // src/social/reactionKinds.ts
  "MuW heart, super like": "Cuore di MuW, super like",
  Fire: "Fuoco",
  Clap: "Applauso",
  Strong: "Forza",
  Laugh: "Risata",
  Wow: "Wow",

  // src/social/commentText.ts
  "You can't write negative comments in this app. Try another app.":
    "In questa app non puoi scrivere commenti negativi, cambia app.",
  "just now": "adesso",
  "{count} min ago": "{count} min fa",
  "{count} h ago": "{count} h fa",
  "{count} d ago": "{count} g fa",
  yesterday: "ieri",
  "Write a comment": "Scrivi un commento",
  "{count} comment": "{count} commento",
  "{count} comments": "{count} commenti",

  // src/social/drawingsDoor.ts
  "This drawing is no longer public.": "Questo disegno non è più pubblico.",

  // src/social/FollowButton.tsx
  "Stop following {name}?": "Smettere di seguire {name}?",
  Unfollow: "Non seguire più",
  "Takes your request back.": "Ritira la tua richiesta.",
  Follow: "Segui",
  Requested: "Richiesta inviata",
  Following: "Segui già",

  // src/social/FollowLists.tsx
  Requests: "Richieste",
  Followers: "Follower",
  "Nobody is asking to follow you.": "Nessuno chiede di seguirti.",
  "Nobody follows you yet.": "Ancora nessuno ti segue.",
  "You are not following anyone yet. Find friends from Feed.":
    "Non segui ancora nessuno. Trova amici da Feed.",
  Accept: "Accetta",
  "Accept {name}": "Accetta {name}",
  Decline: "Rifiuta",
  "Decline {name}": "Rifiuta {name}",
  "Follow back": "Segui anche tu",
  "Follow {name} back": "Segui anche tu {name}",
  Remove: "Togli",
  "Remove {name}": "Togli {name}",
  "Remove {name} from your followers?": "Togliere {name} dai tuoi follower?",

  // src/social/PeopleSearch.tsx
  "Log in to find your friends.": "Accedi per trovare i tuoi amici.",
  "This server cannot look for members yet.":
    "Questo server non sa ancora cercare gli iscritti.",
  Name: "Nome",
  "Type at least 2 letters of a name.": "Scrivi almeno 2 lettere di un nome.",
  "Nobody has a name like that.": "Nessuno ha un nome così.",

  // src/strava/StravaActivityRow.tsx
  "Sending to Strava…": "Invio a Strava…",
  "View on Strava": "Visualizza su Strava",
  "This run is on Strava.": "Questa corsa è su Strava.",
  "Strava is still reading this run.": "Strava sta ancora leggendo questa corsa.",
  "Check again": "Controlla di nuovo",
  "Send to Strava": "Invia a Strava",
  "Strava takes no pictures from other apps: make your poster with «Share», keep it in Photos and add it there.":
    "Strava non accetta immagini da altre app: crea il tuo poster con «Condividi», tienilo in Foto e aggiungilo lì.",

  // src/strava/StravaParts.tsx
  "Opening Strava…": "Apro Strava…",
  "Connect with Strava": "Connetti con Strava",
  On: "Sì",
  Off: "No",
  "Name on Strava": "Nome su Strava",
  "Leave empty for an automatic name": "Lascia vuoto per un nome automatico",

  // src/strava/StravaRunEnd.tsx
  "Connect Strava, and Save sends your runs there too.":
    "Collega Strava: con Salva le tue corse andranno anche lì.",
  "To {athlete}'s Strava, with Save.": "Con Salva va anche sullo Strava di {athlete}.",

  // src/strava/StravaSetting.tsx
  "Strava, connected": "Strava, collegato",
  "Strava, connected as {athlete}": "Strava, collegato come {athlete}",
  Connected: "Collegato",
  "Connected as {athlete}": "Collegato come {athlete}",
  "Disconnect Strava? Runs already sent stay on Strava.":
    "Scollegare Strava? Le corse già inviate restano su Strava.",
  Disconnect: "Scollega",
  "Disconnecting…": "Scollegamento…",
  "Disconnect Strava": "Scollega Strava",
  "Send the runs you save in MuW to your Strava profile.":
    "Invia al tuo profilo Strava le corse che salvi in MuW.",

  // src/strava/useStrava.ts
  "Could not open Strava. Try again.": "Impossibile aprire Strava. Riprova.",

  // The run: src/screens/{NavigateScreen,FreeRunScreen,RunDashboard,RunPanel,
  // FinishScreen,Countdown,HoldButton,PocketScreen,MapScreen}.tsx and
  // src/navigation/runStats.ts (TASK-210, la corsa)
  "Finding your position…": "Cerco la tua posizione…",
  "You have arrived.": "Hai raggiunto l'arrivo.",
  "Off the route": "Fuori percorso",
  "Head back to the yellow line.": "Torna sulla linea gialla.",
  "Follow the route to the end.": "Segui il percorso fino alla fine.",
  "Then {directions}": "Poi {directions}",
  "Heading {direction}": "Direzione {direction}",
  north: "nord",
  "north-east": "nord-est",
  east: "est",
  "south-east": "sud-est",
  south: "sud",
  "south-west": "sud-ovest",
  west: "ovest",
  "north-west": "nord-ovest",
  "You are at your start": "Sei alla partenza",
  "Your start: {distance} in a straight line, to the {direction}":
    "La tua partenza: {distance} in linea retta, verso {direction}",
  "Your start, in a straight line": "La tua partenza, in linea retta",
  "Your run": "La tua corsa",
  "Distance: {distance}": "Distanza: {distance}",
  "Distance: {distance} {units}": "Distanza: {distance} {units}",
  "Keep running": "Continua a correre",
  "Save & redo": "Salva e rifai",
  "Redo@@run": "Rifai",
  "Save the run and draw the same shape again":
    "Salva la corsa e disegna di nuovo la stessa forma",
  "Draw the same shape again": "Disegna di nuovo la stessa forma",
  "Remember to stretch": "Ricordati di fare stretching",
  Stretch: "Stretching",
  Skip: "Salta",
  Done: "Fatto",
  "Pocket mode": "Modalità tasca",
  Pocket: "Tasca",
  Finish: "Fine",
  Stop: "Stop",
  "Paused: you stopped moving": "In pausa: ti sei fermato",
  Paused: "In pausa",
  Resume: "Riprendi",
  Pause: "Pausa",
  Music: "Musica",
  "Opens Spotify": "Apre Spotify",
  "Show the numbers": "Mostra i numeri",
  "Hide the numbers": "Nascondi i numeri",
  Compass: "Bussola",
  Map: "Mappa",
  Data: "Dati",
  "Auto-pause": "Pausa automatica",
  Voice: "Voce",
  "Kilometre {km}: {pace}": "Chilometro {km}: {pace}",
  Km: "Km",
  Change: "Differenza",
  "Your first kilometre will show here.": "Il tuo primo chilometro apparirà qui.",
  "Pace now": "Passo ora",
  "Avg pace": "Passo medio",
  "Elev. gain": "Dislivello",
  Calories: "Calorie",
  "{minutes} min": "{minutes} min",
  "{hours} h {minutes} min": "{hours} h {minutes} min",
  "about {minutes} min": "circa {minutes} min",
  "about {hours} h {minutes} min": "circa {hours} h {minutes} min",
  "Starting in {number}": "Partenza fra {number}",
  "Get ready": "Preparati",
  "Hold to end the run": "Tieni premuto per terminare la corsa",
  "Hold to stop": "Tieni premuto per fermare",
  "The screen goes dark but stays on, so directions go on. Do not lock the phone: if you press the side button, directions stop. To come back, hold the screen for 2 seconds.":
    "Lo schermo diventa nero ma resta acceso, così le indicazioni continuano. Non bloccare il telefono: se premi il tasto laterale, le indicazioni si fermano. Per tornare, tieni premuto lo schermo per 2 secondi.",
  "Go dark": "Schermo nero",
  "Pocket mode. Hold for 2 seconds to leave.":
    "Modalità tasca. Tieni premuto 2 secondi per uscire.",
  "Keep holding…": "Continua a tenere premuto…",
  "Hold for 2 seconds to leave pocket mode":
    "Tieni premuto 2 secondi per uscire dalla modalità tasca",
  // src/permissions/OpenSettings.tsx, src/location/LocationOff.tsx (TASK-259)
  "Open Settings": "Apri Impostazioni",
  "Location is off": "Posizione disattivata",
  "Allow it for MuW in Settings to follow the route.":
    "Consentila a MuW nelle Impostazioni per seguire il percorso.",
  "Allow it for MuW in Settings to record your track.":
    "Consentila a MuW nelle Impostazioni per registrare la traccia.",
  // src/activities/RunEnd.tsx, src/social/PublicParts.tsx, PublicRow.tsx,
  // DrawingCard.tsx (TASK-208)
  "This activity could not be kept on the phone. Try again.":
    "Questa attività non si è potuta tenere sul telefono. Riprova.",
  "Save to My activities": "Salva in Le mie attività",
  Tagged: "Taggati",
  "{name}'s profile": "Profilo di {name}",
  "Photo {n}": "Foto {n}",
  "Photos of a run only you can see stay on this phone. Delete the app or change phone and they are gone.":
    "Le foto di una corsa che vedi solo tu restano su questo telefono. Se cancelli l'app o cambi telefono, si perdono.",
  "Its photos leave MuW and stay only on this phone.":
    "Le sue foto lasciano MuW e restano solo su questo telefono.",
  "Every member sees it in your profile.": "Ogni iscritto la vede nel tuo profilo.",
  "Your followers see it in your profile.":
    "I tuoi follower la vedono nel tuo profilo.",
  "Saved on the phone. It is sent when you are back online.":
    "Salvata sul telefono. Viene inviata quando torni online.",
  "Saved on the phone. Others see it when you are back online.":
    "Salvata sul telefono. Gli altri la vedono quando torni online.",
  Bike: "Bici",
  Paddle: "Pagaia",
  Walk: "Camminata",
  // src/sports/hiking.ts (TASK-377 part B), approved on 2026-11-05
  Hike: "Escursione",
  "Trails can be demanding: check the route and the weather before you set off.":
    "I sentieri possono essere impegnativi: controlla il percorso e il meteo prima di partire.",
  // src/sports/gravel_biking.ts, mountain_biking.ts (TASK-378 part B),
  // approved on 2026-11-05
  Gravel: "Gravel",
  MTB: "MTB",
  "Trails can be technical: check the route before you set off.":
    "I sentieri possono essere tecnici: controlla il percorso prima di partire.",
  // src/sports/inline_skating.ts (TASK-380 part B), approved on 2026-11-06
  Roller: "Roller",
  "Watch for traffic and steep descents: check the route before you set off.":
    "Attento al traffico e alle discese ripide: controlla il percorso prima di partire.",
  // src/sports/wheelchair.ts, settings/sport.ts (TASK-414 part B), approved on
  // 2026-11-08 (the user's choice 6)
  "Wheelchair & stroller": "Carrozzina e passeggino",
  "Go without a route": "Vai senza percorso",
  "Map data can miss kerbs, steps and steep slopes: check the route before you set off.":
    "I dati della mappa possono non segnare cordoli, gradini e salite ripide: controlla il percorso prima di partire.",
  // src/settings/sport.ts, social/PublicParts.tsx (TASK-375: a day on the snow)
  Ski: "Sci",
  "Cross-country ski": "Sci di fondo",
  // src/sports/gym.ts, src/gym/ (TASK-385 B0: a workout at the gym)
  Gym: "Palestra",
  // The counts of a workout, one or more (TASK-453)
  "{count} exercise": "{count} esercizio",
  "{count} exercises": "{count} esercizi",
  "{count} set": "{count} serie",
  "{count} sets": "{count} serie",
  "{count} rest": "{count} recupero",
  "{count} rests": "{count} recuperi",
  "avg {time} · {total} resting": "media {time} · {total} di recupero",
  // TASK-511: the summary at the end of a workout
  "No sets logged": "Nessuna serie segnata",
  "{load} lifted": "{load} sollevati",
  // TASK-620: the gym post in the Feed
  Lifted: "Sollevati",
  // src/gym/ (TASK-385 part B), approved on 2026-11-04
  "Start workout": "Inizia l'allenamento",
  "No route in the gym: MuW times your workout.":
    "In palestra niente percorso: MuW cronometra il tuo allenamento.",
  "+ Exercise": "+ Esercizio",
  "Search exercises": "Cerca esercizi",
  "How to do it": "Come si fa",
  "Watch out": "Attenzione",
  "Add to workout": "Aggiungi all'allenamento",
  "Add “{name}”": "Aggiungi «{name}»",
  "Set {n}": "Serie {n}",
  Reps: "Ripetizioni",
  "Added weight": "Zavorra",
  Incline: "Pendenza",
  Level: "Livello",
  Floors: "Piani",
  "Log set": "Segna la serie",
  "Same again": "Ancora uguale",
  // TASK-511: the clock waits for the first exercise; − and + by the boxes
  "Starts with the first exercise": "Parte col primo esercizio",
  "Less {field}": "{field}: meno",
  "More {field}": "{field}: più",
  Rest: "Recupero",
  Custom: "Personalizzato",
  "Next: {exercise} · set {n}": "Dopo: {exercise} · serie {n}",
  "Rest over — next set": "Recupero finito: prossima serie",
  // TASK-541 part A: what a screen reader says, never shown
  "{seconds} seconds less rest": "{seconds} secondi di recupero in meno",
  "{seconds} seconds more rest": "{seconds} secondi di recupero in più",
  "Start time": "Ora di partenza",
  // end of TASK-541 part A
  "Show exercises": "Mostra gli esercizi",
  "Still training?": "Ti stai ancora allenando?",
  "Yes, keep going": "Sì, continuo",
  "Finish workout": "Termina l'allenamento",
  // src/gym/figures.ts, NewLevels.tsx (TASK-385 part E), approved on 2026-11-04
  Mouse: "Topo",
  Rabbit: "Coniglio",
  Fox: "Volpe",
  Wolf: "Lupo",
  Bear: "Orso",
  Rhino: "Rinoceronte",
  Gorilla: "Gorilla",
  "New level: {figure} · {exercise} {value}":
    "Nuovo livello: {figure} · {exercise} {value}",
  // src/gym/Leaderboard.tsx (TASK-385 F)
  "Gym leaderboard · {month}": "Classifica palestra · {month}",
  "Pick an exercise from the grid": "Scegli un esercizio dalla griglia",
  "Find an exercise or start from a plan": "Trova un esercizio o parti da un piano",
  "Log each set: the rest starts by itself":
    "Segna ogni serie: il recupero parte da solo",
  "«Save»: calories, milestones and leaderboard":
    "«Salva»: calorie, traguardi e classifica",
  "Last workout: {when} · {time}": "Ultimo allenamento: {when} · {time}",
  "This month: 1 time": "Questo mese: 1 volta",
  "This month: {n} times": "Questo mese: {n} volte",
  "Gym calendar": "Calendario palestra",
  Plans: "Piani",
  "New plan": "Nuovo piano",
  "Plan name": "Nome del piano",
  Sets: "Serie",
  "{n} exercises": "{n} esercizi",
  "1 exercise": "1 esercizio",
  "Start without the plan": "Inizia senza scheda",
  "Plan: {done}/{total} sets": "Scheda: {done}/{total} serie",
  "Delete plan": "Elimina il piano",
  "Delete “{name}”?": "Eliminare «{name}»?",
  Planned: "In programma",
  "Start “{plan}”": "Inizia «{plan}»",
  "{n} plans": "{n} piani",
  "1 plan": "1 piano",
  "Set {n} of {total}": "Serie {n} di {total}",
  "Then: {exercise}": "Poi: {exercise}",
  "{n} times · {time}": "{n} volte · {time}",
  // src/gym/GymPlanWizard.tsx, GymPlans.tsx, SessionEditor.tsx, proposal.ts (the guided plans, 2026-11-10)
  "Week {n} of {total}": "Settimana {n} di {total}",
  "More load each week": "Più peso ogni settimana",
  "{weight}, the last week lighter to recover":
    "{weight}, l'ultima settimana più leggera per recuperare",
  "More reps each week": "Più ripetizioni ogni settimana",
  "10, 11, 12, then more weight and back to 10":
    "10, 11, 12, poi più peso e si torna a 10",
  "Weeks A / B in turn": "Settimane alternate A / B",
  "Other exercises every other week": "Esercizi diversi una settimana sì e una no",
  "Always the same": "Sempre uguale",
  "As before: one week that repeats": "Come prima: una settimana che si ripete",
  "rest {n} min": "recupero {n} min",
  "rest {n} s": "recupero {n} s",
  "By hand": "A mano",
  Lighter: "Più leggera",
  "Base@@week": "Base",
  "RUN@@mark": "CORSA",
  "+1 rep": "+1 ripetizione",
  "+{n} reps": "+{n} ripetizioni",
  "Every week": "Ogni settimana",
  "{goal} · {count} day": "{goal} · {count} giorno",
  "{goal} · {count} days": "{goal} · {count} giorni",
  "Looks good": "Va bene così",
  "Save plan": "Salva il piano",
  Continue: "Avanti",
  "Step {n} of {total}": "Passo {n} di {total}",
  "I'll write the plan myself": "Scrivo io il piano da zero",
  "What do you want to achieve?": "Cosa vuoi ottenere?",
  "Sets, reps and rest come from here. You can change them later.":
    "Da qui scegliamo serie, ripetizioni e recupero. Potrai cambiarli dopo.",
  "to start with": "per iniziare",
  "How many days a week?": "Quanti giorni a settimana?",
  "How the work is split": "Come dividiamo il lavoro",
  "Your plan": "Il tuo piano",
  "Here is your plan": "Ecco il tuo piano",
  "Add the exercises of each day.": "Aggiungi gli esercizi di ogni giorno.",
  "Ready to use. Touch an exercise to change it.":
    "Pronto da usare. Tocca un esercizio per cambiarlo.",
  "Workout name": "Nome dell'allenamento",
  "About {n} minutes": "Circa {n} minuti",
  "Write the weight at the first workout": "Il peso lo scrivi al primo allenamento",
  "The same week, again and again.": "La stessa settimana, sempre uguale.",
  "Two weeks in turn, again and again.": "Due settimane alternate, sempre così.",
  "A cycle of {n} weeks, then again with the new weights.":
    "Un ciclo di {n} settimane, poi ricomincia coi pesi nuovi.",
  "How do the weeks change?": "Come cambiano le settimane?",
  "Week {n}": "Settimana {n}",
  "Wk {n}": "Sett. {n}",
  "Touch a week to change it.": "Tocca una settimana per cambiarla.",
  Weeks: "Settimane",
  "Written by hand.": "Scritta a mano.",
  "Back to the automatic week": "Torna alla settimana automatica",
  "Monday {day}": "Lunedì {day}",
  "Today, {day}": "Oggi, {day}",
  "{weight} a week · the last one lighter":
    "{weight} a settimana · l'ultima più leggera",
  "A rep more each week": "Una ripetizione in più a settimana",
  "All set": "Tutto pronto",
  "It starts": "Si comincia",
  "days a week": "giorni a sett.",
  week: "settimana",
  weeks: "settimane",
  exercises: "esercizi",
  "My plans": "I miei piani",
  "always the same": "sempre uguale",
  "New guided plan": "Nuovo piano guidato",
  "From {day}": "Dal {day}",
  Edit: "Modifica",
  "Move up": "Sposta su",
  "Move down": "Sposta giù",
  Swap: "Cambia",
  "Add exercise": "Aggiungi esercizio",
  "More muscle": "Più muscoli",
  "More strength": "Più forza",
  "Tone up and lose weight": "Tonificare e dimagrire",
  "Get back in shape": "Rimettermi in forma",
  "Full body A": "Total body A",
  "Full body B": "Total body B",
  "Chest, shoulders, triceps": "Petto, spalle, tricipiti",
  "Back, biceps": "Schiena, bicipiti",
  "Legs, core": "Gambe, addome",
  "Upper body A": "Parte alta A",
  "Upper body B": "Parte alta B",
  "Lower body A": "Parte bassa A",
  "Lower body B": "Parte bassa B",
  "Arms, core": "Braccia, addome",
  "Workout {letter}": "Allenamento {letter}",
  // src/gym/RunnerStep.tsx, runPace.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-452, approved 2026-11-11)
  "Pace@@run": "Ritmo",
  "Intermediate@@runner": "Intermedio",
  "Expert@@runner": "Esperto",
  Yes: "Sì",
  "Your runs say {pace} over {race}: update the paces?":
    "Le tue corse dicono {pace} sui {race}: aggiorno i ritmi?",
  "From your {pace} over {race} and your long run of {long}.":
    "Dal tuo {pace} sui {race} e dal tuo lungo di {long}.",
  "How do you run today?": "Come corri oggi?",
  "Make my paces": "Fai i miei ritmi",
  "Two answers and the plan's paces are yours.":
    "Due risposte e i ritmi del piano sono i tuoi.",
  "Your paces": "I tuoi ritmi",
  "at {pace}": "a {pace}",
  "{race} in {time}": "{race} in {time}",
  "At the end of each cycle": "A fine ciclo",
  "Easy: your pace over {race} + {easy}. Long: + {long}. Intervals of 400 m: − {intervals}. The long run starts from yours and grows {step} a week; the easy run is about half of it.":
    "Lenta: il tuo ritmo sui {race} + {easy}. Lungo: + {long}. Ripetute da 400 m: − {intervals}. Il lungo parte dal tuo e cresce di {step} a settimana; la lenta è circa metà del lungo.",
  "How I work them out": "Come li calcolo",
  "I don't know: I'll pick my level": "Non lo so: scelgo il mio livello",
  "I look at your runs: if you got faster, I propose new paces.":
    "Guardo le tue corse: se sei migliorato, ti propongo ritmi nuovi.",
  "The longest run you do without strain": "La corsa più lunga che fai senza fatica",
  "Your long run, today": "Il tuo lungo, oggi",
  "Your pace over {race}": "Il tuo ritmo sui {race}",
  "minutes per km": "minuti al km",
  "minutes per mile": "minuti al miglio",
  "{n} minutes": "{n} minuti",
  Beginner: "Principiante",
  // src/gym/SportsDoor.tsx, bodyweight.ts, GymPlanWizard.tsx (TASK-461 A2, approved 2026-11-11)
  "What do you want to train?": "Cosa vuoi allenare?",
  "Choose one or more. Then we guide you in 5 steps.":
    "Scegline uno o più. Poi ti guidiamo in 5 passi.",
  // src/gym/PlanTable.tsx (TASK-506 part A: the plan as a table; approved by the user on 2026-11-23)
  Table: "Tabella",
  "No exercises yet.": "Ancora nessun esercizio.",
  "Change week {n}": "Cambia la settimana {n}",
  "{unit} · touch a week to change it": "{unit} · tocca una settimana per cambiarla",
  // src/gym/NextWorkout.tsx, GymPlans.tsx (TASK-506 part C: the next workout in «My plans»; approved by the user on 2026-11-23)
  Tomorrow: "Domani",
  "+ 1 more": "+ 1 altro",
  "+ {n} more": "+ altri {n}",
  "This week: {done} of {total} done": "Questa settimana: {done} di {total} fatti",
  "With weights and machines": "Con pesi e macchine",
  Bodyweight: "Corpo libero",
  "At home or in the park, no equipment": "A casa o al parco, senza attrezzi",
  Mountains: "Montagna",
  "Hikes and trips, more climb each week": "Hike e gite, dislivello che cresce",
  "Next · 1 chosen": "Avanti · 1 scelto",
  "Next · {n} chosen": "Avanti · {n} scelti",
  "More each week": "Di più ogni settimana",
  "+1 rep, +5 s held; week {n} lighter":
    "+1 ripetizione, +5 s nei tenuti; la {n}ª più leggera",
  "Without weights you grow with reps and seconds.":
    "Senza pesi si cresce con le ripetizioni e i secondi.",
  "with the hardest exercises": "con gli esercizi più duri",
  "What do you have?": "Cosa hai a disposizione?",
  "A pull-up bar": "Una sbarra",
  "Bar and dip bars": "Sbarra e parallele",
  "With the bar we add pull-ups, with the dip bars the dips.":
    "Con la sbarra aggiungiamo trazioni, con le parallele i dip.",
  "How many days for each sport?": "Quanti giorni per ogni sport?",
  "Already spread out, with rest in between. Touch a day to change it.":
    "Già alternati, col riposo in mezzo. Tocca un giorno per cambiarlo.",
  "The whole body, {n} times a week. Touch an exercise to change it.":
    "Tutto il corpo, {n} volte a settimana. Tocca un esercizio per cambiarlo.",
  "No equipment": "Nessun attrezzo",
  "A cycle of {n} weeks, then it starts again from where you got to.":
    "Un ciclo di {n} settimane, poi riparte da dove sei arrivato.",
  "{a} and {b}, for example.": "{a} e {b}, per esempio.",
  "Bodyweight · A": "Corpo libero · A",
  "Bodyweight · B": "Corpo libero · B",
  // src/gym/outingDay.ts, PlanTodayCard.tsx, TargetSteps.tsx, GymPlanWizard.tsx (TASK-461 B and C, approved 2026-11-11)
  "Long walk": "Camminata lunga",
  "Long hike": "Hike lungo",
  "Long ride": "Lungo in bici",
  "Long swim": "Nuotata lunga",
  "Long paddle": "Uscita lunga in canoa",
  "Easy walk": "Camminata facile",
  "Easy hike": "Hike facile",
  "Easy ride": "Uscita facile in bici",
  "Easy swim": "Nuotata facile",
  "Easy paddle": "Canoa facile",
  "Bike intervals": "Ripetute in bici",
  "Swim sets": "Serie in vasca",
  "Paddle intervals": "Ripetute in canoa",
  "Brisk walk uphill": "Camminata svelta in salita",
  "Brisk walk": "Passo svelto",
  "Climb outing": "Uscita in salita",
  "A ride today marks the day done, even a shorter one.":
    "Una pedalata di oggi segna il giorno fatto, anche più corta.",
  "A swim today marks the day done, even a shorter one.":
    "Una nuotata di oggi segna il giorno fatto, anche più corta.",
  "A paddle today marks the day done, even a shorter one.":
    "Un'uscita in canoa di oggi segna il giorno fatto, anche più corta.",
  "A hike today marks the day done, even with less climb.":
    "Un hike di oggi segna il giorno fatto, anche con meno salita.",
  "A hike today marks the day done, even a shorter one.":
    "Un hike di oggi segna il giorno fatto, anche più corto.",
  "A walk today marks the day done, even a shorter one.":
    "Una camminata di oggi segna il giorno fatto, anche più corta.",
  "Toward {target}, week {n} of {total}.":
    "Verso i {target}, settimana {n} di {total}.",
  "Go to the day · {amount}": "Vai al giorno · {amount}",
  "Look for at least {m} m of climb": "Cerca almeno {m} m di salita",
  "Record freely and see how much climb is left.":
    "Registra libero e vedi quanta salita manca.",
  "Draw draws the hike with its distance ({distance}); the climb depends on where you start. Or record freely and see how much climb is left.":
    "Draw disegna l'hike con la distanza già scritta ({distance}); la salita dipende da dove parti. Oppure registra libero e vedi quanta salita manca.",
  "Draw the hike · {distance}": "Disegna l'hike · {distance}",
  "Record freely · {amount}": "Registra libero · {amount}",
  "Draw draws {max} at most": "Draw disegna al massimo {max}",
  "Record freely and see how much is left to {amount}, or draw {max} of shape and do the rest freely.":
    "Registra libero e vedi quanto manca ai {amount}, oppure disegna {max} di forma e il resto lo fai libero.",
  "Draw {max}": "Disegna {max}",
  "Record freely": "Registra libero",
  "Today: {day}": "Oggi: {day}",
  "Already written from your runs: {amount} on {day}.":
    "Già scritto dalle tue corse: {amount} il {day}.",
  "Already written from your walks: {amount} on {day}.":
    "Già scritto dalle tue camminate: {amount} il {day}.",
  "Already written from your hikes: {amount} on {day}.":
    "Già scritto dai tuoi hike: {amount} il {day}.",
  "Already written from your rides: {amount} on {day}.":
    "Già scritto dalle tue pedalate: {amount} il {day}.",
  "Already written from your swims: {amount} on {day}.":
    "Già scritto dalle tue nuotate: {amount} il {day}.",
  "Already written from your paddles: {amount} on {day}.":
    "Già scritto dalle tue uscite in canoa: {amount} il {day}.",
  Less: "Meno",
  "What trip do you want to do?": "Che gita vuoi fare?",
  "How much climb in one day. The plan takes you there.":
    "Quanta salita in un giorno. Il piano ti porta lì.",
  "Where do you want to get to?": "Dove vuoi arrivare?",
  "The distance of the plan's last day.": "La distanza dell'ultimo giorno del piano.",
  Swimming: "Nuoto",
  Paddling: "Canoa",
  "Other@@target": "Altro",
  "Of climb uphill. 1000 m is, for example, a hut high above the village.":
    "Di dislivello in salita. 1000 m sono, per esempio, un rifugio alto sopra il paese.",
  "Just keep fit": "Solo tenermi in forma",
  "A plan that stays the same, with no target day":
    "Un piano che resta uguale, senza un giorno obiettivo",
  "Where do you swim?": "Dove nuoti?",
  "How much climb do you do today?": "Quanta salita fai oggi?",
  "The most of the last month, in one outing.":
    "La più lunga dell'ultimo mese, in un'uscita sola.",
  "Where are you today?": "Dove sei oggi?",
  "The longest you did in the last month without stopping.":
    "Il più lungo che hai fatto nell'ultimo mese senza fermarti.",
  "I'm starting from zero": "Comincio da zero",
  "Starting from 200 m, on easy trails": "Si parte da 200 m, su sentieri facili",
  "Starting with walk-run: 1′ running and 2′ walking":
    "Si parte col cammina-corri: 1′ di corsa e 2′ a piedi",
  "Starting from {amount}": "Si parte da {amount}",
  "By when?": "Per quando?",
  "When I'm ready": "Quando sono pronto",
  "The plan counts the weeks by itself": "Il piano conta le settimane da solo",
  "The plan counts the weeks by itself: {n} weeks":
    "Il piano conta le settimane da solo: {n} settimane",
  "A date": "Una data",
  "A race, an outing: {day}": "Una gara, un'uscita: {day}",
  "In {have} weeks you get to {reach}.": "In {have} settimane arrivi a {reach}.",
  "For {target} you need {needed} weeks, you have {have}.":
    "Per {target} servono {needed} settimane, ne hai {have}.",
  "Get to {reach}": "Arriva a {reach}",
  "Move the date": "Sposta la data",
  "At most {n} weeks: choose a nearer date.":
    "Al massimo {n} settimane: scegli una data più vicina.",
  "Toward {target}": "Verso i {target}",
  "{n} weeks. The climb grows by a tenth, every 4th lighter, the last day is the trip.":
    "{n} settimane. La salita cresce di un decimo, ogni 4ª più leggera, l'ultimo giorno è la gita.",
  "{n} weeks. The long one grows by a tenth, every 4th lighter, the last day is the race.":
    "{n} settimane. Il lungo cresce di un decimo, ogni 4ª più leggera, l'ultimo giorno è la gara.",
  "Weeks: {first} · {second} · {third} … {last}":
    "Settimane: {first} · {second} · {third} … {last}",
  "Toward 5, 10, 21 or 42 km": "Verso 5, 10, 21 o 42 km",
  "Toward 3.1 · 6.2 · 13.1 · 26.2 mi": "Verso 3,1 · 6,2 · 13,1 · 26,2 mi",
  "Walking and hiking": "Camminata e hike",
  "Toward 10, 15, 20, 30 km": "Verso 10, 15, 20, 30 km",
  Cycling: "Bici",
  "Road, gravel, MTB · toward 30–150 km": "Strada, gravel, MTB · verso 30–150 km",
  "Swimming and paddling": "Nuoto e canoa",
  "Pool or open water": "Piscina o acque libere",
  "Remind me at 8": "Ricordamelo alle 8",
  "Only on the plan's days": "Solo nei giorni del piano",
  // src/gym/GymIntroSheet.tsx, GymDrawGuide.tsx (TASK-433 B, approved 2026-11-10)
  "Your plan, step by step": "Il tuo piano, passo per passo",
  "A minute to make it, then it guides you every time.":
    "Un minuto per farlo, poi ti guida ogni volta.",
  "Choose your goal and days": "Scegli obiettivo e giorni",
  "More muscle, more strength, tone up or get back in shape, 2 to 5 days.":
    "Più muscoli, più forza, tonificare o rimetterti in forma, da 2 a 5 giorni.",
  "The plan is ready": "Il piano è già pronto",
  "Exercises, sets and reps proposed: touch an exercise to change it.":
    "Esercizi, serie e ripetizioni proposti: tocca un esercizio per cambiarlo.",
  "The weeks change by themselves": "Le settimane cambiano da sole",
  "More load, more reps or weeks A / B. Here you find today's workout.":
    "Più peso, più ripetizioni o settimane A / B. Qui trovi l'allenamento di oggi.",
  "Create my plan": "Crea il mio piano",
  "How plans work": "Come funzionano i piani",
  // src/gym/RunDayEditor.tsx, runDay.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-433 C, approved 2026-11-10)
  "Go to the run · {amount}": "Vai alla corsa · {amount}",
  "Gym today instead": "Oggi palestra invece",
  "And running?": "E la corsa?",
  No: "No",
  "Touch a day to change it: gym, run or rest.":
    "Tocca un giorno per cambiarlo: palestra, corsa o riposo.",
  "Your week": "La tua settimana",
  "How much": "Quanto",
  "The same every week.": "Uguale ogni settimana.",
  "Which run": "Che corsa",
  "With the weeks": "Con le settimane",
  minutes: "minuti",
  "{values}; week {n}: {last} to recover":
    "{values}; la {n}ª settimana {last} per recuperare",
  "Easy run": "Corsa lenta",
  Intervals: "Ripetute",
  "Easy, at a pace you can talk at.": "Facile, a un ritmo in cui riesci a parlare.",
  "Easy@@run": "Lenta",
  "Fast stretches with a slow jog between.":
    "Tratti veloci con una corsetta lenta in mezzo.",
  "Long@@run": "Lungo",
  "Longer than the others, slowly.": "Più lunga delle altre, piano.",
  "easy, you can talk": "facile, parli",
  "fast + recovery": "veloce + recupero",
  "more km, slowly": "più km, piano",
  "more miles, slowly": "più miglia, piano",
  Workout: "Allenamento",
  "Only sets logged live count.":
    "Contano solo le serie segnate durante l'allenamento.",
  // src/screens/ChooseScreen.tsx (TASK-375)
  "No shapes on the slopes: MuW records your day.":
    "Niente forme sulle piste: MuW registra la tua giornata.",
  Title: "Titolo",
  "Give it a name": "Dalle un nome",
  "How did it go?": "Com'è andata?",
  Activity: "Attività",
  Everyone: "Tutti",
  "Only me": "Solo io",
  "Who can see it": "Chi può vederla",
  "Tag people": "Tagga persone",
  "Remove photo {n}": "Togli la foto {n}",
  "Add photo": "Aggiungi foto",
  "This photo could not be kept on the phone. Try again.":
    "Questa foto non si è potuta tenere sul telefono. Riprova.",

  // «Explore»: src/explore/* (TASK-210, parte C)
  "ASK FOR A ROUTE": "CHIEDI UN PERCORSO",
  "A shape through real places {place}. Tap one to make it.":
    "Una forma che passa per posti veri {place}. Toccane una per farla.",
  Food: "Cibo",
  "Famous Places": "Posti famosi",
  Romantic: "Romantico",
  "Best Views": "Panorami",
  Shopping: "Shopping",
  Culture: "Cultura",
  Nightlife: "Vita notturna",
  "Hidden Gems": "Angoli nascosti",
  Running: "Corsa",
  Walking: "Passeggiata",
  Family: "Famiglia",
  Photography: "Fotografia",
  "Local Experience": "Vita locale",
  "More categories": "Altre categorie",
  "More…": "Altre…",
  "{count} more": "altre {count}",
  "OR IN YOUR WORDS": "O CON PAROLE TUE",
  "From {where}. Name a city in the words to go elsewhere.":
    "Si parte {where}. Scrivi una città nelle parole per andare altrove.",
  "Make my route": "Crea il mio percorso",
  "EXAMPLES IN {city}": "ESEMPI A {city}",
  "No recommended routes here yet: shapes of {distance} from the centre, drawn now.":
    "Qui non ci sono ancora percorsi consigliati: forme di {distance} dal centro, disegnate adesso.",
  "Three first, more while you choose.": "Prima tre, altre mentre scegli.",
  "Starting within {distance} of {place}": "Con partenza entro {distance} da {place}",
  "your start": "dove sei",
  "Loading routes…": "Carico i percorsi…",
  "Choose a start first: the routes are the ones near it.":
    "Scegli prima una partenza: i percorsi sono quelli vicini.",
  "The routes could not load. Check the connection and try again.":
    "I percorsi non si sono caricati. Controlla la connessione e riprova.",
  // src/explore/IdeasFromEurope.tsx, themedIdeas.ts, ThemedCard.tsx: our ideas
  "IDEAS FROM EUROPE": "IDEE DALL'EUROPA",
  "Make it near me": "Fallo vicino a me",
  Rome: "Roma",
  Paris: "Parigi",
  London: "Londra",
  Barcelona: "Barcellona",
  Amsterdam: "Amsterdam",
  Lisbon: "Lisbona",
  Prague: "Praga",
  Berlin: "Berlino",
  // src/explore/presets.ts: the cities to tap in «Explore» (TASK-508)
  "New York": "New York",
  Tokyo: "Tokyo",
  Milan: "Milano",
  Torino: "Torino",
  Dubai: "Dubai",
  Sydney: "Sydney",
  "San Francisco": "San Francisco",
  "Getting directions…": "Prendo le indicazioni…",
  CITY: "CITTÀ",
  "Type a city or a place": "Scrivi una città o un posto",
  "No city or place matches “{typed}”.":
    "Nessuna città o posto corrisponde a “{typed}”.",
  "The search did not answer. Try again.": "La ricerca non ha risposto. Riprova.",
  "A city you chose before": "Una città scelta prima",
  "The routes near your start": "I percorsi vicino alla tua partenza",
  "{title} · {city} · looks {percent}% like it":
    "{title} · {city} · somiglia al {percent}%",
  "Loading the route…": "Carico il percorso…",
  "The route could not load. Try again.": "Il percorso non si è caricato. Riprova.",
  "Drawing a {distance} {title}…": "Disegno {title} da {distance}…",
  "The GPX could not be made. Try again.": "Il GPX non si è potuto creare. Riprova.",
  "It passes by none of the {found} {theme} found: the shape did not fit near them.":
    "Non passa per nessuno dei {found} {theme} trovati: la forma non ci stava vicino.",
  "Passes by {passed} of the {found} {theme} found:":
    "Passa per {passed} dei {found} {theme} trovati:",
  "Back to Explore": "Torna a Explore",
  "MEANWHILE, FROM THE FEED": "INTANTO, DAL FEED",
  "The first time in a city the map has to download: it can take a minute. The shapes show up above as they are ready.":
    "La prima volta in una città la mappa va scaricata: può volerci un minuto. Le forme compaiono qui sopra man mano che sono pronte.",
  "The shapes of this city are ready above.":
    "Le forme di questa città sono pronte qui sopra.",
  "Maps: {credit}": "Mappe: {credit}",
  "City centre": "Centro città",
  "The API did not answer. Check the connection and try again.":
    "Il server non ha risposto. Controlla la connessione e riprova.",
  "The map of this area could not be loaded for directions. Try again later.":
    "La mappa di questa zona non si è caricata per le indicazioni. Riprova più tardi.",
  "This route is not on the map the API has: it has no directions.":
    "Questo percorso non è sulla mappa del server: non ha indicazioni.",
  "The directions could not be found. Try again.":
    "Le indicazioni non si sono trovate. Riprova.",
  "The API answered without directions. It may be out of date.":
    "Il server ha risposto senza indicazioni. Potrebbe non essere aggiornato.",
  "near your start": "vicino a te",
  "near {place}": "vicino a {place}",
  "in {city}": "a {city}",
  "e.g. a romantic heart, famous places, food 8 km":
    "es. un cuore romantico, posti famosi, cibo 8 km",
  "e.g. a romantic heart in {city}, 8 km": "es. un cuore romantico a {city}, 8 km",
  // «Sport»: src/settings/{SportSetting,SportButton}.tsx, sport.ts, and the voice
  // of «Data»: src/voice/VoiceSetting.tsx (TASK-210, parte E)
  SPORT: "SPORT",
  Soon: "In arrivo",
  "{sport}, coming soon": "{sport}, in arrivo",
  "Sport, {sport}": "Sport, {sport}",
  "Changes the sport": "Cambia lo sport",
  // The families of the sport panel: src/settings/sportFamilies.ts
  "On foot": "A piedi",
  "On wheels": "Su ruote",
  "Other@@sport": "Altro",
  Sport: "Sport",
  Default: "Predefinita",
  "Voice language and voice: {language}, {voice}": "Lingua e voce: {language}, {voice}",
  "Changes the language and the voice": "Cambia la lingua e la voce",
  Listen: "Ascolta",
  "Says a turn with this voice": "Annuncia una svolta con questa voce",
  "Turn on Voice to listen": "Attiva «Voce» per ascoltare",
  "App language": "Lingua dell'app",
  "This phone did not list its voices: its own voice speaks.":
    "Questo telefono non ha elencato le sue voci: parla la sua voce predefinita.",
  "This phone has no {language} voice: the voice speaks English.":
    "Questo telefono non ha una voce per {language}: la voce parla inglese.",
  "{language} · Enhanced": "{language} · Migliorata",

  // The titles of the three pages: src/screens/pageTitles.ts (TASK-210, parte G)
  Feed: "Feed",
  Draw: "Disegna",
  Explore: "Esplora",

  // src/feed/FeedPost.tsx (TASK-118: a member's drawing without a place)
  "{user}: {title}. {facts}.": "{user}: {title}. {facts}.",

  // The shapes' names, the map and «Explore»: src/route/shapeWords.ts,
  // src/map/mapPage.ts, src/explore/{ExploreScreen,ThemedCard}.tsx
  // (TASK-210, parte F)
  "{list} or {last}": "{list} o {last}",
  "Start here": "Parti da qui",
  "NEAR {city}": "VICINO A {city}",
  here: "qui",

  // src/explore/RecommendedRow.tsx (TASK-092)
  RECOMMENDED: "CONSIGLIATI",

  // src/social/ReportMenu.tsx, BlockedPeople.tsx (TASK-121: report and block)
  More: "Altro",
  "Report or block": "Segnala o blocca",
  Report: "Segnala",
  "Block {user}": "Blocca {user}",
  "Why are you reporting this?": "Perché lo segnali?",
  Spam: "Spam",
  "Offensive or hateful": "Offensivo o d'odio",
  "Harassment or bullying": "Molestie o bullismo",
  "Nudity or sexual content": "Nudità o contenuti sessuali",
  "Something else": "Altro motivo",
  "Remove my tag": "Togli il mio tag",
  "Your tag was removed.": "Il tuo tag è stato tolto.",
  "Thanks for telling us. We will look at it.":
    "Grazie per avercelo detto. Lo controlleremo.",
  "Block {user}?": "Bloccare {user}?",
  "You will not see each other's drawings, comments, messages or profile, any follow between you ends, the tags between you are removed and your conversation is deleted. They are not told.":
    "Non vedrete più i disegni, i commenti, i messaggi e il profilo l'uno dell'altro, ogni follow fra voi finisce, i tag fra voi vengono tolti e la vostra conversazione viene cancellata. Non riceverà alcun avviso.",
  Block: "Blocca",
  "Sending…": "Invio…",
  "This is not available any more.": "Non è più disponibile.",
  "Blocked people": "Persone bloccate",
  "You have not blocked anyone.": "Non hai bloccato nessuno.",
  Unblock: "Sblocca",
  "Unblock {name}": "Sblocca {name}",
  "You blocked {user}. Unblock them from Blocked people in Settings.":
    "Hai bloccato {user}. Puoi sbloccarlo da Persone bloccate nelle Impostazioni.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts (TASK-262: push sent)
  "Push notifications tell you at once about follow requests, new followers, reactions, comments and tags. Email notifications sends the same news in one email a day at most. Email when I'm away: one email if you don't open MuW for 2 weeks.":
    "Le notifiche push ti avvisano subito di richieste di follow, nuovi follower, reazioni, commenti e tag. Le Notifiche email mandano le stesse novità in una email al giorno al massimo. Email quando sono via: una email se non apri MuW per 2 settimane.",
  "Push notifications are off. Tap to turn them on.":
    "Le notifiche push sono spente. Tocca per accenderle.",
  "Notifications are off for MuW on this phone. Allow them in Settings to turn this on.":
    "Le notifiche di MuW sono spente su questo telefono. Consentile nelle Impostazioni per attivarle.",

  // src/paddle/PaddleExplore.tsx (TASK-269)
  Lakes: "Laghi",
  Sea: "Mare",
  "Suggested near {place}": "Consigliati vicino a {place}",
  "Suggested near where you usually start": "Consigliati vicino a dove parti di solito",
  "Suggested near your start": "Consigliati vicino alla tua partenza",

  // src/stretch (TASK-285 part B)
  "Quad stretch": "Stretching del quadricipite",
  "Stand tall. Pull one heel toward your glutes, knees together.":
    "In piedi, dritto. Porta un tallone verso il gluteo, ginocchia unite.",
  "Hamstring stretch": "Stretching del posteriore della coscia",
  "Put one heel forward, toes up. Lean from the hips, back straight.":
    "Un tallone avanti, punta in su. Piegati dalle anche, schiena dritta.",
  "Calf stretch": "Stretching del polpaccio",
  "Step back, heel down. Lean toward the wall until the calf pulls.":
    "Un passo indietro, tallone a terra. Spingi verso il muro finché il polpaccio tira.",
  "Hip flexor stretch": "Stretching dei flessori dell'anca",
  "Kneel on one knee. Push your hips forward, chest up.":
    "In ginocchio su una gamba. Spingi il bacino in avanti, petto in alto.",
  "Glute stretch": "Stretching del gluteo",
  "Cross one ankle over the other knee. Sit back as if into a chair.":
    "Incrocia una caviglia sull'altro ginocchio. Siediti indietro come su una sedia.",
  // src/stretch, the routines (TASK-466 part B)
  "Neck stretch": "Stretching del collo",
  "Stand tall. Let your chin drop toward your chest, shoulders low.":
    "In piedi, dritto. Lascia scendere il mento verso il petto, spalle basse.",
  "Overhead reach": "Allungamento in alto",
  "Reach both arms up high. Grow tall, chest open.":
    "Porta le braccia in alto. Allungati, petto aperto.",
  "Shoulder stretch": "Stretching della spalla",
  "Bring one arm across your chest. Pull it in with the other hand.":
    "Porta un braccio davanti al petto. Tiralo a te con l'altra mano.",
  "Chest opener": "Apertura del petto",
  "Clasp your hands behind your back. Lift them a little, chest out.":
    "Intreccia le mani dietro la schiena. Alzale un poco, petto in fuori.",
  "Triceps stretch": "Stretching del tricipite",
  "Raise one elbow, hand down your back. Press the elbow back gently.":
    "Alza un gomito, la mano scende sulla schiena. Spingi piano il gomito indietro.",
  "Upper back stretch": "Stretching della parte alta della schiena",
  "Reach your arms forward, hands together. Round your back, head down.":
    "Braccia avanti, mani unite. Arrotonda la schiena, testa giù.",
  "Forward fold": "Piegamento in avanti",
  "Fold forward from the hips. Let your arms hang, knees soft.":
    "Piegati in avanti dalle anche. Lascia pendere le braccia, ginocchia morbide.",
  "Cat stretch": "Stretching del gatto",
  "On hands and knees. Round your back up, let your head drop.":
    "A quattro zampe. Inarca la schiena verso l'alto, lascia cadere la testa.",
  "Child's pose": "Posizione del bambino",
  "Sit back on your heels. Reach your arms forward, forehead down.":
    "Siediti sui talloni. Allunga le braccia in avanti, fronte giù.",
  "Knee hug": "Ginocchio al petto",
  "Stand on one leg. Hug the other knee to your chest.":
    "In piedi su una gamba. Stringi l'altro ginocchio al petto.",
  // src/stretch, the new exercises (TASK-520 part B)
  "Thread the needle": "Infila l'ago",
  "On all fours, slide one arm under your body. Rest your shoulder down.":
    "A quattro zampe, fai scivolare un braccio sotto il corpo. Appoggia la spalla a terra.",
  "Side child's pose": "Posizione del bambino di lato",
  "From child's pose, walk both hands to one side. Breathe into your ribs.":
    "Dalla posizione del bambino, sposta le mani da un lato. Respira nelle costole.",
  "Wrist stretch, palm up": "Stretching del polso, palmo in su",
  "Arm straight, palm up. Gently pull your fingers back with the other hand.":
    "Braccio teso, palmo in su. Con l'altra mano tira piano le dita verso di te.",
  "Wrist stretch, palm down": "Stretching del polso, palmo in giù",
  "Arm straight, palm down. Gently press the back of your hand toward you.":
    "Braccio teso, palmo in giù. Spingi piano il dorso della mano verso di te.",
  "Biceps stretch": "Stretching del bicipite",
  "Palm on a wall behind you, arm straight. Turn your chest away.":
    "Palmo su un muro dietro di te, braccio teso. Gira il petto dall'altra parte.",
  "Doorway chest stretch": "Stretching del petto alla porta",
  "Forearm on a door frame, elbow at shoulder height. Step through gently.":
    "Avambraccio sullo stipite, gomito all'altezza della spalla. Fai piano un passo avanti.",
  Sphinx: "Sfinge",
  "Lie on your belly, forearms down. Lift your chest gently.":
    "Sdraiati a pancia in giù, avambracci a terra. Solleva piano il petto.",
  "Seated twist": "Torsione da seduto",
  "Sit tall, one knee bent over the other leg. Turn toward the bent knee.":
    "Siediti dritto, un ginocchio piegato sopra l'altra gamba. Gira verso il ginocchio piegato.",
  "Lizard lunge": "Affondo della lucertola",
  "From a low lunge, both hands inside your front foot. Sink your hips.":
    "Da un affondo basso, tutte e due le mani all'interno del piede davanti. Lascia scendere il bacino.",
  "Deep squat": "Squat profondo",
  "Feet wide, sink low, heels down. Elbows press your knees open.":
    "Piedi larghi, scendi in basso, talloni a terra. I gomiti spingono le ginocchia in fuori.",
  "Seated figure four": "Figura a quattro da seduto",
  "Sit on a chair, ankle over the other knee. Lean forward, back long.":
    "Seduto su una sedia, una caviglia sull'altro ginocchio. Piegati in avanti, schiena lunga.",
  "Bent-knee calf stretch": "Polpaccio a ginocchio piegato",
  "Step back, bend both knees. Keep the back heel down.":
    "Un passo indietro, piega tutte e due le ginocchia. Tieni a terra il tallone dietro.",
  "90/90 hips": "Anche 90/90",
  "Sit with both knees bent at right angles, one in front, one to the side. Sit tall.":
    "Siediti con le ginocchia piegate ad angolo retto, una davanti e una di lato. Schiena dritta.",
  "Figure four": "Figura a quattro",
  "On your back, ankle over the other knee. Pull that thigh toward you.":
    "Sulla schiena, una caviglia sull'altro ginocchio. Tira quella coscia verso di te.",
  Pigeon: "Piccione",
  "Front shin across your mat, back leg long. Fold forward over it.":
    "Lo stinco davanti di traverso sul tappetino, la gamba dietro lunga. Piegati in avanti sopra.",
  "Seated forward fold": "Piegamento in avanti da seduto",
  "Sit with legs straight. Fold forward from your hips, back long.":
    "Siediti a gambe tese. Piegati in avanti dalle anche, schiena lunga.",
  "Lying hamstring stretch": "Stretching del posteriore da sdraiato",
  "On your back, raise one straight leg. Hold behind your thigh.":
    "Sulla schiena, alza una gamba tesa. Tienila da dietro la coscia.",
  "Side-lying quad": "Quadricipite sul fianco",
  "Lie on your side. Pull your top heel toward your glutes.":
    "Sdraiati su un fianco. Porta il tallone di sopra verso il gluteo.",
  "Half split": "Mezza spaccata",
  "Kneel, front leg straight, toes up. Fold over it with a long back.":
    "In ginocchio, gamba davanti tesa, punta in su. Piegati sopra con la schiena lunga.",
  "Toe stretch": "Stretching delle dita dei piedi",
  "Kneel with your toes tucked under. Sit back gently on your heels.":
    "In ginocchio con le dita dei piedi puntate a terra. Siediti piano sui talloni.",
  "Shin stretch": "Stretching dello stinco",
  "Kneel with the tops of your feet flat. Sit back on your heels.":
    "In ginocchio con il dorso dei piedi a terra. Siediti sui talloni.",
  "Downward dog": "Cane a testa in giù",
  "Hands and feet down, hips high. Press your heels toward the floor.":
    "Mani e piedi a terra, bacino in alto. Spingi i talloni verso terra.",
  "Legs up the wall": "Gambe al muro",
  "Lie down with your legs resting up a wall. Arms relaxed.":
    "Sdraiati con le gambe appoggiate in alto a un muro. Braccia rilassate.",
  "Resting breath": "Respiro a riposo",
  "Lie on your back, eyes closed. Breathe slowly into your belly.":
    "Sdraiati sulla schiena, occhi chiusi. Respira piano nella pancia.",
  "Chin tuck": "Mento indietro",
  "Draw your chin straight back, then release. Eyes forward.":
    "Porta il mento dritto indietro, poi rilascia. Sguardo avanti.",
  "Arm circles": "Cerchi con le braccia",
  "Swing your arms in big, slow circles. Change direction halfway.":
    "Fai grandi cerchi lenti con le braccia. A metà cambia verso.",
  "Shoulder rolls": "Rotazioni delle spalle",
  "Roll your shoulders up, back and down. Slow and wide.":
    "Ruota le spalle in su, indietro e in giù. Lento e ampio.",
  "Wrist circles": "Cerchi con i polsi",
  "Make slow circles with both wrists. Change direction halfway.":
    "Fai cerchi lenti con tutti e due i polsi. A metà cambia verso.",
  "Cat–cow": "Gatto e mucca",
  "On all fours, round your back, then let it dip. Move with your breath.":
    "A quattro zampe, arrotonda la schiena, poi lasciala scendere. Muoviti col respiro.",
  "Pelvic tilt": "Basculamento del bacino",
  "Lie on your back, knees bent. Press your lower back down, then release.":
    "Sdraiati sulla schiena, ginocchia piegate. Premi la zona lombare a terra, poi rilascia.",
  Bridge: "Ponte",
  "On your back, knees bent. Lift your hips, then lower slowly.":
    "Sulla schiena, ginocchia piegate. Solleva il bacino, poi scendi piano.",
  "Leg swings": "Slanci della gamba",
  "Hold on to something. Swing one leg forward and back, relaxed.":
    "Tieniti a qualcosa. Fai oscillare una gamba avanti e indietro, rilassata.",
  "Lunge with reach": "Affondo con braccia in alto",
  "Step into a lunge and reach both arms up. Step back and switch.":
    "Fai un affondo e porta le braccia in alto. Torna indietro e cambia.",
  "Calf raises": "Sollevamenti sulle punte",
  "Rise onto your toes, then lower slowly. Hold on if you need to.":
    "Sali sulle punte, poi scendi piano. Tieniti se serve.",
  "Ankle circles": "Cerchi con la caviglia",
  "Lift one foot and draw slow circles with your ankle.":
    "Solleva un piede e disegna cerchi lenti con la caviglia.",
  Inchworm: "Bruco",
  "Fold down, walk your hands out to a plank, then walk them back.":
    "Piegati in giù, cammina con le mani fino alla plank, poi torna indietro.",
  "Neck side tilt": "Inclinazione laterale del collo",
  "Tilt one ear toward your shoulder. Keep both shoulders low.":
    "Inclina un orecchio verso la spalla. Tieni basse tutte e due le spalle.",
  "Neck turn": "Rotazione del collo",
  "Turn your head to look over one shoulder. Chin level.":
    "Gira la testa per guardare oltre una spalla. Mento dritto.",
  "Goalpost arms": "Braccia a candelabro",
  "Elbows at shoulder height, hands up. Draw your elbows back, chest open.":
    "Gomiti all'altezza delle spalle, mani in su. Porta indietro i gomiti, petto aperto.",
  "Standing side bend": "Piegamento laterale in piedi",
  "Reach one arm overhead and lean to the other side. Hips still.":
    "Porta un braccio sopra la testa e piegati dall'altro lato. Bacino fermo.",
  "Lying twist": "Torsione da sdraiato",
  "Lying down, drop both knees to one side. Shoulders stay on the floor.":
    "Da sdraiato, lascia cadere le ginocchia da un lato. Le spalle restano a terra.",
  "Sit with the soles of your feet together. Let your knees fall open.":
    "Siediti con le piante dei piedi unite. Lascia aprire le ginocchia.",
  Frog: "Rana",
  "On all fours, knees wide. Push your hips gently back.":
    "A quattro zampe, ginocchia larghe. Spingi piano il bacino indietro.",
  "Side lunge": "Affondo laterale",
  "Feet wide, shift your weight into one bent knee. Other leg straight.":
    "Piedi larghi, sposta il peso su un ginocchio piegato. L'altra gamba tesa.",
  "Wide-leg forward fold": "Piegamento a gambe larghe",
  "Feet wide, fold forward from the hips. Hands to the floor.":
    "Piedi larghi, piegati in avanti dalle anche. Mani a terra.",
  "Arm openers": "Aperture delle braccia",
  "Hug yourself, then open your arms wide. Squeeze your shoulder blades.":
    "Abbracciati, poi apri bene le braccia. Stringi le scapole.",
  "Open book": "Libro aperto",
  "Lie on your side, knees bent. Open your top arm wide and follow it with your eyes.":
    "Sdraiati su un fianco, ginocchia piegate. Apri bene il braccio di sopra e seguilo con lo sguardo.",
  "Trunk turns": "Torsioni del busto",
  "Feet wide, turn your upper body side to side. Let your arms swing.":
    "Piedi larghi, gira il busto da un lato all'altro. Lascia oscillare le braccia.",
  "Knee sways": "Ginocchia a pendolo",
  "Lying, knees bent and feet wide. Let your knees sway side to side.":
    "Da sdraiato, ginocchia piegate e piedi larghi. Lascia oscillare le ginocchia da un lato all'altro.",
  "Hip circles": "Cerchi con il bacino",
  "Hands on hips, draw big slow circles. Change direction halfway.":
    "Mani sui fianchi, disegna grandi cerchi lenti. A metà cambia verso.",
  // end of TASK-520 part B
  // src/yoga/exercisesYoga.ts (TASK-531 part A: the yoga poses, approved by the user
  // on 2026-12-02; Mountain, Chair, Dolphin, Boat and Fish are already above)
  "Warrior I": "Guerriero I",
  "Warrior II": "Guerriero II",
  "Warrior III": "Guerriero III",
  "Reverse warrior": "Guerriero rovesciato",
  Triangle: "Triangolo",
  "Extended side angle": "Angolo laterale esteso",
  Pyramid: "Piramide",
  "Low lunge": "Affondo basso",
  "High lunge": "Affondo alto",
  Goddess: "Dea",
  Tree: "Albero",
  Eagle: "Aquila",
  "Half moon": "Mezza luna",
  Dancer: "Danzatore",
  Plank: "Plank",
  "Low plank": "Plank basso",
  "Side plank": "Plank laterale",
  Cobra: "Cobra",
  "Upward dog": "Cane a testa in su",
  Locust: "Locusta",
  Bow: "Arco",
  Camel: "Cammello",
  "Puppy pose": "Posizione del cucciolo",
  "Easy seat": "Seduta facile",
  Staff: "Bastone",
  "Head to knee": "Testa al ginocchio",
  "Cow face": "Muso di vacca",
  Hero: "Eroe",
  "Reverse table": "Tavolo rovesciato",
  "Happy baby": "Bambino felice",
  "Reclined butterfly": "Farfalla sdraiata",
  Crow: "Corvo",
  "Stand tall, feet together, arms by your sides. Grow up through the top of your head.":
    "In piedi, dritto, piedi uniti, braccia lungo i fianchi. Allungati verso l'alto dalla sommità della testa.",
  "Bend your knees as if sitting back on a chair. Reach your arms up.":
    "Piega le ginocchia come per sederti su una sedia. Porta le braccia in alto.",
  "Step one foot back and bend your front knee. Hips face forward, arms up.":
    "Porta un piede indietro e piega il ginocchio davanti. Bacino rivolto in avanti, braccia in alto.",
  "Feet wide, bend your front knee. Arms out level, look over your front hand.":
    "Piedi larghi, piega il ginocchio davanti. Braccia aperte in linea, guarda oltre la mano davanti.",
  "Stand on one leg and tip forward. Back leg and body in one line.":
    "In piedi su una gamba, inclinati in avanti. Gamba dietro e corpo su una sola linea.",
  "From warrior II, slide your back hand down the back leg. Reach your front arm up and back.":
    "Dal guerriero II, fai scivolare la mano dietro lungo la gamba dietro. Porta il braccio davanti in alto e indietro.",
  "Feet wide, both legs straight. Reach down to your front shin, other arm up.":
    "Piedi larghi, tutte e due le gambe tese. Scendi con la mano verso lo stinco davanti, l'altro braccio in alto.",
  "From warrior II, forearm on your front thigh. Reach your top arm over your ear.":
    "Dal guerriero II, avambraccio sulla coscia davanti. Allunga il braccio di sopra oltre l'orecchio.",
  "Take a short step back, both legs straight. Fold over your front leg with a long back.":
    "Fai un passo corto indietro, tutte e due le gambe tese. Piegati sulla gamba davanti con la schiena lunga.",
  "Front knee over the ankle, back knee on the floor. Lift your chest, arms up.":
    "Ginocchio davanti sopra la caviglia, ginocchio dietro a terra. Solleva il petto, braccia in alto.",
  "Front knee bent, back leg straight, heel up. Reach your arms up.":
    "Ginocchio davanti piegato, gamba dietro tesa, tallone sollevato. Porta le braccia in alto.",
  "Feet wide, toes out. Bend your knees over your toes, elbows bent, palms forward.":
    "Piedi larghi, punte in fuori. Piega le ginocchia sopra le punte, gomiti piegati, palmi in avanti.",
  "Stand on one leg, other foot on your calf or inner thigh, never on the knee. Hands together.":
    "In piedi su una gamba, l'altro piede sul polpaccio o all'interno della coscia, mai sul ginocchio. Mani unite.",
  "Cross one thigh over the other and sink. Cross your arms, elbows up.":
    "Incrocia una coscia sopra l'altra e scendi. Incrocia le braccia, gomiti in alto.",
  "Front hand on the floor, lift your back leg level. Open your chest to the side.":
    "Mano davanti a terra, solleva la gamba dietro in orizzontale. Apri il petto di lato.",
  "Stand on one leg and hold the other foot behind you. Kick into your hand and tip forward.":
    "In piedi su una gamba, prendi l'altro piede dietro di te. Spingi il piede nella mano e inclinati in avanti.",
  "Hands under your shoulders, body in one line from head to heels. Keep your belly firm.":
    "Mani sotto le spalle, corpo su una sola linea dalla testa ai talloni. Tieni la pancia soda.",
  "From plank, lower halfway down. Elbows close to your ribs.":
    "Dal plank, scendi a metà. Gomiti vicini alle costole.",
  "From plank, turn onto one hand and the side of one foot. Top arm up.":
    "Dal plank, girati su una mano e sul lato di un piede. Braccio di sopra in alto.",
  "Lie on your belly, hands under your shoulders. Lift your chest, elbows soft.":
    "Sdraiati a pancia in giù, mani sotto le spalle. Solleva il petto, gomiti morbidi.",
  "From your belly, press up with straight arms. Thighs off the floor, chest forward.":
    "Da pancia in giù, spingiti su a braccia tese. Cosce staccate da terra, petto in avanti.",
  "Lie on your belly, arms by your sides. Lift your chest, arms and legs.":
    "Sdraiati a pancia in giù, braccia lungo i fianchi. Solleva petto, braccia e gambe.",
  "Lie on your belly and hold both ankles. Kick into your hands to lift chest and thighs.":
    "Sdraiati a pancia in giù e prendi tutte e due le caviglie. Spingi i piedi nelle mani per sollevare petto e cosce.",
  "Kneel tall, hands on your lower back. Lift your chest and lean back gently.":
    "In ginocchio, dritto, mani sulla parte bassa della schiena. Solleva il petto e inclinati piano indietro.",
  "Forearms on the floor, hips up and back. Let your head hang between your arms.":
    "Avambracci a terra, bacino in alto e indietro. Lascia pendere la testa tra le braccia.",
  "On all fours, walk your hands forward. Hips over your knees, chest toward the floor.":
    "A quattro zampe, cammina con le mani in avanti. Bacino sopra le ginocchia, petto verso terra.",
  "Sit cross-legged, hands on your knees. Sit tall, shoulders soft.":
    "Siediti a gambe incrociate, mani sulle ginocchia. Schiena dritta, spalle morbide.",
  "Sit with your legs straight ahead, hands by your hips. Sit tall, toes up.":
    "Siediti con le gambe tese davanti, mani accanto ai fianchi. Schiena dritta, punte in su.",
  "Sit, lean back and lift your legs. Arms forward, chest open.":
    "Siediti, inclinati indietro e solleva le gambe. Braccia in avanti, petto aperto.",
  "One leg straight, other foot against your inner thigh. Fold over the straight leg.":
    "Una gamba tesa, l'altro piede contro l'interno della coscia. Piegati sulla gamba tesa.",
  "Stack one knee over the other. One arm up, one down, hands meet behind your back.":
    "Metti un ginocchio sopra l'altro. Un braccio in alto, uno in basso, le mani si incontrano dietro la schiena.",
  "Kneel and sit back between your heels. Sit tall, hands on your thighs.":
    "In ginocchio, siediti tra i talloni. Schiena dritta, mani sulle cosce.",
  "Sit, hands behind you, feet flat. Lift your hips level with your knees.":
    "Siediti, mani dietro di te, piedi a terra. Solleva il bacino all'altezza delle ginocchia.",
  "On your back, hold the outsides of your feet. Knees wide, toward your armpits.":
    "Sulla schiena, prendi l'esterno dei piedi. Ginocchia larghe, verso le ascelle.",
  "On your back, soles together, knees fall open. Arms rest by your sides.":
    "Sulla schiena, piante dei piedi unite, le ginocchia si aprono. Braccia a riposo lungo i fianchi.",
  "On your back, forearms on the floor. Lift your chest; your weight stays on your forearms, not on your head.":
    "Sulla schiena, avambracci a terra. Solleva il petto; il peso resta sugli avambracci, non sulla testa.",
  "Squat, hands on the floor, knees on your upper arms. Tip forward until your feet lift.":
    "Accovacciati, mani a terra, ginocchia sulla parte alta delle braccia. Inclinati in avanti finché i piedi si staccano.",
  // end of TASK-531 part A
  // TASK-584 part A1
  "Half forward fold": "Mezzo piegamento in avanti",
  "Humble warrior": "Guerriero umile",
  "Revolved chair": "Sedia in torsione",
  "Revolved triangle": "Triangolo in torsione",
  "Revolved high lunge": "Affondo alto in torsione",
  "Revolved side angle": "Angolo laterale in torsione",
  "Standing split": "Spaccata in piedi",
  "Hand to big toe": "Mano all'alluce",
  "Revolved half moon": "Mezza luna in torsione",
  Gate: "Cancello",
  Tiger: "Tigre",
  Thunderbolt: "Fulmine",
  "Half camel": "Mezzo cammello",
  "Revolved low lunge": "Affondo basso in torsione",
  "Three-legged dog": "Cane a tre zampe",
  "From a forward fold, lift your chest halfway, back flat, hands on your shins.":
    "Dal piegamento in avanti, solleva il petto a metà, schiena piatta, mani sugli stinchi.",
  "Step your feet wide and reach your arms out to the sides, like a star.":
    "Apri i piedi larghi e allunga le braccia ai lati, come una stella.",
  "From Warrior I, clasp your hands behind you and bow your chest inside the front knee.":
    "Dal Guerriero I, intreccia le mani dietro la schiena e porta il petto dentro il ginocchio davanti.",
  "Sit low in Chair, palms together, and twist to hook one elbow outside the opposite knee.":
    "Scendi nella Sedia, mani giunte, e ruota fino ad agganciare un gomito fuori dal ginocchio opposto.",
  "Feet apart, hips facing forward. Bring the opposite hand to the front foot and reach the other arm up.":
    "Piedi divaricati, anche rivolte in avanti. Porta la mano opposta al piede davanti e allunga l'altro braccio in alto.",
  "In a high lunge, palms together, twist toward the front leg, elbow outside the knee.":
    "Nell'affondo alto, mani giunte, ruota verso la gamba davanti, gomito fuori dal ginocchio.",
  "In a deep lunge, twist and bring the opposite hand down outside the front foot. Other arm up.":
    "In un affondo profondo, ruota e porta la mano opposta a terra fuori dal piede davanti. L'altro braccio in alto.",
  "Fold forward on one leg, hands on the floor or shins, and lift the other leg high behind you.":
    "Piegati in avanti su una gamba, mani a terra o sugli stinchi, e solleva l'altra gamba in alto dietro di te.",
  "Stand on one leg, hold the other big toe and straighten that leg in front. A strap helps.":
    "In piedi su una gamba, prendi l'alluce dell'altra e distendi la gamba davanti. Una cinghia aiuta.",
  "Balance on one leg, the other lifted behind. Twist, opposite hand to the floor, other arm up.":
    "In equilibrio su una gamba, l'altra sollevata dietro. Ruota, mano opposta a terra, l'altro braccio in alto.",
  "Kneel, stretch one leg out to the side and lean over it, the other arm reaching overhead.":
    "In ginocchio, distendi una gamba di lato e piegati sopra di essa, l'altro braccio allungato sopra la testa.",
  "On hands and knees, reach one arm forward and the opposite leg back, long and level.":
    "A quattro zampe, allunga un braccio in avanti e la gamba opposta indietro, lunghi e in linea.",
  "Kneel and sit back on your heels, back tall, hands on your thighs. A cushion helps the knees.":
    "In ginocchio, siediti sui talloni, schiena dritta, mani sulle cosce. Un cuscino aiuta le ginocchia.",
  "Kneel, reach one hand back to the heel and the other arm up. Lift the chest.":
    "In ginocchio, porta una mano al tallone dietro e l'altro braccio in alto. Solleva il petto.",
  "Back knee down, twist toward the front leg, hand on the knee or the floor, other arm up.":
    "Ginocchio dietro a terra, ruota verso la gamba davanti, mano sul ginocchio o a terra, l'altro braccio in alto.",
  "From Child's pose, hold your heels and roll forward onto the top of your head, hips up.":
    "Dalla posizione del bambino, prendi i talloni e rotola in avanti sulla sommità della testa, anche in alto.",
  "From Downward dog, lift one leg high behind you, hips level.":
    "Dal Cane a testa in giù, solleva una gamba in alto dietro di te, anche alla stessa altezza.",
  // end of TASK-584 part A1
  // TASK-584 part A2
  "Half side plank": "Mezzo plank laterale",
  "Eight points": "Otto punti",
  "Forearm plank": "Plank sugli avambracci",
  "Forearm side plank": "Plank laterale sull'avambraccio",
  "Upward plank": "Plank rovesciato",
  "Half boat": "Mezza barca",
  "Side crow": "Corvo laterale",
  "Wild thing": "Cosa selvaggia",
  "Baby cobra": "Piccolo cobra",
  Crocodile: "Coccodrillo",
  "Supported bridge": "Ponte sostenuto",
  "Supported fish": "Pesce sostenuto",
  Wheel: "Ruota",
  "On one hand and the knee below it, the other leg long to the side. Lift your hips, top arm up.":
    "Su una mano e sul ginocchio sotto di essa, l'altra gamba lunga di lato. Solleva il bacino, braccio di sopra in alto.",
  "From plank, lower knees, chest and chin to the floor. Hips stay up, elbows close to your ribs.":
    "Dal plank, porta a terra ginocchia, petto e mento. Il bacino resta su, gomiti vicini alle costole.",
  "On your forearms and toes, body in one line from head to heels. Elbows under your shoulders.":
    "Su avambracci e punte dei piedi, il corpo in linea dalla testa ai talloni. Gomiti sotto le spalle.",
  "On one forearm, elbow under the shoulder, feet stacked. Lift your hips into one long line.":
    "Su un avambraccio, gomito sotto la spalla, piedi uno sull'altro. Solleva il bacino in una linea lunga.",
  "Sit with legs long, hands behind you. Press up and lift your hips until your body is one straight line.":
    "Da seduto, gambe distese, mani dietro di te. Spingi e solleva il bacino finché il corpo è una linea dritta.",
  "Sit, lean back a little and lift your feet, knees bent, shins level. Arms reach forward.":
    "Da seduto, inclinati un po' indietro e solleva i piedi, ginocchia piegate, stinchi paralleli al pavimento. Braccia in avanti.",
  "Squat and twist, hands on the floor beside you, knees on one upper arm. Tip forward, feet up.":
    "Accovacciati e ruota, mani a terra di lato, ginocchia su un braccio. Inclinati in avanti, piedi su.",
  "From a side plank, step the top foot behind you and lift your hips high, top arm over your head.":
    "Dal plank laterale, porta il piede di sopra dietro di te e solleva il bacino, il braccio di sopra oltre la testa.",
  "Lie on your belly, hands by your chest. Lift your chest a little with your back, hands light.":
    "A pancia in giù, mani accanto al petto. Solleva un poco il petto con la schiena, mani leggere.",
  "Lie on your belly, forehead on your stacked hands, legs relaxed. Breathe into your belly.":
    "A pancia in giù, fronte sulle mani una sull'altra, gambe rilassate. Respira nella pancia.",
  "On your back, knees bent. Lift your hips and rest them on a block or cushion, arms by your sides.":
    "Sulla schiena, ginocchia piegate. Solleva il bacino e appoggialo su un mattoncino o un cuscino, braccia lungo i fianchi.",
  "Lie back over a rolled blanket under your shoulder blades, head down. Arms open, palms up.":
    "Sdraiati sulla schiena con una coperta arrotolata sotto le scapole, testa giù. Braccia aperte, palmi in su.",
  "On your back, hands by your ears, feet flat. Press up into an arch, arms and legs straight.":
    "Sulla schiena, mani accanto alle orecchie, piedi a terra. Spingi in un arco, braccia e gambe distese.",
  // end of TASK-584 part A2
  // TASK-584 part A3
  "Seated side bend": "Piegamento laterale da seduto",
  "Seated cat-cow": "Gatto e mucca da seduto",
  Lion: "Leone",
  "Seated wide-angle fold": "Piegamento a gambe larghe da seduto",
  "Revolved head to knee": "Testa al ginocchio ruotata",
  "Fire log": "Tronco di fuoco",
  "Half lotus": "Mezzo loto",
  "Garland twist": "Torsione nello squat",
  "Reclined hero": "Eroe sdraiato",
  "Supported shoulderstand": "Candela",
  Plow: "Aratro",
  "Headstand prep": "Preparazione alla verticale",
  "Ocean breath": "Respiro oceanico",
  "Alternate nostril breath": "Respiro a narici alternate",
  "Bee breath": "Respiro dell'ape",
  "Box breath": "Respiro quadrato",
  "Cooling breath": "Respiro rinfrescante",
  "Reclined eagle twist": "Torsione dell'aquila da sdraiato",
  "Body scan": "Scansione del corpo",
  "Sit cross-legged, one hand on the floor beside you. Reach the other arm up and over.":
    "Seduto a gambe incrociate, una mano a terra accanto a te. Porta l'altro braccio in alto e oltre.",
  "Sit cross-legged, hands on your knees. Breathing in, lift your chest; breathing out, round your back.":
    "Seduto a gambe incrociate, mani sulle ginocchia. Inspirando alza il petto, espirando arrotonda la schiena.",
  "Sit on your heels, hands on your knees. Breathe out hard through an open mouth, tongue out.":
    "Seduto sui talloni, mani sulle ginocchia. Espira forte dalla bocca aperta, la lingua fuori.",
  "Sit with your legs wide apart, toes up. Walk your hands forward and fold, back long.":
    "Seduto con le gambe molto aperte, punte in su. Porta avanti le mani e piegati, schiena lunga.",
  "Sit with one leg out to the side, the other foot in. Lean over the long leg, top arm overhead.":
    "Seduto con una gamba tesa di lato, l'altro piede verso di te. Piegati sulla gamba tesa, braccio sopra la testa.",
  "Sit with your shins stacked, one ankle on the other knee. Sit tall or fold forward a little.":
    "Seduto con le tibie una sopra l'altra, una caviglia sull'altro ginocchio. Schiena alta o piegati un po' avanti.",
  "Sit cross-legged and lift one foot onto the opposite thigh. Sit tall, hands on your knees.":
    "Seduto a gambe incrociate, porta un piede sulla coscia opposta. Schiena alta, mani sulle ginocchia.",
  "In a deep squat, palms together, twist and hook one elbow outside the opposite knee.":
    "In squat profondo, mani unite, ruota e aggancia un gomito fuori dal ginocchio opposto.",
  "Sit between your heels, then lean back onto your hands, elbows or the floor. Knees stay down.":
    "Seduto tra i talloni, scendi indietro sulle mani, sui gomiti o fino a terra. Le ginocchia restano giù.",
  "Legs up, hands on your back, weight on your shoulders. Not with neck pain, high blood pressure or pregnancy.":
    "Gambe in alto, mani sulla schiena, il peso sulle spalle. Non con dolore al collo, pressione alta o in gravidanza.",
  "From shoulderstand, lower your feet behind your head. Not with neck pain, high blood pressure or pregnancy.":
    "Dalla candela, porta i piedi a terra dietro la testa. Non con dolore al collo, pressione alta o in gravidanza.",
  "Head in your laced hands, hips high, walk your feet in. Not with neck pain, high blood pressure or pregnancy.":
    "Testa tra le mani intrecciate, bacino alto, avvicina i piedi. Non con dolore al collo, pressione alta o in gravidanza.",
  "Sit tall. Breathe in and out through your nose, throat a little narrow, with a soft ocean sound.":
    "Seduto dritto. Inspira ed espira dal naso, la gola un po' stretta, con un leggero suono di mare.",
  "Sit tall. Close one nostril, breathe in, switch and breathe out. Then in on that side and switch.":
    "Seduto dritto. Chiudi una narice e inspira, cambia ed espira. Poi inspira da quel lato e cambia.",
  "Sit tall, eyes closed. Breathe in through your nose, then hum softly as you breathe out.":
    "Seduto dritto, occhi chiusi. Inspira dal naso, poi espira con un ronzio leggero.",
  "Sit tall. Breathe in for four, hold for four, breathe out for four, hold for four.":
    "Seduto dritto. Inspira contando fino a quattro, trattieni per quattro, espira per quattro, trattieni per quattro.",
  "Sit tall. Breathe in through a rolled tongue or through your teeth, and out through your nose.":
    "Seduto dritto. Inspira dalla lingua arrotolata o tra i denti, ed espira dal naso.",
  "On your back, cross one thigh over the other and drop both knees to the side. Arms open.":
    "Sulla schiena, accavalla una coscia sull'altra e lascia cadere le ginocchia di lato. Braccia aperte.",
  "Lie on your back, eyes closed. Move your attention slowly from your toes up to your head.":
    "Sdraiato sulla schiena, occhi chiusi. Porta l'attenzione piano dalle dita dei piedi fino alla testa.",
  // end of TASK-584 part A3
  // TASK-584 part B
  "Core strength": "Addome forte",
  "Better balance": "Più equilibrio",
  "Open heart": "Cuore aperto",
  Breathe: "Respira",
  Twists: "Torsioni",
  "Arms and upside down": "Braccia e capovolte",
  "Yoga for cyclists": "Yoga per chi pedala",
  "30-day journey": "Percorso di 30 giorni",
  "From planks on your knees to Boat and Side plank, two weeks for a stronger middle.":
    "Dai plank sulle ginocchia a Barca e Plank laterale, due settimane per un addome più forte.",
  "From Tree to Standing split, Hand to big toe and Half moon, ten days on one leg.":
    "Dall'Albero alla Spaccata in piedi, Mano all'alluce e Mezza luna: dieci giorni su una gamba.",
  "From Baby cobra to Camel and Wheel, one step at a time.":
    "Dal Piccolo cobra al Cammello e alla Ruota, un passo alla volta.",
  "Five minutes sitting tall, a new way of breathing each day.":
    "Cinque minuti seduto dritto, ogni giorno un modo nuovo di respirare.",
  "Standing, seated and lying twists for a spine that turns with ease.":
    "Torsioni in piedi, sedute e sdraiate, per una schiena che ruota con facilità.",
  "Arms first, then Crow and the first upside-down poses. Not with neck pain, high blood pressure or pregnancy.":
    "Prima le braccia, poi il Corvo e le prime capovolte. Non con dolore al collo, pressione alta o in gravidanza.",
  "Hips, thighs, back and neck after the bike, a week of gentle poses.":
    "Anche, cosce, schiena e collo dopo la bici: una settimana di posizioni dolci.",
  "A month through the whole catalogue: every week a new theme, from 10 to 20 minutes.":
    "Un mese in tutto il catalogo: ogni settimana un tema nuovo, da 10 a 20 minuti.",
  "Knees down": "Sulle ginocchia",
  "Full planks": "Plank completi",
  "Boat and side plank": "Barca e plank laterale",
  "Steady feet": "Piedi stabili",
  "On one leg": "Su una gamba",
  "Into Half moon": "Verso la Mezza luna",
  "Small backbends": "Piccoli piegamenti indietro",
  "Kneeling backbends": "Piegamenti in ginocchio",
  "Toward the wheel": "Verso la ruota",
  "A breath a day": "Un respiro al giorno",
  "Standing twists": "Torsioni in piedi",
  "Seated and lying": "Seduti e sdraiati",
  "Strong arms": "Braccia forti",
  "Crow and side crow": "Corvo e corvo laterale",
  "Upside down": "A testa in giù",
  "Hips and thighs": "Anche e cosce",
  "Back and neck": "Schiena e collo",
  Grounding: "Radici",
  "Building strength": "Costruire forza",
  "Hips and heart": "Anche e cuore",
  "Balance and twists": "Equilibrio e torsioni",
  "The whole month": "Tutto il mese",
  // end of TASK-584 part B
  // src/stretch, the home and the category page (TASK-520 part D)
  "A good start to the day": "Un buon inizio di giornata",
  "Wind down before sleep": "Rallenta prima di dormire",
  "A break from sitting": "Una pausa dalla sedia",
  "A little of everything": "Un po' di tutto",
  Gentle: "Dolce",
  Intense: "Intenso",
  "See the {count} exercises": "Vedi tutti gli esercizi ({count})",
  Moments: "Momenti",
  Sports: "Sport",
  Intimacy: "Intimità",
  "12 areas": "12 zone",
  "7 moments": "7 momenti",
  "Before and after": "Prima e dopo",
  "Goals and gentle starts": "Obiettivi e inizi dolci",
  Before: "Prima",
  After: "Dopo",
  Neck: "Collo",
  Shoulders: "Spalle",
  "Arms & wrists": "Braccia e polsi",
  Chest: "Petto",
  "Upper back": "Schiena alta",
  "Lower back": "Schiena bassa",
  "Hips & pelvis": "Anche e bacino",
  Glutes: "Glutei",
  Legs: "Gambe",
  Calves: "Polpacci",
  "Ankles & feet": "Caviglie e piedi",
  "Full body": "Tutto il corpo",
  Bedtime: "Prima di dormire",
  "Desk break": "Pausa alla scrivania",
  "After sitting": "Dopo tante ore seduto",
  "After travel": "Dopo un viaggio",
  Posture: "Postura",
  "Relax & breathe": "Rilassati e respira",
  Skiing: "Sci",
  Snowboarding: "Snowboard",
  Motorbike: "Moto",
  Hiking: "Escursionismo",
  Climbing: "Arrampicata",
  "Racket sports": "Sport di racchetta",
  Golf: "Golf",
  "Football@@sport": "Calcio",
  "Before intimacy": "Prima dell'intimità",
  "After intimacy": "Dopo l'intimità",
  "Hips, pelvis, lower back and breath": "Anche, bacino, schiena bassa e respiro",
  Beginners: "Principianti",
  "Joint mobility": "Mobilità articolare",
  "Back care": "Cura della schiena",
  "Touch your toes": "Tocca le punte dei piedi",
  "Splits@@stretch": "Spaccata",
  "Standing only": "Solo in piedi",
  "Standing + floor": "In piedi + a terra",
  "Held stretches": "Allungamenti tenuti",
  "Moving warm-up": "Riscaldamento in movimento",
  "{seconds} s": "{seconds} s",
  "{seconds} s each side": "{seconds} s per lato",
  "This is not medical advice. If your back hurts, see a doctor.":
    "Non è un consiglio medico. Se la schiena ti fa male, vai da un medico.",
  "{count} sessions · {minutes} min": "{count} sessioni · {minutes} min",
  "{count} session · {minutes} min": "{count} sessione · {minutes} min",
  "After your activity today": "Dopo l'attività di oggi",
  // end of TASK-520 part D
  // src/stretch, the exercise's page (TASK-520 part E)
  "Breathe in": "Inspira",
  "Breathe out": "Espira",
  Hold: "Tenuta",
  Sides: "Lati",
  Position: "Posizione",
  Both: "Entrambi",
  One: "Uno",
  Standing: "In piedi",
  Chair: "Sedia",
  Floor: "A terra",
  "How to": "Come si fa",
  "Good for": "Utile per",
  "Try it · {minutes} min": "Provalo · {minutes} min",
  "Play@@timer": "Riprendi",
  // end of TASK-520 part E
  // src/stretch, «My routines» and the editor (TASK-466 part EB1, approved by the user on 2026-12-04: «Sì, approvo»)
  "My routines": "Le mie routine",
  "New routine": "Nuova routine",
  "Edit routine": "Modifica routine",
  "My routine": "La mia routine",
  "Add exercises": "Aggiungi esercizi",
  "each side": "per lato",
  "Save routine": "Salva routine",
  "Delete routine": "Elimina routine",
  "Up to 20 exercises.": "Fino a 20 esercizi.",
  "You already have 20 routines: delete one to add this.":
    "Hai già 20 routine: eliminane una per aggiungere questa.",
  "Some exercises are from a newer MuW: update the app.":
    "Alcuni esercizi vengono da un MuW più nuovo: aggiorna l'app.",
  // src/feed/RoutinePost*.tsx, AddToFeed (TASK-466 part EB2, English approved 2026-11-26, translations approved by the user on 2026-12-05: «Sì, approvo»)
  "Stretching routine": "Routine di stretching",
  "Share one of your routines": "Condividi una delle tue routine",
  "Choose a routine": "Scegli una routine",
  "No routines yet: make one in Draw › Stretching.":
    "Ancora nessuna routine: creane una in Disegna › Stretching.",
  "Say something about this routine (optional)":
    "Scrivi qualcosa su questa routine (facoltativo)",
  "Do this routine": "Fai questa routine",
  "Save to my routines": "Salva nelle mie routine",
  "Added to your routines": "Aggiunta alle tue routine",
  // end of TASK-466 part E
  Morning: "Mattino",
  "After run": "Dopo la corsa",
  "After gym": "Dopo la palestra",
  "How long?": "Quanto tempo?",
  // «Morning stretch» in «Settings» and its reminder (TASK-466 part D).
  "Morning stretch": "Stretching del mattino",
  "{minutes} minutes to wake up your body. Tap to start.":
    "{minutes} minuti per svegliare il corpo. Tocca per iniziare.",
  "MuW can't read your phone's alarm. Set here the time it rings: {minutes} minutes later a reminder opens your Morning routine.":
    "MuW non può leggere la sveglia del telefono. Imposta qui l'ora in cui suona: {minutes} minuti dopo un promemoria apre la tua routine del mattino.",
  "Alarm time": "Ora della sveglia",
  Length: "Durata",
  Hour: "Ora",
  Minutes: "Minuti",
  "{index} of {total}": "{index} di {total}",
  "Right side": "Lato destro",
  "Left side": "Lato sinistro",
  "Switch sides": "Cambia lato",
  End: "Fine",
  "Next: {exercise}": "Dopo: {exercise}",
  "{count} second left": "Manca {count} secondo",
  "{count} seconds left": "Mancano {count} secondi",
  "Stop if it hurts.": "Fermati se fa male.",
  // «Draw»: src/route/samplePictures.ts (TASK-280)
  "Running shoe": "Scarpa da corsa",
  Dinosaur: "Dinosauro",
  Guitar: "Chitarra",
  "Eiffel Tower": "Torre Eiffel",
  Rocket: "Razzo",
  Plane: "Aereo",
  Balloon: "Palloncino",
  Leaf: "Foglia",
  Mushroom: "Fungo",
  Car: "Auto",
  "T-shirt": "Maglietta",
  Boot: "Stivale",
  House: "Casa",
  Duck: "Paperella",
  Trophy: "Coppa",
  Bone: "Osso",

  // src/route/RoutePanel.tsx (TASK-340: first in «Draw», it opens the map
  // to draw on)
  Freehand: "A mano libera",
  // src/mapdraw/DrawOnMap.tsx (TASK-281)
  Move: "Sposta",
  "Draw with one finger. End where you started to close it. Two fingers move the map.":
    "Disegna con un dito. Finisci dove hai iniziato per chiuderla. Con due dita sposti la mappa.",
  "Each new line joins the drawing. Two fingers move the map.":
    "Ogni nuova linea si unisce al disegno. Con due dita sposti la mappa.",
  "Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize and turn it.":
    "Trascina la figura o la mappa. Tieni fermo il dito su una linea, poi trascina per piegarla. Con due dita la ridimensioni e la ruoti.",
  // src/mapdraw/DrawOnMap.tsx (TASK-402)
  "Turn left 15 degrees": "Ruota a sinistra di 15 gradi",
  "Turn right 15 degrees": "Ruota a destra di 15 gradi",
  "Angle, {deg} degrees. Double tap to type it":
    "Angolo, {deg} gradi. Tocca due volte per scriverlo",
  // src/mapdraw/DrawOnMap.tsx (TASK-402 part B)
  "Change@@piece": "Cambia",
  "Tap a piece to choose it, then drag, resize or turn it. Tap outside to take them all.":
    "Tocca un pezzo per sceglierlo, poi trascinalo, ridimensionalo o ruotalo. Tocca fuori per prenderli tutti.",
  "Delete piece": "Elimina pezzo",
  "Up to 6 pieces in one drawing.": "Al massimo 6 pezzi in un disegno.",
  Line: "Linea",
  "Tap point after point. Tap the first point to close it, the last one to finish.":
    "Tocca un punto dopo l'altro. Tocca il primo punto per chiuderla, l'ultimo per finire.",
  "The outline cannot cross itself. Bend it less.":
    "Il contorno non può incrociarsi. Piegalo di meno.",
  Redo: "Ripeti",
  "Clear all": "Cancella tutto",
  "Clear the whole drawing?": "Cancellare tutto il disegno?",
  "+ photo": "+ foto",

  // src/screens/ChooseScreen.tsx, src/location/PickStart.tsx (TASK-292)
  "Choose on the map": "Scegli sulla mappa",
  "Move the map to put the pin where you want to start.":
    "Sposta la mappa per mettere il segnaposto dove vuoi partire.",

  // src/share/SharePost.tsx, src/share/videoFile.ts (TASK-295)
  "Export video": "Esporta video",
  "Making the video… {percent}%": "Preparo il video… {percent}%",
  "This phone cannot make the video.": "Questo telefono non riesce a creare il video.",
  "The video could not be made. Try again.":
    "Non è stato possibile creare il video. Riprova.",

  // src/screens/pageTitles.ts, src/game/ (TASK-296: the shape game, «Play»)
  Play: "Gioca",
  "{distance} in total": "{distance} in totale",
  "{distance} under {pace}": "{distance} sotto {pace}",
  "Best {best} · target {target}": "Migliore {best} · obiettivo {target}",
  "Longest run {distance}": "Corsa più lunga {distance}",
  "Unlocked {date}": "Sbloccata {date}",
  "Sign in to collect shapes.": "Accedi per collezionare le forme.",
  "{distance} counted so far": "{distance} contati finora",
  "The game is not available right now.": "Il gioco non è disponibile adesso.",
  "New shape unlocked": "Nuova forma sbloccata",
  "New shape unlocked: {name}": "Nuova forma sbloccata: {name}",
  "It is in your collection.": "È nella tua collezione.",
  "See collection": "Vedi la collezione",
  // src/game/ (TASK-423 part D: the collections, the personal challenges,
  // the streak, the one list of «Challenges»)
  "One run of {distance}": "Una corsa di {distance}",
  "{name}, {unlocked} of {total} shapes": "{name}, {unlocked} forme su {total}",
  "{unlocked} of {total} shapes": "{unlocked} forme su {total}",
  "In progress": "In corso",
  Available: "Disponibili",
  Finished: "Finite",
  "Nothing in progress.": "Niente in corso.",
  "Nothing finished yet.": "Ancora niente di finito.",
  "This week": "Questa settimana",
  "This month": "Questo mese",
  "Shape completed": "Forma completata",
  "Past monthly challenges": "Sfide del mese passate",
  "Themes and winners of the past months": "Temi e vincitori dei mesi scorsi",
  "Other shapes": "Altre forme",
  Streak: "Streak",
  "{count} outing a week": "{count} uscita a settimana",
  "{count} outings a week": "{count} uscite a settimana",
  "{count} week": "{count} settimana",
  "{count} weeks": "{count} settimane",
  "best {best}": "record {best}",
  "Kilometres this week": "Km della settimana",
  "Active days": "Giorni attivi",
  "Long outings": "Uscite lunghe",
  "Early bird": "Di buon'ora",
  Weekend: "Weekend",
  "Evening outings": "Di sera",
  "5 km pace": "Passo sui 5 km",
  "Long run": "Lungo",
  "Fast kilometre": "Chilometro veloce",
  "10 km pace": "Passo sui 10 km",
  Double: "Doppietta",
  "Kilometres this month": "Km del mese",
  "Long outings of the month": "Le lunghe del mese",
  "Active days of the month": "Giorni attivi del mese",
  "Early riser": "Mattiniero",
  "Kilometres counted": "Chilometri contati",
  "Days with an outing": "Giorni con un'uscita",
  "Outings of {distance} or more": "Uscite di almeno {distance}",
  "Outings started before 8 am": "Uscite iniziate prima delle 8",
  "Outings started after 7 pm": "Uscite iniziate dopo le 19",
  "Kilometres on Saturday and Sunday": "Chilometri di sabato e domenica",
  "{distance} in one run, under the pace": "{distance} di fila, sotto il passo",
  "One outing of the distance": "Un'uscita della distanza",
  "Runs of {distance} or more": "Corse di almeno {distance}",
  Bronze: "Bronzo",
  Silver: "Argento",
  Gold: "Oro",
  "No run of {distance} yet": "Ancora nessuna corsa di {distance}",
  "Week of {date}": "Settimana dal {date}",
  "Month of {date}": "Mese dal {date}",
  // src/game/goalText.ts, shapeProgress.ts (TASK-423 after use: the names
  // of the distances, the bar of a pace)
  "1 mile": "1 miglio",
  "One half marathon": "Una mezza maratona",
  "One marathon": "Una maratona",
  "First run {distance} in one go · longest {longest}":
    "Prima corri {distance} di fila · finora {longest}",
  "No time over {distance} yet": "Ancora nessun tempo su {distance}",
  "Best {best} · {gap} to go": "Migliore {best} · mancano {gap}",
  // src/game/ (TASK-423 part E2a: the prizes in Play, the editions, the
  // unlock card of an edition or a collection)
  Prizes: "Premi",
  "Frames, titles and badges": "Cornici, titoli e badge",
  "Prizes are not on this server yet.": "I premi non sono ancora su questo server.",
  "Silver editions: {count}": "Edizioni d'argento: {count}",
  "Gold editions: {count}": "Edizioni d'oro: {count}",
  Frames: "Cornici",
  "Complete a collection to earn its frame.":
    "Completa una collezione per avere la sua cornice.",
  Titles: "Titoli",
  Badges: "Badge",
  Earned: "Ottenuto",
  "Complete the collection to earn it.": "Completa la collezione per averla.",
  "{collection} frame": "Cornice {collection}",
  "Bronze edition": "Edizione di bronzo",
  "Silver edition": "Edizione d'argento",
  "Gold edition": "Edizione d'oro",
  "{runs} of {need} runs for silver": "{runs} corse su {need} per l'argento",
  "{runs} of {need} runs for gold": "{runs} corse su {need} per l'oro",
  Runner: "Corridore",
  Explorer: "Esploratore",
  Traveller: "Viaggiatore",
  Globetrotter: "Giramondo",
  Marathoner: "Maratoneta",
  Ultrarunner: "Ultramaratoneta",
  Steady: "Costante",
  Collector: "Collezionista",
  "4-week streak": "Streak di 4 settimane",
  "12-week streak": "Streak di 12 settimane",
  "52-week streak": "Streak di 52 settimane",
  "10 medals": "10 medaglie",
  "50 medals": "50 medaglie",
  "10 gold editions": "10 edizioni d'oro",
  "Team shape": "Forma di squadra",
  "10 team shapes": "10 forme di squadra",
  "Run a marathon": "Corri una maratona",
  "Run 50 km in one go": "Corri 50 km di fila",
  "Complete every collection": "Completa tutte le collezioni",
  "{count} week in a row with an outing": "{count} settimana di fila con un'uscita",
  "{count} weeks in a row with an outing": "{count} settimane di fila con un'uscita",
  "{count} medal in the personal challenges": "{count} medaglia nelle sfide personali",
  "{count} medals in the personal challenges": "{count} medaglie nelle sfide personali",
  "{count} shape in its gold edition": "{count} forma nella sua edizione d'oro",
  "{count} shapes in their gold edition": "{count} forme nella loro edizione d'oro",
  "{count} team challenge completed": "{count} sfida di squadra completata",
  "{count} team challenges completed": "{count} sfide di squadra completate",
  "In your {collection} collection.": "Nella tua collezione {collection}.",
  "You met its goal in {count} runs.": "Hai raggiunto l'obiettivo in {count} corse.",
  "Collection complete": "Collezione completata",
  "A new frame for your profile.": "Una nuova cornice per il tuo profilo.",
  "New in Play": "Novità in Play",
  "See them in your collection.": "Le trovi nella tua collezione.",
  "{count} new shape": "{count} forma nuova",
  "{count} new shapes": "{count} forme nuove",
  "{count} new edition": "{count} edizione nuova",
  "{count} new editions": "{count} edizioni nuove",
  "{collection} complete": "{collection} completata",
  // src/game/PrizesPage.tsx, GamePrizesRow.tsx (TASK-423 part E2b: what
  // the profile shows)
  "Touch a prize you have to show it on your profile. Nothing is shown until you choose.":
    "Tocca un premio che hai per mostrarlo sul tuo profilo. Finché non scegli, non si vede niente.",
  "On your profile": "Sul tuo profilo",
  "Your profile shows up to {count} badges.":
    "Il tuo profilo mostra fino a {count} badge.",
  "Title: {title}": "Titolo: {title}",

  // src/navigation/runPosition.ts, the Android notification of a run (TASK-294)
  "MuW is recording your activity": "MuW sta registrando la tua attività",
  "It keeps going with the screen locked, voice included.":
    "Continua anche a schermo bloccato, voce compresa.",

  // src/navigation/lockNotice.ts, the notice with the phone locked (TASK-401)
  "{distance} left": "mancano {distance}",

  // src/location/startStatus.ts, src/screens/ChooseScreen.tsx,
  // src/explore/ExploreScreen.tsx, ThemedCard.tsx, src/screens/NavigateScreen.tsx,
  // RunPanel.tsx, src/navigation/runStats.ts, src/intro/SavedLogo.tsx
  // (TASK-210, parte H)
  "Starting from your position.": "Parti dalla tua posizione.",
  "Starting from {place}.": "Parti da {place}.",
  "Starting from a point on the map.": "Parti da un punto sulla mappa.",
  "Search for a city or street to start from.":
    "Cerca una città o una via da cui partire.",
  "Location is off for MuW. Allow it in Settings, or search for a place to start from.":
    "La posizione è disattivata per MuW. Consentila nelle Impostazioni, oppure cerca un posto da cui partire.",
  "Your position is not available right now. Search for a place to start from.":
    "La tua posizione adesso non è disponibile. Cerca un posto da cui partire.",
  START: "PARTENZA",
  "My position": "La mia posizione",
  "Another place": "Un altro posto",
  "No recommended routes near this start yet. Draw one: the best ones will show up here.":
    "Non ci sono ancora percorsi consigliati vicino a questa partenza. Disegnane uno: i migliori compariranno qui.",
  "{distance} away": "a {distance}",
  "Finding the places and drawing the shape through them… This can take a minute.":
    "Cerco i luoghi e disegno la forma che li attraversa… Può volerci un minuto.",
  "{percent}% drawn": "{percent}% disegnato",
  N: "N",
  NE: "NE",
  E: "E",
  SE: "SE",
  S: "S",
  SW: "SO",
  W: "O",
  NW: "NO",
  // src/screens/RunPanel.tsx (TASK-461 B2c, approved 2026-11-11)
  "{m} m of climb to go": "mancano {m} m di salita",
  "{distance} to go": "mancano {distance}",
  "Saved to My activities": "Salvata nelle mie attività",
  // src/social/ContactsFriends.tsx (TASK-262 C)
  "FROM YOUR CONTACTS": "DALLA RUBRICA",
  "Find friends in your contacts": "Trova amici nella rubrica",
  "Only coded phone numbers leave the phone, never names. The server compares them with the numbers members saved and keeps none.":
    "Dal telefono escono solo i numeri in codice, mai i nomi. Il server li confronta con i numeri salvati dagli iscritti e non ne tiene nessuno.",
  "Looking in your contacts…": "Cerco nella rubrica…",
  "MuW cannot see your contacts.": "MuW non può vedere la rubrica.",
  "No phone numbers in your contacts.": "Nella rubrica non ci sono numeri di telefono.",
  "None of your contacts is on MuW yet.": "Nessuno dei tuoi contatti è ancora su MuW.",
  "This server cannot look in your contacts yet.":
    "Questo server non sa ancora cercare nella rubrica.",
  "The contacts could not be read.": "Non è stato possibile leggere la rubrica.",
  // «Play», the «Challenges» tab: src/game/{PlayScreen,ChallengesTab,TeamView,
  // ChallengeView,NewChallenge}.tsx, teamsApi.ts, timeLeft.ts, shareCode.ts
  // (TASK-296, parte D)
  Collection: "Collezione",
  Challenges: "Sfide",
  "Sign in to play with a team.": "Accedi per giocare in squadra.",
  "Teams are not on this server yet.": "Le squadre non sono ancora su questo server.",
  "No team yet. Create one, or join one with its code.":
    "Nessuna squadra ancora. Creane una, o entra in una con il suo codice.",
  "Team name": "Nome della squadra",
  Create: "Crea",
  "Team code": "Codice della squadra",
  Join: "Entra",
  "{count} member": "{count} iscritto",
  "{count} members": "{count} iscritti",
  "No challenge yet": "Nessuna sfida ancora",
  "{done} of {total} pieces done": "{done} pezzi su {total} fatti",
  "Code {code}": "Codice {code}",
  "Share code": "Condividi il codice",
  "Join my team «{name}» on MuW: open Play, Challenges, and enter the code {code}.":
    "Entra nella mia squadra «{name}» su MuW: apri Play, Sfide, e inserisci il codice {code}.",
  MEMBERS: "ISCRITTI",
  Owner: "Proprietario",
  "Leave team": "Esci dalla squadra",
  "Leave this team?": "Esci da questa squadra?",
  "New challenge": "Nuova sfida",
  Pieces: "Pezzi",
  "Fewer pieces": "Meno pezzi",
  "More pieces": "Più pezzi",
  "Each piece": "Ogni pezzo",
  Fast: "Veloce",
  "Slower pace": "Passo più lento",
  "Faster pace": "Passo più veloce",
  Days: "Giorni",
  "Fewer days": "Meno giorni",
  "More days": "Più giorni",
  "Start the challenge": "Avvia la sfida",
  "{count} pieces · {goal} each": "{count} pezzi · {goal} ciascuno",
  "Piece {n}": "Pezzo {n}",
  Free: "Libero",
  Yours: "Tuo",
  "Taken by {name}": "Preso da {name}",
  "Done by {name}": "Fatto da {name}",
  "Take this piece": "Prendi questo pezzo",
  Leave: "Lascia",
  "WHO GAVE WHAT": "CHI HA DATO QUANTO",
  "Nobody has run yet.": "Nessuno ha ancora corso.",
  PIECES: "PEZZI",
  "Complete! Your team drew it together.":
    "Completa! La squadra l'ha disegnata insieme.",
  "Time ran out: {count} piece was missing.": "Tempo scaduto: mancava {count} pezzo.",
  "Time ran out: {count} pieces were missing.":
    "Tempo scaduto: mancavano {count} pezzi.",
  "{count} day {hours} h left": "Manca {count} giorno e {hours} h",
  "{count} days {hours} h left": "Mancano {count} giorni e {hours} h",
  "{hours} h {minutes} min left": "Mancano {hours} h {minutes} min",
  "{minutes} min {seconds} s left": "Mancano {minutes} min {seconds} s",
  "Time is up": "Tempo scaduto",
  "No team with this code.": "Nessuna squadra con questo codice.",
  "You can't join this team.": "Non puoi entrare in questa squadra.",
  "You are in 10 teams already: leave one first.":
    "Sei già in 10 squadre: esci da una prima.",
  "This team is not available any more.": "Questa squadra non è più disponibile.",
  "This challenge is not available any more.": "Questa sfida non è più disponibile.",
  "The team has a challenge going already: wait for it to end.":
    "La squadra ha già una sfida in corso: aspetta che finisca.",
  "This challenge is over.": "Questa sfida è finita.",
  "This piece is not there any more.": "Questo pezzo non c'è più.",
  "This piece is done already.": "Questo pezzo è già fatto.",
  "Someone holds this piece already.": "Qualcuno ha già questo pezzo.",
  "You hold a piece of this challenge already: leave it first.":
    "Hai già un pezzo di questa sfida: lascialo prima.",
  "You don't hold this piece.": "Questo pezzo non è tuo.",
  "This name is not allowed. Choose another one.":
    "Questo nome non va bene. Scegline un altro.",
  // src/screens/SignInScreen.tsx, src/settings/NotificationsSetting.tsx
  // (TASK-284 B: the email when away; the names as in its email)
  "If you don't open MuW for 2 weeks, we email you once with what's new.":
    "Se non apri MuW per 2 settimane, ti mandiamo una sola email con le novità.",
  "Don't send me these emails": "Non mandarmi più queste email",
  "Email when I'm away": "Email quando sono via",
  None: "Nessuna",
  Energy: "Energia",
  Chill: "Relax",
  Epic: "Epica",
  Sprint: "Sprint",
  Rock: "Rock",
  Funk: "Funk",
  Sunny: "Solare",
  Trap: "Trap",
  Retro: "Retrò",
  Fiesta: "Festa",
  "Tap a track to hear it.": "Tocca un brano per sentirlo.",

  // src/share/CharacterRow.tsx, videoCharacter.ts (TASK-408: the animal of
  // the video; «Horse», «Fox», «Wolf» are above)
  Character: "Personaggio",
  "No animal": "Nessun animale",
  "White horse": "Cavallo bianco",
  Stag: "Cervo",
  Deer: "Capriolo",
  Husky: "Husky",
  "Shiba Inu": "Shiba Inu",
  Cow: "Mucca",
  Bull: "Toro",
  Donkey: "Asino",
  Alpaca: "Alpaca",
  // TASK-408 B2: the elephant
  Elephant: "Elefante",

  // src/share/ (TASK-408 C1: «Edit video», the line's colour, the video's emoji)
  "2D": "2D",
  "Line colour": "Colore della linea",
  "Along the way": "Lungo il percorso",
  "At the end": "Alla fine",
  Nothing: "Niente",
  Yellow: "Giallo",
  "Light blue": "Azzurro",
  Pink: "Rosa",
  Green: "Verde",
  White: "Bianco",
  // src/share/ScenesRows.tsx, EndingRow.tsx, videoScenes.ts (TASK-408 C2, texts of choice 10)
  Scenes: "Scene",
  Opening: "Apertura",
  "The route": "Il percorso",
  Ending: "Finale",
  "Drawing in 2D": "Disegno in 2D",
  Cut: "Taglio",
  Fade: "Dissolvenza",
  Numbers: "Numeri",
  "Whole drawing": "Disegno intero",
  "All three": "Tutti e tre",
  "At least one scene stays on.": "Almeno una scena resta accesa.",
  "Camera behind": "Camera dietro",
  "Camera around": "Camera intorno",
  "Line in 2D": "Linea in 2D",
  // src/share/VideoPreview.tsx (TASK-408 C2c, choice 13; «Resume» and «Pause» were there)
  "Video preview": "Anteprima del video",

  // src/contest/ (TASK-299 B: the contest card, its rules, the Winner badge)
  "MuW contest": "Concorso MuW",
  "The post with the most reactions wins.": "Vince il post con più reazioni.",
  "{count} day left": "Manca {count} giorno",
  "{count} days left": "Mancano {count} giorni",
  "Ends today": "Finisce oggi",
  "Ended · the winner is coming": "Finito · il vincitore sta arrivando",
  "Publish a run to take part.": "Pubblica una corsa per partecipare.",
  "Your best post: #{rank}, {count} reaction":
    "Il tuo miglior post: n. {rank}, {count} reazione",
  "Your best post: #{rank}, {count} reactions":
    "Il tuo miglior post: n. {rank}, {count} reazioni",
  "How it works": "Come funziona",
  "Official rules": "Regolamento",
  "Organised by MuW (Luca Pallaoro). Runs from {start} to {end}.":
    "Organizzato da MuW (Luca Pallaoro). Dal {start} al {end}.",
  "Anyone with a MuW account can take part, for free, by publishing a run for everyone in the app during the contest.":
    "Partecipa gratis chi ha un account MuW, pubblicando una corsa per tutti nell'app durante il concorso.",
  "At the end, the post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "Alla fine vince il post con più reazioni degli altri iscritti. Conta una reazione per iscritto; la propria no. A pari merito vince il post con più cuori MuW, poi quello pubblicato prima.",
  "The prize has no money value: the winner gets the Winner badge on their profile and their post shown at the top of the Feed for a week.":
    "Il premio non ha valore in denaro: chi vince ha il badge Vincitore sul profilo e il suo post in cima al Feed per una settimana.",
  "MuW may leave out a post that breaks the community rules.":
    "MuW può escludere un post che viola le regole della community.",
  "Apple and Google are not sponsors of this contest and are not involved in it in any way.":
    "Apple e Google non sponsorizzano questo concorso e non vi sono coinvolte in alcun modo.",
  Winner: "Vincitore",
  "{name} won the MuW contest": "{name} ha vinto il concorso MuW",
  // src/contest/ (TASK-343 B: the monthly challenge, not Play's «Challenges»)
  "Monthly challenge": "Sfida del mese",
  "See the challenge": "Vedi la sfida",
  "Publish a run and enter it to take part.":
    "Pubblica una corsa e iscrivila per partecipare.",
  "Enter “{theme}”": "Iscrivi a “{theme}”",
  "From {start} to {end}": "Dal {start} al {end}",
  Ended: "Finita",
  "{count} person taking part": "{count} persona partecipa",
  "{count} people taking part": "{count} persone partecipano",
  "You entered {count} drawing": "Hai iscritto {count} disegno",
  "You entered {count} drawings": "Hai iscritto {count} disegni",
  "Prize: the Winner badge on your profile and your post at the top of the Feed for a week.":
    "Premio: il badge Vincitore sul tuo profilo e il tuo post in cima al Feed per una settimana.",
  Top: "Top",
  New: "Recenti",
  "Past challenges": "Sfide del mese passate",
  "No past challenges yet.": "Ancora nessuna sfida del mese passata.",
  "No drawings entered yet.": "Ancora nessun disegno in gara.",
  "This challenge takes no entries now.": "Questa sfida ora non accetta iscrizioni.",
  "This run cannot take part: it must be for everyone, recorded with MuW and published during the challenge.":
    "Questa corsa non può partecipare: deve essere per tutti, registrata con MuW e pubblicata durante la sfida.",
  "The theme is “{theme}”.": "Il tema è “{theme}”.",
  "Anyone with a MuW account can take part, for free: publish a run recorded with MuW for everyone during the challenge, and enter it. You can enter as many drawings as you like, and withdraw them until the challenge ends.":
    "Partecipa gratis chi ha un account MuW: pubblica per tutti una corsa registrata con MuW durante la sfida, e iscrivila. Puoi iscrivere tutti i disegni che vuoi, e ritirarli finché la sfida non finisce.",
  "At the end, the entered post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "Alla fine vince, fra i post in gara, quello con più reazioni degli altri iscritti. Conta una reazione per iscritto; la propria no. A pari merito vince il post con più cuori MuW, poi quello pubblicato prima.",
  "MuW may leave out a post that does not fit the theme or breaks the community rules.":
    "MuW può escludere un post fuori tema o che viola le regole della community.",
  // src/route/NearYou.tsx (TASK-306: shapes ready near you, or in other cities)
  "NEAR YOU": "VICINO A TE",
  "SHAPES TO TRY": "FORME DA PROVARE",
  // src/game/PlayRow.tsx (TASK-327: «Play» under the distance of «Draw»)
  PLAY: "GIOCA",
  "Collect shapes by running": "Colleziona le forme correndo",
  // src/screens/NavigateScreen.tsx (TASK-303: fuori percorso, dov'è)
  "The route is {distance} away, to the {direction}.":
    "Il percorso riprende a {distance} verso {direction}.",
  "Follow the dotted line back to the route.":
    "Segui la linea a puntini per tornare sul percorso.",
  // src/social/DrawingCard.tsx (TASK-307: «Start» on a drawing follows its track)
  "This route has no turn directions: follow the line on the map.":
    "Questo percorso non ha le indicazioni delle svolte: segui la linea sulla mappa.",
  // src/game/runStripData.ts (TASK-296 E: the game's line on the run screen)
  "Last km {pace} · target {target}": "Ultimo km {pace} · obiettivo {target}",
  "Last mi {pace} · target {target}": "Ultimo mi {pace} · obiettivo {target}",

  // src/settings/FeedbackSetting.tsx, feedbackFields.ts, SettingsPage.tsx (TASK-308)
  "Send feedback": "Mandaci un feedback",
  "Thank you! Your message reached us.": "Grazie! Il tuo messaggio ci è arrivato.",
  "Ideas, problems, anything that would make MuW better: we read every message.":
    "Idee, problemi, tutto ciò che renderebbe MuW migliore: leggiamo ogni messaggio.",
  "Write here…": "Scrivi qui…",
  "Your message": "Il tuo messaggio",
  "It reaches us with your username, your email and the app's version, so we can answer you.":
    "Ci arriva con il tuo nome utente, la tua email e la versione dell'app, così possiamo risponderti.",
  "Write something first.": "Scrivi prima qualcosa.",
  "You sent a lot of feedback today. Try again tomorrow.":
    "Oggi ci hai già scritto molto. Riprova domani.",
  FEEDBACK: "FEEDBACK",
  // src/settings/sport.ts (TASK-305 D0: paragliding, «Soon» in «Sport»)
  Paragliding: "Parapendio",
  // src/sports/swimming.ts (TASK-400: «Swim», in open water or in a pool)
  Swim: "Nuoto",
  // src/pool/ (TASK-400 part B: a swim in a pool), approved on 2026-11-06
  "Open water": "Acque libere",
  Pool: "Piscina",
  "Pool length": "Lunghezza vasca",
  Other: "Altro",
  "Length in meters": "Lunghezza in metri",
  "Start swim": "Inizia a nuotare",
  "How many lengths?": "Quante vasche?",
  Lengths: "Vasche",
  "Pool swim": "Nuoto in piscina",
  "Pace /100 m": "Passo /100 m",
  // TASK-409 part B: the heart rate of a swim in a pool.
  "Add heart rate from Apple Health": "Aggiungi il battito da Salute",
  "No heart rate from your watch for this swim.":
    "Nessun battito dall'orologio per questa nuotata.",
  "Show heart rate": "Mostra il battito",
  "Avg heart rate": "Battito medio",
  "Time in zones": "Tempo nelle zone",
  "From your watch, via Apple Health": "Dal tuo orologio, tramite Salute",
  // src/explore/ExploredCard.tsx, src/social/DrawingCard.tsx (TASK-313: la
  // stessa forma in «Draw»)
  "Draw it near me": "Disegnala vicino a me",
  // src/route/RoutePanel.tsx (TASK-311 B: a word in one line that did not come out)
  "This word may come out better with the pen up: each letter on its own.":
    "Questa parola può venire meglio con la penna alzata: ogni lettera da sola.",
  "Lift the pen": "Alza la penna",
  // src/route/RoutePanel.tsx (TASK-317: the wait in «Draw»)
  "Warming up: {name}…": "Riscaldamento: {name}…",
  "Warming up: “{word}”…": "Riscaldamento: «{word}»…",
  "Warming up: the picture…": "Riscaldamento: la foto…",

  // src/api/messages.ts (TASK-319: private messages)
  "A message needs some words.": "Un messaggio ha bisogno di qualche parola.",
  "A message is at most {max} characters.":
    "Un messaggio può avere al massimo {max} caratteri.",
  "Too many messages in a minute. Wait a moment and try again.":
    "Troppi messaggi in un minuto. Aspetta un momento e riprova.",
  "You can't send negative messages in this app.":
    "In questa app non puoi mandare messaggi negativi.",
  "This conversation is not available.": "Questa conversazione non è disponibile.",

  // src/messages/ConversationList.tsx, MessagesOverlay.tsx, MessagesRow.tsx, MessageButton.tsx (TASK-319)
  Messages: "Messaggi",
  "Messages, {count} waiting": "Messaggi, {count} in attesa",
  "Message requests": "Richieste di messaggio",
  "Message requests, {count} waiting": "Richieste di messaggio, {count} in attesa",
  "No messages yet": "Ancora nessun messaggio",
  "Open someone's profile and tap Message to write to them.":
    "Apri il profilo di qualcuno e tocca Messaggio per scrivergli.",
  "No message requests.": "Nessuna richiesta di messaggio.",
  "You: {text}": "Tu: {text}",
  "{name}, new message: {text}": "{name}, nuovo messaggio: {text}",
  Message: "Messaggio",
  "Message {name}": "Scrivi a {name}",

  // src/messages/ConversationScreen.tsx, MessageSheet.tsx (TASK-319)
  "Show earlier messages": "Mostra i messaggi precedenti",
  "Touch and hold to delete it": "Tieni premuto per eliminarlo",
  "Touch and hold to report it": "Tieni premuto per segnalarlo",
  "Message request sent. You can write again when {name} accepts it.":
    "Richiesta di messaggio inviata. Potrai scrivere di nuovo quando {name} la accetta.",
  "{name} wants to send you a message.": "{name} vuole mandarti un messaggio.",
  "{name} gets this as a message request. You can send one message until they accept it.":
    "{name} la riceve come richiesta di messaggio. Finché non la accetta puoi mandare un solo messaggio.",
  "Write a message…": "Scrivi un messaggio…",
  // src/screens/SignInScreen.tsx (TASK-458: the eye of the password; what VoiceOver says)
  "Show password": "Mostra la password",
  "Hide password": "Nascondi la password",
  // src/messages/ConversationScreen.tsx (TASK-458: a conversation with nothing in it yet, the user's choice of 2026-11-23)
  "Say hi to {name}.": "Saluta {name}.",
  "Hi {name}!": "Ciao {name}!",
  "I like your drawings": "Mi piacciono i tuoi disegni",
  "Shall we run together?": "Corriamo insieme?",
  "Writes it in the box. Nothing is sent yet.":
    "Lo scrive nella casella. Non viene ancora inviato niente.",
  "Photos, videos and drawings come after that.": "Foto, video e disegni vengono dopo.",
  // src/tabs/MessagesPage.tsx, src/messages/NewMessage.tsx (TASK-458: «New message» from the list)
  "New message": "Nuovo messaggio",
  "Search someone by name to write to them.": "Cerca qualcuno per nome per scrivergli.",
  "Delete this message for both of you?": "Eliminare questo messaggio per tutti e due?",
  "Report this message": "Segnala questo messaggio",
  // src/explore/ExploredCard.tsx, social/DrawingCard.tsx, mapdraw/DrawOnMap.tsx,
  // RoutePanel.tsx, favorites/favoriteRoute.ts (TASK-320, TASK-331: the figure
  // drawn by hand on the map)
  "Edit the drawing": "Modifica il disegno",
  Erase: "Cancella",
  Drawing: "Disegno",
  "Rub a line to erase that piece. A piece cut off joins the drawing with a dash.":
    "Passa il dito su una linea per cancellarne il pezzo. Un pezzo staccato si unisce al disegno con un tratteggio.",
  // src/imports/, activities/RunEnd.tsx, feed/FeedPost.tsx (TASK-312 B:
  // «Add past activity» from a GPX, TCX or FIT file, «Imported»)
  "Add past activity": "Aggiungi un'attività passata",
  "From a file": "Da un file",
  "GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…":
    "GPX, TCX, FIT o IGC da Strava, Garmin, Komoot…",
  "Export the activity as a file from the other app or its website, save it in Files, then pick it here.":
    "Esporta l'attività come file dall'altra app o dal suo sito, salvala in File, poi sceglila qui.",
  Imported: "Importata",
  "Imported activities don't count for Play.":
    "Le attività importate non contano per il gioco.",
  "This file is not GPX, TCX, FIT or IGC.": "Questo file non è GPX, TCX, FIT o IGC.",
  "This file has no times: it is a route, not an activity.":
    "Questo file non ha orari: è un percorso, non un'attività.",
  "This file has no positions.": "Questo file non ha posizioni.",
  "This file is too big (over 25 MB).": "Questo file è troppo grande (oltre 25 MB).",
  "Activities before 2020 cannot be added.":
    "Non si possono aggiungere attività prima del 2020.",
  "Already in My activities.": "È già in Le mie attività.",
  // The attachments of the private messages (TASK-333).
  "📷 Photo": "📷 Foto",
  "🎬 Video": "🎬 Video",
  "🗺️ Drawing": "🗺️ Disegno",
  Photo: "Foto",
  Video: "Video",
  "This video has expired.": "Questo video è scaduto.",
  "Video, {duration}": "Video, {duration}",
  "Drawing: {title}, {distance}": "Disegno: {title}, {distance}",
  "Add a photo, a video or a drawing": "Aggiungi una foto, un video o un disegno",
  "Add a message…": "Aggiungi un messaggio…",
  "Couldn't send. Tap to try again.": "Non inviato. Tocca per riprovare.",
  "This video is longer than {seconds} seconds. Choose a shorter one.":
    "Questo video dura più di {seconds} secondi. Scegline uno più corto.",
  "This video is too large: at most {mb} MB. Choose a shorter one.":
    "Questo video è troppo grande: al massimo {mb} MB. Scegline uno più corto.",
  "Too many videos today. Try again tomorrow.": "Oggi troppi video. Riprova domani.",
  "Too many photos today. Try again tomorrow.": "Oggi troppe foto. Riprova domani.",
  "Videos can't be sent right now. Try again later.":
    "Ora non si possono mandare video. Riprova più tardi.",
  // The Apple Watch (TASK-370 part B3a).
  "Send to watch": "Invia all'orologio",
  "Sent to your watch": "Inviato all'orologio",
  "Your activity from the watch is ready": "L'attività dall'orologio è pronta",
  "Open MuW to save it.": "Apri MuW per salvarla.",
  "From your Apple Watch": "Dal tuo Apple Watch",
  Open: "Apri",
  "Send a route from MuW on your iPhone": "Invia un percorso da MuW sull'iPhone",
  "Off route": "Fuori percorso",
  Arrived: "Arrivo",
  "Reach the route to start": "Raggiungi il percorso per partire",
  "To the {letter}": "Verso la {letter}",
  "Next part": "Parte successiva",
  // The drawings of the private messages (TASK-333 part C).
  "Send to a friend": "Invia agli amici",
  "Send to…": "Invia a…",
  "Search people": "Cerca persone",
  "Sent to {name}.": "Inviato a {name}.",
  "Send a drawing": "Invia un disegno",
  "Photos, videos and drawings can be sent once {name} accepts your message.":
    "Foto, video e disegni si possono inviare quando {name} accetta il tuo messaggio.",

  // src/profile/BadgeRow.tsx (TASK-341: the badges of a profile)
  "First drawing": "Primo disegno",
  "10 drawings": "10 disegni",
  "{distance} drawing": "Disegno da {distance}",
  "Not earned yet: {badge}": "Non ancora preso: {badge}",
  // src/messages/messageTime.ts, ConversationList.tsx (TASK-353: times in the chat)
  Today: "Oggi",
  Yesterday: "Ieri",
  "{day} {month}": "{day} {month}",
  "{day} {month} {year}": "{day} {month} {year}",
  "{name}, {count} new messages: {text}": "{name}, {count} nuovi messaggi: {text}",

  // The tabs of «Feed» (TASK-362).
  All: "Tutti",
  "Follow people to see their drawings here.":
    "Segui qualcuno per vedere qui i suoi disegni.",
  "Find people to follow": "Trova persone da seguire",
  "The people you follow have not published anything yet.":
    "Chi segui non ha ancora pubblicato nulla.",
  "Couldn't load the Feed.": "Non è stato possibile caricare il Feed.",
  // src/screens/FeedScreen.tsx: «All» without examples (2026-11-22)
  "Log in from Profile to see the activities.":
    "Accedi dal Profilo per vedere le attività.",
  "Nobody has published anything yet.": "Nessuno ha ancora pubblicato nulla.",

  // src/route/runTime.ts (TASK-361: the time under the distance of «Draw»)
  "≈ {time} at {pace}": "≈ {time} a {pace}",
  "≈ {time} at {pace} (a usual pace)": "≈ {time} a {pace} (un ritmo medio)",

  // src/route/ShapePreview.tsx (TASK-361: the shape to scale)
  "{name}, about {size} on the map": "{name}, circa {size} sulla mappa",

  // src/route/ShapeGrid.tsx (TASK-361: the shapes in two rows)
  "Show fewer shapes": "Mostra meno forme",
  "See all {count} shapes": "Vedi tutte le {count} forme",
  "Show fewer": "Mostra meno",
  "See all": "Vedi tutte",

  // src/route/SurprisePill.tsx (TASK-448: «Surprise me»)
  "Surprise me": "Sorprendimi",

  // src/route/DistanceDial.tsx (TASK-361: the distance by half a km)
  "Tap to type the distance": "Tocca per scrivere la distanza",

  // src/screens/RunNoRouteButton.tsx (TASK-361)
  "Records the run without drawing a route first":
    "Registra la corsa senza disegnare prima un percorso",

  // src/route/drawLabel.ts (TASK-361: the words of «Draw route»)
  "Draw a {distance} {name}": "Disegna: {name} da {distance}",
  "Draw “{word}”, {distance}": "Disegna «{word}», {distance}",
  "Draw the picture, {distance}": "Disegna l'immagine, {distance}",

  // src/route/OtherShapeField.tsx (TASK-361: «Type another shape»)
  "Type another shape": "Scrivi un'altra forma",
  "Write a shape that is not among the tiles":
    "Scrivi una forma che non è fra i riquadri",

  // src/route/RoutePanel.tsx (TASK-361 part B: the steps of «Draw»)
  "WHAT YOU DRAW": "COSA DISEGNI",
  "Write a word, e.g. CIAO": "Scrivi una parola, es. CIAO",

  // src/explore/RideItYourself.tsx (TASK-364)
  "RIDE IT YOURSELF": "PEDALALO TU",
  "Routes drawn by MuW. Nobody has ridden them yet.":
    "Percorsi disegnati da MuW. Nessuno li ha ancora pedalati.",
  "By bike": "In bici",
  Bat: "Pipistrello",
  Madrid: "Madrid",
  Turin: "Torino",

  // src/search (TASK-344 part B: the search of «Feed»'s lens)
  "Search drawings, people, places": "Cerca disegni, persone, luoghi",
  Clear: "Cancella",
  People: "Persone",
  Routes: "Percorsi",
  Filters: "Filtri",
  "Recent searches": "Ricerche recenti",
  Categories: "Categorie",
  "Featured drawings": "Disegni in evidenza",
  Animals: "Animali",
  Hearts: "Cuori",
  Words: "Scritte",
  Symbols: "Simboli",
  Emoji: "Emoji",
  Place: "Luogo",
  "Town or region": "Città o regione",
  Complexity: "Complessità",
  Simple: "Semplice",
  Medium: "Media",
  Complex: "Complessa",
  "Sort by": "Ordina per",
  "Most recent": "Più recenti",
  Longest: "Più lunghi",
  "Most popular": "Più popolari",
  "Up to {distance}": "Fino a {distance}",
  "Over {distance}": "Oltre {distance}",
  Reset: "Azzera",
  "No drawings found": "Nessun disegno trovato",
  "Try other words, or change the filters.": "Prova altre parole, o cambia i filtri.",

  // src/feed/PostSheet.tsx, PostSettings.tsx, postSections.ts (TASK-410: approved 2026-11-07)
  Like: "Mi piace",
  "Edit & run": "Modifica e corri",
  "Post settings": "Impostazioni del post",
  Summary: "Riepilogo",
  // src/feed/postSections.ts (TASK-410 part D: approved 2026-11-07)
  "Fastest km": "Km più veloce",
  "Fastest mile": "Miglio più veloce",
  "Avg cadence": "Cadenza media",
  "Elevation gain": "Dislivello positivo",
  Splits: "Parziali",
  Mile: "Miglio",
  "Fastest: km {n} · {pace}": "Il più veloce: km {n} · {pace}",
  "Fastest: mile {n} · {pace}": "Il più veloce: miglio {n} · {pace}",
  Elevation: "Altimetria",
  "Elevation along the route, from {min} to {max} m":
    "Altitudine lungo il percorso, da {min} a {max} m",
  "Heart rate": "Battito",
  Average: "Medio",
  Max: "Max",

  // src/feed/muwLabel.ts (TASK-365: the routes MuW draws, labels approved)
  "Route created by MuW – ride it yourself": "Percorso creato da MuW – pedalalo tu",
  "Route created by MuW – run it yourself": "Percorso creato da MuW – corrilo tu",
  "Route created by MuW – paddle it yourself": "Percorso creato da MuW – pagaialo tu",

  // src/social/composer (TASK-348: the post composer, texts approved with «Approvo così»)
  "Your post": "Il tuo post",
  "Hold and drag to reorder": "Tieni premuto e trascina per riordinare",
  "Move left": "Sposta a sinistra",
  "Move right": "Sposta a destra",
  Layout: "Layout",
  "Drawing in the corner": "Disegno nell'angolo",
  "Line on the photo": "Linea sulla foto",
  "Half and half": "Metà e metà",
  "Photo in the corner": "Foto nell'angolo",
  "Up to 10 in a post.": "Fino a 10 in un post.",
  "Could not prepare this photo. Try again.":
    "Impossibile preparare questa foto. Riprova.",
  // src/share/StyleRow.tsx, videoStyle.ts (TASK-351 part C: the video's styles)
  Style: "Stile",
  Night: "Notte",
  Day: "Giorno",
  // src/bell/BellButton.tsx, BellOverlay.tsx (TASK-367 part C: the bell)
  Notifications: "Notifiche",
  "Notifications, {count} new": "Notifiche, {count} nuove",
  "No notifications yet. Reactions, comments, follows and tags will show up here.":
    "Ancora nessuna notifica. Qui arriveranno reazioni, commenti, follow e tag.",
  // src/profile/Vo2MaxRow.tsx, OwnVo2Max.tsx, settings/Vo2MaxSetting.tsx (TASK-397 part B: the VO₂ max, texts approved)
  "VO₂ max": "VO₂ max",
  "Estimate from your {distance}": "Stima dal tuo {distance}",
  "Estimate from their {distance}": "Stima dal suo {distance}",
  "Show your VO₂ max?": "Mostrare il tuo VO₂ max?",
  "Everyone who can see your profile will see it. You can turn it off in Settings.":
    "Lo vedrà chiunque possa vedere il tuo profilo. Puoi spegnerlo in Impostazioni.",
  "Show it": "Mostralo",
  "Only you see this": "Lo vedi solo tu",
  "Show VO₂ max on my profile": "Mostra il VO₂ max sul mio profilo",
  // src/ski/ResortList.tsx, ResortPage.tsx, ResortWeather.tsx (TASK-406 part C:
  // the ski resorts of «Search», texts approved)
  "Ski resorts": "Stazioni sciistiche",
  "Near you": "Vicino a te",
  "No ski resort with this name.": "Nessuna stazione con questo nome.",
  "Lifts@@resort": "Impianti",
  Pistes: "Piste",
  Novice: "Principianti",
  Easy: "Facili",
  Intermediate: "Medie",
  Advanced: "Difficili",
  Expert: "Esperti",
  Freeride: "Freeride",
  Website: "Sito",
  Base: "Valle",
  "Top@@resort": "Cima",
  "Next 24 hours": "Prossime 24 ore",
  "Fresh snow": "Neve fresca",
  "Estimated from the forecast, not a snow report.":
    "Stima dalle previsioni, non un bollettino neve.",
  "Weather unavailable right now.": "Meteo non disponibile in questo momento.",
  "Older forecast: MET Norway is not answering.":
    "Previsione meno recente: MET Norway non risponde.",
  // src/sportSigns/WeatherIcon.tsx (TASK-510 part C): the sky of an hour,
  // read by VoiceOver in place of its emoji («Snow» is above)
  "Clear@@weather": "Sereno",
  "Partly cloudy": "Poco nuvoloso",
  Cloudy: "Nuvoloso",
  "Light rain": "Pioviggine",
  Rain: "Pioggia",
  Sleet: "Nevischio",
  Thunder: "Temporale",
  Fog: "Nebbia",
  "Weather: MET Norway (CC BY 4.0) · Resorts: OpenSkiMap.org, © OpenStreetMap contributors":
    "Meteo: MET Norway (CC BY 4.0) · Stazioni: OpenSkiMap.org, © i contributori di OpenStreetMap",
  // src/ski/DayResort.tsx, DayChoices.tsx, SkiDayLine.tsx, screens/SnowFinishCard.tsx
  // (TASK-406 part D2: the day of skiing, texts approved on 2026-11-08)
  "Where are you skiing?": "Dove stai sciando?",
  "Change@@resort": "Cambia",
  "No ski resort nearby": "Nessuna stazione sciistica vicina",
  "{temperature} now · {snow} fresh snow":
    "{temperature} adesso · {snow} di neve fresca",
  Total: "Totale",
  "How was the snow?": "Com'era la neve?",
  Powder: "Farinosa",
  Groomed: "Battuta",
  Icy: "Ghiacciata",
  Spring: "Primaverile",
  Heavy: "Pesante",
  "Your gear": "La tua attrezzatura",
  "Ski or snowboard, brand and model": "Sci o snowboard, marca e modello",
  Resort: "Stazione",
  Snow: "Neve",
  Gear: "Attrezzatura",
  // src/ski/ResortList.tsx, ResortSnow.tsx, ResortPosts.tsx (TASK-406 part D3b:
  // the resort's page, texts approved on 2026-11-08)
  "Your resorts": "Le tue stazioni",
  "Snow today": "Neve di oggi",
  "{snow} ×{days}": "{snow} ×{days}",
  "Marked by the members in the last 24 hours.":
    "Segnata dai membri nelle ultime 24 ore.",
  "Members' days here": "Le giornate dei membri qui",

  // src/liveShare/LiveShareButton.tsx (TASK-424 part B1; «Not now» above)
  "Share live": "Condividi dal vivo",
  "Sharing live": "Condivisione attiva",
  "Sign in to share live": "Accedi per condividere dal vivo",
  "Share this activity live": "Condividi l'attività dal vivo",
  "Anyone with the link can follow you on a web page, without the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain, calories and your heart rate when a watch sends it.":
    "Chiunque abbia il link può seguirti su una pagina web, senza l'app: la tua posizione esatta sulla mappa, il percorso fatto, distanza, tempo, passo o velocità, dislivello, calorie e il battito quando un orologio lo manda.",
  "The link stops working one hour after you finish, or as soon as you stop sharing. Then your positions are deleted.":
    "Il link smette di funzionare un'ora dopo la fine, o appena smetti di condividere. Poi le tue posizioni vengono cancellate.",
  "Share link": "Condividi il link",
  "Follow my activity live on MuW: {url}":
    "Segui la mia attività dal vivo su MuW: {url}",
  "Stop sharing?": "Smettere di condividere?",
  "The link stops working now.": "Il link smette di funzionare adesso.",
  "Stop sharing": "Smetti",
  "Keep sharing": "Continua",
  "Couldn't create the link. Try again.":
    "Non è stato possibile creare il link. Riprova.",
  // src/explore/ExploreScreen.tsx, FartherAway.tsx, AskLine.tsx (TASK-420: every
  // drawing of the catalog in «Explore», the nearest first)
  "{count} drawings in {cities} cities · the nearest first":
    "{count} disegni in {cities} città · prima i più vicini",
  "{count} drawings in {cities} city · the nearest first":
    "{count} disegni in {cities} città · prima i più vicini",
  "{count} drawing in {cities} city": "{count} disegno in {cities} città",
  "{count} drawings · the nearest first": "{count} disegni · prima i più vicini",
  "within {distance} · {count}": "entro {distance} · {count}",
  "FARTHER AWAY": "PIÙ LONTANO",
  "{count} drawing · by city": "{count} disegno · per città",
  "{count} drawings · by city": "{count} disegni · per città",
  "Ask for a route": "Chiedi un percorso",
  "Famous places, best views, food… in any city":
    "Luoghi famosi, panorami, cibo… in qualsiasi città",
  "The rest could not load.": "Il resto non si è caricato.",
  "Loading more…": "Ne arrivano altri…",
  // src/share/CharacterRow.tsx, MyImageChoices.tsx (TASK-417: the runner's
  // own image in place of the animal, texts approved, choice 5)
  "My image": "La mia immagine",
  "Choose a photo": "Scegli una foto",
  "Remove image": "Togli l'immagine",
  "Your image stays on this phone. It leaves only in the video you share.":
    "La tua immagine resta sul telefono. Esce solo nel video che condividi.",
  "This image can't be read. The video goes out without it.":
    "Questa immagine non si legge. Il video esce senza.",
  "Anyone with the link can follow you on a web page, without the app: time, lengths or exercise, calories and your heart rate when a watch sends it.":
    "Chiunque abbia il link può seguirti su una pagina web, senza l'app: tempo, vasche o esercizio, calorie e il battito quando un orologio lo manda.",

  // src/skimode/, settings/SportButton.tsx (TASK-429 part A: the ski mode)
  "Days@@ski": "Giornate",
  Resorts: "Stazioni",
  "Your days": "Le tue giornate",
  "Ski mode": "Modalità sci",
  "Turns MuW into your ski app": "Trasforma MuW nella tua app per lo sci",
  "Choose another sport to go back to MuW as always.":
    "Scegli un altro sport per tornare a MuW di sempre.",
  "Log in to see your days.": "Accedi per vedere le tue giornate.",
  "No days on the snow yet.": "Ancora nessuna giornata sulla neve.",

  // src/trainingmode/, settings/SportButton.tsx (TASK-490 part A: the training mode)
  "Training mode": "Modalità allenamento",
  "Turns MuW into your training app": "Trasforma MuW nella tua app per allenarti",
  Workouts: "Allenamenti",
  "Log in to keep your plans and see your workouts.":
    "Accedi per tenere i tuoi piani e vedere i tuoi allenamenti.",
  Exercises: "Esercizi",
  "Find an exercise": "Cerca un esercizio",
  "Workout at the gym": "Allenamento in palestra",

  // src/trainingmode/ (TASK-490 part B: the body of the week)
  "of your body trained": "del corpo allenato",
  "{percent}% of your body trained this week.":
    "{percent}% del corpo allenato questa settimana.",
  "10 sets or more: {muscles}.": "10 serie o più: {muscles}.",
  "5 to 9 sets: {muscles}.": "Da 5 a 9 serie: {muscles}.",
  "1 to 4 sets: {muscles}.": "Da 1 a 4 serie: {muscles}.",

  // src/skimode/ (TASK-429 part B: the day of skiing, its legend and its parts)
  "Runs@@ski": "Discese",
  Legend: "Legenda",
  "Descents · solid, numbered": "Discese · linea piena, numerate",
  "Lifts · dashed, L1, L2…": "Risalite · tratteggiate, L1, L2…",
  Lift: "Risalita",
  "{speed} top": "{speed} max",
  "Stopped {minutes} min": "Fermo {minutes} min",

  // src/skimode/ (TASK-429 part C: the season and the saved day)
  "Season {years}": "Stagione {years}",
  "Vertical this season": "Dislivello della stagione",
  "On snow": "Sulla neve",
  "Piste without a name": "Pista senza nome",
  // TASK-415 part B: ski touring, its phases and its VAM (approved 2026-11-11).
  "Ski touring": "Scialpinismo",
  Phase: "Fase",
  Climb: "Salita",
  Descent: "Discesa",
  Changeover: "Cambio pelli",
  "VAM 5 min": "VAM 5 min",
  Altitude: "Quota",
  "Elev. loss": "Disl. negativo",
  "Time up": "Tempo in salita",
  "Time down": "Tempo in discesa",
  "Avg VAM": "VAM media",
  "Max altitude": "Quota max",
  Phases: "Fasi",
  "Climb {n}": "Salita {n}",
  "Descent {n}": "Discesa {n}",
  "Lift {n}": "Risalita {n}",
  "Skins off": "Pelli tolte",
  "Skins on": "Pelli messe",
  "Climbed: {metres} m": "Dislivello: {metres} m",
  "{phase}, from {time}, for {duration}": "{phase}, dalle {time}, per {duration}",
  "No heights from the phone: no phases for this tour.":
    "Il telefono non ha dato le quote: niente fasi per questa gita.",

  // src/activities/ (TASK-462: the calendar of every sport)
  Calendar: "Calendario",
  "Last 12 months": "Ultimi 12 mesi",
  "{count} activity": "{count} attività",
  "{count} activities": "{count} attività",

  // src/settings/sport.ts, src/air/ (TASK-305 part R2, approved by the user on 2026-11-12)
  "Record your flight": "Registra il volo",
  "Before you fly": "Prima di volare",
  "MuW is not a certified flight instrument. Its numbers come from the phone's GPS: they can be late or wrong. Fly with your licence and your judgement, and keep a backup instrument.":
    "MuW non è uno strumento di volo certificato. I suoi numeri vengono dal GPS del telefono: possono arrivare in ritardo o essere sbagliati. Vola con il tuo brevetto e il tuo giudizio, e tieni uno strumento di riserva.",
  "Got it": "Ho capito",
  Vario: "Variometro",
  "Flight time": "Tempo di volo",
  "Your flight": "Il tuo volo",
  "No shapes in the air yet: MuW records your flight.":
    "Niente forme in volo, per ora: MuW registra il tuo volo.",
  "White: where you flew.": "Bianco: dove hai volato.",

  // src/profile/FirstStep.tsx, BadgesSection.tsx (TASK-457: a new profile)
  "Your first drawing": "Il tuo primo disegno",
  "Start from a route that already draws a shape near you.":
    "Parti da un percorso che disegna già una forma vicino a te.",
  "Find a route near you": "Trova un percorso vicino a te",
  "Record a run with MuW and publish its drawing.":
    "Registra una corsa con MuW e pubblica il suo disegno.",
  "Publish 10 drawings of runs recorded with MuW.":
    "Pubblica 10 disegni di corse registrate con MuW.",
  "Publish the drawing of a run of {distance} or more.":
    "Pubblica il disegno di una corsa di almeno {distance}.",
  // «Sleep last night» in a post (TASK-467 part B2): src/health/sleepText.ts,
  // SleepRunEnd.tsx, SleepCard.tsx
  "Sleep last night": "Il sonno della notte scorsa",
  "Shown in this post. Turn it off to keep it to yourself.":
    "Si vede in questo post. Spegnilo per tenerlo per te.",
  "Sleep score": "Punteggio del sonno",
  "Poor@@sleep": "Scarso",
  "Fair@@sleep": "Discreto",
  "Good@@sleep": "Buono",
  "Very good@@sleep": "Molto buono",
  "Excellent@@sleep": "Eccellente",
  "Awake@@sleep": "Sveglio",
  "REM@@sleep": "REM",
  "Light@@sleep": "Leggero",
  "Deep@@sleep": "Profondo",
  "Worked out by MuW from Apple Health data. It can differ from the score in the Health app.":
    "Calcolato da MuW dai dati di Apple Salute. Può essere diverso dal punteggio dell'app Salute.",
  // TASK-305 part R5b: under «Record your flight» (approved 2026-11-12).
  "Your flights": "I tuoi voli",
  "{count} flight · {time}": "{count} volo · {time}",
  "{count} flights · {time}": "{count} voli · {time}",
  "No flights this month": "Nessun volo questo mese",
  "Your best flights": "I tuoi record di volo",
  "Longest flight": "Volo più lungo",
  "Farthest flight": "Volo più lontano",
  "Ready to fly": "Pronto al decollo",
  "Waiting for GPS…": "In attesa del GPS…",
  "GPS ready · ±{m} m": "GPS pronto · ±{m} m",
  "Weak GPS · ±{m} m: wait in the open": "GPS debole · ±{m} m: aspetta all'aperto",
  "Share live at start": "Condividi dal vivo alla partenza",
  "When the countdown ends, MuW makes the link and opens the share sheet.":
    "Finito il conto alla rovescia, MuW crea il link e apre la condivisione.",
  // src/feed/PostShareSheet.tsx, src/messages/messagePost.ts, attachmentText.ts
  // (TASK-455: a post shared and sent in a message; texts approved 2026-11-12)
  "Poster and video": "Poster e video",
  "Only people who follow {user} can open it.": "Solo chi segue {user} può aprirlo.",
  "by {user}": "di {user}",
  "This post is no longer available.": "Questo post non è più disponibile.",
  "🗺️ Post": "🗺️ Post",
  // src/settings/PostLinksSetting.tsx (TASK-455 part E)
  // «Approve followers» (TASK-459 part B): approved by the user on 2026-11-28.
  "Approve followers": "Approva chi ti segue",
  "Off: anyone can follow you at once and see your «Followers» posts. On: you accept each request.":
    "Spenta: chiunque può seguirti subito e vedere i tuoi post per i Follower. Accesa: accetti tu ogni richiesta.",
  "Links to my posts": "Link ai miei post",
  "People who see your «Everyone» posts can share a link to them. Anyone with the link sees the drawing on the map, your username, the title, the sport and the distance, even without MuW. Turn this off and the links stop working.":
    "Chi vede i tuoi post per «Tutti» può condividerne il link. Chi ha il link vede il disegno sulla mappa, il tuo nome utente, il titolo, lo sport e la distanza, anche senza MuW. Spegnilo e i link smettono di funzionare.",
  // src/feed/AddToFeed.tsx and addToFeedEntries.ts (TASK-476, TASK-481:
  // the Feed's «+»; the English approved by the user, 2026-11-21).
  "Add to Feed": "Aggiungi al Feed",
  "Record now": "Registra ora",
  "Start an activity now": "Inizia un'attività adesso",
  // src/feed/addToFeedEntries.ts and PastActivityPost.tsx (TASK-481 part F:
  // «Already recorded», an activity of «My activities» posted from the «+»).
  "Already recorded": "Già registrata",
  "Post an activity from My activities": "Pubblica un'attività da Le mie attività",
  "Your activities not in the Feed yet, the latest first.":
    "Le tue attività non ancora nel Feed, dalla più recente.",
  "All your activities are in the Feed already.":
    "Tutte le tue attività sono già nel Feed.",
  "Choose «Everyone» or «Followers» and it goes in the Feed.":
    "Scegli «Tutti» o «Follower» e va nel Feed.",
  // src/imports/PhotoPostForm.tsx, AddPastActivity.tsx and
  // src/feed/PhotoPostSettings.tsx (TASK-312 part C: posts of photos only;
  // the first three approved by the user, 2026-11-21, the deletion's with
  // the screenshots, 2026-11-22).
  "Photos only": "Solo foto",
  "Up to 10 photos, also from Instagram": "Fino a 10 foto, anche da Instagram",
  "Add at least one photo.": "Aggiungi almeno una foto.",
  "Delete this post? It cannot be undone.":
    "Eliminare questo post? Non si può annullare.",
  "Delete post": "Elimina post",
  // Snowshoes (TASK-413 parts B and C, ADR-0342): approved by the user,
  // 2026-11-08 and 2026-11-12.
  Snowshoes: "Ciaspole",
  "Off-trail on snow: check the avalanche bulletin first.":
    "Fuori sentiero sulla neve: prima guarda il bollettino valanghe.",
  "Before you head out on snowshoes": "Prima di uscire con le ciaspole",
  "Check the avalanche bulletin and the weather before you go. MuW does not know them.":
    "Controlla il bollettino valanghe e il meteo prima di partire. MuW non li conosce.",
  "The route avoids slopes over 25°, woods, pistes and rock. That does not make it safe: an avalanche can come from above.":
    "Il percorso evita i pendii oltre 25°, i boschi, le piste e le rocce. Questo non lo rende sicuro: una valanga può arrivare dall'alto.",
  "Stay off the pistes and follow the local rules: parks, reserves, wildlife quiet zones, private land. MuW does not know them all.":
    "Non camminare sulle piste e rispetta le regole del posto: parchi, riserve, zone di quiete per la fauna, terreni privati. MuW non le conosce tutte.",
  "Never go alone, tell someone where you are going, and turn back if the snow or the weather changes.":
    "Non andare da solo, di' a qualcuno dove vai e torna indietro se la neve o il tempo cambiano.",
  "There is no open snow near this start. Start within 2 km of open snow, away from towns, woods and pistes.":
    "Qui vicino non c'è neve aperta. Parti entro 2 km da neve aperta, lontano da paesi, boschi e piste.",
  "There is no open snow near this start. Start within 1 mile of open snow, away from towns, woods and pistes.":
    "Qui vicino non c'è neve aperta. Parti entro 1 miglio da neve aperta, lontano da paesi, boschi e piste.",
  "This shape does not fit on the snow here at this distance. It fits at about {km} km.":
    "Qui questa forma non sta sulla neve a questa distanza. Ci sta a circa {km} km.",
  "This shape does not fit on the snow here at this distance. It fits at about {mi} mi.":
    "Qui questa forma non sta sulla neve a questa distanza. Ci sta a circa {mi} mi.",
  "This shape does not fit on the snow here. Try a shorter distance, another shape, or another start:":
    "Qui questa forma non sta sulla neve. Prova una distanza più corta, un'altra forma o un'altra partenza:",
  "{name} · on the snow · target {km} km": "{name} · sulla neve · obiettivo {km} km",
  "{name} · on the snow · target {mi} mi": "{name} · sulla neve · obiettivo {mi} mi",
  "White: where you walked.": "Bianco: dove hai camminato.",
  // TASK-305 part R6b: on foot and in the air (approved 2026-11-12).
  "In the air": "In volo",
  "MuW switches by itself; touch to correct it.":
    "MuW cambia da sola; tocca per correggere.",
  "On foot {foot} · In the air {air}": "A piedi {foot} · In volo {air}",
  // src/liveShare/ (TASK-468 part B1: «Send in MuW», the heart rate, the
  // live in the app; en and it approved by the user 2026-11-12)
  "Send in MuW": "Invia su MuW",
  "Show my heart rate": "Mostra il mio battito",
  "Off: nobody sees your heart rate. On: they see it when a watch sends it.":
    "Spento: nessuno vede il tuo battito. Acceso: lo vedono quando un orologio lo manda.",
  "Choose who gets your live": "Scegli a chi mandare la live",
  "They can follow you in the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain and calories.":
    "Ti seguono nell'app: la tua posizione esatta sulla mappa, il percorso fatto, distanza, tempo, passo o velocità, dislivello e calorie.",
  "Send ({count})": "Invia ({count})",
  "Live ended": "Live finita",
  "Finished · {distance} · {time}": "Finita · {distance} · {time}",
  "No update since {time}": "Nessun aggiornamento dalle {time}",
  "Updated {seconds} s ago": "Aggiornato {seconds} s fa",
  "LIVE · {sport} · {distance}": "LIVE · {sport} · {distance}",
  "🔴 Live": "🔴 Live",
  // The «Sleep» card of the profile (TASK-467 part B3): src/profile/OwnSleep.tsx
  // («On your profile» is with the prizes, «Only you see this» with the VO₂ max)
  "Show my sleep from Apple Health": "Mostra il mio sonno da Apple Salute",
  "MuW works out a sleep score from your Apple Health sleep data.":
    "MuW calcola un punteggio del sonno dai dati sul sonno di Apple Salute.",
  "Share your sleep?": "Condividere il tuo sonno?",
  "Your score, hours slept and sleep stages show on your profile, to everyone who can see it.":
    "Il punteggio, le ore dormite e le fasi del sonno si vedono sul tuo profilo, per chiunque possa vederlo.",
  "No sleep data for last night in Apple Health.":
    "Nessun dato sul sonno della notte scorsa in Apple Salute.",
  "MuW can't read your sleep. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW non può leggere il tuo sonno. Consentilo nell'app Salute: il tuo profilo › App › MuW.",
  "Stop sharing@@sleep": "Non condividere più",

  // src/share/SharePost.tsx (TASK-525; the old sheet gone in TASK-529 B4)
  "Photo with track": "Foto con traccia",
  "Change photo": "Cambia foto",
  // src/settings/TrackPhotosRow.tsx (TASK-525 part C)
  "Photos of my activities": "Foto delle mie attività",
  "People who can see your posts can share a photo with your track, your username, the distance and the time. Turn this off and they can't.":
    "Chi può vedere i tuoi post può condividere una foto con la tua traccia, il tuo nome utente, la distanza e il tempo. Spegnilo e non potrà più farlo.",
  Sticker: "Sticker",
  "Tap Copy, then paste it on your photo in an Instagram Story.":
    "Tocca Copia, poi incollalo sulla tua foto in una Storia di Instagram.",

  // src/sports/alpinism.ts, src/mountain/climbNotice.ts (TASK-463 part B, approved by the user on 2026-11-12)
  Mountaineering: "Alpinismo",
  "No shapes up a mountain: MuW records your day.":
    "Niente forme in montagna: MuW registra la tua giornata.",
  // The sport of TASK-475 (ADR-0386): src/sports/stretching.ts.
  Stretching: "Stretching",
  // «Draw» with the sport «Stretching» (TASK-475 part B), approved by the
  // user on 2026-11-21.
  "Start stretching": "Inizia lo stretching",
  "Before you climb": "Prima di salire",
  "MuW records your climb and shares it: it does not guide you. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW registra la tua salita e la condivide: non ti guida. Vai con la tua attrezzatura, la tua esperienza e il tuo giudizio, e controlla le condizioni prima di partire.",
  // TASK-305 part R6c: the map of a race (approved 2026-11-12).
  "White: on foot. Yellow: in the air.": "Bianco: a piedi. Giallo: in volo.",
  // src/liveShare/ (TASK-468 part B2a: the «Live» row, «Live in the Feed»,
  // the stop of a share without a link; en and it approved 2026-11-12)
  "Live in the Feed": "Live nel Feed",
  "Who can follow": "Chi può seguirti",
  "Remind me": "Avvisami",
  "We'll notify you when it starts.": "Ti avvisiamo quando parte.",
  "Nobody can follow you any more.": "Nessuno potrà più seguirti.",
  "Live · {day} {time} · {title}": "Live · {day} {time} · {title}",
  // src/liveShare/ (TASK-468 part B2b1: «Plan a live», the start of a
  // planned live; en and it approved 2026-11-12, «Plan» and the error on 2026-11-18)
  "Plan a live": "Programma una live",
  "Name (e.g. Milano Marathon)": "Nome (es. Milano Marathon)",
  "Day and time": "Giorno e ora",
  'Start live "{title}"?': "Avviare la live «{title}»?",
  "Your followers can follow you now.": "I tuoi follower possono seguirti adesso.",
  "Everyone can follow you now.": "Tutti possono seguirti adesso.",
  "Start live": "Avvia la live",
  "Not this time": "Non stavolta",
  Plan: "Programma",
  "Couldn't plan the live. Try again.":
    "Non è stato possibile programmare la live. Riprova.",
  // src/liveShare/plannedPost.ts (TASK-468 part B2b2: the live becomes the
  // post; en and it approved by the user 2026-11-12)
  "Post it in the Feed?": "Pubblicarla nel Feed?",
  "Your live becomes the post of this activity.":
    "La tua live diventa il post di questa attività.",
  "Don't post": "Non pubblicare",
  // Group runs (TASK-309 part B; it from the proposal, de/es/fr for the user's yes).
  "Create group run": "Crea corsa di gruppo",
  "New group run": "Nuova corsa di gruppo",
  "Where exactly": "Dove esattamente",
  Notes: "Note",
  "e.g. MUSE entrance": "es. ingresso del MUSE",
  "Pace, what to bring…": "Ritmo, cosa portare…",
  "Meet in a public place, never at your home. MuW doesn't organise or check group runs. Everyone on MuW is 16 or older.":
    "Trovatevi in un luogo pubblico, mai a casa. MuW non organizza né controlla le corse di gruppo. Su MuW tutti hanno almeno 16 anni.",
  Publish: "Pubblica",
  "Group runs": "Corse di gruppo",
  "1 going": "1 partecipante",
  "{count} going": "{count} partecipanti",
  "I'm going": "Ci vado",
  "You're going": "Ci vai",
  "Not going": "Non vado più",
  Organiser: "Organizza",
  "Cancel group run": "Annulla la corsa di gruppo",
  "Cancel this group run? Everyone going gets a notice.":
    "Annullare la corsa di gruppo? Chi partecipa riceve un avviso.",
  Cancelled: "Annullata",
  Over: "Finita",
  Past: "Passate",
  // src/air/ (TASK-479 part B1: the flight screen; notices and texts approved by the user on 2026-11-21)
  "Flight screen": "Schermata di volo",
  "GPS altitude": "Quota GPS",
  "Above takeoff": "Sopra il decollo",
  "Average vario": "Vario medio",
  "Thermal average": "Media termica",
  "Thermal gain": "Guadagno termica",
  "Ground speed": "Velocità al suolo",
  Track: "Rotta",
  "Glide ratio": "Efficienza",
  Wind: "Vento",
  "Thermal assistant": "Assistente termica",
  Takeoff: "Decollo",
  Clock: "Ora",
  "GPS accuracy": "Precisione GPS",
  Live: "Dal vivo",
  "Last 10 min": "Ultimi 10 min",
  Thermal: "Termica",
  XC: "XC",
  Minimal: "Essenziale",
  Look: "Aspetto",
  Sunlight: "Pieno sole",
  "Hold to unlock": "Tieni premuto per sbloccare",
  Lock: "Blocca",
  "Not sharing": "Non condivisa",
  "From {bearing} · {minutes} min ago": "Da {bearing} · {minutes} min fa",
  "GPS numbers · not a certified instrument":
    "Numeri dal GPS · non è uno strumento certificato",
  // «Together» in «Edit video» (TASK-417 part D2b; approved by the user on 2026-11-08).
  Together: "Insieme",
  "Your run and the runs of the people tagged here, on the same clock.":
    "La tua corsa e quelle delle persone taggate qui, sullo stesso orologio.",
  "No one tagged ran at the same time.":
    "Nessuna persona taggata ha corso nello stesso momento.",
  "Up to 4 people in one video.": "Fino a 4 persone in un video.",
  "Log in to see this drawing.": "Accedi per vedere questo disegno.",
  // src/air/ (TASK-479 part B2: the flight screen's editor; texts approved by the user on 2026-11-21)
  "Edit layout": "Modifica schermata",
  "Page {n} of {count}": "Pagina {n} di {count}",
  Size: "Dimensione",
  Unit: "Unità",
  "Add page": "Aggiungi pagina",
  "Remove page": "Togli pagina",
  Duplicate: "Duplica",
  "Back to preset": "Torna al preset",
  "Undo every change to this layout?":
    "Annullare tutte le modifiche a questa schermata?",
  "Delete this layout?": "Eliminare questa schermata?",
  "Send file": "Invia file",
  "Load file": "Carica file",
  "No room there.": "Lì non c'è posto.",
  "No room on this page.": "Non c'è posto in questa pagina.",
  "No room for another size.": "Non c'è posto per un'altra dimensione.",
  "No room for another page.": "Non c'è posto per un'altra pagina.",
  "No room for another layout.": "Non c'è posto per un'altra schermata.",
  "This file is not a MuW layout.": "Questo file non è una schermata di MuW.",
  "This layout is from a newer MuW: update the app.":
    "Questa schermata viene da un MuW più nuovo: aggiorna l'app.",
  "MuW could not read this file.": "MuW non è riuscita a leggere questo file.",
  "MuW could not share the file.": "MuW non è riuscita a condividere il file.",
  // src/mapdraw/ (TASK-347 part C: a drawing anchored to the roads; texts approved by the user on 2026-11-22)
  "Snapping to roads…": "Aggancio alle strade…",
  "Roads follow your drawing: {percent}%":
    "Le strade seguono il tuo disegno: {percent}%",
  "No roads here: this line stays as you drew it.":
    "Qui non ci sono strade: la linea resta come l'hai disegnata.",
  // TASK-483 B: the history of an exercise at the gym.
  "Last time · {day}": "L'ultima volta · {day}",
  History: "Storico",
  "Try {set}": "Prova {set}",
  "Try {set} again": "Riprova {set}",
  "{count} rep": "{count} ripetizione",
  "{count} reps": "{count} ripetizioni",
  "Estimated max": "Massimale stimato",
  "Best set (reps)": "Serie migliore (ripetizioni)",
  "Longest set": "Serie più lunga",
  Farthest: "Distanza massima",
  "All time": "Tutto",
  Records: "Record",
  Heaviest: "Peso massimo",
  "Most reps": "Più ripetizioni",
  "Best volume": "Volume migliore",
  "Longest time": "Tempo più lungo",
  "{count} workout": "{count} allenamento",
  "{count} workouts": "{count} allenamenti",
  PR: "PR",
  "Estimated from your sets of up to 12 reps.":
    "Stimato dalle tue serie fino a 12 ripetizioni.",
  "No workouts in this period.": "Nessun allenamento in questo periodo.",
  "No workouts with this exercise yet.":
    "Ancora nessun allenamento con questo esercizio.",
  "From {low} to {high}, {count} workouts": "Da {low} a {high}, {count} allenamenti",
  // src/air/ (TASK-479 part C: the vario's sound; texts approved by the user on 2026-11-22)
  "Vario sound": "Suono del vario",
  "Beeps from": "Bip da",
  "Sink tone below": "Tono di discesa sotto",
  Volume: "Volume",
  "From GPS: the sound comes 1–2 s after the climb.":
    "Dal GPS: il suono arriva 1–2 s dopo la salita.",
  "Mute the vario": "Silenzia il vario",
  "Turn the vario sound on": "Attiva il suono del vario",

  // src/gear/ (TASK-486 part B, the gear), approved by the user on 2026-11-22
  Shoes: "Scarpe",
  Skis: "Sci",
  "Ski boots": "Scarponi da sci",
  Snowboard: "Snowboard",
  Poles: "Bastoncini",
  Boots: "Scarponi",
  "Climbing shoes": "Scarpette d'arrampicata",
  Harness: "Imbrago",
  Helmet: "Casco",
  Rope: "Corda",
  Crampons: "Ramponi",
  "Ice axe": "Piccozza",
  "Inline skates": "Pattini in linea",
  Sail: "Vela",
  Board: "Tavola",
  Boat: "Barca",
  Wetsuit: "Muta",
  Paraglider: "Parapendio",
  Wheelchair: "Carrozzina",
  Clothing: "Abbigliamento",
  Backpack: "Zaino",
  Watch: "Orologio",
  "Add gear": "Aggiungi attrezzatura",
  "Add your shoes, your bike, your skis and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Aggiungi le tue scarpe, la bici, gli sci e tutto quello che usi. Ogni attività in cui li porti aggiunge ai loro chilometri e alle loro ore.",
  "Past its limit": "Oltre il suo limite",
  Retired: "Ritirata",
  Kind: "Tipo",
  Brand: "Marca",
  Model: "Modello",
  "Your name for it": "Il tuo nome",
  Bought: "Comprata",
  Month: "Mese",
  Year: "Anno",
  "Month bought": "Mese d'acquisto",
  "Year bought": "Anno d'acquisto",
  Note: "Nota",
  "Where you bought it, a race you ran in it…":
    "Dove l'hai comprata, una gara fatta con lei…",
  Limit: "Limite",
  "MuW tells you when it passes this.": "MuW ti avvisa quando lo supera.",
  "Use by default for": "Usala di solito per",
  "Activities of these sports start with it chosen.":
    "Le attività di questi sport partono con questa già scelta.",
  "Hide from profile": "Nascondi dal profilo",
  "Others don't see it. Its kilometres still count.":
    "Gli altri non la vedono. I suoi chilometri contano lo stesso.",
  Retire: "Ritira",
  "Out of your choices, with its kilometres kept.":
    "Esce dalle tue scelte, coi suoi chilometri.",
  "Delete this gear?": "Eliminare questa attrezzatura?",
  "Its photo goes too. Your activities stay.":
    "Se ne va anche la foto. Le tue attività restano.",
  "Say the brand.": "Scrivi la marca.",
  "Write the month (1 to 12) and the year it was bought.":
    "Scrivi il mese (da 1 a 12) e l'anno in cui l'hai comprata.",
  "Write the limit as a number of {unit}.": "Scrivi il limite come numero di {unit}.",
  "These words can't be used. Try other words.":
    "Queste parole non si possono usare. Prova con altre.",
  "Links and special characters can't be used here.":
    "Qui non si possono usare link né caratteri speciali.",

  // src/gym/GymByHand.tsx (TASK-484 B: a gym workout written by hand)
  "Gym workout": "Allenamento in palestra",
  Started: "Iniziato alle",
  Duration: "Durata",
  "Pick a time before now.": "Scegli un orario prima di adesso.",
  "From a plan": "Da una scheda",
  "A workout you already did, written by hand":
    "Un allenamento già fatto, scritto a mano",
  "Workouts written by hand don't count for Play, levels or the leaderboard.":
    "Gli allenamenti scritti a mano non contano per il gioco, i livelli e la classifica.",
  // src/gear/GearPicker.tsx, ActivityGear.tsx (TASK-486 part C), approved by the user on 2026-11-23
  "Up to {count} items on an activity.": "Fino a {count} attrezzi su un'attività.",
  "This activity is still on its way. Try again in a moment.":
    "Questa attività sta ancora arrivando. Riprova tra poco.",
  // src/gear/GearTagChoice.tsx (TASK-486 part F), approved by the user on 2026-11-23
  "From my gear": "Dalla mia attrezzatura",

  // src/feed/addToFeedEntries.ts (TASK-485 B2, English approved 2026-11-21)
  "Share one of your gym plans": "Condividi uno dei tuoi piani di palestra",
  // src/feed/PlanPostFlow.tsx, PlanPostTile.tsx, PlanPostDetail.tsx (TASK-485 B, English approved 2026-11-21)
  "Choose a plan": "Scegli un piano",
  "No plans yet: make one in Gym › Plans.":
    "Ancora nessun piano: creane uno in Palestra › Piani.",
  "Say something about this plan (optional)":
    "Scrivi qualcosa su questo piano (facoltativo)",
  "Who sees it: {who}": "Chi lo vede: {who}",
  "Workout plan": "Piano di allenamento",
  "{count} day a week": "{count} giorno a settimana",
  "{count} days a week": "{count} giorni a settimana",
  "Use this plan": "Usa questo piano",
  "Added to your plans": "Aggiunto ai tuoi piani",
  "You already have 20 plans: delete one to add this.":
    "Hai già 20 piani: eliminane uno per aggiungere questo.",
  "Delete this post?": "Eliminare questo post?",
  "Copies already made stay with whoever made them.":
    "Le copie già fatte restano a chi le ha fatte.",

  // The post of a night of sleep (TASK-467 part E).
  Sleep: "Sonno",
  "Already in the Feed": "Già nel Feed",
  "Remove post": "Rimuovi il post",
  "Last night's sleep score, from Apple Health":
    "Il punteggio del sonno della notte scorsa, da Apple Salute",
  "Your score, hours slept and sleep stages go in the Feed.":
    "Il punteggio, le ore dormite e le fasi del sonno vanno nel Feed.",
  // src/air/ (TASK-479 part A1: the flight map and the height above the ground; texts approved by the user on 2026-11-22)
  "Height above ground": "Quota sul terreno",
  "Heading up": "Rotta in alto",
  "North up": "Nord in alto",
  "Show the map in 2D": "Mostra la mappa in 2D",
  "Show the map in 3D": "Mostra la mappa in 3D",
  // The plan that adapts (TASK-488): gym/AdaptQuestion.tsx, gym/GymPlans.tsx.
  "Easy@@feel": "Facile",
  "Right@@feel": "Giusto",
  "Hard@@feel": "Duro",
  "could do more": "potevo di più",
  "as planned": "come previsto",
  "at my limit": "al limite",
  "Next time the plan adjusts to your answer.":
    "La prossima volta la scheda si regola su quello che rispondi.",
  "No answer? It goes on as planned.": "Non rispondi? Va avanti come previsto.",
  "Easy: up we go": "Facile: si sale",
  "Right: as planned": "Giusto: come previsto",
  "Hard: the same next time": "Duro: la prossima volta uguale",
  "Hard again: one step back": "Di nuovo duro: un passo indietro",
  "Change@@answer": "Cambia",
  "Next {day}, {name}:": "La prossima volta ({day}), {name}:",
  "Easy: one step more than planned. Right: as planned. Hard: the same next time; after two «Hard» in a row, one step back.":
    "Facile: un passo in più del previsto. Giusto: come previsto. Duro: la prossima volta uguale; dopo due «Duro» di fila, un passo indietro.",
  "{run} of the plan: how did it go?": "{run} della scheda: com'è andata?",
  "↑ one step more · = the same · ↓ one step back":
    "↑ un passo in più · = uguale · ↓ un passo indietro",
  "Adapts to how it went": "Si adatta a com'è andata",
  "Off: no question at the end, the weeks grow as planned.":
    "Spenta: a fine allenamento nessuna domanda, le settimane crescono come previsto.",
  "Next week is the lighter one, to recover.":
    "La prossima è la settimana più leggera, per recuperare.",
  "How did the plan feel?": "Come ti è sembrata la scheda?",
  // src/air/ (TASK-479 part E1: the pilot's airspace file; notices 3 and 4 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "No airspace loaded. MuW does not include airspace data.":
    "Nessuno spazio aereo caricato. MuW non include dati di spazi aerei.",
  "Data loaded by you: check the AIP and NOTAMs before you fly. · {file} · loaded {date}":
    "Dati caricati da te: verifica AIP e NOTAM prima di volare. · {file} · caricato il {date}",
  Airspace: "Spazi aerei",
  "Airspaces: {count}": "Spazi aerei: {count}",
  "Lines not read: {n}": "Righe non lette: {n}",
  "This file has no airspace MuW can read.":
    "In questo file non ci sono spazi aerei che MuW sa leggere.",
  // src/route/warnings.ts (TASK-347 part C3: an anchored drawing longer or shorter on the roads; texts to approve)
  "On the roads your drawing is {share}% longer: {distance}. It stays where you drew it, at the same size.":
    "Sulle strade il tuo disegno è più lungo del {share}%: {distance}. Resta dove l'hai disegnato, della stessa grandezza.",
  "On the roads your drawing is {share}% shorter: {distance}. It stays where you drew it, at the same size.":
    "Sulle strade il tuo disegno è più corto del {share}%: {distance}. Resta dove l'hai disegnato, della stessa grandezza.",
  // TASK-491 Coach: coach/CoachPage.tsx, coach/TipCard.tsx, coach/tipText.ts, coach/nextTime.ts.
  Coach: "Coach",
  "Based on your last 4 weeks": "In base alle ultime 4 settimane",
  // TASK-535 part E (U10): the Coach with nothing done in 4 weeks, «Workouts»
  // under «This month»; texts approved by the user on 2026-12-04, choice 5
  "Tips come after your next workout":
    "I consigli arrivano dopo il prossimo allenamento",
  "{n} times": "{n} volte",
  "1 time": "1 volta",
  // end of TASK-535 part E
  "Apply to plan": "Applica alla scheda",
  "Add to {day}": "Aggiungi a {day}",
  "Create an account to get tips from your workouts":
    "Crea un account per avere consigli dai tuoi allenamenti",
  "Log a few workouts and your tips will show up here":
    "Registra qualche allenamento e qui arriveranno i consigli",
  "Go to your workouts": "Vai agli allenamenti",
  "Tips are general, not medical advice. If something hurts, stop and ask a professional.":
    "Sono consigli generali, non pareri medici. Se senti dolore, fermati e chiedi a un professionista.",
  "{exercise}: {load}": "{exercise}: {load}",
  "You did all your reps at {old} twice in a row. Add weight and start again from {min} reps.":
    "Hai fatto tutte le ripetizioni con {old} due volte di fila. Aumenta il peso e riparti da {min} ripetizioni.",
  "{exercise}: one more rep": "{exercise}: una ripetizione in più",
  "You did all your reps twice in a row. Add one rep to each set.":
    "Hai fatto tutte le ripetizioni due volte di fila. Aggiungi una ripetizione a ogni serie.",
  "You stopped below {min} reps twice in a row. A little less weight helps you finish your sets.":
    "Ti sei fermato sotto le {min} ripetizioni due volte di fila. Con un po' meno peso finisci le serie.",
  "{exercise} has stalled": "{exercise} è fermo",
  "Your estimated max hasn't moved in 3 workouts. Try {min2}–{max2} reps for the next weeks.":
    "Il massimale stimato non si muove da 3 allenamenti. Prova {min2}–{max2} ripetizioni per le prossime settimane.",
  "Add {count} set for {muscle}": "Aggiungi {count} serie per {muscle}",
  "Add {count} sets for {muscle}": "Aggiungi {count} serie per {muscle}",
  "{muscle} got {count} set this week. Around 10 a week builds muscle better.":
    "{muscle}: {count} serie questa settimana. Con circa 10 a settimana il muscolo cresce meglio.",
  "{muscle} got {count} sets this week. Around 10 a week builds muscle better.":
    "{muscle}: {count} serie questa settimana. Con circa 10 a settimana il muscolo cresce meglio.",
  "A lot for {muscle}": "Tanto per {muscle}",
  "{muscle} got {sets} sets this week. Above 20 adds tiredness more than muscle.":
    "{muscle}: {sets} serie questa settimana. Oltre 20 aggiungono più stanchezza che muscolo.",
  "Train {muscle} twice a week": "Allena {muscle} due volte a settimana",
  "All your {muscle} sets are on {day}. Split them over two days for more growth.":
    "Tutte le serie per {muscle} sono di {day}. Dividile su due giorni per crescere di più.",
  "{muscle} is still recovering": "{muscle} si sta ancora riprendendo",
  "You trained it hard {hours} hours ago. Today pick another muscle, or keep it light.":
    "L'hai allenato forte {hours} ore fa. Oggi scegli un altro muscolo, o vai leggero.",
  "Keep {distance} this week": "Tieni {distance} questa settimana",
  "Last week you ran {pct}% more than your usual. Hold the distance before adding more.":
    "La settimana scorsa hai corso il {pct}% più del solito. Tieni la distanza prima di aumentare.",
  "Next run: slow and long": "Prossima corsa: lenta e lunga",
  "Only {pct}% of your running was easy. Most of it should feel easy, around 80%.":
    "Solo il {pct}% della tua corsa era facile. Quasi tutta dovrebbe esserlo, circa l'80%.",
  "Maybe a lighter week": "Forse una settimana più leggera",
  "This week's load is high compared with the last month.":
    "Il carico di questa settimana è alto rispetto all'ultimo mese.",
  "Time for an easy week": "È il momento di una settimana facile",
  "{weeks} weeks of steady work. Do about half the sets this week, same weights.":
    "{weeks} settimane di lavoro costante. Questa settimana fai circa metà delle serie, con gli stessi pesi.",
  "Short night: go lighter": "Notte corta: vai più leggero",
  "Your sleep score was {score}. Same workout today, one set less per exercise.":
    "Il punteggio del sonno è {score}. Oggi lo stesso allenamento, con una serie in meno per esercizio.",
  "Welcome back": "Bentornato",
  "You've been away {days} days. Start this week at about 85% of your weights.":
    "Sei stato fermo {days} giorni. Questa settimana riparti a circa l'85% dei tuoi pesi.",
  "One more strength day": "Un giorno di forza in più",
  "{count} strength day this week. Two a week keep muscles and bones strong.":
    "{count} giorno di forza questa settimana. Due a settimana tengono forti muscoli e ossa.",
  "{count} strength days this week. Two a week keep muscles and bones strong.":
    "{count} giorni di forza questa settimana. Due a settimana tengono forti muscoli e ossa.",
  "Why: {reason}": "Perché: {reason}",
  "Double progression · ACSM 2009": "Doppia progressione · ACSM 2009",
  "Load that fits the reps · ACSM 2009":
    "Un carico adatto alle ripetizioni · ACSM 2009",
  "Change the stimulus · ACSM 2009": "Cambia lo stimolo · ACSM 2009",
  "Weekly volume · Schoenfeld 2017": "Volume settimanale · Schoenfeld 2017",
  "Frequency · Schoenfeld 2016": "Frequenza · Schoenfeld 2016",
  "48 hours to recover · ACSM 2009": "48 ore per recuperare · ACSM 2009",
  "Safe increase · Nielsen 2014": "Aumento sicuro · Nielsen 2014",
  "80/20 · Seiler 2010": "80/20 · Seiler 2010",
  "Workload ratio · Gabbett 2016": "Rapporto di carico · Gabbett 2016",
  "Deload · Bosquet 2007": "Scarico · Bosquet 2007",
  "Sleep and performance · Fullagar 2015": "Sonno e prestazione · Fullagar 2015",
  "Coming back · Mujika 2000": "Il rientro · Mujika 2000",
  "WHO guidelines 2020": "Linee guida OMS 2020",
  OK: "OK",
  "Nothing to change for now: keep going.":
    "Per ora niente da cambiare: continua così.",
  "Next time: {exercise} {load}": "La prossima volta: {exercise} {load}",
  // src/air/ (TASK-479 part E2: airspaces in flight; notices 5 and 7 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "Nearest airspace": "Spazio aereo più vicino",
  inside: "dentro",
  "below · {height}": "sotto · {height}",
  "above · {height}": "sopra · {height}",
  "{name} ({class}) · {dist} · floor {floor}":
    "{name} ({class}) · {dist} · base {floor}",
  "FL limits from GPS altitude (≈).": "Limiti in FL dalla quota GPS (≈).",
  "Warn within": "Avvisa entro",
  "Warn above or below": "Avvisa sopra o sotto",
  "Warning sound": "Suono dell'avviso",
  // src/nutrition (TASK-489 part B1)
  "Food@@nutrition": "Cibo",
  Nutrition: "Alimentazione",
  "Before you start": "Prima di iniziare",
  "MuW does not provide diets, meal plans or medical advice. The plan here is the one you write: your own, or the one your dietitian gave you.":
    "MuW non fornisce diete, piani alimentari né consigli medici. Il piano qui è quello che scrivi tu: il tuo, o quello che ti ha dato il tuo dietista.",
  "Every number is an estimate, from food composition tables and from formulas for the energy you use.":
    "Ogni numero è una stima, ricavata da tabelle di composizione degli alimenti e da formule per l'energia che consumi.",
  "If you have a medical condition, are pregnant or have a history of eating disorders, talk to a doctor or a dietitian before counting calories.":
    "Se hai una condizione medica, sei in gravidanza o hai avuto disturbi alimentari, parla con un medico o un dietista prima di contare le calorie.",
  "Estimates only. MuW does not provide diets or medical advice.":
    "Solo stime. MuW non fornisce diete né consigli medici.",
  "Previous day": "Giorno prima",
  "Next day": "Giorno dopo",
  Eaten: "Mangiate",
  "Used (est.)": "Consumate (stima)",
  Balance: "Bilancio",
  "Set my daily target": "Scrivi il mio obiettivo del giorno",
  "My daily target": "Il mio obiettivo del giorno",
  "(set by you)": "(scritto da te)",
  Left: "Restano",
  "kcal a day": "kcal al giorno",
  "Remove target": "Togli l'obiettivo",
  Breakfast: "Colazione",
  Lunch: "Pranzo",
  Dinner: "Cena",
  Snacks: "Spuntini",
  "Add food": "Aggiungi cibo",
  "Add to breakfast": "Aggiungi a colazione",
  "Add to lunch": "Aggiungi a pranzo",
  "Add to dinner": "Aggiungi a cena",
  "Add to snacks": "Aggiungi agli spuntini",
  "Search food": "Cerca un cibo",
  "My food": "Cibo mio",
  "No food found.": "Nessun cibo trovato.",
  "Add my own food": "Aggiungi un cibo mio",
  Grams: "Grammi",
  Estimate: "Stima",
  "My own food": "Un cibo mio",
  "Calories in 100 g (kcal)": "Calorie in 100 g (kcal)",
  "Copy the number from the label, or from your dietitian's sheet.":
    "Copia il numero dall'etichetta, o dal foglio del tuo dietista.",
  "Delete food": "Elimina il cibo",
  // src/nutrition (TASK-489 part B2)
  Diary: "Diario",
  "My plan": "Il mio piano",
  "Eaten as planned": "Mangiato come da piano",
  "Copy this day to…": "Copia questo giorno su…",
  "This is the plan you write. MuW never changes it.":
    "Questo è il piano che scrivi tu. MuW non lo cambia mai.",
  "How we calculate": "Come calcoliamo",
  "Food@@numbers": "Cibo",
  "Energy you use": "Energia che consumi",
  Estimates: "Stime",
  "Calories of the foods in the list come from USDA FoodData Central (SR Legacy, April 2018), a public-domain food composition table. Your own foods use the numbers you wrote.":
    "Le calorie dei cibi dell'elenco vengono da USDA FoodData Central (SR Legacy, aprile 2018), una tabella di composizione degli alimenti di pubblico dominio. I cibi tuoi usano i numeri che hai scritto tu.",
  "At rest: the Mifflin-St Jeor equation, from the body data in your profile. Activities: ACSM equations and the 2024 Compendium of Physical Activities. On days when Apple Health has your active energy, that number is used instead.":
    "A riposo: l'equazione di Mifflin-St Jeor, dai dati del corpo nel tuo profilo. Attività: equazioni ACSM e il Compendium of Physical Activities 2024. Nei giorni in cui Salute di Apple ha la tua energia attiva, si usa quel numero.",
  "Real values change with the product, the recipe and the person. MuW does not provide diets or medical advice.":
    "I valori reali cambiano con il prodotto, la ricetta e la persona. MuW non fornisce diete né consigli medici.",
  // src/nutrition (TASK-489 part C1)
  "Today the energy at rest is counted up to now.":
    "Oggi l'energia a riposo è contata finora.",
  Surplus: "Surplus",
  Deficit: "Deficit",
  "At rest": "A riposo",
  Activities: "Attività",
  "No activities on this day.": "Nessuna attività in questo giorno.",
  edited: "modificato",
  "Log in to count your activities.": "Accedi per contare le tue attività.",
  "Your activities could not be loaded. Only the energy at rest is counted.":
    "Non è stato possibile caricare le tue attività. È contata solo l'energia a riposo.",
  "Energy at rest": "Energia a riposo",
  "Your own number, for example the one your dietitian measured. It takes the place of MuW's estimate.":
    "Il tuo numero, per esempio quello misurato dal tuo dietista. Prende il posto della stima di MuW.",
  "MuW's estimate: {kcal} kcal": "Stima di MuW: {kcal} kcal",
  "Back to the estimate": "Torna alla stima",
  "Calories of this activity": "Calorie di questa attività",
  "Your number stays on this phone. Your post and Apple Health keep theirs.":
    "Il tuo numero resta su questo telefono. Il tuo post e Salute di Apple tengono i loro.",
  // src/air/ (TASK-479 part E3: the airspace log after the flight; approved by the user on 2026-11-23)
  "Inside your airspaces: {count}": "Dentro i tuoi spazi aerei: {count}",
  "No fix inside the volumes of your file.":
    "Nessun punto dentro i volumi del tuo file.",
  "{from}–{to} · {name} ({class}) · {min} min":
    "{from}–{to} · {name} ({class}) · {min} min",
  "Deepest: {dist} from the edge, {height} from floor or ceiling":
    "Più dentro: {dist} dal bordo, {height} da base o tetto",
  "Only on your phone: not in the Feed.": "Solo sul tuo telefono: non va nel Feed.",
  // src/air/ (TASK-479 part D1: the pilot's waypoints and task; approved by the user on 2026-11-23)
  Waypoints: "Boe",
  Task: "Task",
  "Waypoints: {count} · Landings: {landings}": "Boe: {count} · Atterraggi: {landings}",
  "Turnpoints: {count}": "Boe della task: {count}",
  "First start: {time}": "Prima partenza: {time}",
  "{file} · loaded {date}": "{file} · caricato il {date}",
  "This file has no waypoint MuW can read.":
    "In questo file non ci sono boe che MuW sa leggere.",
  "This file is not a task MuW can read.":
    "Questo file non è una task che MuW sa leggere.",
  // src/air/ (TASK-479 part D2: the task in flight; approved by the user on 2026-11-23)
  "Next turnpoint": "Prossima boa",
  "Glide to goal": "Planata al goal",
  "Start gate": "Gate di partenza",
  "Task distance": "Distanza della task",
  Competition: "Competizione",
  "Gate open": "Gate aperto",
  "Started {time}": "Partito alle {time}",
  "Whole task: {distance}": "Task intera: {distance}",
  "No task loaded": "Nessuna task caricata",
  "Goal taken": "Goal preso",
  "Turnpoint {name} taken. Next: {next}.": "Boa {name} presa. Prossima: {next}.",
  "Goal {name} taken.": "Goal {name} preso.",
  // src/air/ (TASK-479 part D3: the glide; approved by the user on 2026-11-23)
  "Glide to turnpoint": "Planata alla boa",
  "Nearest landing": "Atterraggio più vicino",
  "Glide ratio used": "Efficienza usata",
  "Wind used": "Vento usato",
  Estimated: "Stimato",
  "No wind": "Nessun vento",
  "needs {height}": "servono {height}",
  "No landings": "Nessun atterraggio",
  // src/nutrition (TASK-489 part D)
  "Calorie balance": "Bilancio delle calorie",
  Used: "Consumate",
  "Previous week": "Settimana prima",
  "Next week": "Settimana dopo",
  "so far": "finora",
  "Week total": "Totale della settimana",
  "Today is not in the total until the day is over.":
    "Oggi non entra nel totale finché il giorno non è finito.",
  // src/nutrition (TASK-489 part D2: Nutrition from the profile; approved by the user on 2026-11-24)
  "Write what you eat and see your calorie balance.":
    "Scrivi quello che mangi e guarda il tuo bilancio delle calorie.",
  "Open Nutrition": "Apri Alimentazione",
  // src/nutrition (TASK-489 part G1)
  "Type the code": "Scrivi il codice",
  Barcode: "Codice a barre",
  "Look up": "Cerca",
  "Looking it up…": "Lo cerco…",
  "Only the barcode goes to Open Food Facts, to find the product.":
    "A Open Food Facts va solo il codice a barre, per trovare il prodotto.",
  "from Open Food Facts": "da Open Food Facts",
  // TASK-541 part B: what a screen reader says, never shown
  "{kcal} per 100 g": "{kcal} per 100 g",
  // end of TASK-541 part B
  "Check the numbers against the label: you can correct them.":
    "Controlla i numeri sull'etichetta: puoi correggerli.",
  "Use this food": "Usa questo cibo",
  "This product is not on Open Food Facts.":
    "Questo prodotto non è su Open Food Facts.",
  "Open Food Facts has no calories for this product.":
    "Open Food Facts non ha le calorie di questo prodotto.",
  "The product could not be looked up. Check your connection and try again.":
    "Non è stato possibile cercare il prodotto. Controlla la connessione e riprova.",
  "Products found by barcode contain data from Open Food Facts, available under the Open Database License. They are kept apart from the USDA list.":
    "I prodotti trovati col codice a barre contengono dati di Open Food Facts, disponibili con la Open Database License. Restano separati dall'elenco USDA.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.":
    "Questa pagina la vedi solo tu. Quello che scrivi qui resta sul tuo telefono; un codice a barre che cerchi va a Open Food Facts.",

  // src/takeoffs (TASK-493 part C)
  Takeoffs: "Decolli",
  "Zoom in to see the takeoffs.": "Avvicina la mappa per vedere i decolli.",
  "Zoom in to see all the takeoffs.": "Avvicina la mappa per vederli tutti.",
  Landing: "Atterraggio",
  "Unnamed takeoff": "Decollo senza nome",
  "Unnamed landing": "Atterraggio senza nome",
  "Official site": "Sito ufficiale",
  Faces: "Esposto a",
  "Landings nearby": "Atterraggi vicini",
  "{distance} away · {drop} lower": "a {distance} · {drop} più in basso",
  "No landing within 15 km on OpenStreetMap.":
    "Nessun atterraggio entro 15 km su OpenStreetMap.",
  "Takeoffs above": "Decolli sopra",
  "Flights from here": "Voli da qui",
  "{flights} flights by {pilots} pilots": "{flights} voli di {pilots} piloti",
  "Today: {count}": "Oggi: {count}",
  "Few flights from here yet.": "Ancora pochi voli da qui.",
  "In the air now: {count}": "In volo adesso: {count}",
  "Watch live": "Guarda dal vivo",
  Highest: "Più alto",
  "Missing a takeoff? Add it on OpenStreetMap.":
    "Manca un decollo? Aggiungilo su OpenStreetMap.",
  "The takeoffs could not be loaded.": "Non è stato possibile caricare i decolli.",
  // src/air/ (TASK-479 part D4: the task passed on; approved by the user on 2026-11-23)
  "Share file": "Condividi file",
  "Show QR": "Mostra QR",
  "Task for XCTrack": "Task per XCTrack",
  "This task is too long for a QR code.":
    "Questa task è troppo lunga per un codice QR.",
  // src/air/ (TASK-479 part B3: widgets dragged in the editor; approved by the user on 2026-11-26)
  "Drag a widget to move it, or its corner to size it. Touch it for more.":
    "Trascina un widget per spostarlo, o il suo angolo per ridimensionarlo. Toccalo per altre azioni.",
  // src/groups (TASK-495 part B)
  "Find your city": "Cerca la tua città",
  "New group": "Nuovo gruppo",
  "Choose photo": "Scegli una foto",
  "Remove photo": "Togli la foto",
  Description: "Descrizione",
  "Sports (up to {count})": "Sport (fino a {count})",
  City: "Città",
  "Who can join": "Chi può entrare",
  Invite: "Invita",
  "Search by name": "Cerca per nome",
  "Nobody found.": "Nessuno trovato.",
  Invited: "Invitato",
  "Make admin": "Rendi admin",
  "Make {name} the admin? You become a member.":
    "Rendere {name} admin? Tu diventi un membro.",
  "Remove from group": "Togli dal gruppo",
  "Remove {name} from the group?": "Togliere {name} dal gruppo?",
  "Make co-admin": "Rendi co-admin",
  "Remove co-admin": "Togli co-admin",
  Members: "Membri",
  "Leave group": "Esci dal gruppo",
  "Delete group": "Elimina il gruppo",
  "Delete {name}? Its members, requests and invites go with it. This can't be undone.":
    "Eliminare {name}? Membri, richieste e inviti se ne vanno con lui. Non si può annullare.",
  "Leave {name}?": "Uscire da {name}?",
  "See all activity": "Vedi tutta l'attività",
  "Before you leave, make another member the admin.":
    "Prima di uscire, nomina admin un altro membro.",
  "Choose admin": "Scegli l'admin",
  "You're the only member: leaving deletes {name}. This can't be undone.":
    "Sei l'unico membro: uscendo elimini {name}. Non si può annullare.",
  "Leave and delete": "Esci ed elimina",
  Groups: "Gruppi",
  "Withdraw the request": "Ritira la richiesta",
  "Accept invite": "Accetta l'invito",
  Unmute: "Riattiva",
  Mute: "Silenzia",
  Chat: "Chat",
  "Mute stops the news of new outings and of the chat.":
    "Silenzia ferma gli avvisi delle nuove uscite e della chat.",
  "Requests ({count})": "Richieste ({count})",
  "Next outings": "Prossime uscite",
  "No outings yet.": "Ancora nessuna uscita.",
  "All members ({count})": "Tutti i membri ({count})",
  "Recent activity": "Attività recenti",
  "No activity in the last 14 days.": "Nessuna attività negli ultimi 14 giorni.",
  "Past outings": "Uscite passate",
  "No requests to join.": "Nessuna richiesta di entrare.",
  "Go out together: make a group, or join one.":
    "Esci con altri: crea un gruppo, o entra in uno.",
  Invites: "Inviti",
  "Meet in a public place, never at your home. MuW doesn't organise or check groups or their outings. Everyone on MuW is 16 or older.":
    "Trovatevi in un luogo pubblico, mai a casa. MuW non organizza né controlla i gruppi e le loro uscite. Su MuW tutti hanno almeno 16 anni.",
  "Mountaineering is dangerous. MuW doesn't organise, guide or check groups, outings, routes or difficulty, and isn't a mountain guide. Everyone is responsible for their own experience, gear and safety.":
    "L'alpinismo è pericoloso. MuW non organizza, non guida e non controlla gruppi, uscite, itinerari o difficoltà, e non è una guida alpina. Ognuno è responsabile della propria esperienza, attrezzatura e sicurezza.",
  "Public@@group": "Pubblico",
  "Request to join": "Su richiesta",
  "Invite only": "Solo su invito",
  Admin: "Admin",
  "Co-admin": "Co-admin",
  "This group isn't available.": "Questo gruppo non è disponibile.",
  // src/nutrition (TASK-489 part C2)
  "Use Apple Health": "Usa Salute di Apple",
  "MuW reads your active energy and the workouts other apps recorded, to count the energy you use. They are read on your phone and stay there.":
    "MuW legge la tua energia attiva e gli allenamenti registrati da altre app, per contare l'energia che consumi. Sono letti sul telefono e restano lì.",
  "Active energy": "Energia attiva",
  "from Apple Health": "da Salute di Apple",
  "Your activities are already inside Apple Health's active energy: they are not added again.":
    "Le tue attività sono già dentro l'energia attiva di Salute di Apple: non si sommano di nuovo.",
  "Apple Health has nothing for this day: your activities are counted.":
    "Salute di Apple non ha niente per questo giorno: si contano le tue attività.",
  "Stop using Apple Health": "Non usare più Salute di Apple",
  // src/air/ (TASK-479 part D5: the pilot's own waypoints; approved by the user on 2026-11-26)
  "Mark this place": "Segna questo punto",
  "Waypoint here": "Boa qui",
  "Landing here": "Atterraggio qui",
  "My waypoints": "Le mie boe",
  "Remove all": "Togli tutte",
  "Press the flight map long to add one.":
    "Tieni premuto sulla mappa di volo per aggiungerne una.",
  // src/nutrition (TASK-489 part H: the animated day; approved by the user on 2026-11-24)
  "Protein, carbs and fat (est.)": "Proteine, carboidrati e grassi (stima)",
  Protein: "Proteine",
  Carbs: "Carboidrati",
  Fat: "Grassi",
  "{percent}% of the energy": "{percent}% dell'energia",
  "Counted only for the foods that have these numbers.":
    "Contati solo per i cibi che hanno questi numeri.",
  "No protein, carbs or fat to count for this day.":
    "Niente proteine, carboidrati o grassi da contare per questo giorno.",
  // src/air/ (TASK-479 part D6: landings from OpenStreetMap; approved by the user on 2026-11-26)
  "Landings from OpenStreetMap: {count}": "Atterraggi da OpenStreetMap: {count}",
  // src/nutrition (TASK-489 part I: the invitation at the end of an activity; approved by the user on 2026-11-24)
  "Count what you eat too": "Conta anche quello che mangi",
  "Write your own diet and what you eat: MuW estimates the calories you eat and the ones you use, this activity included.":
    "Scrivi la tua dieta e quello che mangi: MuW stima le calorie che mangi e quelle che consumi, compresa questa attività.",
  "This activity: {kcal} kcal (est.)": "Questa attività: {kcal} kcal (stima)",
  "Add what you ate": "Aggiungi cosa hai mangiato",
  // src/nutrition (TASK-489 part J: the door of Nutrition and MuW's estimate; approved by the user on 2026-11-24)
  "Your food diary: what you eat, what you use, and the balance.":
    "Il tuo diario del cibo: quello che mangi, quello che consumi e il bilancio.",
  Example: "Esempio",
  "Write your plan": "Scrivi il tuo piano",
  "Your own diet, or your dietitian's, day by day.":
    "La tua dieta, o quella del tuo dietista, giorno per giorno.",
  "Log what you eat": "Segna quello che mangi",
  "Foods and grams: MuW estimates the calories.":
    "Cibi e grammi: MuW stima le calorie.",
  "See your balance": "Guarda il bilancio",
  "Eaten less used, with all your activities.":
    "Mangiate meno consumate, con tutte le tue attività.",
  "Next@@step": "Avanti",
  "What brings you here?": "Perché sei qui?",
  "Keep track of what I eat": "Tenere il conto di quello che mangio",
  "Lose weight": "Perdere peso",
  "Gain weight": "Prendere peso",
  "Follow my dietitian's plan": "Seguire il piano del mio dietista",
  "You can skip this: it only changes what the page shows first.":
    "Puoi saltare: cambia solo cosa la pagina mostra per prima.",
  "To estimate, MuW needs your weight, height, year of birth and sex. They stay on your phone.":
    "Per stimare, a MuW servono peso, altezza, anno di nascita e sesso. Restano sul tuo telefono.",
  "You use about {kcal} kcal a day (est.)":
    "Consumi circa {kcal} kcal al giorno (stima)",
  "Eating less than you use is a deficit; more is a surplus.":
    "Mangiare meno di quanto consumi è un deficit; di più, un surplus.",
  "Best: write your own number, or your dietitian's.":
    "Meglio: scrivi il tuo numero, o quello del tuo dietista.",
  "See MuW's estimate (demo)": "Guarda la stima di MuW (demo)",
  "MuW's estimate: {kcal} kcal a day": "Stima di MuW: {kcal} kcal al giorno",
  "A rough estimate from a public formula, only a demonstration. MuW is not made by health professionals: this is not medical advice.":
    "Una stima approssimativa da una formula pubblica, solo dimostrativa. MuW non è fatta da professionisti della salute: non è un consiglio medico.",
  "If you are pregnant or breastfeeding, have an illness, or have or had an eating disorder, this number is not for you: ask your doctor.":
    "Se sei in gravidanza o allatti, hai una malattia, o hai o hai avuto un disturbo alimentare, questo numero non fa per te: chiedi al tuo medico.",
  "Use this number": "Usa questo numero",
  "I'll write my own": "Scrivo il mio",
  "MuW suggests no calorie number to people under 18.":
    "MuW non propone un numero di calorie a chi ha meno di 18 anni.",
  "From your data MuW suggests no number for this. Talk to your doctor or a dietitian.":
    "Dai tuoi dati MuW non propone un numero per questo. Parlane con il tuo medico o con un dietista.",
  "Start@@nutrition": "Inizia",
  "MuW's estimate of a daily target (demo)":
    "La stima di MuW per l'obiettivo del giorno (demo)",
  "A usual day is the average of what you used in your last seven days. To lose weight MuW takes 600 kcal a day off it, the amount the NHS gives, only for adults with a body mass index of 25 or more, and never below 1,400 kcal a day for women or 1,900 for men (NHS 12-week weight loss plan). To gain weight MuW suggests no number. Sources read on 24 November 2026. MuW is not made by health professionals: better to write your own number, or your dietitian's.":
    "Una giornata tipo è la media di quello che hai consumato negli ultimi sette giorni. Per perdere peso MuW toglie 600 kcal al giorno, la quantità indicata dall'NHS, solo per adulti con indice di massa corporea da 25 in su, e mai sotto 1.400 kcal al giorno per le donne o 1.900 per gli uomini (piano dell'NHS di 12 settimane per perdere peso). Per prendere peso MuW non propone un numero. Fonti lette il 24 novembre 2026. MuW non è fatta da professionisti della salute: meglio scrivere il tuo numero, o quello del tuo dietista.",

  // src/nutrition (TASK-563: the groups of the recipes; approved by the user on 2026-12-05)
  "First courses": "Primi",
  "Main courses": "Secondi",
  Desserts: "Dolci",

  // src/nutrition (TASK-489 part L: the recipes; approved by the user on 2026-11-27)
  Recipes: "Ricette",
  "1 serving": "1 porzione",
  "{count} servings": "{count} porzioni",
  "Preparation: {minutes} min": "Preparazione: {minutes} min",
  "Cooking: {minutes} min": "Cottura: {minutes} min",
  "{kcal} kcal per serving (est.)": "{kcal} kcal a porzione (stima)",
  "Per serving (est.)": "A porzione (stima)",
  Ingredients: "Ingredienti",
  "How to make it": "Come si fa",
  "Salt, herbs and spices are in the steps: they are not counted.":
    "Sale, erbe e spezie sono nei passi: non vengono contati.",
  "Check the ingredients if you have an allergy or an intolerance.":
    "Controlla gli ingredienti se hai un'allergia o un'intolleranza.",
  Servings: "Porzioni",
  "Add to diary": "Aggiungi al diario",
  "Add to my plan": "Aggiungi al mio piano",
  "The ingredients for one serving are added to the meal: you can change the grams.":
    "Gli ingredienti di una porzione vengono aggiunti al pasto: puoi cambiare i grammi.",
  "Which meal?": "Quale pasto?",
  "Which day?": "Quale giorno?",
  Added: "Aggiunta",
  "Home recipes written by MuW, not by a chef.":
    "Ricette di casa scritte da MuW, non da uno chef.",
  "Are you a chef? Write to us to work together.":
    "Sei uno chef? Scrivici per collaborare.",
  "Do you run a supermarket or an online grocery shop? We're looking for a partner: write to us.":
    "Hai un supermercato o un negozio di spesa online? Cerchiamo una collaborazione: scrivici.",
  "Write to MuW": "Scrivi a MuW",
  "Working with MuW": "Collaborare con MuW",
  "Tap an ingredient to change its grams: the numbers follow.":
    "Tocca un ingrediente per cambiare i grammi: i numeri si aggiornano.",
  "Add an ingredient": "Aggiungi un ingrediente",
  "Changed by you": "Modificata da te",
  "Back to MuW's recipe": "Torna alla ricetta di MuW",
  "Cook step by step": "Cucina passo per passo",
  "Step {step} of {steps}": "Passo {step} di {steps}",
  // src/nutrition/userRecipes (TASK-564 part B: writing your own recipe; approved by the user on 2026-12-05)
  "Write your recipe": "Scrivi la tua ricetta",
  "Your recipe": "La tua ricetta",
  "Saved on this phone as you write.": "Si salva su questo telefono mentre scrivi.",
  "The dish": "Il piatto",
  "E.g. Grandma's lasagne": "Es. Le lasagne della nonna",
  Category: "Categoria",
  "Preparation, in minutes (optional)": "Preparazione, in minuti (facoltativo)",
  "Cooking, in minutes (optional)": "Cottura, in minuti (facoltativo)",
  "From 1 to 4 photos. The first is the cover.":
    "Da 1 a 4 foto. La prima è la copertina.",
  "You need at least one photo to publish the recipe.":
    "Per pubblicare la ricetta serve almeno una foto.",
  Cover: "Copertina",
  "Use as cover": "Usa come copertina",
  "Search each ingredient in the list and type its grams, for all the servings.":
    "Cerca ogni ingrediente nell'elenco e scrivi i grammi, per tutte le porzioni.",
  "Can't find it? Type it by hand": "Non lo trovi? Scrivilo a mano",
  "Ingredient typed by hand": "Ingrediente scritto a mano",
  "E.g. a pinch of salt": "Es. un pizzico di sale",
  "Calories count only the ingredients from the list.":
    "Le calorie contano solo gli ingredienti dell'elenco.",
  "One action per step, in the order you do them.":
    "Un'azione per passo, nell'ordine in cui le fai.",
  "Step {step}": "Passo {step}",
  "Write what to do": "Scrivi cosa fare",
  "Add a step": "Aggiungi un passo",
  "Before you save:": "Prima di salvare:",
  "Write the name.": "Scrivi il nome.",
  "Choose the category.": "Scegli la categoria.",
  "Add at least one ingredient.": "Aggiungi almeno un ingrediente.",
  "Write at least one step.": "Scrivi almeno un passo.",
  "This recipe could not be kept on the phone. Try again.":
    "Questa ricetta non si è potuta tenere sul telefono. Riprova.",
  "My recipes": "Le mie ricette",
  "No recipes of yours yet. Write the first one.":
    "Ancora nessuna ricetta tua. Scrivi la prima.",
  Draft: "Bozza",
  "Untitled recipe": "Ricetta senza nome",
  "Delete recipe": "Elimina ricetta",
  "Delete this recipe? It is removed from this phone, with its photos.":
    "Eliminare questa ricetta? Viene tolta da questo telefono, con le sue foto.",
  // src/nutrition/userRecipes (TASK-564 part C1: publishing, «Community recipes», the page of a recipe; approved by the user on 2026-12-05)
  "Community recipes": "Ricette degli utenti",
  "There's room for your recipe here.": "Qui c'è posto per la tua ricetta.",
  "Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time.":
    "Condividi il piatto che ti riesce meglio: una foto, gli ingredienti e i passi. Ti guidiamo un passo alla volta.",
  "1 · Take a photo of the dish": "1 · Fotografa il piatto",
  "2 · Choose the ingredients": "2 · Scegli gli ingredienti",
  "3 · Write how to make it": "3 · Scrivi come si fa",
  "No recipes yet. Be the first to publish one.":
    "Ancora nessuna ricetta. Pubblica tu la prima.",
  "Recipe by {name}": "Ricetta di {name}",
  "Written by a user, not checked by MuW.":
    "Scritta da un utente, non controllata da MuW.",
  "Your recipe is on MuW.": "La tua ricetta è su MuW.",
  "Before you publish": "Prima di pubblicare",
  "Everyone who uses MuW will see your recipe, with your name.":
    "La tua ricetta la vedrà chiunque usi MuW, con il tuo nome.",
  "Publish only recipes and photos that are yours.":
    "Pubblica solo ricette e foto tue.",
  "Nothing copied from websites or books.": "Niente copiato da siti o libri.",
  "Nothing offensive.": "Niente offese.",
  "No health or diet promises.": "Niente promesse di salute o di dieta.",
  "MuW can hide a recipe that is reported.":
    "MuW può nascondere una ricetta segnalata.",
  "I agree": "Accetto",
  "Log in to publish your recipe.": "Accedi per pubblicare la tua ricetta.",
  "Publish this recipe? Everyone who uses MuW will see it, with your name.":
    "Pubblicare questa ricetta? La vedrà chiunque usi MuW, con il tuo nome.",
  "Foods you added yourself are published as written lines: for others they are not counted in the calories.":
    "I cibi che hai aggiunto tu vengono pubblicati come righe scritte: per gli altri non contano nelle calorie.",
  "Publishing…": "Pubblico…",
  "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.":
    "Questa ricetta non si può pubblicare: nel nome, in un ingrediente scritto a mano o in un passo ci sono parole che non si possono usare. Cambiale e riprova.",
  "The recipe could not be published. Try again.":
    "Non è stato possibile pubblicare la ricetta. Riprova.",
  "The recipe is on MuW, but a photo could not be sent. Try again.":
    "La ricetta è su MuW, ma una foto non è partita. Riprova.",
  "On MuW": "Su MuW",
  "Changed after publishing.": "Cambiata dopo la pubblicazione.",
  "Update on MuW": "Aggiorna su MuW",
  "Remove from MuW": "Togli da MuW",
  "Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones.":
    "Togliere questa ricetta da MuW? Resta sul tuo telefono. Le copie salvate dagli altri restano sui loro telefoni.",
  "Removed from MuW.": "Tolta da MuW.",
  "Delete this recipe? It is removed from this phone, with its photos, and from MuW.":
    "Eliminare questa ricetta? Viene tolta da questo telefono, con le sue foto, e da MuW.",
  "Log in to see the community's recipes.":
    "Accedi per vedere le ricette degli utenti.",
  "The recipes could not be loaded.": "Non è stato possibile caricare le ricette.",
  "All@@recipes": "Tutte",
  "No recipes in this category yet.": "Ancora nessuna ricetta in questa categoria.",
  "Saved@@recipe": "Salvata",
  "A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW.":
    "La copia salvata resta sul tuo telefono, col nome dell'autore, anche se la ricetta viene tolta da MuW.",
  "Saved recipes": "Ricette salvate",
  "Remove from saved": "Togli dalle salvate",
  "This recipe is no longer on MuW. This is the copy saved on your phone.":
    "Questa ricetta non è più su MuW. Questa è la copia salvata sul tuo telefono.",
  // src/feed, src/social (TASK-564 part C2: the recipe in the Feed, in the «+» and on the profile; approved by the user on 2026-12-05)
  Recipe: "Ricetta",
  "Share a recipe of yours, with photo and steps":
    "Condividi una tua ricetta, con foto e passi",
  "Choose a recipe": "Scegli una ricetta",
  // end of TASK-564 part C2
  // src/nutrition/userRecipes (TASK-564 part D: a published recipe sent to a friend; approved by the user on 2026-12-05)
  "Send it to a friend": "Mandala a un amico",
  // src/nutrition/photo (TASK-489 part M: food from a photo; approved by the user on 2026-12-02, the wait on 2026-12-03)
  "Add from a photo": "Aggiungi da una foto",
  "Choose a photo of your meal. It goes to MuW's server, where a model suggests the foods and grams in it; the server deletes it right after. The photo stays on your phone, next to the meal.":
    "Scegli una foto del tuo pasto. Va al server di MuW, dove un modello propone i cibi e i grammi che vede; il server la cancella subito dopo. La foto resta sul tuo telefono, accanto al pasto.",
  "10 photos a day.": "10 foto al giorno.",
  "Log in to add food from a photo.": "Accedi per aggiungere cibo da una foto.",
  "Reading your photo…": "Leggo la tua foto…",
  "This usually takes a minute or two. You can keep using MuW: the list will be here when it's ready.":
    "Di solito ci vogliono uno o due minuti. Puoi continuare a usare MuW: la lista ti aspetta qui quando è pronta.",
  "Your photo has been read.": "La tua foto è stata letta.",
  "Check the list": "Controlla la lista",
  "This list expired before you opened it. Try again, or search for the food.":
    "Questa lista è scaduta prima che tu la aprissi. Riprova, o cerca il cibo.",
  "From your photo": "Dalla tua foto",
  "An estimate from a photo: foods and grams can be wrong. Check them before you add.":
    "Una stima da una foto: cibi e grammi possono essere sbagliati. Controllali prima di aggiungere.",
  "Don't rely on it for allergies: a photo can't show every ingredient.":
    "Non fidarti per le allergie: una foto non mostra ogni ingrediente.",
  "«{word}» is not in the list.": "«{word}» non è nell'elenco.",
  "Change food": "Cambia cibo",
  "Add a food": "Aggiungi un cibo",
  "Total (est.)": "Totale (stima)",
  "No food found in this photo. Search for it instead.":
    "Nessun cibo trovato in questa foto. Cercalo a mano.",
  "The photo could not be read. Try again, or search for the food.":
    "Non è stato possibile leggere la foto. Riprova, o cerca il cibo.",
  "You've used today's 10 photos. Search for the food instead.":
    "Hai usato le 10 foto di oggi. Cerca il cibo a mano.",
  "Search for a food": "Cerca un cibo",
  "Photo of this meal": "Foto di questo pasto",
  "Foods added from a photo are suggested by an AI model on MuW's server: it proposes foods from the list and grams, and it can be wrong. The calories are worked out by the app from the food list, as for any other food.":
    "I cibi aggiunti da una foto sono proposti da un modello di AI sul server di MuW: propone cibi dell'elenco e grammi, e può sbagliare. Le calorie le calcola l'app dall'elenco dei cibi, come per ogni altro cibo.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts, and a photo you add food from goes to MuW's server, which deletes it after reading it.":
    "Questa pagina la vedi solo tu. Quello che scrivi qui resta sul tuo telefono; un codice a barre che cerchi va a Open Food Facts, e una foto da cui aggiungi cibo va al server di MuW, che la cancella dopo averla letta.",

  // src/nutrition and src/body (TASK-489 part K1: the weight; approved by the user on 2026-11-27)
  "Time to weigh in": "È ora di pesarti",
  "Last time: {date}, {weight}": "L'ultima volta: {date}, {weight}",
  "Your first weigh-in starts the chart.": "La prima pesata fa partire il grafico.",
  "Your weight": "Il tuo peso",
  "Write a weight between {min} and {max}.": "Scrivi un peso tra {min} e {max}.",
  "Saved. Your weight in Settings is now {weight}.":
    "Salvato. Il tuo peso in Impostazioni ora è {weight}.",
  "Recalculate MuW's estimate": "Ricalcola la stima di MuW",
  "{change} in {count} weeks": "{change} in {count} settimane",
  "Since your first weigh-in, {date}": "Dalla prima pesata, {date}",
  "Of your starting weight, in {count} weeks":
    "Del peso di partenza, in {count} settimane",
  Months: "Mesi",
  "All@@weight": "Tutto",
  "Start@@weight": "Partenza",
  "Highest@@weight": "Più alto",
  Lowest: "Più basso",
  "Per week": "A settimana",
  "Weigh-ins": "Pesate",
  "{count} since {date}": "{count} dal {date}",
  "Same {count} weeks": "Stesse {count} settimane",
  "Balance {kcal} kcal (est.) · Weight {change}":
    "Bilancio {kcal} kcal (stima) · Peso {change}",
  "One weigh-in so far: the line starts with the next.":
    "Per ora una pesata: la linea parte con la prossima.",
  "No weigh-ins yet": "Ancora nessuna pesata",
  "Add a weigh-in": "Aggiungi una pesata",
  "All weigh-ins": "Tutte le pesate",
  "Delete this weigh-in?": "Eliminare questa pesata?",
  "Your weight in Settings stays {weight}.":
    "Il tuo peso in Impostazioni resta {weight}.",
  "My goal weight": "Il mio peso obiettivo",
  "Set my goal weight": "Scrivi il mio peso obiettivo",
  "{done} of {total} so far": "{done} su {total} finora",
  "My milestones": "Le mie tappe",
  "Add a milestone": "Aggiungi una tappa",
  Reached: "Raggiunta",
  "A milestone goes between your starting weight and your goal.":
    "Una tappa sta tra il peso di partenza e l'obiettivo.",
  "To set a goal weight, add your height and year of birth in Settings.":
    "Per scrivere un peso obiettivo, aggiungi altezza e anno di nascita in Impostazioni.",
  "MuW has no weight goals for people under 18.":
    "MuW non ha obiettivi di peso per chi ha meno di 18 anni.",
  "Lowest goal for your height: {weight}":
    "Obiettivo più basso per la tua altezza: {weight}",
  "Below {weight} your weight would be low for your height (body mass index under 18.5). MuW doesn't set goals there.":
    "Sotto {weight} il tuo peso sarebbe basso per la tua altezza (indice di massa corporea sotto 18,5). MuW lì non mette obiettivi.",
  "Remove goal": "Togli l'obiettivo",
  "Ask me to weigh in": "Chiedimi di pesarmi",
  "Every 2 weeks": "Ogni 2 settimane",
  "Every 4 weeks": "Ogni 4 settimane",
  Never: "Mai",
  "The card shows in your diary on the day. You can always add a weigh-in yourself.":
    "La scheda compare nel diario quel giorno. Puoi sempre aggiungere una pesata da te.",
  "You reached {weight}": "Hai raggiunto {weight}",
  "A milestone you set yourself.": "Una tappa che hai scelto tu.",
  "You reached your goal": "Hai raggiunto il tuo obiettivo",
  "{weight}, the goal you set yourself.": "{weight}, l'obiettivo che hai scelto tu.",
  "{count} weigh-ins": "{count} pesate",
  "{count} days in your diary": "{count} giorni nel diario",
  "You kept at it.": "Hai tenuto il passo.",
  "Weight and your goal": "Il peso e il tuo obiettivo",
  "The latest weigh-in becomes your weight in Settings: from that day on MuW uses it for your energy at rest and your activities. The percent is the change divided by your starting weight. A goal weight can't be below a body mass index of 18.5, the threshold for underweight in adults used by the World Health Organization and the US CDC (pages read on 27 November 2026), and there are no weight goals under 18. MuW is not made by health professionals: this is not medical advice.":
    "L'ultima pesata diventa il tuo peso in Impostazioni: da quel giorno MuW lo usa per l'energia a riposo e per le tue attività. La percentuale è la variazione divisa per il peso di partenza. Un peso obiettivo non può stare sotto un indice di massa corporea di 18,5, la soglia del sottopeso negli adulti usata dall'Organizzazione mondiale della sanità e dai CDC degli Stati Uniti (pagine lette il 27 novembre 2026), e sotto i 18 anni non ci sono obiettivi di peso. MuW non è fatta da professionisti della salute: non è un consiglio medico.",

  // src/feed/postSections.ts (TASK-410 part E: the weather of a post)
  Weather: "Meteo",
  "Weather: {temperature}, wind {speed}": "Meteo: {temperature}, vento {speed}",
  // src/air/ (TASK-479 part H: the wind aloft; approved by the user on 2026-11-26)
  "Wind aloft": "Vento in quota",
  // TASK-534 part A (U8): under «Wind aloft», only «Not available»
  "Not available": "Non disponibile",
  "{source} · run of {time}": "{source} · corsa delle {time}",
  // src/groups/ExploreGroups.tsx (TASK-495 part D: the groups at the end of Explore)
  "GROUPS NEAR YOU": "GRUPPI VICINO A TE",
  "See all@@groups": "Vedi tutti",
  "No groups near you yet.": "Ancora nessun gruppo vicino a te.",
  "No group found.": "Nessun gruppo trovato.",
  "Write at least {count} letters of a group's name.":
    "Scrivi almeno {count} lettere del nome di un gruppo.",
  "The groups could not load. Check the connection and try again.":
    "Non è stato possibile caricare i gruppi. Controlla la connessione e riprova.",
  // src/groupRuns/GroupRunForm.tsx (TASK-495 part C2: the outings of a group)
  Group: "Gruppo",
  "New outing": "Nuova uscita",
  "Members only": "Solo i membri",
  Destination: "Meta",
  "e.g. Cima Tosa, normal route": "es. Cima Tosa, via normale",
  "Meeting point": "Punto di ritrovo",
  "Move the pin": "Sposta il segnaposto",
  // src/groupRuns/MeetingPointMap.tsx
  "Move the map to put the pin on the meeting point.":
    "Sposta la mappa per mettere il segnaposto sul punto di ritrovo.",
  // src/groupRuns/GroupRunPage.tsx
  "Finish the activity under way first.": "Prima termina l'attività in corso.",
  // src/groups/GroupOutings.tsx
  "With a route": "Con un percorso",
  "Without a route": "Senza percorso",
  "Choose a favorite": "Scegli un preferito",
  // src/air/FlightExport.tsx, src/imports/ (TASK-479 part F1: approved by the user on 2026-11-21 and 2026-11-28)
  "Export IGC": "Esporta IGC",
  "Not signed: competitions and online contests may not accept it.":
    "Non firmato: gare e classifiche online potrebbero non accettarlo.",
  "This IGC file has no track points.": "Questo file IGC non ha punti della traccia.",
  // src/air/FlightAnalysisPage.tsx, src/air/FlightCharts.tsx (TASK-479 part F3b: approved by the user on 2026-11-28)
  "Flight analysis": "Analisi del volo",
  "Altitude · Vario · Speed": "Quota · Vario · Velocità",
  "XC score": "Punteggio XC",
  "{points} pt": "{points} pt",
  "Free distance": "Distanza libera",
  "Flat triangle": "Triangolo piatto",
  "FAI triangle": "Triangolo FAI",
  closed: "chiuso",
  "Calculated on your phone · not an official score":
    "Calcolato sul telefono · non è un punteggio ufficiale",
  Thermals: "Termiche",
  "{percent} of the time in thermals": "{percent} del tempo in termica",
  "Best climb": "Salita migliore",
  "Average climb": "Salita media",
  "In · Out": "Ingresso · Uscita",
  Glides: "Planate",
  "Same takeoff": "Stesso decollo",
  "This flight · Average · Best": "Questo volo · Media · Migliore",
  "Full analysis for flights recorded from this version or imported from IGC":
    "Analisi completa per i voli registrati da questa versione o importati da IGC",
  // src/air/AnalysisMap.tsx (TASK-479 part F3c: approved by the user on 2026-11-28)
  Replay: "Replay",
  // src/runTiles/ (TASK-528 part A: approved by the user on 2026-12-01)
  "Small tile": "Piccolo",
  "Medium tile": "Medio",
  "Large tile": "Grande",
  "Edit tiles": "Modifica riquadri",
  "Hold to edit the tiles.": "Tieni premuto per modificare i riquadri.",
  "{name}: nothing yet": "{name}: ancora niente",
  "Heart rate · zone {n}": "Battito · zona {n}",
  Color: "Colore",
  "Drag a tile to move it. Tap it to change its size and color.":
    "Trascina un riquadro per spostarlo. Toccalo per cambiarne dimensione e colore.",
  Aurora: "Aurora",
  Sunset: "Tramonto",
  Ocean: "Oceano",
  Lime: "Lime",
  Mono: "Mono",
  "Color {n}": "Colore {n}",
  "Add {name}": "Aggiungi {name}",
  // src/runTiles/TileGuide.tsx (TASK-528 part C: approved by the user on 2026-12-01)
  "Your page, your numbers": "La tua pagina, i tuoi numeri",
  "Hold any tile to edit the page: add, remove and resize the tiles.":
    "Tieni premuto un riquadro per modificare la pagina: aggiungi, togli e ridimensiona i riquadri.",
  "Move and color": "Sposta e colora",
  "While editing, drag a tile to move it. Tap it to change its size and color.":
    "Mentre modifichi, trascina un riquadro per spostarlo. Toccalo per cambiarne dimensione e colore.",
  Themes: "Temi",
  "Pick a theme to color every tile at once. Each sport keeps its own page.":
    "Scegli un tema per colorare tutti i riquadri insieme. Ogni sport tiene la sua pagina.",
  "{n} of {total}": "{n} di {total}",
  "Next tip": "Avanti",
  // src/sportmode/ (TASK-526 part A: the «Outings» mode, approved by the user on 2026-11-29 and 2026-12-01)
  Outings: "Uscite",
  "Record your outing": "Registra l'uscita",
  "Last outing": "Ultima uscita",
  "Your best": "I tuoi record",
  "Most climb": "Più dislivello",
  "Highest top": "Quota più alta",
  "Longest outing": "Uscita più lunga",
  "Farthest@@outing": "Più lontana",
  "All outings": "Tutte le uscite",
  "{count} outing": "{count} uscita",
  "{count} outings": "{count} uscite",
  "Outings mode": "Modalità uscite",
  "Turns MuW into your outings app": "Trasforma MuW nella tua app per le uscite",
  "Top@@outing": "Quota max",
  // TASK-526 part C: «Today» of the paragliding mode; approved by the user on 2026-11-29 (Annex A).
  "Last flight": "Ultimo volo",
  // TASK-526 part C: the paragliding mode in the sport panel; approved by the user on 2026-12-05.
  "Paragliding mode": "Modalità parapendio",
  "Turns MuW into your paragliding app":
    "Trasforma MuW nella tua app per il parapendio",
  // TASK-526 part B: the page «Routines» of the Stretching mode; approved by the user on 2026-11-29 (Annex A) and 2026-12-05.
  Routines: "Routine",
  // TASK-526 part B: the Stretching mode in the sport panel; approved by the user on 2026-12-05.
  "Stretching mode": "Modalità stretching",
  "Turns MuW into your stretching app": "Trasforma MuW nella tua app per lo stretching",

  // src/groups/GroupChat.tsx, GroupMessageSheet.tsx, groupChatApi.ts (TASK-495 E)
  "Opens the group's page": "Apre la pagina del gruppo",
  "No messages yet. Say hi to the group.": "Ancora nessun messaggio. Saluta il gruppo.",
  "Write to the group…": "Scrivi al gruppo…",
  "Delete this message for everyone?": "Eliminare questo messaggio per tutti?",
  "This chat is only for the group's members.":
    "Questa chat è solo per i membri del gruppo.",

  // src/sports/sailing.ts, windsurfing.ts, kitesurfing.ts, surfing.ts (TASK-533 part B, approved by the user on 2026-12-02)
  Sailing: "Vela",
  Windsurf: "Windsurf",
  Kitesurf: "Kitesurf",
  Surf: "Surf",

  // src/water/WaterLive.tsx, WaterEnd.tsx, outNotice.ts (TASK-533 part B, approved by the user on 2026-12-02)
  Waves: "Onde",
  "Longest wave": "Onda più lunga",
  "Time in the water": "Tempo in acqua",
  "Before you go out": "Prima di uscire",
  "Waves are counted from your GPS track: an estimate. Keep your phone on you, in a waterproof case.":
    "Le onde sono contate dalla traccia GPS: è una stima. Tieni il telefono addosso, in una custodia stagna.",
  "MuW records your session and shows the forecast wind: it does not tell you whether to go out. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW registra la tua uscita e mostra il vento previsto: non ti dice se uscire. Vai con la tua attrezzatura, la tua esperienza e il tuo giudizio, e controlla le condizioni prima di partire.",

  // src/water/WaterToday.tsx (TASK-533 part C, approved by the user on 2026-12-02, Allegato A)
  "Most waves": "Più onde",
  // src/water/WaterToday.tsx, WaterCharts.tsx, WaterLastOuting.tsx, WaterTodayEditor.tsx (TASK-533 part C3, proposed to the user on 2026-12-05)
  Customize: "Personalizza",
  "Hours in the water": "Ore in acqua",
  "Waves caught": "Onde prese",
  "Hours in the water by month": "Ore in acqua per mese",
  "Waves per outing": "Onde per uscita",
  "Top speed per outing": "Vel. max per uscita",
  "Last {count}": "Ultime {count}",
  "Choose another number": "Scegli un altro numero",
  "Long press to choose another number": "Tieni premuto per scegliere un altro numero",
  "Long press a tile of «Last outing» to choose its number.":
    "Tieni premuto un riquadro di «Ultima uscita» per sceglierne il numero.",
  "Restore defaults": "Ripristina",

  // src/spots/SpotsMap.tsx, SpotSheet.tsx, spotText.ts and the «Spots» tab (TASK-533 part E, approved by the user on 2026-12-05)
  "Zoom in to see the spots.": "Avvicina la mappa per vedere gli spot.",
  "Zoom in to see all the spots.": "Avvicina la mappa per vederli tutti.",
  "The spots could not be loaded.": "Non è stato possibile caricare gli spot.",
  "Unnamed spot": "Spot senza nome",
  "Missing a spot? Add it on OpenStreetMap.":
    "Manca uno spot? Aggiungilo su OpenStreetMap.",
  "No spots here on OpenStreetMap yet.": "Qui OpenStreetMap non ha ancora spot.",
  Marina: "Porto turistico",
  "Sailing club": "Circolo velico",
  "Spots map": "Mappa degli spot",
  Spots: "Spot",
  "Search spots": "Cerca spot",
  "Your outings here: {count}": "Le tue uscite qui: {count}",

  // src/water/SurfaceWindCard.tsx (TASK-533 part D2, Allegato A approved 2026-12-02)
  "Gusts {speed}": "Raffiche {speed}",
  "Wind not available": "Vento non disponibile",

  // src/screens/FreeRunScreen.tsx (TASK-533 part B, approved by the user with #1883, in every language)
  "Your outing": "La tua uscita",
  "Yellow: the route. White: your track.":
    "Giallo: il percorso. Bianco: la tua traccia.",
  "White: your track.": "Bianco: la tua traccia.",

  // src/sports/yoga.ts (TASK-531 part B, the user's «Sì, approvo» to the 28 texts on 2026-12-02)
  Yoga: "Yoga",

  // src/yoga (TASK-531 part B3: the user's «Sì, approvo» of 2026-12-02 to the English texts,
  // of 2026-12-03 to these translations, the levels' lines and the teachers' line)
  Practice: "Pratica",
  Practices: "Pratiche",
  Courses: "Corsi",
  Poses: "Posizioni",
  Suggested: "Consigliata",
  "Last session": "Ultima sessione",
  Goals: "Obiettivi",
  "Time of day": "Momento della giornata",
  Flexibility: "Flessibilità",
  Strength: "Forza",
  Balancing: "Equilibrio",
  Relax: "Relax",
  Moderate: "Moderato",
  Midday: "Mezzogiorno",
  Evening: "Sera",
  "{count} poses": "{count} posizioni",
  "No intense poses": "Niente posizioni intense",
  "Standing and balance": "In piedi e in equilibrio",
  "Planks, Crow, Camel": "Plank, Corvo, Cammello",
  "Are you a yoga teacher? Write to us to hold paid online classes in MuW.":
    "Insegni yoga? Scrivici per tenere lezioni online a pagamento su MuW.",

  // src/groupRuns, src/groups (TASK-537 part C: «Nuova uscita» and «Nuovo gruppo», texts proposed
  // to the user with the photos)
  "Still missing: {fields}": "Da completare: {fields}",
  "e.g. Riverside loop, 10 km": "es. Giro lungo il fiume, 10 km",
  "e.g. Lake loop, 60 km": "es. Giro del lago, 60 km",
  "e.g. Across the lake to the beach": "es. Traversata del lago fino alla spiaggia",
  "e.g. Ski area, slopes or trails": "es. Comprensorio, piste o anelli",
  "e.g. A hut, a summit, a lake": "es. Un rifugio, una cima, un lago",
  // src/skimode/ (TASK-549 part D: «Days», the season's map and every day;
  // texts approved 2026-12-03)
  "Where you skied": "Dove hai sciato",
  "{count} resort": "{count} stazione",
  "{count} resorts": "{count} stazioni",
  "{count} day@@ski": "{count} giornata",
  "{count} days@@ski": "{count} giornate",
  "Show all resorts": "Mostra tutte le stazioni",
  "No resort yet: choose one at the end of a day to see it here.":
    "Ancora nessuna stazione: sceglila a fine giornata per vederla qui.",
  "Map of the resorts you skied this season":
    "Mappa delle stazioni dove hai sciato in questa stagione",
  List: "Elenco",
  "No days on the snow this month.": "Nessuna giornata sulla neve in questo mese.",
  "Not published": "Non pubblicata",
  "No resort": "Senza stazione",
  "{count} photo": "{count} foto",
  "{count} photos": "{count} foto",
  "No photos: a day keeps them only with a post others can see.":
    "Nessuna foto: una giornata le tiene solo con un post che vedono anche gli altri.",
  "Photo {n} of {count}": "Foto {n} di {count}",
  "Your days could not load.": "Le tue giornate non si sono caricate.",

  // src/ski/ and src/skimode/ (TASK-549 part E: the rating and the
  // après-ski of a day, on the phone only; texts approved 2026-12-04;
  // the drinks taken away by the user on 2026-12-04, for privacy)
  "Rate the day": "Voto alla giornata",
  "{count} star of 5": "{count} stella su 5",
  "{count} stars of 5": "{count} stelle su 5",
  "No rating": "Senza voto",
  "Après-ski": "Après-ski",
  "Après-ski: yes": "Après-ski: sì",
  "Après-ski: no": "Après-ski: no",
  "Rating and après-ski": "Voto e après-ski",
  "Only on this phone: nobody else sees it.":
    "Solo su questo telefono: non lo vede nessun altro.",
  "Average rating": "Voto medio",
  "Best day": "Giornata migliore",
  // src/yoga/classes/ (TASK-548 part B)
  Classes: "Lezioni",
  "Live classes": "Lezioni dal vivo",
  "Live classes are for adults (18+).":
    "Le lezioni dal vivo sono per maggiorenni (18+).",
  "No classes yet": "Ancora nessuna lezione",
  "Free class": "Lezione gratuita",
  Booked: "Prenotata",
  "Class full": "Lezione al completo",
  "{left} of {seats} seats left": "Posti liberi: {left} su {seats}",
  "With {name}": "Con {name}",
  "This class was cancelled": "Questa lezione è stata annullata",
  Book: "Prenota",
  "The link opens 15 minutes before the start":
    "Il link si apre 15 minuti prima dell'inizio",
  "Cancel booking": "Annulla prenotazione",
  "The teacher runs this class on their own video call. MuW does not record it.":
    "L'insegnante tiene la lezione sulla propria videochiamata. MuW non la registra.",
  "Your class": "La tua lezione",
  // src/yoga/courses.ts, courseText.ts, CoursesPage.tsx, CoursePage.tsx (TASK-531 part C:
  // the user's «Sì, approvo» of 2026-12-04 to out/yoga-corsi/TESTI-C.md)
  "Yoga for beginners": "Yoga per principianti",
  "Sun salutation": "Saluto al sole",
  "Front splits": "Spaccata frontale",
  "Open hips": "Anche aperte",
  "Healthy back": "Schiena sana",
  "Desk posture": "Postura alla scrivania",
  "Mobility for runners": "Mobilità per chi corre",
  "Better sleep": "Dormire meglio",
  "The basic poses, one small step a day. No experience needed.":
    "Le posizioni di base, un piccolo passo al giorno. Non serve esperienza.",
  "The classic sequence, learned one piece at a time.":
    "La sequenza classica, imparata un pezzo alla volta.",
  "Five minutes a day for the back of the legs and the hips.":
    "Cinque minuti al giorno per il retro delle gambe e le anche.",
  "The back of the legs first, then the front of the hips. Go only as far as feels good.":
    "Prima il retro delle gambe, poi il davanti delle anche. Vai solo fin dove ti senti bene.",
  "Three weeks of hip openers, from seated poses to Pigeon.":
    "Tre settimane per aprire le anche, dalle posizioni sedute al Piccione.",
  "Gentle moves and a little strength for the whole back.":
    "Movimenti dolci e un po' di forza per tutta la schiena.",
  "Five minutes for neck, shoulders and chest after hours at a desk.":
    "Cinque minuti per collo, spalle e petto dopo ore alla scrivania.",
  "Hips, legs and calves, on days with a run and days without.":
    "Anche, gambe e polpacci, nei giorni con la corsa e in quelli senza.",
  "Slow poses, mostly lying down, for the evening before bed.":
    "Posizioni lente, quasi tutte sdraiate, per la sera prima di dormire.",
  "Breath and ground": "Respiro e appoggio",
  "Standing strong": "In piedi, saldi",
  "Opening up": "Aprirsi",
  "All together": "Tutto insieme",
  "Back of the legs": "Retro delle gambe",
  "Hips and spine": "Anche e colonna",
  "Folding deeper": "Piegarsi di più",
  Hamstrings: "Femorali",
  "Front of the hips": "Davanti delle anche",
  "Toward the floor": "Verso il pavimento",
  "Gentle opening": "Apertura dolce",
  "Going deeper": "Più a fondo",
  "Longer holds": "Tenute più lunghe",
  "Moving the spine": "Muovere la colonna",
  "A stronger back": "Una schiena più forte",
  "Twist and release": "Torsioni e rilascio",
  "Neck and shoulders": "Collo e spalle",
  "Chest and upper back": "Petto e parte alta della schiena",
  "Hips and calves": "Anche e polpacci",
  "Legs and back": "Gambe e schiena",
  "Slowing down": "Rallentare",
  "Long breaths": "Respiri lunghi",
  Course: "Corso",
  "Day {day} of {days}": "Giorno {day} di {days}",
  "All courses": "Tutti i corsi",
  "{days} days": "{days} giorni",
  "{minutes} min a day": "{minutes} min al giorno",
  "{done} of {days} days": "{done} giorni su {days}",
  "A missed day resets nothing": "Un giorno saltato non azzera niente",
  "Opens after the day before": "Si apre dopo il giorno prima",
  "Start day {day}": "Inizia il giorno {day}",
  "Day {day}": "Giorno {day}",
  "Course done": "Corso finito",
  "Start again": "Ricomincia",
  "Your course": "Il tuo corso",
  // end of TASK-531 part C
  // TASK-531 part D: the stages of «Sun salutation».
  "Piece by piece": "Un pezzo alla volta",
  "Slow salutation": "Saluto lento",
  "The whole salutation": "Il saluto intero",
  // end of TASK-531 part D
  // src/ski/ (TASK-549 part F1: «Near …» in the resorts' search; texts
  // approved 2026-12-04)
  "Near {place}": "Vicino a {place}",
  "No ski resort near {place}.": "Nessuna stazione vicino a {place}.",
  // src/ski/ (TASK-549 part F2: one's own days at a resort, its next
  // 7 days).
  "Your days here": "Le tue giornate qui",
  "No days here yet: choose this resort at the end of a day.":
    "Ancora nessuna giornata qui: scegli questa stazione a fine giornata.",
  "Pistes skied": "Piste fatte",
  "Lifts taken": "Impianti presi",
  "{done} of {total}": "{done} su {total}",
  "Still to ski": "Ancora da sciare",
  "Next 7 days": "Prossimi 7 giorni",

  // src/sports/football.ts … padel.ts, src/settings/sport.ts, sportFamilies.ts (TASK-552 part B1, approved by the user on 2026-12-04, choice 12)
  "On the field": "In campo",
  "Five-a-side": "Calcetto",
  Basketball: "Basket",
  Tennis: "Tennis",
  Padel: "Padel",
  "Record your match": "Registra la partita",
  "Record your round": "Registra il giro",
  // src/match/ (TASK-552 part B4b: the mode's «Today» and «Matches»; texts of Allegato A, approved by the user on 2026-12-04, choice 12)
  Matches: "Partite",
  "Last match": "Ultima partita",
  "Matches played": "Partite giocate",
  Wins: "Vittorie",
  "Goals scored": "Gol segnati",
  // TASK-552 part B5c: the two taps on the pitch's corners (English in Annex A)
  "Tap two opposite corners of the pitch": "Tocca due angoli opposti del campo",
  // TASK-552 part B5e: the «Match» page of an activity (English in Annex A)
  Match: "Partita",
  // TASK-552 part B6b: a match indoors (English in Annex A)
  Indoors: "Al chiuso",
  "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.":
    "Al chiuso il GPS non arriva: i km sono stimati dai passi e non c'è la mappa del campo.",
  "{distance} (estimate)": "{distance} (stima)",
  // end of TASK-552 part B1
  // src/ski/ (TASK-549 part F3: the resort's pistes and lifts, the
  // season's leaderboard; texts approved 2026-12-04).
  "Pistes and lifts": "Piste e impianti",
  "Skied@@pistes": "Già fatte",
  "Not yet": "Non ancora",
  "Map of the resort's pistes and lifts": "Mappa di piste e impianti della stazione",
  "Season leaderboard": "Classifica della stagione",
  "You and whom you follow, on published days.":
    "Tu e chi segui, sulle giornate pubblicate.",
  // TASK-549 part G: the shared rating and après-ski, the evenings.
  "Share rating and après-ski": "Condividi voto e après-ski",
  "Shared: it counts on the evenings leaderboard once the day is published.":
    "Condiviso: conta nella classifica delle serate quando la giornata è pubblicata.",
  "Could not share. Try again.": "Condivisione non riuscita. Riprova.",
  "Evenings leaderboard": "Classifica delle serate",
  "{count} evening": "{count} serata",
  "{count} evenings": "{count} serate",
  "No shared evenings yet.": "Ancora nessuna serata condivisa.",
  "The leaderboard could not load.": "La classifica non si è caricata.",

  // src/match/ (TASK-552 part B3: the match recorded; texts of Allegato A, approved by the user on 2026-12-04, choice 12)
  "11-a-side": "A 11",
  "7-a-side": "A 7",
  "Position@@match": "Ruolo",
  Goalkeeper: "Portiere",
  Defender: "Difensore",
  Midfielder: "Centrocampista",
  Forward: "Attaccante",
  Winger: "Laterale",
  Pivot: "Pivot",
  Universal: "Universale",
  "Your team": "La tua squadra",
  Opponent: "Avversario",
  Goal: "Gol",
  Assist: "Assist",
  "Yellow card": "Giallo",
  "Red card": "Rosso",
  "1st half": "1° tempo",
  "Half-time": "Intervallo",
  "2nd half": "2° tempo",
  "Final score": "Risultato finale",
  Us: "Noi",
  Them: "Loro",
  Won: "Vinta",
  Lost: "Persa",
  Tied: "Pareggio",
  "Where you played": "Dove hai giocato",
  // end of TASK-552 part B3
  // TASK-552 part G3: the badges of a match and how each is earned (names approved by the user on 2026-12-08)
  "First match": "Prima partita",
  "10 matches": "10 partite",
  "50 matches": "50 partite",
  "First goal": "Primo gol",
  "Hat-trick": "Tripletta",
  "{distance} in a match": "{distance} in una partita",
  "Record a match with MuW and publish it.":
    "Registra una partita con MuW e pubblicala.",
  "Publish 10 matches recorded with MuW.": "Pubblica 10 partite registrate con MuW.",
  "Publish 50 matches recorded with MuW.": "Pubblica 50 partite registrate con MuW.",
  "Publish a match with a goal of yours.": "Pubblica una partita con un tuo gol.",
  "Publish a match with 3 goals of yours.": "Pubblica una partita con 3 tuoi gol.",
  "Publish a match of {distance} or more, recorded outdoors.":
    "Pubblica una partita di {distance} o più, registrata all'aperto.",
  // end of TASK-552 part G3

  // TASK-347 part E1: the magnet of «Draw on the map»
  Magnet: "Magnete",
  "Faithful@@magnet": "Fedele",
  "Normal@@magnet": "Normale",
  "Roads@@magnet": "Strade",
  // end of TASK-347 part E1
  // TASK-347 part E3: «Trace a photo», the guide of «Draw on the map» (texts approved 2026-12-05)
  "Trace a photo": "Ricalca una foto",
  "The photo stays on your phone.": "La foto resta sul telefono.",
  "That photo could not be opened.": "Non è stato possibile aprire quella foto.",
  "Move the photo": "Sposta la foto",
  "Faint@@guide": "Leggera",
  "Medium@@guide": "Media",
  "Strong@@guide": "Forte",
  "One finger drags the photo, two resize it.":
    "Con un dito sposti la foto, con due la ridimensioni.",
  "Trace the photo with Draw or Line. It stays on your phone.":
    "Ricalca la foto con Disegna o Linea. Resta sul telefono.",
  // end of TASK-347 part E3

  // TASK-347 part E4: «Measure», the ruler of «Draw on the map»
  Measure: "Misura",
  "Tap two points to measure the distance as the crow flies. Tap again to start over.":
    "Tocca due punti per misurare la distanza in linea d'aria. Tocca ancora per ricominciare.",
  // end of TASK-347 part E4

  // TASK-347 part E5: «History» of «Draw on the map», «go back to» a step
  "History@@draw": "Cronologia",
  "Beginning@@history": "Inizio",
  "Turn@@history": "Ruota",
  "Start point@@history": "Partenza",
  "Picture@@history": "Immagine",
  "Tap a step to go back to it. Redo takes you forward again.":
    "Tocca un passo per tornarci. Con Ripeti vai di nuovo avanti.",
  // end of TASK-347 part E5

  // TASK-347 part E2: a corner of a tapped line moved with «Move»
  "Drag the figure or the map. Hold a line or a corner still, then drag it. Two fingers resize and turn it.":
    "Trascina la figura o la mappa. Tieni fermo il dito su una linea o su un angolo, poi trascina. Con due dita la ridimensioni e la ruoti.",
  // end of TASK-347 part E2

  // src/yoga/classes/ (TASK-548 part C)
  "New class": "Nuova lezione",
  Seats: "Posti",
  "Link to the video call": "Link della videochiamata",
  "Leave it empty to keep the saved link.":
    "Lascialo vuoto per tenere il link salvato.",
  "{count} booked": "Prenotati: {count}",
  // TASK-548 part D: «Classes» signed out
  "Log in to book a live class.": "Accedi per prenotare una lezione dal vivo.",
  // TASK-548 part D3: the teachers' line on «Classes»
  "Are you a yoga teacher? Write to us to hold your classes in MuW.":
    "Insegni yoga? Scrivici per tenere le tue lezioni su MuW.",
  "Delete class": "Elimina lezione",

  // src/explore/seasons.ts (TASK-595 part A1: the shapes of the season; approved by the user on 2026-12-08, choice C3)
  CHRISTMAS: "NATALE",
  "NEW YEAR": "ANNO NUOVO",
  "VALENTINE'S DAY": "SAN VALENTINO",
  EASTER: "PASQUA",
  "WORLD HEART DAY": "GIORNATA MONDIALE DEL CUORE",
  HALLOWEEN: "HALLOWEEN",
  SPRING: "PRIMAVERA",
  "SUMMER SOLSTICE": "SOLSTIZIO D'ESTATE",
  "SHAPE OF THE WEEK": "FORMA DELLA SETTIMANA",
  "A shape for the season, ready near you.":
    "Una forma di stagione, già pronta vicino a te.",
  "This week's shape, ready near you.":
    "La forma di questa settimana, già pronta vicino a te.",
  "until {date}": "fino al {date}",
  // end of TASK-595 part A1
  // src/imports/AddPastActivity.tsx, HealthWorkoutList.tsx and
  // feed/addToFeedEntries.ts (TASK-598 part A: «From Apple Health»)
  "From Apple Health": "Da Apple Salute",
  "Workouts with a route from your watch and other apps":
    "Allenamenti con il percorso dal tuo orologio e da altre app",
  "No route in Apple Health": "Nessun percorso in Apple Salute",
  "No workouts from other apps in Apple Health.":
    "Nessun allenamento di altre app in Apple Salute.",
  "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.":
    "Manca un allenamento? Nell'app Salute consenti a MuW di leggere gli allenamenti e i loro percorsi.",
  // end of TASK-598 part A
  // TASK-600 part B: plans with shapes (texts approved by the user 2026-12-08)
  "A shape every run": "Una forma per ogni corsa",
  "Circles and hearts first, then animals and words. The distances stay the plan's.":
    "Prima cerchi e cuori, poi animali e parole. Le distanze restano quelle del piano.",
  "The shape changes the route, not the plan: each run is the plan's distance, within 10%. If something hurts, stop and rest. This plan does not replace a doctor or a coach.":
    "La forma cambia il percorso, non il piano: ogni corsa è la distanza del piano, entro il 10%. Se qualcosa fa male, fermati e riposa. Questo piano non sostituisce un medico o un allenatore.",
  // end of TASK-600 part B
  // src/imports/NewWorkoutsCard.tsx (TASK-598 part B: «New from your watch»)
  "New from your watch": "Novità dal tuo orologio",
  "{count} workout with a route in Apple Health. Add it to MuW?":
    "{count} allenamento con il percorso in Apple Salute. Lo aggiungi a MuW?",
  "{count} workouts with a route in Apple Health. Add them to MuW?":
    "{count} allenamenti con il percorso in Apple Salute. Li aggiungi a MuW?",
  // end of TASK-598 part B
  // TASK-600 part C: a plan's run to «Draw» (texts approved by the user 2026-12-08)
  "Draw: {shape} · {distance}": "Disegna: {shape} · {distance}",
  "Draw the word {word} · {distance}": "Disegna la parola {word} · {distance}",
  "Intervals: no shape today, just the pace.":
    "Intervalli: oggi niente forma, solo il ritmo.",
  "This shape does not fit the roads here. The circle almost always does.":
    "Questa forma non entra nelle strade qui. Il cerchio entra quasi sempre.",
  "Try the circle": "Prova il cerchio",
  // end of TASK-600 part C
  // TASK-596 part C: «Public gallery» (texts approved by the user 2026-12-08; the last one new, for the user's look)
  "Public gallery": "Galleria pubblica",
  "Show my drawings on getmuw.app/gallery":
    "Mostra i miei disegni su getmuw.app/gallery",
  "Show your drawings in the gallery?": "Mostrare i tuoi disegni nella galleria?",
  "Your posts for Everyone that draw a shape, a word or a picture, old and new, can appear on getmuw.app/gallery, a public page that search engines can list. Only the line is shown, without a map and without its start and end, with your username, the sport and the distance.":
    "I tuoi post per Tutti che disegnano una forma, una parola o un'immagine, vecchi e nuovi, possono comparire su getmuw.app/gallery, una pagina pubblica che i motori di ricerca possono elencare. Si vede solo la linea, senza mappa e senza inizio e fine, con il tuo nome utente, lo sport e la distanza.",
  "I'm 18 or older, turn on": "Ho almeno 18 anni, attiva",
  "Remove from gallery": "Togli dalla galleria",
  "Show in gallery": "Mostra nella galleria",
  "Waiting to be checked for the gallery": "In attesa di controllo per la galleria",
  "This post is not in the gallery.": "Questo post non è nella galleria.",
  "Shows in the gallery 24 hours after the activity.":
    "Compare nella galleria 24 ore dopo l'attività.",
  // end of TASK-596 part C
  // src/watch/SendCourseSheet.tsx (TASK-599 part A3: «Send to watch» for
  // every watch; texts approved by the user 2026-12-08)
  "Other watch (GPX)": "Altro orologio (GPX)",
  "Wear OS watch": "Orologio Wear OS",
  "Open the file in your watch's app: the route reaches your watch at the next sync.":
    "Apri il file nell'app del tuo orologio: il percorso arriva all'orologio alla prossima sincronizzazione.",
  "Preparing the file…": "Preparo il file…",
  "The file didn't come. Try again.": "Il file non è arrivato. Riprova.",
  // end of TASK-599 part A3
  // TASK-603 part B: «Ready today?» card and page (texts to approve with the screens)
  "Ready to train": "Pronto ad allenarti",
  "Go easy today": "Vai piano oggi",
  "Rest day": "Giorno di riposo",
  "Short night": "Notte corta",
  "Little sleep this week": "Poco sonno questa settimana",
  "Much more training than usual": "Molto più allenamento del solito",
  "Hard days in a row": "Giorni duri di fila",
  "You ate much less than you used": "Hai mangiato molto meno di quanto hai consumato",
  "Resting heart rate is up": "Il battito a riposo è alto",
  "Heart rate variability is down": "La variabilità del battito è bassa",
  "You feel tired": "Ti senti stanco",
  "MuW is still learning your week: easy sessions only.":
    "MuW sta ancora imparando la tua settimana: solo sedute facili.",
  "Back after a break: start easy.": "Rientri dopo una pausa: inizia piano.",
  "Lots of hard work this week: keep today easy.":
    "Tanto lavoro duro questa settimana: oggi tienila facile.",
  "Very tired": "Molto stanco",
  Tired: "Stanco",
  "So-so": "Così così",
  Good: "Bene",
  Great: "Benissimo",
  "Nothing is holding you back.": "Niente ti frena.",
  "A suggestion from your data. Listen to your body.":
    "Un suggerimento dai tuoi dati. Ascolta il tuo corpo.",
  "How do you feel?": "Come ti senti?",
  "Ready today?": "Pronto oggi?",
  "Good morning. See if you're ready to train today.":
    "Buongiorno. Guarda se oggi sei pronto ad allenarti.",
  "Morning reminder": "Promemoria del mattino",
  "Reminder time": "Ora del promemoria",
  "What counts today": "Cosa conta oggi",
  "Today's session": "Seduta di oggi",
  "{reps} × {distance} at {pace}, 2 min easy between":
    "{reps} × {distance} a {pace}, 2 min facili tra una e l'altra",
  "{reps} × {distance} fast, 2 min easy between":
    "{reps} × {distance} veloci, 2 min facili tra una e l'altra",
  "{minutes} min easy at {pace}": "{minutes} min facili a {pace}",
  "{minutes} min easy, at a pace you can talk at":
    "{minutes} min facili, a un ritmo in cui riesci a parlare",
  "As planned": "Come da scheda",
  "One set less per exercise, last time's weight":
    "Una serie in meno per esercizio, il peso dell'ultima volta",
  "Rest today": "Oggi riposo",
  // end of TASK-603 part B
  // src/groupShapes/ (TASK-602 part B: the group shapes; texts approved by the user on 2026-12-08, «Sì, approvati»)
  "Group shape": "Forma di gruppo",
  "New group shape": "Nuova forma di gruppo",
  "Draw one big shape together: each member runs one piece.":
    "Disegnate insieme una forma grande: ognuno corre un pezzo.",
  "Use an activity I did": "Usa un'attività già fatta",
  "This activity doesn't follow the piece enough: cover at least 80% of it.":
    "Questa attività non segue abbastanza il pezzo: percorrine almeno l'80 %.",
  "Piece done!": "Pezzo fatto!",
  "Done together": "Fatta insieme",
  "Time is up: {done} of {total} pieces drawn.":
    "Tempo finito: {done} pezzi su {total} disegnati.",
  "Cancel group shape": "Annulla la forma di gruppo",
  "The group has a shape going already: wait for it to end.":
    "Il gruppo ha già una forma in corso: aspetta che finisca.",
  // TASK-602 part A2: a former member, and a refused change of a piece
  // (with «Someone holds this piece already.» and «This piece is done
  // already.», the game's, above).
  "Done by a former member": "Fatto da un ex membro",
  "This group shape is over.": "Questa forma di gruppo è finita.",
  "This activity drew another piece of this shape already.":
    "Questa attività ha già disegnato un altro pezzo di questa forma.",
  // end of TASK-602 part B
  // src/liveMap/ and src/settings/LiveMapSetting.tsx (TASK-592 part D: the
  // Live map; texts approved by the user on 2026-12-08, «Testi» and «Testi
  // degli schermi»; de, fr, es and «{count}+ live now» on 2026-12-10, «Sì,
  // approvo»)
  "Live map": "Mappa Live",
  "Who can see me on the Live map": "Chi può vedermi sulla mappa Live",
  Nobody: "Nessuno",
  "Followers@@live map": "Chi mi segue",
  "You are not on the map.": "Non sei sulla mappa.",
  "Followers see where you are while you are active, on the map and in their Feed.":
    "Chi ti segue vede dove sei mentre fai sport, sulla mappa e nel suo Feed.",
  "Everyone else sees an approximate dot, never your start or finish.":
    "Gli altri vedono un punto approssimato, mai la partenza né l'arrivo.",
  "I am 18 or older": "Ho almeno 18 anni",
  "Nobody is out right now": "Nessuno è fuori in questo momento",
  "Approximate position": "Posizione approssimata",
  "{count} live now": "{count} dal vivo ora",
  "{count}+ live now": "{count}+ dal vivo ora",
  // end of TASK-592 part D
  // src/settings/AppsDevicesSetting.tsx, AppsDevicesPage.tsx (TASK-607 part A; texts approved by the user on 2026-12-12, «Approvo»)
  "Apps and devices": "App e dispositivi",
  "Connect Strava, Apple Health, your watch or a file":
    "Collega Strava, Apple Salute, l'orologio o un file",
  "Apple Health": "Apple Salute",
  "MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep.":
    "MuW può salvarci le tue attività e, quando glielo chiedi, leggere allenamenti, battito e sonno.",
  "Change what MuW can read in the iPhone's Settings.":
    "Cambia cosa MuW può leggere nelle Impostazioni dell'iPhone.",
  "Apple Watch": "Apple Watch",
  "Install MuW from the Watch app on your iPhone.":
    "Installa MuW dall'app Watch del tuo iPhone.",
  // end of TASK-607 part A
  // src/settings/AppsDevicesPage.tsx (TASK-607 closing: Strava through Apple Health; texts approved by the user on 2026-12-22, «Sì, approvo»)
  "Bring your Strava activities to MuW": "Porta in MuW le tue attività di Strava",
  "1. In Strava, turn on Apple Health in the settings.":
    "1. In Strava, attiva Apple Salute nelle impostazioni.",
  "2. In MuW, open «Add past activity», then «From Apple Health».":
    "2. In MuW, apri «Aggiungi un'attività passata», poi «Da Apple Salute».",
  // end of TASK-607 closing
  // src/settings/ShareMuwRow.tsx and RateMuwRow.tsx (TASK-608: «Share MuW»
  // and «Rate MuW»; the message is the store's short description)
  "Share MuW": "Condividi MuW",
  "Rate MuW": "Valuta MuW",
  "One app for every sport. Or draw a heart or a word as a real route near you.":
    "Un'app per tutti gli sport. O disegna un cuore o una parola sulle strade vicine.",
  // end of TASK-608
  // TASK-552 part D2b: the basketball match (Annex A; the user's yes of
  // 2026-12-12 05:22Z).
  "Q{number}": "{number}° quarto",
  "2 points": "2 punti",
  "3 points": "3 punti",
  "Free throw": "Tiro libero",
  Rebound: "Rimbalzo",
  Foul: "Fallo",
  "Point guard": "Playmaker",
  "Shooting guard": "Guardia",
  "Small forward": "Ala",
  "Power forward": "Ala grande",
  Center: "Centro",
  "Points scored": "Punti segnati",
  // end of TASK-552 D2b
  // src/takeoffs/TakeoffWind.tsx (TASK-609: the forecast wind on a takeoff's
  // card; texts approved by the user on 2026-12-16, «Sì, approvo»)
  "Forecast wind aloft": "Vento in quota previsto",
  "A model's forecast, not a measurement: the decision to fly is yours.":
    "Una previsione di un modello, non una misura: la decisione di volare è tua.",
  // end of TASK-609
  // TASK-611: water in the diary
  Water: "Acqua",
  "+ 1 glass": "+ 1 bicchiere",
  "{done} of {target} {unit}": "{done} di {target} {unit}",
  "Glass size": "Misura del bicchiere",
  "My daily water": "La mia acqua del giorno",
  "{unit} a day": "{unit} al giorno",
  "Optional. MuW doesn't suggest a number.":
    "Facoltativo. MuW non suggerisce un numero.",
  "Add a glass of {size}": "Aggiungi un bicchiere da {size}",
  "Remove a glass": "Togli un bicchiere",
  // end of TASK-611
  // TASK-552 part H2b: the tennis and padel match (Annex A; the user's yes
  // of 2026-12-12 05:45Z; «Left side» and «Right side» are those above).
  Singles: "Singolo",
  Doubles: "Doppio",
  Ace: "Ace",
  "Double fault": "Doppio fallo",
  "Winning shot": "Vincente",
  Error: "Errore",
  "Set {number}": "Set {number}",
  // end of TASK-552 H2b
  // TASK-552 J2: the court heat map at the end of a match
  "Both ends in one half": "Le due metà in una",
  // end of TASK-552 J2
  // TASK-615 part A: «Send my landing spot» on a flight"s end (the user"s
  // yes of 2026-12-16).
  "Send my landing spot": "Manda il punto di atterraggio",
  "Landed at {time}, I'm here: {link}": "Atterraggio alle {time}, sono qui: {link}",
  // end of TASK-615
  // TASK-552 G4: the badges of basketball, tennis and padel
  "20 points in a match": "20 punti in una partita",
  "First three-pointer": "Prima tripla",
  "First set won": "Primo set vinto",
  "10 aces": "10 ace",
  "Publish a basketball match with 20 points of yours.":
    "Pubblica una partita di basket con 20 tuoi punti.",
  "Publish a basketball match with a three-pointer of yours.":
    "Pubblica una partita di basket con un tuo tiro da 3.",
  "Publish a tennis or padel match with a set won.":
    "Pubblica una partita di tennis o padel con un set vinto.",
  "Publish tennis or padel matches with 10 aces of yours in all.":
    "Pubblica partite di tennis o padel con 10 tuoi ace in tutto.",
  // end of TASK-552 G4
  // TASK-552 C4: the golf round (Annex A and the new texts, the user's
  // yes of 2026-12-17).
  "18 holes": "18 buche",
  "9 holes": "9 buche",
  "Average to par": "Media sul par",
  "Back of the green": "Dietro",
  "Best round": "Miglior giro",
  "Birdies or better": "Birdie o meglio",
  Bogeys: "Bogey",
  "Double bogeys or worse": "Doppi bogey o peggio",
  "Even par": "In par",
  "Fairway hit": "Fairway preso",
  "Fairway missed": "Fairway mancato",
  Front: "Davanti",
  "Hole {number}": "Buca {number}",
  "Holes played": "Buche giocate",
  "Last round": "Ultimo giro",
  Middle: "Centro",
  "Next hole": "Buca successiva",
  "No course found nearby": "Nessun campo trovato qui vicino",
  "Par {number}": "Par {number}",
  Pars: "Par",
  "Previous hole": "Buca precedente",
  Putt: "Putt",
  Putts: "Putt",
  Rounds: "Giri",
  "Rounds played": "Giri giocati",
  Scorecard: "Scorecard",
  "Set the par": "Imposta il par",
  Stroke: "Colpo",
  Strokes: "Colpi",
  "To the green": "Al green",
  // end of TASK-552 C4
  // TASK-605 A2: the e-bike, «E-bike» in every language (the user's choice 2)
  "E-bike": "E-bike",
  // end of TASK-605 A2
  // TASK-666 H: the first entry of the Profile's selector (the user's yes,
  // 2026-12-23)
  Week: "Settimana",
  // end of TASK-666 H
  // TASK-603-C2: the bike on the FTP in «Ready today?» (texts to approve
  // with the screens).
  "{reps} × {minutes} min at {low}–{high} W, {rest} min easy between":
    "{reps} × {minutes} min a {low}–{high} W, {rest} min facili tra uno e l'altro",
  "{reps} × {minutes} min hard but steady, {rest} min easy between":
    "{reps} × {minutes} min duri ma regolari, {rest} min facili tra uno e l'altro",
  "{minutes} min easy at {low}–{high} W": "{minutes} min facili a {low}–{high} W",
  "Your FTP": "La tua FTP",
  "My FTP": "La mia FTP",
  "20-minute average": "Media dei 20 minuti",
  "MuW takes {percent}% of it as your FTP.":
    "MuW ne prende il {percent}% come tua FTP.",
  "Without it, the bike session goes by feel.":
    "Senza, la seduta in bici va a sensazione.",
  "Enter an FTP between {min} and {max} W.": "Scrivi una FTP tra {min} e {max} W.",
  // end of TASK-603-C2
  // TASK-622 A: the sunset in «Ready to fly» (texts approved 2026-12-18)
  "Sunset {time}": "Tramonto {time}",
  "Civil dusk {time}": "Fine crepuscolo {time}",
  // end of TASK-622 A
  // TASK-659 B: the flight note (texts approved 2026-12-23)
  "Flight note": "Nota del volo",
  "Add a note": "Aggiungi una nota",
  "Conditions, exercises, anything to remember": "Condizioni, esercizi, cosa ricordare",
  "Only you see this note. Kept on this phone only.":
    "Questa nota la vedi solo tu. Tenuta solo su questo telefono.",
  "Your flight notes are in the file.": "Le note dei tuoi voli sono nel file.",
  // end of TASK-659 B
  // TASK-623 A: the plates per side of the barbell (texts approved 2026-12-18)
  "Per side: {plates}": "Per lato: {plates}",
  "Just the bar": "Solo il bilanciere",
  "Bar and plates": "Bilanciere e dischi",
  Bar: "Bilanciere",
  "Plates you have": "I dischi che hai",
  "Change bar and plates": "Cambia bilanciere e dischi",
  // end of TASK-623 A
  // TASK-655 B: the pilot's goal for the year in the logbook (texts approved 2026-12-23)
  "My goal for {year}": "Il mio obiettivo per il {year}",
  "Set my goal for {year}": "Imposta il mio obiettivo per il {year}",
  "{done} h of {goal} h": "{done} h di {goal} h",
  "{done} of {count} flight": "{done} di {count} volo",
  "{done} of {count} flights": "{done} di {count} voli",
  // end of TASK-655 B
  // TASK-622 B: the «To sunset» widget of the flight screen (approved 2026-12-18)
  "To sunset": "Al tramonto",
  // end of TASK-622 B
  // TASK-673 A2: the page of «My cycle» (rows 1–34 and 50–58, approved 2026-12-23)
  "My cycle": "Il mio ciclo",
  "Log your period and see it next to your training.":
    "Segna le mestruazioni e vedile accanto ai tuoi allenamenti.",
  "Before you start@@cycle": "Prima di iniziare",
  "MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy.":
    "MuW ricava le stime dalle date che segni. Non misura nulla, quindi possono sbagliare di parecchi giorni. Non usarle per evitare o cercare una gravidanza.",
  "Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone.":
    "I dati del tuo ciclo restano su questo telefono: MuW non li manda mai ai suoi server e non sono nel backup del telefono. Se cambi telefono o elimini l'app, li perdi.",
  "Period started": "Inizio mestruazioni",
  "Period ended": "Fine mestruazioni",
  Flow: "Flusso",
  "Light@@flow": "Leggero",
  "Medium@@flow": "Medio",
  "Heavy@@flow": "Abbondante",
  Symptoms: "Sintomi",
  Cramps: "Crampi",
  Headache: "Mal di testa",
  "Tired@@cycle": "Stanchezza",
  Bloating: "Gonfiore",
  "Back pain": "Mal di schiena",
  "Sore breasts": "Seno dolente",
  "Low mood": "Umore giù",
  "Poor sleep": "Sonno disturbato",
  "Next period": "Prossime mestruazioni",
  "Estimated@@cycle": "Stima",
  "Around {date}": "Intorno al {date}",
  "Between {from} and {to}": "Tra il {from} e il {to}",
  "Period@@phase": "Mestruazioni",
  "Follicular phase": "Fase follicolare",
  Ovulation: "Ovulazione",
  "Luteal phase": "Fase luteale",
  "Estimated ovulation": "Ovulazione stimata",
  "Estimated fertile days": "Giorni fertili stimati",
  "Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy.":
    "Stime ricavate dalle tue date. MuW non misura nulla: non usarle per evitare o cercare una gravidanza.",
  "Log the first day of your period to start.":
    "Segna il primo giorno delle mestruazioni per iniziare.",
  "MuW counts 28 days until you have logged two full cycles.":
    "MuW conta 28 giorni finché non hai segnato due cicli interi.",
  "Turn off «My cycle»": "Spegni «Il mio ciclo»",
  "It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it.":
    "Sparisce da «Oggi» e dai tuoi allenamenti. I dati restano su questo telefono finché non li elimini.",
  "Delete all my cycle data": "Elimina tutti i dati del mio ciclo",
  "Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone.":
    "Eliminare tutti i dati del tuo ciclo? Giorni, sintomi e note vengono tolti da questo telefono. Non si può annullare.",
  "General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor.":
    "Informazioni generali, non un parere medico. Se le mestruazioni sono molto dolorose, molto irregolari o si interrompono, parlane con il tuo medico.",
  "Not enough data yet": "Non ci sono ancora abbastanza dati",
  "Estimated ovulation and fertile days appear once you have logged two full cycles.":
    "L'ovulazione e i giorni fertili stimati compaiono quando hai segnato due cicli interi.",
  "Your recent cycles are too different in length for MuW to estimate a date.":
    "I tuoi ultimi cicli hanno durate troppo diverse perché MuW possa stimare una data.",
  "Log your latest period to see the estimates again.":
    "Segna le ultime mestruazioni per rivedere le stime.",
  // the phone refuses a change or the deletion (approved 2026-12-25)
  "This could not be kept on the phone. Try again.":
    "Non si è potuto tenere sul telefono. Riprova.",
  "Your cycle data could not be deleted from this phone. Try again.":
    "Non si sono potuti eliminare da questo telefono i dati del tuo ciclo. Riprova.",
  // end of TASK-673 A2
  // TASK-612 B: «Who was there» on a group outing (texts approved 2026-12-16)
  "Who was there": "Chi c'era",
  "{count} were there": "C'erano in {count}",
  "1 was there": "C'era 1 persona",
  "Was this the outing?": "Era questa l'uscita?",
  "The members of {group} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace.":
    "I membri di {group} vedranno il tuo nome, la tua foto e lo sport, la distanza e la linea di questa attività nell'uscita. Mai i tuoi tempi o il tuo passo.",
  "I was there": "C'ero anch'io",
  "Choose your activity": "Scegli la tua attività",
  "None of your activities fits this outing's day and place.":
    "Nessuna tua attività combacia con giorno e luogo dell'uscita.",
  "This activity doesn't fit the outing's day and place.":
    "Questa attività non combacia con giorno e luogo dell'uscita.",
  "This activity is already on another outing.":
    "Questa attività è già in un'altra uscita.",
  "Nobody has added an activity yet.": "Nessuno ha ancora aggiunto un'attività.",
  "Remove my activity": "Togli la mia attività",
  "Remove your activity from {title}? The members won't see it here any more.":
    "Togliere la tua attività da {title}? I membri non la vedranno più qui.",
  "Remove from the outing": "Togli dall'uscita",
  "Remove {name}'s activity from {title}?": "Togliere l'attività di {name} da {title}?",
  // end of TASK-612 B
  // TASK-626 B: src/groupRuns/rides/RidesSection.tsx, SeatsStepper.tsx, ridesText.ts
  Rides: "Passaggi",
  "I can drive": "Posso guidare io",
  "I need a ride": "Mi serve un passaggio",
  Drivers: "Chi guida",
  "Looking for a ride": "Cercano un passaggio",
  "1 seat": "1 posto",
  "{count} seats": "{count} posti",
  Full: "Al completo",
  "Free seats": "Posti liberi",
  "Change seats": "Cambia i posti",
  "1 driver": "1 autista",
  "{count} drivers": "{count} autisti",
  "1 looking for a ride": "1 cerca un passaggio",
  "{count} looking for a ride": "{count} cercano un passaggio",
  "No rides yet.": "Ancora nessun passaggio.",
  "Agree on times and where to meet in the group chat.":
    "Orari e ritrovo si decidono nella chat del gruppo.",
  "Open group chat": "Apri la chat del gruppo",
  "Say «I'm going» first.": "Prima tocca «Ci vado».",
  "Rides are only for the group's members.":
    "I passaggi sono solo per i membri del gruppo.",
  "Rides close when the outing starts.":
    "I passaggi si chiudono quando l'uscita comincia.",
  // end of TASK-626 B
  // TASK-617: src/air/LogbookCard.tsx, LogbookSums.tsx, LogbookPage.tsx
  Logbook: "Libretto di volo",
  "This year": "Quest'anno",
  "In total": "In totale",
  "{count} flight": "{count} volo",
  "{count} flights": "{count} voli",
  "No flights yet": "Ancora nessun volo",
  "Partial: your first {count} activities only":
    "Parziale: solo le tue prime {count} attività",
  "By year": "Per anno",
  Wings: "Vele",
  "No wing": "Senza vela",
  "Hours of a wing count every flight it is linked to in your gear.":
    "Le ore di una vela contano ogni volo a cui è agganciata nell'attrezzatura.",
  "Show all takeoffs": "Mostra tutti i decolli",
  // The CSV's headings: src/air/logbookExport.ts
  "Export CSV": "Esporta CSV",
  Date: "Data",
  "Takeoff time": "Ora di decollo",
  Wing: "Vela",
  // end of TASK-617
  // TASK-552 N: src/match/tennisText.ts, TennisLive.tsx
  Advantage: "Vantaggio",
  "Tie-break": "Tie-break",
  // end of TASK-552 N
  // TASK-552 N2: src/match/play/FootballPlay.tsx (approved 2026-12-23)
  "My goal": "Mio gol",
  // end of TASK-552 N2
  // TASK-552 N3: src/match/play/BasketPlay.tsx (approved 2026-12-23)
  Mine: "Mio",
  "End quarter": "Fine quarto",
  // end of TASK-552 N3
  // TASK-633: src/gym/WorkoutBar.tsx, WorkoutScreen.tsx (approved 2026-12-21)
  "Minimize workout": "Riduci allenamento",
  "Back to workout": "Torna all'allenamento",
  // end of TASK-633
  // TASK-592 E1: the cheer from the Live map (texts approved 2026-12-08 and 2026-12-20)
  Cheer: "Tifa",
  "Bravo!": "Bravo!",
  "Go!": "Forza!",
  "Cheer sent": "Tifo inviato",
  "You can cheer again in {minutes} min": "Puoi rifare il tifo tra {minutes} min",
  // end of TASK-592 E1
  // TASK-610 B2: the outings of a group that repeat
  Repeats: "Si ripete",
  "Every {weekday} · {time}": "Ogni {weekday} · {time}",
  "Every other {weekday} · {time}": "Un {weekday} sì e uno no · {time}",
  "Only this date": "Solo questa data",
  "This and the next dates": "Questa e le prossime",
  "Which dates?": "Quali date?",
  "Stop repeating": "Non ripetere più",
  "Stop repeating {title}? The next dates are cancelled and whoever is going is told.":
    "Non ripetere più {title}? Le prossime date si annullano e chi va riceve un avviso.",
  "You can have 3 repeating outings at most.":
    "Puoi avere al più 3 uscite che si ripetono.",
  "A group can have 5 repeating outings at most.":
    "Un gruppo può avere al più 5 uscite che si ripetono.",
  // end of TASK-610 B2
  // TASK-628: src/air/preflight.ts, PreflightRow.tsx, PreflightSheet.tsx
  "Pre-flight check": "Controlli pre-decollo",
  "Your own list. MuW does not check your gear.":
    "La tua lista. MuW non controlla la tua attrezzatura.",
  "Leg and chest straps closed": "Cosciali e pettorale chiusi",
  "Carabiners locked": "Moschettoni chiusi",
  "Reserve handle and pin in place": "Maniglia e spina dell'emergenza al loro posto",
  "Helmet strapped": "Casco allacciato",
  "Lines clear, risers untwisted": "Cordini liberi e bretelle dritte",
  "Radio on": "Radio accesa",
  // Part B: src/air/PreflightSheet.tsx
  "Add an item": "Aggiungi una voce",
  "New item": "Nuova voce",
  // end of TASK-628
  // TASK-616 B: src/groupRuns/weather/OutingWeather.tsx (texts approved 2026-12-17)
  "Weather at the meeting point": "Meteo al punto di ritrovo",
  "Forecast for {time}": "Previsione per le {time}",
  "Rain {amount}": "Pioggia {amount}",
  "No rain": "Niente pioggia",
  "MET Norway · updated {time}": "MET Norway · aggiornata alle {time}",
  "The forecast shows from 48 hours before.": "La previsione compare 48 ore prima.",
  "Weather at the meeting point at {time}: {temperature}, wind {speed}, rain {amount}":
    "Meteo al punto di ritrovo alle {time}: {temperature}, vento {speed}, pioggia {amount}",
  // end of TASK-616 B
  // TASK-645: the flights before MuW in the logbook (texts approved 2026-12-22)
  "Before MuW": "Prima di MuW",
  "Add flights before MuW": "Aggiungi i voli prima di MuW",
  Flights: "Voli",
  Hours: "Ore",
  "incl. {count} flight · {hours} before MuW":
    "di cui {count} volo · {hours} prima di MuW",
  "incl. {count} flights · {hours} before MuW":
    "di cui {count} voli · {hours} prima di MuW",
  "Written by you. Kept on this phone only.":
    "Scritto da te. Tenuto solo su questo telefono.",
  // end of TASK-645
  // TASK-693 A2: src/fishing/, approved by the user on 2026-12-25: «Sì, approvo»
  Catch: "Cattura",
  "Before your first catch": "Prima della prima cattura",
  "MuW is your fishing diary. It does not replace your official catch record or the rules of the lake: check those yourself.":
    "MuW è il tuo diario di pesca. Non sostituisce il libretto né le regole del lago: quelle controllale tu.",
  "Your spots, catches and photos stay on this phone. If you delete the app or change phone without a backup, you lose them.":
    "Posti, catture e foto restano su questo telefono. Se elimini l'app o cambi telefono senza una copia, li perdi.",
  "Catch saved": "Cattura segnata",
  "No position yet: the catch is saved without a spot.":
    "Posizione non ancora trovata: la cattura è salvata senza il posto.",
  "You already have 1000 catches: delete one to add this.":
    "Hai già 1000 catture: eliminane una per aggiungere questa.",
  // end of TASK-693 A2
  // TASK-665: the records a flight just beat, src/air/FlightRecordLines.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "Your highest flight": "Il tuo volo più alto",
  "Your longest flight": "Il tuo volo più lungo",
  "Your farthest flight": "Il tuo volo più lontano",
  "Your fastest flight": "Il tuo volo più veloce",
  // end of TASK-665
  // TASK-630: «My setup», a note per gym exercise (texts approved 2026-12-21)
  "My setup": "Le mie regolazioni",
  "Change my setup": "Cambia le mie regolazioni",
  "e.g. Seat 4 · narrow grip": "es. Sedile 4 · presa stretta",
  // end of TASK-630
  // TASK-634 B: «Prevention», src/prevention/texts.ts (texts approved 2026-12-21)
  Prevention: "Prevenzione",
  "Short routines to help you stay injury-free":
    "Routine brevi per aiutarti a evitare infortuni",
  Shoulder: "Spalla",
  Knee: "Ginocchio",
  Ankle: "Caviglia",
  Hip: "Anca",
  "How to avoid injuries": "Come evitare infortuni",
  "Warm up first: 5–10 easy minutes before you load.":
    "Scaldati prima: 5–10 minuti leggeri prima di caricare.",
  "Build up slowly: add no more than about 10% load or distance a week.":
    "Aumenta poco alla volta: non più del 10 % circa di carico o distanza a settimana.",
  "Technique before weight: if your form slips, take weight off.":
    "La tecnica prima del peso: se il movimento si sporca, togli carico.",
  "Rest: leave at least a day between two hard sessions on the same area, and sleep well.":
    "Riposa: almeno un giorno fra due sedute pesanti sulla stessa zona, e dormi bene.",
  "Listen to pain: tiredness is fine; sharp pain, or pain that stays, is not. Stop.":
    "Ascolta il dolore: la fatica va bene; un dolore acuto, o che resta, no. Fermati.",
  "A little every week: two short routines beat one long one now and then.":
    "Un po' ogni settimana: due routine brevi valgono più di una lunga ogni tanto.",
  "If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice.":
    "Se hai dolore, senti un medico o un fisioterapista. MuW non dà consigli medici.",
  "about {min} min": "circa {min} min",
  "Not done yet": "Mai fatta",
  "Done today": "Fatta oggi",
  "Done yesterday": "Fatta ieri",
  "Done {count} day ago": "Fatta {count} giorno fa",
  "Done {count} days ago": "Fatta {count} giorni fa",
  // the eighteen exercises, src/prevention/exercisesPrevention.ts (texts
  // approved 2026-12-21 and 2026-12-22)
  "Shoulder internal rotation": "Rotazione interna della spalla",
  "Shoulder external rotation": "Rotazione esterna della spalla",
  "Band pull-apart": "Aperture con elastico",
  "Wall slide": "Scivolamenti al muro",
  "Prone Y-T-W": "Y-T-W a pancia in giù",
  "Wall sit": "Sedia al muro",
  "Single-leg step-down": "Discesa dal gradino su una gamba",
  "Terminal knee extension": "Estensione finale del ginocchio",
  Clamshell: "Conchiglia",
  "Single-leg balance": "Equilibrio su una gamba",
  "Bird dog": "Bird dog",
  "Dead bug": "Dead bug",
  "Band ankle dorsiflexion": "Flessione del piede con elastico",
  "Heel and toe walk": "Camminata su talloni e punte",
  "Lateral band walk": "Passi laterali con elastico",
  "Fire hydrant": "Fire hydrant",
  "Single-leg glute bridge": "Ponte glutei su una gamba",
  "Elbow at your side, bent 90°. Pull the band in across your belly, then return slowly.":
    "Gomito al fianco, piegato a 90°. Tira l'elastico verso la pancia, poi torna piano.",
  "Elbow at your side, bent 90°. Turn your hand outward against the band, then return slowly.":
    "Gomito al fianco, piegato a 90°. Ruota la mano verso l'esterno contro l'elastico, poi torna piano.",
  "Hold a band at chest height, arms straight. Pull it apart, squeezing your shoulder blades.":
    "Tieni un elastico all'altezza del petto, braccia tese. Aprilo stringendo le scapole.",
  "Back and arms against a wall, elbows bent. Slide your arms up and down, staying in contact.":
    "Schiena e braccia contro il muro, gomiti piegati. Fai scivolare le braccia su e giù senza staccarle.",
  "Lie face down. Lift your arms into a Y, then a T, then a W, thumbs up.":
    "A pancia in giù. Solleva le braccia a Y, poi a T, poi a W, pollici in alto.",
  "Stand on a step on one leg. Lower the other heel to the floor slowly, knee over your toes.":
    "In piedi su un gradino, su una gamba. Abbassa piano l'altro tallone a terra, ginocchio in linea col piede.",
  "Band behind one knee, slightly bent. Straighten the knee against the band, then release.":
    "Elastico dietro un ginocchio, appena piegato. Distendi il ginocchio contro l'elastico, poi rilascia.",
  "Lie on your side, knees bent, feet together. Open the top knee without rolling back.":
    "Sul fianco, ginocchia piegate, piedi uniti. Apri il ginocchio di sopra senza ruotare indietro.",
  "Stand on one leg, knee soft. Keep your hips level. Hold on if you need to.":
    "In piedi su una gamba, ginocchio morbido. Tieni il bacino in piano. Appoggiati se serve.",
  "On all fours, reach one arm and the opposite leg out. Keep your back still, then switch.":
    "A quattro zampe, allunga un braccio e la gamba opposta. Schiena ferma, poi cambia.",
  "On your back, arms and knees up. Lower one arm and the opposite leg, lower back down.":
    "Sulla schiena, braccia e ginocchia in alto. Abbassa un braccio e la gamba opposta, schiena a terra.",
  "On your side, elbow under your shoulder. Lift your hips into one straight line.":
    "Sul fianco, gomito sotto la spalla. Solleva il bacino fino a fare una linea dritta.",
  "Back against a wall, slide down until your knees are bent. Hold, feet flat.":
    "Schiena contro il muro, scendi finché le ginocchia sono piegate. Tieni, piedi a terra.",
  "Sit with a band around your foot. Pull your toes toward you against it, then release.":
    "Seduto, elastico attorno al piede. Tira la punta verso di te contro l'elastico, poi rilascia.",
  "Walk a few steps on your heels, then a few on your toes. Stay tall.":
    "Fai qualche passo sui talloni, poi qualcuno sulle punte. Resta dritto.",
  "Band around your legs, knees soft. Step sideways, feet apart, without leaning.":
    "Elastico attorno alle gambe, ginocchia morbide. Fai passi di lato, piedi larghi, senza inclinarti.",
  "On all fours, lift one bent knee out to the side. Keep your hips square.":
    "A quattro zampe, solleva di lato un ginocchio piegato. Il bacino resta fermo.",
  "On your back, one knee bent, the other leg straight. Lift your hips, then lower slowly.":
    "Sulla schiena, un ginocchio piegato, l'altra gamba tesa. Solleva il bacino, poi scendi piano.",
  // end of TASK-634 B
  // TASK-634 D: the post of a «Prevention» routine done (block 3, approved 2026-12-21)
  "Routine done": "Routine finita",
  "People who see your posts will see the body area and the exercises.":
    "Chi vede i tuoi post vedrà la zona del corpo e gli esercizi.",
  "Prevention · {zone} · {min} min": "Prevenzione · {zone} · {min} min",
  // end of TASK-634 D
  // TASK-614: recent foods and same as yesterday in the diary
  Recent: "Recenti",
  "Same as yesterday": "Come ieri",
  "Same as the day before": "Come il giorno prima",
  "Add {food}, {grams} g, {kcal}": "Aggiungi {food}, {grams} g, {kcal}",
  "{meal}: same as yesterday": "{meal}: come ieri",
  "{meal}: same as the day before": "{meal}: come il giorno prima",
  // end of TASK-614
  // src/nutrition/DiarySendSheet.tsx (TASK-648 A)
  "Send to my dietitian": "Invia al mio dietista",
  "Last week": "Settimana scorsa",
  Meal: "Pasto",
  "Food@@csv": "Cibo",
  Amount: "Quantità",
  "A CSV file with your diary, water and weight, day by day. You choose who gets it: MuW never sees it.":
    "Un file CSV col tuo diario, l'acqua e il peso, giorno per giorno. Scegli tu a chi mandarlo: MuW non lo vede mai.",
  "Nothing to send: your diary is empty for these days.":
    "Niente da mandare: il tuo diario è vuoto in questi giorni.",
  // end of TASK-648 A
  // TASK-552 G5: the badges of golf (the user's yes of 2026-12-16)
  "First par": "Primo par",
  "First birdie": "Primo birdie",
  "Under 100": "Sotto i 100",
  "Under 90": "Sotto i 90",
  "Publish a round of golf with a hole at par or better.":
    "Pubblica un giro di golf con una buca al par o meglio.",
  "Publish a round of golf with a hole under par.":
    "Pubblica un giro di golf con una buca sotto il par.",
  "Publish a full round of 18 holes in fewer than 100 strokes.":
    "Pubblica un giro intero di 18 buche in meno di 100 colpi.",
  "Publish a full round of 18 holes in fewer than 90 strokes.":
    "Pubblica un giro intero di 18 buche in meno di 90 colpi.",
  // end of TASK-552 G5
  // TASK-638 A: «Save as plan» at the end of a free workout (approved 2026-12-22)
  "Save as plan": "Salva come piano",
  "Workout {date}": "Allenamento del {date}",
  // end of TASK-638 A
  // TASK-664: what a workout beat, and how it went against the last one of
  // the same plan (texts to be confirmed by the user, 2026-12-25)
  "New best": "Nuovo record",
  "New bests": "Nuovi record",
  "Most reps at {load}": "Più ripetizioni a {load}",
  "vs last {plan}: {changes}": "{plan}, rispetto all'ultima volta: {changes}",
  "{count} min faster": "{count} min in meno",
  "{count} min slower": "{count} min in più",
  // end of TASK-664
  // TASK-625 B: «My thermals» on the flight map, src/air/FlightMap.tsx,
  // useMyThermals.ts (texts approved 2026-12-21)
  "Show my thermals": "Mostra le mie termiche",
  "Hide my thermals": "Nascondi le mie termiche",
  "up to {altitude}": "fino a {altitude}",
  "last {date}": "ultima {date}",
  // end of TASK-625 B
  // TASK-597 C1: «Safety contacts», src/safetyCheckin/ (texts approved
  // 2026-12-25)
  "Safety contacts": "Contatti di sicurezza",
  "Add a contact": "Aggiungi un contatto",
  "From MuW": "Da MuW",
  "Email address": "Indirizzo email",
  "Waiting for a yes": "In attesa di un sì",
  "No longer gets MuW emails": "Non riceve più le email di MuW",
  "No longer your contact": "Non è più un tuo contatto",
  "Send the invite again": "Rimanda l'invito",
  "Invite sent": "Invito mandato",
  "Remove this contact?": "Togliere questo contatto?",
  "If {name} isn't back in time, MuW notifies you and shows you their last position.":
    "Se {name} non torna in tempo, MuW ti avvisa e ti mostra la sua ultima posizione.",
  "You're a safety contact for": "Fai da contatto di sicurezza a",
  "Stop being a contact": "Smetti di fare da contatto",
  "You won't be warned if {name} isn't back in time. {name} will see you're no longer a contact.":
    "Non riceverai avvisi se {name} non torna in tempo. {name} vedrà che non sei più un suo contatto.",
  // end of TASK-597 C1
  // TASK-597 C2: the safety check-in during an activity, src/safetyCheckin/
  // (texts approved 2026-12-25)
  "Safety check-in": "Controllo di sicurezza",
  "If you're not back in time, or you don't move for 20 minutes, we'll warn your contacts.":
    "Se non torni in tempo, o non ti muovi per 20 minuti, avvisiamo i tuoi contatti.",
  "Back by": "Rientro entro le",
  "Up to 3 contacts": "Fino a 3 contatti",
  "MuW is not an emergency service. If you're in danger, call your local emergency number.":
    "MuW non è un servizio di emergenza. Se sei in pericolo, chiama il 112.",
  "Check-in on · back by {time}": "Controllo attivo · rientro entro le {time}",
  "I'm OK": "Sto bene",
  "I've arrived": "Sono arrivato",
  "+30 min": "+30 min",
  "Your contacts have been warned. Tap «I'm OK» to tell them you're fine.":
    "I tuoi contatti sono stati avvisati. Tocca «Sto bene» per dire loro che va tutto bene.",
  "Turn on notifications: we ask «Are you OK?» before we warn your contacts.":
    "Accendi le notifiche: ti chiediamo «Tutto ok?» prima di avvisare i tuoi contatti.",
  "Turn on notifications": "Accendi le notifiche",
  "You can choose a contact once they say yes.":
    "Puoi scegliere un contatto dopo il suo sì.",
  "Warning sent": "Avviso mandato",
  "Warning not sent yet: we keep trying": "Avviso non ancora partito: ci riproviamo",
  "A safety check-in is still open. If you're OK, we close it and share your new activity.":
    "C'è ancora un controllo di sicurezza aperto. Se stai bene, lo chiudiamo e condividiamo la nuova attività.",
  "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.":
    "Il tuo link dal vivo è finito, quindi si chiude anche il controllo. I tuoi contatti non saranno avvisati.",
  "Tell your contacts you're OK?": "Dire ai tuoi contatti che stai bene?",
  "Couldn't turn on the check-in. Try again.": "Il controllo non si è acceso. Riprova.",
  // end of TASK-597 C2
  // TASK-642 A: «Import several flights»
  "Import several flights": "Importa più voli",
  "Up to 100 IGC files at once. They are added as Only me and stay out of the Feed.":
    "Fino a 100 file IGC in una volta. Entrano come Solo io e restano fuori dal Feed.",
  "Choose up to 100 files at once.": "Scegli al massimo 100 file per volta.",
  "Importing {done} of {total}…": "Importo {done} di {total}…",
  "Waiting for a connection…": "In attesa di connessione…",
  "Import stopped": "Importazione fermata",
  "{count} flight added": "{count} volo aggiunto",
  "{count} flights added": "{count} voli aggiunti",
  "{count} already in My activities": "{count} già in Le mie attività",
  "{count} file not read": "{count} file non letto",
  "{count} files not read": "{count} file non letti",
  "Files not read": "File non letti",
  "This is not an IGC file.": "Questo non è un file IGC.",
  // end of TASK-642 A
  // TASK-637: the shopping list of «My plan» (texts approved 2026-12-21)
  "Shopping list": "Lista della spesa",
  "Whole week": "Tutta la settimana",
  "From today": "Da oggi",
  "Nothing to buy: your plan is empty.": "Niente da comprare: il tuo piano è vuoto.",
  "Nothing to buy from today to Sunday.": "Niente da comprare da oggi a domenica.",
  "Added up from your plan as you wrote it. Ticks clear on Monday.":
    "Sommato dal tuo piano, come l'hai scritto. Le spunte si azzerano il lunedì.",
  // end of TASK-637
  // TASK-636 A: the guide's figure enlarged (texts approved 2026-12-22)
  "Slow motion": "Rallentatore",
  Enlarge: "Ingrandisci",
  // end of TASK-636 A
  // TASK-636 B: the two new sections of the guide (titles approved 2026-12-21)
  Tips: "Consigli",
  "Make it easier": "Più facile",
  // end of TASK-636 B
  // TASK-653: the exercises done lately, on top of «+ Exercise» (texts to be
  // confirmed by the user, 2026-12-25)
  "Recent@@exercises": "Recenti",
  // end of TASK-653
  // TASK-624 B: the body measurements on the weight page (approved 2026-12-18)
  Measurements: "Misure",
  "Waist@@measure": "Vita",
  "Hips@@measure": "Fianchi",
  "Chest@@measure": "Petto",
  "Arm@@measure": "Braccio",
  "Thigh@@measure": "Coscia",
  "Add measurements": "Aggiungi misure",
  "No measurements yet": "Ancora nessuna misura",
  "Write only the ones you want.": "Scrivi solo quelle che vuoi.",
  "Write a measurement between {min} and {max}.":
    "Scrivi una misura tra {min} e {max}.",
  "Since your first measurement, {date}": "Dalla tua prima misura, {date}",
  "One measurement so far: the line starts with the next.":
    "Finora una sola misura: la linea parte con la prossima.",
  "All measurements": "Tutte le misure",
  "Delete this measurement?": "Eliminare questa misura?",
  "{value}, {change} since the first": "{value}, {change} dalla prima",
  // end of TASK-624 B
  // TASK-674 A: the monthly reminder of the body measurements and its card
  // in the diary (texts approved 2026-12-23)
  "Remind me every month": "Ricordamelo ogni mese",
  "A notification on the 1st of each month.": "Una notifica il 1° di ogni mese.",
  "Your monthly check-in": "Il tuo appuntamento del mese",
  "Open MuW when you have a minute.": "Apri MuW quando hai un minuto.",
  "Time for your measurements": "È ora delle misure",
  "Last time: {date}": "L'ultima volta: {date}",
  // end of TASK-674 A
  // TASK-694 A2: the new «Add food» page (texts approved 2026-12-25)
  "Added@@food": "Aggiunto",
  "My foods": "I miei cibi",
  "1 food": "1 cibo",
  "{count} foods": "{count} cibi",
  "Foods you add to your diary show up here.":
    "Qui trovi i cibi che aggiungi al diario.",
  "No foods of yours yet. Add the first one.":
    "Ancora nessun cibo tuo. Aggiungi il primo.",
  "Remove {name}@@food": "Togli {name}",
  // end of TASK-694 A2
  // TASK-674 B: weight and height in «Add measurements» (texts approved 2026-12-23)
  "Saved as today's weigh-in.": "Si salva come pesata di oggi.",
  "Your height in Settings changes too.":
    "Cambia anche la tua altezza in Impostazioni.",
  // end of TASK-674 B
  // TASK-674 C: the «Monthly table» and its summary (texts approved 2026-12-23)
  "Monthly table": "Tabella mensile",
  "The table starts with your first measurements.":
    "La tabella parte con le tue prime misure.",
  "{name}, {month}: {value}, {change} from the month before":
    "{name}, {month}: {value}, {change} dal mese prima",
  "{count} months": "{count} mesi",
  "From {from} to {to}": "Da {from} a {to}",
  "Per month": "Al mese",
  "The summary starts with your second month.": "Il riepilogo parte dal secondo mese.",
  // end of TASK-674 C
  // src/pilates/texts.ts (TASK-676 C1, approved 2026-12-23)
  Pilates: "Pilates",
  Mat: "Tappetino",
  Ring: "Anello",
  "Small ball": "Palla piccola",
  Band: "Elastico",
  Reformer: "Reformer",
  "You need": "Ti serve",
  "How many": "Quante",
  "{count} slow reps": "{count} ripetizioni lente",
  "Start when ready": "Inizia quando vuoi",
  "Skip this exercise": "Salta questo esercizio",
  Previous: "Precedente",
  "Session done": "Sessione finita",
  "Reps follow the figure. Pause if you need more time.":
    "Le ripetizioni seguono la figura. Metti in pausa se ti serve più tempo.",
  "First steps": "Primi passi",
  Core: "Core",
  "Strong core": "Core intenso",
  "Legs and glutes": "Gambe e glutei",
  "Reformer basics": "Reformer, le basi",
  "Full reformer": "Reformer completo",
  "On your back": "Sulla schiena",
  "On your side": "Sul fianco",
  "On your front": "A pancia in giù",
  Sitting: "Da seduti",
  Kneeling: "In ginocchio",
  "In a plank": "In plank",
  Hundred: "Cento",
  "Roll-up": "Arrotolamento",
  "Single leg circles": "Cerchi con una gamba",
  "Rolling like a ball": "Rotolare come una palla",
  "Single leg stretch": "Allungamento di una gamba",
  "Double leg stretch": "Allungamento di due gambe",
  "Spine stretch forward": "Allungamento della schiena in avanti",
  "Shoulder bridge": "Ponte sulle spalle",
  "Side kick": "Calcio laterale",
  Swimmer: "Nuotatore",
  Teaser: "Teaser",
  "Bridge with ring": "Ponte con anello",
  "Hundred with ring": "Cento con anello",
  "Side-lying ring press": "Pressa dell'anello sul fianco",
  "Supported curl": "Mezzo sollevamento sulla palla",
  "Bridge with ball": "Ponte con palla",
  "Leg lowers on the ball": "Discesa delle gambe sulla palla",
  "Roll-down with band": "Discesa con elastico",
  "Seated row": "Rematore da seduti",
  "Leg press with band": "Pressa gambe con elastico",
  Footwork: "Lavoro dei piedi",
  "Leg circles in straps": "Cerchi delle gambe nelle cinghie",
  "Knee stretch": "Spinta in ginocchio",
  "Long stretch": "Plank sul carrello",
  "Running in place": "Corsa sul posto",
  "Pump your arms, five small beats": "Muovi le braccia, cinque piccoli colpi",
  "Five more beats, belly in": "Altri cinque colpi, pancia in dentro",
  "Reach long through your arms": "Allunga bene le braccia",
  "Roll slowly, one vertebra at a time": "Arrotola piano, una vertebra alla volta",
  "Start the circle across your body": "Inizia il cerchio verso l'altra gamba",
  "Close the circle, hips still": "Chiudi il cerchio, bacino fermo",
  "Roll back to your shoulders": "Rotola indietro fino alle spalle",
  "Roll up and balance": "Torna su e resta in equilibrio",
  "Switch legs": "Cambia gamba",
  "Switch again, shoulders lifted": "Cambia ancora, spalle sollevate",
  "Reach arms and legs away": "Allunga braccia e gambe",
  "Circle your arms, hug your knees":
    "Apri le braccia in cerchio, abbraccia le ginocchia",
  "Sit tall": "Siediti con la schiena lunga",
  "Round forward, one vertebra at a time":
    "Curva la schiena in avanti, una vertebra alla volta",
  "Stay where you are": "Resta dove sei",
  "Lift, then lower, one vertebra at a time":
    "Sali, poi scendi, una vertebra alla volta",
  "Swing the leg forward": "Porta la gamba in avanti",
  "Swing it back, trunk still": "Portala indietro, busto fermo",
  "Small kicks, arms and legs": "Piccoli colpi, braccia e gambe",
  "Keep kicking, eyes on the mat": "Continua, sguardo sul tappetino",
  "Roll up into a V, then down slowly": "Sali fino a formare una V, poi scendi piano",
  "Breathe wide into your ribs": "Allarga le costole con il respiro",
  "Press the mat away, hips high": "Spingi il tappetino, bacino alto",
  "Hips high, let the ring open": "Bacino alto, lascia aprire l'anello",
  "Squeeze the ring with your knees": "Stringi l'anello con le ginocchia",
  "Five more beats, squeeze the ring": "Altri cinque colpi, stringi l'anello",
  "Release the ring slowly": "Lascia andare l'anello piano",
  "Press down with the top leg": "Spingi giù con la gamba di sopra",
  "Lean back over the ball": "Appoggiati indietro sulla palla",
  "Curl up, ribs down": "Sali, costole basse",
  "Hips high, let the ball open": "Bacino alto, lascia respirare la palla",
  "Squeeze the ball with your knees": "Stringi la palla con le ginocchia",
  "Lower your legs, back still": "Abbassa le gambe, schiena ferma",
  "Bring your legs back up": "Riporta su le gambe",
  "Sit tall, keep the band firm": "Schiena lunga, elastico teso",
  "Roll down, then up, with the band's help":
    "Scendi, poi risali, aiutandoti con l'elastico",
  "Let your arms go forward": "Lascia andare le braccia in avanti",
  "Pull your elbows back": "Tira indietro i gomiti",
  "Bend your knees": "Piega le ginocchia",
  "Press your feet away": "Spingi lontano i piedi",
  "Come back with control": "Torna indietro con controllo",
  "Push the carriage away": "Spingi via il carrello",
  "Open your legs, start the circle": "Apri le gambe, inizia il cerchio",
  "Push the carriage back with your legs": "Spingi indietro il carrello con le gambe",
  "Pull it in, belly working": "Riportalo sotto con la pancia",
  "Push your knees back": "Spingi indietro le ginocchia",
  "Pull your knees in, back still": "Riporta sotto le ginocchia, schiena ferma",
  "Let the carriage slide back": "Lascia scorrere indietro il carrello",
  "Come forward, body in one line": "Torna avanti, corpo in linea",
  "Press one heel down": "Abbassa un tallone",
  "Switch heels, hips still": "Cambia tallone, bacino fermo",
  // end of TASK-676 C1
  // src/pilates/PilatesSessions.tsx (TASK-676 D2, approved 2026-12-25)
  Sessions: "Sessioni",
  // end of TASK-676 D2
  // TASK-652 A: the weight «Trend» (approved 2026-12-22)
  "Trend {weight}": "Tendenza {weight}",
  "The trend smooths out day-to-day changes in water and food.":
    "La tendenza attenua i saliscendi di ogni giorno dovuti ad acqua e cibo.",
  // end of TASK-652 A
  // TASK-592 E2: the cheers for who is active (push texts approved 2026-12-08, the rest 2026-12-20)
  "{name} cheers you on: {cheer}": "{name} fa il tifo per te: {cheer}",
  "{name} and 1 other cheer you on": "{name} e un'altra persona fanno il tifo per te",
  "{name} and {n} others cheer you on": "{name} e altri {n} fanno il tifo per te",
  "Mute cheers": "Silenzia il tifo",
  "Unmute cheers": "Riattiva il tifo",
  "1 person cheered you on": "Una persona ha fatto il tifo per te",
  "{count} people cheered you on": "{count} persone hanno fatto il tifo per te",
  "Say thanks": "Ringrazia",
  "Thanks sent": "Ringraziamento inviato",
  "No alerts while you are active. At the end you see how many cheered you on.":
    "Niente avvisi mentre fai sport. A fine attività vedi quanti hanno fatto il tifo per te.",
  // end of TASK-592 E2
  // TASK-592 E3: the «started» bell on a followed profile (approved 2026-12-20)
  "Notify me when they go live": "Avvisami quando parte",
  // end of TASK-592 E3
  // TASK-647
  "On training days": "Nei giorni di allenamento",
  "Optional. Your own number for days with a workout or another activity; walks don't count. MuW never suggests one.":
    "Facoltativo. Il tuo numero per i giorni con un allenamento o un'altra attività; le camminate non contano. MuW non ne propone mai uno.",
  "Training day": "Giorno di allenamento",
  "Mark as training day": "Segna come giorno di allenamento",
  "Mark as rest day": "Segna come giorno di riposo",
  // end of TASK-647
  // TASK-640: «For reps» in the history of an exercise, src/gym/RepTableCard.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "For reps": "Per ripetizioni",
  "Estimated from your sets. Not a test.": "Stimato dalle tue serie. Non è un test.",
  // end of TASK-640
  // TASK-669 A1: the formats of the gym share card (texts approved 2026-12-22)
  "Post@@format": "Post",
  Story: "Storia",
  // end of TASK-669 A1
  // TASK-699 A2: the ready looks of «Share» (texts approved 2026-12-25)
  "Night map": "Mappa di notte",
  Print: "Stampa",
  // end of TASK-699 A2
  // TASK-629: «Quick add», calories without a food in the diary (texts approved 2026-12-21)
  "Quick add": "Aggiunta rapida",
  "Just the calories, no food or grams": "Solo le calorie, senza cibo né grammi",
  "Name (optional)": "Nome (facoltativo)",
  "Calories (kcal)": "Calorie (kcal)",
  "Protein (g)": "Proteine (g)",
  "Carbs (g)": "Carboidrati (g)",
  "Fat (g)": "Grassi (g)",
  "Optional. They count in protein, carbs and fat only if you write all three.":
    "Facoltativi. Contano in proteine, carboidrati e grassi solo se li scrivi tutti e tre.",
  "Add {name}, {kcal}": "Aggiungi {name}, {kcal}",
  // end of TASK-629
  // TASK-639 B: «My takeoffs», the row over the map of takeoffs,
  // src/takeoffs/MyTakeoffsRow.tsx (text approved 2026-12-22)
  "My takeoffs": "I miei decolli",
  // end of TASK-639 B
  // TASK-639 A: «My takeoffs», the star on a takeoff's card,
  // src/takeoffs/MyTakeoffStar.tsx, TakeoffSheet.tsx (texts approved 2026-12-22)
  "Add to my takeoffs": "Aggiungi ai miei decolli",
  "Remove from my takeoffs": "Togli dai miei decolli",
  "You can keep up to 10 takeoffs.": "Puoi tenere al massimo 10 decolli.",
  "This takeoff is no longer on OpenStreetMap.":
    "Questo decollo non è più su OpenStreetMap.",
  // end of TASK-639 A
  // src/match/lineup/ (TASK-579 part A1), approved by the user on 2026-12-23: «Sì, approvo»
  Lineup: "Formazione",
  Formation: "Modulo",
  Squad: "Rosa",
  "On the pitch": "In campo",
  Bench: "Panchina",
  Nickname: "Soprannome",
  "No. {number}": "N. {number}",
  "Bring on": "Entra",
  "Reset positions": "Rimetti in ordine",
  "Drag a player, or tap one and then tap a spot.":
    "Trascina un giocatore, o toccalo e poi tocca dove metterlo.",
  "First tap who goes off.": "Prima tocca chi esce.",
  "Your lineup stays on this phone.": "La formazione resta su questo telefono.",
  "Swap with {name}": "Scambia con {name}",
  "{a} and {b} swapped": "Scambiati {a} e {b}",
  "{a} on, {b} off": "Entra {a}, esce {b}",
  // end of TASK-579 A1
  // src/routesOnly (TASK-726)
  "The Feed shows runs and drawings only. Other activities stay in My activities.":
    "Il Feed mostra solo corse e disegni. Le altre attività restano in Le mie attività.",
  "This file is not GPX, TCX or FIT.": "Questo file non è GPX, TCX o FIT.",
  "GPX, TCX or FIT from Strava, Garmin, Komoot…":
    "GPX, TCX o FIT da Strava, Garmin, Komoot…",
  "Other posts": "Altri post",
  "Only the phone that published this post can delete it.":
    "Solo il telefono che ha pubblicato questo post può eliminarlo.",
  "No walk, run, ride or paddle from other apps in Apple Health.":
    "Nessuna camminata, corsa, uscita in bici o in canoa di altre app in Apple Salute.",
  "MuW can save your activities there and, when you ask it to, read your workouts and heart rate.":
    "MuW può salvarci le tue attività e, quando glielo chiedi, leggere allenamenti e battito.",
  "Add your shoes, your bike and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Aggiungi le tue scarpe, la bici e tutto quello che usi. Ogni attività in cui li porti aggiunge ai loro chilometri e alle loro ore.",
  "Draw a heart or a word as a real route near you.":
    "Disegna un cuore o una parola sulle strade vicine.",
  "Posts the Feed no longer shows here. People with an older MuW can still see them: open one to delete it or make it private.":
    "Post che il Feed qui non mostra più. Chi ha una versione vecchia di MuW li vede ancora: aprine uno per eliminarlo o renderlo privato.",
};
