import type { Table } from "./translate";

/**
 * The app's texts in French, by their English text (ADR-0172), in the
 * order of the files that show them. To confirm with someone who speaks it
 * (docs/UI.md).
 */
export const FR: Table = {
  // src/about/AboutPage.tsx
  "Draft — not final yet.": "Brouillon — pas encore définitif.",
  "Last updated: {date}": "Dernière mise à jour : {date}",

  // src/account/fields.ts
  "You must be at least 16 to sign up.":
    "Tu dois avoir au moins 16 ans pour t'inscrire.",
  "Enter the email of your account.": "Saisis l'e-mail de ton compte.",
  "Enter your password.": "Saisis ton mot de passe.",
  "A username is 3 to 20 letters, digits, _ or . (no spaces).":
    "Un nom d'utilisateur compte de 3 à 20 lettres, chiffres, _ ou . (sans espaces).",
  "Enter an email address, like name@example.com.":
    "Saisis une adresse e-mail, comme nom@example.com.",
  "A password is at least {min} characters.":
    "Un mot de passe compte au moins {min} caractères.",
  "A password is at most {max} characters.":
    "Un mot de passe compte au plus {max} caractères.",

  // src/account/messages.ts (TASK-256: words for whoever uses the phone)
  "The app cannot reach the service. Update the app.":
    "L'app ne parvient pas à joindre le service. Mets l'app à jour.",
  "Your session has ended. Log in again.": "Ta session a expiré. Reconnecte-toi.",
  "Something went wrong on our side. Try again in a moment.":
    "Quelque chose n'a pas marché de notre côté. Réessaie dans un instant.",
  "No connection. Check the network and try again.":
    "Pas de connexion. Vérifie le réseau et réessaie.",
  "This email already has an account. Log in instead.":
    "Cet e-mail a déjà un compte. Connecte-toi plutôt.",
  "This username is taken. Try another one.":
    "Ce nom d'utilisateur est déjà pris. Essaie-en un autre.",
  "Wrong email or password.": "E-mail ou mot de passe incorrect.",
  "Accounts are not available right now. Try again later.":
    "Les comptes ne sont pas disponibles pour le moment. Réessaie plus tard.",
  "This version of the app is no longer allowed in. Update the app.":
    "Cette version de l'app n'est plus acceptée. Mets l'app à jour.",
  "Too many tries. Wait a minute and try again.":
    "Trop de tentatives. Attends une minute et réessaie.",
  "Too many tries. Wait {minutes} minutes and try again.":
    "Trop de tentatives. Attends {minutes} minutes et réessaie.",

  // src/activities/ActivitiesList.tsx
  "{count} run is on this phone, waiting for a connection.":
    "{count} course est sur ce téléphone, en attente de connexion.",
  "{count} runs are on this phone, waiting for a connection.":
    "{count} courses sont sur ce téléphone, en attente de connexion.",
  "Loading…": "Chargement…",
  "Show more": "Afficher plus",
  "Loading your activities…": "Chargement de tes activités…",
  "Your activities could not load.": "Impossible de charger tes activités.",
  "Try again": "Réessayer",
  "No activities yet. Save a run when you finish it, and it is kept here.":
    "Pas encore d'activités. Enregistre une course quand tu la termines, et tu la retrouveras ici.",
  "No activities yet": "Pas encore d'activités",
  "When you finish an activity and save it, you find it here.":
    "Quand tu termines une activité et l'enregistres, tu la retrouves ici.",
  "{when}, {where}, {facts}, public, open on the map":
    "{when}, {where}, {facts}, publique, ouvrir sur la carte",
  "{when}, {where}, {facts}, open on the map":
    "{when}, {where}, {facts}, ouvrir sur la carte",
  "Opening…": "Ouverture…",
  Public: "Publique",
  "Delete this run? It cannot be undone.":
    "Supprimer cette course ? C'est irréversible.",
  // «Keep it» answers two questions (a run, Strava): a word that fits both.
  "Keep it": "Annuler",
  "Delete run": "Supprimer la course",
  Delete: "Supprimer",
  // A run the API will not take (TASK-257).
  "The server could not take this run: {message}":
    "Le serveur n'a pas pu accepter cette course : {message}",
  "Discard this run? It will not be saved.":
    "Ignorer cette course ? Elle ne sera pas enregistrée.",
  "Discard run": "Ignorer la course",
  "Send the run of {when} again": "Renvoyer la course du {when}",
  "Discard the run of {when}": "Ignorer la course du {when}",
  Discard: "Ignorer",

  // src/activities/ActivityCard.tsx
  "Yellow: the route. White: what you ran.":
    "Jaune : le parcours. Blanc : ce que tu as couru.",
  "White: what you ran.": "Blanc : ce que tu as couru.",
  "Back to the list": "Retour à la liste",
  "Edit post": "Modifier la publication",

  // src/activities/ActivityPost.tsx (TASK-546)
  "Post to Feed": "Publier dans le Feed",

  // src/share/SharePost.tsx («Post to Feed» in the editor, TASK-546 part B)
  "Added to your post.": "Ajoutée à ta publication.",
  "Your post has {count} photos already. Remove one first.":
    "Ta publication a déjà {count} photos. Enlèves-en une d'abord.",
  "Could not add it to your post. Try again.":
    "Impossible de l'ajouter à ta publication. Réessaie.",

  // src/activities/activitiesDoor.ts
  "Sign up or log in to keep your runs and share them as drawings.":
    "Inscris-toi ou connecte-toi pour garder tes courses et les partager comme dessins.",
  "This run is no longer in your activities.":
    "Cette course n'est plus dans tes activités.",

  // src/activities/activityText.ts
  Sun: "Dim",
  Mon: "Lun",
  Tue: "Mar",
  Wed: "Mer",
  Thu: "Jeu",
  Fri: "Ven",
  Sat: "Sam",
  Jan: "janv.",
  Feb: "févr.",
  Mar: "mars",
  Apr: "avr.",
  May: "mai",
  Jun: "juin",
  Jul: "juil.",
  Aug: "août",
  Sep: "sept.",
  Oct: "oct.",
  Nov: "nov.",
  Dec: "déc.",
  "{weekday} {day} {month} {year}": "{weekday} {day} {month} {year}",
  Run: "Course",

  // src/activities/RunEnd.tsx
  "The phone holds {count} runs not sent yet. Discard one in My activities first.":
    "Le téléphone contient déjà {count} courses non envoyées. Ignores-en d'abord une dans Mes activités.",
  "The phone holds {count} runs not sent yet. They go when there is a connection; then save this one.":
    "Le téléphone contient déjà {count} courses non envoyées. Elles partent dès qu'il y a une connexion ; enregistre ensuite celle-ci.",

  // src/api/comments.ts
  "A comment needs some words.": "Un commentaire a besoin de quelques mots.",
  "A comment is at most {max} characters.":
    "Un commentaire fait au plus {max} caractères.",
  "Too many comments in a minute. Wait a moment and try again.":
    "Trop de commentaires en une minute. Attends un instant et réessaie.",
  "The comments of this drawing are not available.":
    "Les commentaires de ce dessin ne sont pas disponibles.",

  // src/api/reactions.ts
  "At least 2 characters": "Au moins 2 caractères",
  "Your reaction wasn't saved. Check the connection.":
    "Ta réaction n'a pas été enregistrée. Vérifie la connexion.",

  // src/api/strava.ts
  "No connection. Try again when you are online.":
    "Pas de connexion. Réessaie quand tu es en ligne.",
  "Strava is taking no more runs for now. Try again later.":
    "Strava n'accepte plus de courses pour le moment. Réessaie plus tard.",
  "Strava could not read this run.": "Strava n'a pas pu lire cette course.",
  "Strava is not connected. Connect it and try again.":
    "Strava n'est pas connecté. Connecte-le et réessaie.",
  "Strava is not available on this API.": "Strava n'est pas disponible sur cette API.",
  "Strava did not answer. Try again in a while.":
    "Strava n'a pas répondu. Réessaie dans un moment.",

  // src/engine/OfflineMapsSetting.tsx
  "Offline maps: {size}": "Cartes hors ligne : {size}",
  "Maps download on Wi-Fi and mobile data.":
    "Les cartes se téléchargent en Wi-Fi et avec les données mobiles.",
  "Add a place": "Ajouter un lieu",
  "Preparing the map…": "Préparation de la carte…",
  "Trying again later": "Nouvel essai plus tard",
  "Up to {count} places.": "Jusqu'à {count} lieux.",
  "Places you add stay on the phone, so shapes there are drawn faster, even without signal.":
    "Les lieux ajoutés restent sur le téléphone : les formes y sont dessinées plus vite, même sans réseau.",
  // TASK-565 part F2: offline maps need an account for a new map
  "Sign in to get this map": "Connecte-toi pour obtenir cette carte",
  "To ask for a new map, sign in. Maps already ready download anyway.":
    "Pour demander une nouvelle carte, connecte-toi. Les cartes déjà prêtes se téléchargent quand même.",

  // src/engine/ZoneNotice.tsx
  "Downloading the maps of your area ({size}) so routes work without signal.":
    "Téléchargement des cartes de ta zone ({size}) pour que les parcours marchent sans réseau.",

  // src/engine/sizeText.ts
  "{size} MB": "{size} Mo",
  "{size} GB": "{size} Go",

  // src/favorites/FavoriteHeart.tsx
  "Remove from favorites": "Retirer des favoris",
  "Add to favorites": "Ajouter aux favoris",

  // src/favorites/FavoritesList.tsx
  "Kept {day} {month} {year}": "Enregistré le {day} {month} {year}",
  "{title}, open on the map": "{title}, ouvrir sur la carte",
  "Remove {title} from favorites": "Retirer {title} des favoris",
  "Loading your favorites…": "Chargement de tes favoris…",
  "Your favorites could not load.": "Impossible de charger tes favoris.",
  "No favorites yet": "Pas encore de favoris",
  "Tap {heart} on a route on the map to keep it here.":
    "Touche {heart} sur un parcours de la carte pour le garder ici.",

  // src/favorites/favoriteRoute.ts
  Route: "Parcours",

  // src/favorites/favoritesDoor.ts
  "Sign up or log in to keep your favorite routes.":
    "Inscris-toi ou connecte-toi pour garder tes parcours favoris.",

  // src/feed/FeedAd.tsx
  Sponsored: "Sponsorisé",

  // src/feed/FeedPost.tsx
  "OpenFreeMap © OpenMapTiles\nData from OpenStreetMap":
    "OpenFreeMap © OpenMapTiles\nDonnées d'OpenStreetMap",
  "{user} in {city}: {title}. {facts}.": "{user} à {city} : {title}. {facts}.",
  "Opens the route on the map": "Ouvre le parcours sur la carte",

  // src/health/HealthRunEnd.tsx (TASK-321: Apple Health and Health Connect)
  "Save to Apple Health": "Enregistrer dans Apple Santé",
  "Save to Health Connect": "Enregistrer dans Health Connect",
  "Your activities also go to the Fitness app, with the route.":
    "Tes activités vont aussi dans l'app Forme, avec le parcours.",
  "Your activities also go to Health Connect, with the route.":
    "Tes activités vont aussi dans Health Connect, avec le parcours.",
  "Also to Apple Health, with Save.":
    "Avec Enregistrer, l'activité va aussi dans Apple Santé.",
  "Also to Health Connect, with Save.":
    "Avec Enregistrer, l'activité va aussi dans Health Connect.",
  "MuW can't write to Apple Health. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW ne peut pas écrire dans Apple Santé. Autorise-le dans l'app Santé : ton profil › Apps › MuW.",
  "MuW can't write to Health Connect. Allow it in Health Connect › App permissions › MuW.":
    "MuW ne peut pas écrire dans Health Connect. Autorise-le dans Health Connect › Autorisations des applis › MuW.",

  // src/i18n/shapeNames.ts
  Circle: "Cercle",
  Heart: "Cœur",
  Star: "Étoile",
  Horse: "Cheval",
  Moon: "Lune",
  Cat: "Chat",
  Fish: "Poisson",
  Butterfly: "Papillon",
  Snail: "Escargot",
  "Dog head": "Tête de chien",
  "Rabbit head": "Tête de lapin",
  Pumpkin: "Citrouille",
  "Christmas tree": "Sapin de Noël",
  Smiley: "Smiley",
  Ghost: "Fantôme",
  Donut: "Donut",
  "The sun": "Soleil",
  Airplane: "Avion",
  Anchor: "Ancre",
  "Bear head": "Tête d'ours",
  Bicycle: "Vélo",
  Cherries: "Cerises",
  "Espresso cup": "Tasse d'espresso",
  "Four-leaf clover": "Trèfle à quatre feuilles",
  "Leaning Tower": "Tour penchée",
  "Music note": "Note de musique",
  Pear: "Poire",
  Sailboat: "Voilier",
  Swan: "Cygne",
  Windmill: "Moulin à vent",
  "Wine glass": "Verre à vin",
  // TASK-516 (ADR-0411)
  Football: "Ballon",
  Bell: "Cloche",
  "Candy cane": "Sucre d'orge",
  Colosseum: "Colisée",
  Croissant: "Croissant",
  Dolphin: "Dauphin",
  Dome: "Dôme",
  "Easter egg": "Œuf de Pâques",
  Flower: "Fleur",
  "Fox head": "Tête de renard",
  Gift: "Cadeau",
  Infinity: "Infini",
  "Light bulb": "Ampoule",
  Medal: "Médaille",
  Mountain: "Montagne",
  Owl: "Hibou",
  Padlock: "Cadenas",
  "Peace sign": "Symbole de la paix",
  Penguin: "Manchot",
  "Pizza slice": "Part de pizza",
  "Tennis racket": "Raquette",
  Reindeer: "Renne",
  "Santa hat": "Bonnet de Père Noël",
  Scooter: "Scooter",
  Snowflake: "Flocon de neige",
  Snowman: "Bonhomme de neige",
  "Christmas stocking": "Chaussette de Noël",
  Strawberry: "Fraise",
  "Triumphal arch": "Arc de triomphe",
  Turtle: "Tortue",
  Umbrella: "Parapluie",

  // src/explore/NearbyTowns.tsx
  "NEARBY TOWNS": "VILLES PROCHES",
  "{town}, {km} km away": "{town}, à {km} km",
  "{mi} mi away": "à {mi} mi",
  "{town}, {mi} mi away": "{town}, à {mi} mi",

  // src/explore/CityWords.tsx
  WORDS: "MOTS",

  // src/intro/AppBoundary.tsx
  "Something went wrong.": "Quelque chose n'a pas marché.",

  // src/map/MapView.tsx
  "The map could not be loaded. Check the network.":
    "La carte n'a pas pu être chargée. Vérifie le réseau.",
  Retry: "Réessayer",

  // src/map/NorthArrow.tsx
  "North arrow": "Flèche du nord",
  "Turns the map north up": "Met le nord en haut",
  "Turns the map like the drawing": "Tourne la carte comme le dessin",
  "Turns the map where you face": "Tourne la carte vers où tu regardes",

  // src/map/MapKindButton.tsx
  "Map type": "Type de carte",
  Standard: "Standard",
  Satellite: "Satellite",
  "3D": "3D",

  // src/paddle/PaddleExplore.tsx
  Next: "À suivre",
  "Drawing…": "Dessin en cours…",
  "Your start": "Ton départ",
  "On the water": "Sur l'eau",
  "Shapes to paddle, within 1 km of the shore":
    "Des formes à pagayer, à moins de 1 km du rivage",
  // The swim's (TASK-323 C4).
  "Shapes to swim, within 150 m of the shore":
    "Des formes à nager, à moins de 150 m du rivage",
  "LAKES AND SEA": "LACS ET MER",
  "Near me": "Près de moi",
  "Choose a lake or a beach: eight shapes on its water, from the shore.":
    "Choisis un lac ou une plage : huit formes sur son eau, depuis le rivage.",
  "Choose a start in Draw first: the shapes start from the shore nearest to it.":
    "Choisis d'abord un départ dans Draw : les formes partent du rivage le plus proche.",
  "Near your start": "Près de ton départ",
  "{km} km away": "à {km} km",
  "Type a lake or a beach": "Écris un lac ou une plage",
  "No lake or beach matches “{typed}”.":
    "Aucun lac ou plage ne correspond à « {typed} ».",
  "{shape}, {km} km, on the water": "{shape}, {km} km, sur l'eau",
  "{shape}, {mi} mi, on the water": "{shape}, {mi} mi, sur l'eau",
  "Not drawn": "Non dessiné",

  // src/paddle/placeSpots.ts
  "Lake, beach, city or street": "Lac, plage, ville ou rue",

  // src/paddle/PaddleNotice.tsx
  "Before you paddle": "Avant de pagayer",
  "Wear a life jacket.": "Porte un gilet de sauvetage.",
  "Check the weather and the wind before you go out.":
    "Vérifie la météo et le vent avant de partir.",
  "Follow the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Respecte les règles locales : zones de baignade, chenaux, ports. MuW ne les connaît pas.",
  "The route stays within 1 km of the shore. That does not make it safe or allowed.":
    "Le parcours reste à moins de 1 km du rivage. Cela ne le rend ni sûr ni autorisé.",
  "I understand": "J'ai compris",
  "Not now": "Pas maintenant",

  // src/swim/SwimNotice.tsx, src/swim/SwimRouteNote.tsx (TASK-323 C: the swim's
  // notice and the line under every swim, approved by the user in English)
  "Before you swim": "Avant de nager",
  "Never swim alone. Tow a bright swim buoy and wear a bright cap.":
    "Ne nage jamais seul. Tire une bouée de natation bien visible et porte un bonnet de couleur vive.",
  "Check the water, the weather, the flags and the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Vérifie l'eau, la météo, les drapeaux et les règles locales : zones de baignade, chenaux, ports. MuW ne les connaît pas.",
  "The route stays between 20 and 150 m from the shore. That does not make it safe or allowed.":
    "Le parcours reste entre 20 et 150 m du rivage. Cela ne le rend ni sûr ni autorisé.",
  "If you feel tired or cold, head for the shore at once.":
    "Si tu te sens fatigué ou si tu as froid, regagne tout de suite le rivage.",
  "Within 150 m of the shore. Never swim alone.":
    "À moins de 150 m du rivage. Ne nage jamais seul.",

  // src/swim/SwimTurns.tsx, src/swim/turns.ts (TASK-323 C: the turns of a
  // swim before «Start», the place's name as OpenStreetMap writes it)
  TURNS: "VIRAGES",
  "Turn left": "Tourne à gauche",
  "Turn right": "Tourne à droite",
  "Turn left · {place}": "Tourne à gauche · {place}",
  "Turn right · {place}": "Tourne à droite · {place}",
  "{distance} from the start": "À {distance} du départ",
  "The same turns every lap, {laps} laps, then back to the shore.":
    "Les mêmes virages à chaque tour, {laps} tours, puis retour au rivage.",

  // src/swim/SwimResult.tsx, src/route/RoutePanel.tsx, src/settings/sport.ts
  // (TASK-323 C2: the laps of a swim, its size, the way out with the track)
  "Swim without a route": "Nager sans parcours",
  "{count} lap of {distance}": "{count} tour de {distance}",
  "{count} laps of {distance}": "{count} tours de {distance}",
  "Bigger shape": "Forme plus grande",
  "Smaller shape": "Forme plus petite",
  "{drawn} km of drawing + {between} km swimming between the parts":
    "{drawn} km de dessin + {between} km à la nage entre les parties",
  "{drawn} mi of drawing + {between} mi swimming between the parts":
    "{drawn} mi de dessin + {between} mi à la nage entre les parties",

  // src/paddle/MoveShape.tsx, src/route/RoutePanel.tsx
  "Move the shape": "Déplacer la forme",
  "Drag the shape where you want it, then let go.":
    "Fais glisser la forme où tu veux, puis relâche.",
  "It stays on the water, off the shore, where it fits.":
    "Elle reste sur l'eau, à distance de la rive, là où elle tient.",
  "The shape does not fit there: this is the nearest place.":
    "La forme ne tient pas là : voici l'endroit le plus proche.",

  // src/paddle/waterPlaces.ts
  "from Riva del Garda": "depuis Riva del Garda",
  "from Como": "depuis Côme",
  "from the beach": "depuis la plage",

  // src/places/PlaceSearch.tsx
  "City or street": "Ville ou rue",
  Search: "Rechercher",
  "Searching…": "Recherche…",
  "No place found. Try adding the city.":
    "Aucun lieu trouvé. Essaie d'ajouter la ville.",
  "The search failed. Check the connection and try again.":
    "La recherche a échoué. Vérifie la connexion et réessaie.",
  "© OpenStreetMap contributors": "© contributeurs d'OpenStreetMap",

  // src/profile/EditProfile.tsx
  USERNAME: "NOM D'UTILISATEUR",
  "3 to 20 letters, digits, _ or .": "De 3 à 20 lettres, chiffres, _ ou .",
  BIO: "BIO",
  "A few words about you": "Quelques mots sur toi",
  "{length} of {max} characters": "{length} sur {max} caractères",
  "Saving…": "Enregistrement…",
  Save: "Enregistrer",
  Saved: "Enregistré",

  // src/profile/PhotoChoices.tsx
  "Removing…": "Suppression…",
  "Choose a picture": "Choisir une photo",
  "Take a photo": "Prendre une photo",
  "Remove picture": "Retirer la photo",

  // src/profile/PhotoRow.tsx
  "Profile picture": "Photo de profil",

  // src/profile/ProfileHome.tsx
  "Edit profile": "Modifier le profil",
  Favorites: "Favoris",
  "My activities": "Mes activités",
  Settings: "Réglages",

  // src/settings/EmailSetting.tsx, PhoneSetting.tsx, contactFields.ts (TASK-183)
  "NEW EMAIL": "NOUVEL E-MAIL",
  "PHONE NUMBER": "NUMÉRO DE TÉLÉPHONE",
  Add: "Ajouter",
  "Remove number": "Retirer le numéro",
  "Only you see your number. Friends who already have it will be able to find you on MuW.":
    "Toi seul vois ton numéro. Les amis qui l'ont déjà pourront te trouver sur MuW.",
  "Changing the email is not available on this API yet.":
    "Sur cette API, on ne peut pas encore changer l'e-mail.",
  "The phone number is not available on this API yet.":
    "Sur cette API, il n'y a pas encore de numéro de téléphone.",
  "This is already the email of your account.": "C'est déjà l'e-mail de ton compte.",
  "Write the number with its country code, like +39 333 123 4567.":
    "Écris le numéro avec l'indicatif du pays, comme +39 333 123 4567.",
  "Wrong password.": "Mot de passe incorrect.",
  "Another account has this email.": "Un autre compte a cet e-mail.",

  // src/screens/SignInScreen.tsx, ForgotPassword.tsx, src/settings/EmailConfirmation.tsx,
  // src/account/accountEmail.ts (TASK-300: the emails of the account)
  "Forgot password?": "Mot de passe oublié ?",
  "Write the email of your account: we send it a link to choose a new password.":
    "Écris l'e-mail de ton compte : nous y envoyons un lien pour choisir un nouveau mot de passe.",
  "Send the link": "Envoyer le lien",
  "If an account has this email, a link is on its way. It works for 1 hour; look in spam too.":
    "Si un compte a cet e-mail, un lien est en route. Il est valable 1 heure ; regarde aussi dans les spams.",
  "Back to Log in": "Retour à Se connecter",
  "Too many emails asked: wait a few minutes and try again.":
    "Trop d'e-mails demandés : attends quelques minutes et réessaie.",
  "Email not confirmed": "E-mail non confirmé",
  "Send the link again": "Renvoyer le lien",
  "Send again": "Renvoyer",
  "Cancel change": "Annuler le changement",
  "Link sent to {email}. Look in spam too.":
    "Lien envoyé à {email}. Regarde aussi dans les spams.",
  "We sent a link to {email}. Your email changes when you open it.":
    "Nous avons envoyé un lien à {email}. Ton e-mail change quand tu l'ouvres.",
  "Waiting for {email}: open the link we sent there.":
    "En attente de {email} : ouvre le lien que nous y avons envoyé.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts
  "Notifications are not available on this API yet.":
    "Sur cette API, il n'y a pas encore de notifications.",

  // src/profile/SettingsPage.tsx
  "Change email": "Changer d'e-mail",
  "Phone number": "Numéro de téléphone",
  Units: "Unités",
  NOTIFICATIONS: "NOTIFICATIONS",
  "Email notifications": "Notifications par e-mail",
  "Push notifications": "Notifications push",
  ABOUT: "À PROPOS",
  Help: "Aide",
  Terms: "Conditions",
  Privacy: "Confidentialité",
  ACCOUNT: "COMPTE",
  PREFERENCES: "PRÉFÉRENCES",
  "Log out": "Se déconnecter",
  "Delete your account? Everything that is yours goes with it, at once. It cannot be undone.":
    "Supprimer ton compte ? Tout ce qui est à toi part avec lui, immédiatement. C'est irréversible.",
  "Deleting…": "Suppression…",
  "Delete my account": "Supprimer mon compte",
  "Keep my account": "Garder mon compte",
  "Delete account": "Supprimer le compte",

  // src/settings/DataCopySetting.tsx (TASK-574 part C)
  "Download my data": "Télécharger mes données",
  "A copy of everything you have on MuW: activities, photos, messages. We prepare it and let you know when it's ready.":
    "Une copie de tout ce que tu as sur MuW : activités, photos, messages. Nous la préparons et te prévenons quand elle est prête.",
  "Prepare the copy": "Préparer la copie",
  "We're preparing your copy. We'll send you a notification when it's ready.":
    "Nous préparons ta copie. Nous t'enverrons une notification quand elle sera prête.",
  "Your copy is ready · {size} · available until {date}":
    "Ta copie est prête · {size} · disponible jusqu'au {date}",
  Download: "Télécharger",
  "You can ask for one copy a day. Try again tomorrow.":
    "Tu peux demander une copie par jour. Réessaie demain.",
  "We couldn't download the copy. Try again.":
    "Nous n'avons pas pu télécharger la copie. Réessaie.",

  // src/profile/UserProfilePage.tsx
  "Log in to see the profiles of the others.":
    "Connecte-toi pour voir les profils des autres.",
  "This profile is not available.": "Ce profil n'est pas disponible.",
  "{count} drawing": "{count} dessin",
  "{count} drawings": "{count} dessins",
  "Loading the profile…": "Chargement du profil…",
  "{count} follower": "{count} abonné",
  "{count} followers": "{count} abonnés",
  "{count} following": "suit {count}",

  // src/profile/profileFields.ts
  "Editing the profile is not available on this API yet.":
    "La modification du profil n'est pas encore disponible sur cette API.",
  "A bio is at most {max} characters.": "Une bio compte au plus {max} caractères.",

  // src/profile/useProfilePhoto.ts
  "The camera is off for this app. Allow it in Settings, or choose a picture instead.":
    "Cette app n'a pas accès à l'appareil photo. Autorise-le dans Réglages, ou choisis plutôt une photo.",
  "This picture is too large. Choose a smaller one.":
    "Cette photo est trop grande. Choisis-en une plus petite.",
  "Could not open the picture. Try again.": "Impossible d'ouvrir la photo. Réessaie.",
  "This picture cannot be used. Choose another one.":
    "Cette photo ne peut pas être utilisée. Choisis-en une autre.",
  "Profile pictures are not available on this API yet.":
    "Les photos de profil ne sont pas encore disponibles sur cette API.",

  // src/route/RoutePanel.tsx
  "{letters} km of letters + {between} km riding between them":
    "{letters} km de lettres + {between} km à vélo entre elles",
  "{drawn} km of drawing + {between} km walking between the parts":
    "{drawn} km de dessin + {between} km à pied entre les parties",
  "{drawn} km of drawing + {between} km riding between the parts":
    "{drawn} km de dessin + {between} km à vélo entre les parties",
  "{drawn} km of drawing + {between} km paddling between the parts":
    "{drawn} km de dessin + {between} km à la pagaie entre les parties",
  "On the water, the drawing goes where it fits near the start.":
    "Sur l'eau, le dessin se place là où il tient près du départ.",
  "On the water, a shape of the catalogue.": "Sur l'eau, une forme du catalogue.",
  "{name} · on the water · target {km} km": "{name} · sur l'eau · objectif {km} km",
  "{name} · on roads · target {km} km": "{name} · sur route · objectif {km} km",
  // «Draw» with «Miles» (TASK-182 part B): src/route/RoutePanel.tsx,
  // DistanceStepper.tsx, wordInput.ts
  "Distance in miles": "Distance en miles",
  "Enter a distance between {lowest} and {highest} mi.":
    "Saisis une distance entre {lowest} et {highest} mi.",
  "{count} letter: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} lettre : au moins {mi} mi. Dessiner un mot prend quelques minutes.",
  "{count} letters: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} lettres : au moins {mi} mi. Dessiner un mot prend quelques minutes.",
  "Use {mi} mi": "Utiliser {mi} mi",
  "{letters} mi of letters + {between} mi riding between them":
    "{letters} mi de lettres + {between} mi à vélo entre elles",
  "{letters} mi of letters + {between} mi walking between them":
    "{letters} mi de lettres + {between} mi à pied entre elles",
  "{drawn} mi of drawing + {between} mi walking between the parts":
    "{drawn} mi de dessin + {between} mi à pied entre les parties",
  "{drawn} mi of drawing + {between} mi riding between the parts":
    "{drawn} mi de dessin + {between} mi à vélo entre les parties",
  "{drawn} mi of drawing + {between} mi paddling between the parts":
    "{drawn} mi de dessin + {between} mi à la pagaie entre les parties",
  "{name} · on the water · target {mi} mi": "{name} · sur l'eau · objectif {mi} mi",
  "{name} · on roads · target {mi} mi": "{name} · sur route · objectif {mi} mi",
  "Drawing the picture's outline, {mi} mi…": "Dessin du contour de la photo, {mi} mi…",
  "Drawing “{word}”, {mi} mi…": "Dessin de « {word} », {mi} mi…",
  "Drawing a {mi} mi {name}…": "Dessin en cours : {name}, {mi} mi…",
  "At most {most} letters: each needs {each} mi, and the app goes up to {highest} mi.":
    "Au plus {most} lettres : chacune demande {each} mi, et l'app va jusqu'à {highest} mi.",
  "“{word}” needs at least {mi} mi: {each} mi for each letter.":
    "« {word} » demande au moins {mi} mi : {each} mi par lettre.",

  // src/route/betterDistance.ts
  "This shape comes out better at about {km} km.":
    "Cette forme rend mieux à environ {km} km.",
  "This word comes out better at about {km} km.":
    "Ce mot rend mieux à environ {km} km.",
  "This outline comes out better at about {km} km.":
    "Ce contour rend mieux à environ {km} km.",
  "Try {km} km": "Essayer {km} km",
  "This shape comes out better at about {mi} mi.":
    "Cette forme rend mieux à environ {mi} mi.",
  "This word comes out better at about {mi} mi.":
    "Ce mot rend mieux à environ {mi} mi.",
  "This outline comes out better at about {mi} mi.":
    "Ce contour rend mieux à environ {mi} mi.",
  "Try {mi} mi": "Essayer {mi} mi",

  // src/route/problems.ts
  "The route could not be drawn. Try again, or try another start.":
    "Le parcours n'a pas pu être tracé. Réessaie, ou essaie un autre départ.",
  "This word cannot be read right now. Try one of these: {list}.":
    "Ce mot ne peut pas être lu pour le moment. Essaie l'un de ceux-ci : {list}.",
  "Drawing this route is taking too long. Try again later, or a shorter distance.":
    "Le tracé de ce parcours prend trop de temps. Réessaie plus tard, ou avec une distance plus courte.",
  "This request was lost. Try again.": "Cette demande a été perdue. Réessaie.",
  "There is no lake or sea near this start. Start from the shore, within 2 km of the water.":
    "Il n'y a ni lac ni mer près de ce départ. Pars du rivage, à moins de 2 km de l'eau.",
  "This drawing does not fit on the water near this start. Try a shorter distance, or another start.":
    "Ce dessin ne tient pas sur l'eau près de ce départ. Essaie une distance plus courte ou un autre départ.",
  "This drawing does not fit on the water here at this distance. It fits at about {km} km.":
    "Ce dessin ne tient pas sur l'eau ici à cette distance. Il tient à environ {km} km.",
  "This drawing does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Ce dessin ne tient pas sur l'eau ici à cette distance. Il tient à environ {mi} mi.",
  "This shape does not fit on the water here at this distance. It fits at about {km} km.":
    "Cette forme ne tient pas sur l'eau ici à cette distance. Elle tient à environ {km} km.",
  "This shape does not fit on the water here. Try a shorter distance, another shape, or another start:":
    "Cette forme ne tient pas sur l'eau ici. Essaie une distance plus courte, une autre forme ou un autre départ :",
  "This shape does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Cette forme ne tient pas sur les routes ici à cette distance. Elle tient à environ {mi} mi.",
  "This word does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Ce mot ne tient pas sur les routes ici à cette distance. Il tient à environ {mi} mi.",
  "This image does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Cette image ne tient pas sur les routes ici à cette distance. Elle tient à environ {mi} mi.",
  "There is no lake or sea near this start. Start from the shore, within 1 mile of the water.":
    "Il n'y a ni lac ni mer près de ce départ. Pars du rivage, à moins de 1 mile de l'eau.",
  "This shape does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Cette forme ne tient pas sur l'eau ici à cette distance. Elle tient à environ {mi} mi.",

  // src/route/warnings.ts
  "Includes {distance} walking the bike.": "Dont {distance} à pied, vélo à la main.",

  // src/route/RoutePanel.tsx (TASK-210, «Draw»)
  Shape: "Forme",
  Word: "Mot",
  Image: "Image",
  Round: "Rondes",
  Square: "Carrées",
  LETTERS: "LETTRES",
  DISTANCE: "DISTANCE",
  "heart, star, horse…": "cœur, étoile, cheval…",
  "Lift the pen between parts": "Lever le crayon entre les parties",
  "Lift the pen between letters": "Lever le crayon entre les lettres",
  "Square letters follow the street grid: best for short words.":
    "Les lettres carrées suivent la grille des rues : mieux pour les mots courts.",
  "Enter a distance between {lowest} and {highest} km.":
    "Saisis une distance entre {lowest} et {highest} km.",
  "Long routes take longer: up to a few minutes.":
    "Les longs parcours prennent plus de temps : jusqu'à quelques minutes.",
  "Draw route": "Dessiner le parcours",
  "Choose a start first": "Choisis d'abord un départ",
  "Choose what to draw first": "Choisis d'abord quoi dessiner",
  Start: "Démarrer",
  "Preparing GPX…": "Préparation du GPX…",
  "Export GPX": "Exporter le GPX",
  "{letters} km of letters + {between} km walking between them":
    "{letters} km de lettres + {between} km à pied entre elles",
  "Press Done and the AI will read it.": "Appuie sur OK et l'IA le lira.",
  "The AI is reading it…": "L'IA le lit…",
  "No shape in the catalogue for “{text}”. Describe what it looks like (“prancing horse”, not “Ferrari badge”), or pick one:":
    "Aucune forme du catalogue pour « {text} ». Décris à quoi elle ressemble (« cheval cabré », pas « écusson Ferrari »), ou choisis-en une :",
  "Unknown shape. Try: {list}.": "Forme inconnue. Essaie : {list}.",
  "{count} letter: at least {km} km. A word takes a few minutes to draw.":
    "{count} lettre : au moins {km} km. Dessiner un mot prend quelques minutes.",
  "{count} letters: at least {km} km. A word takes a few minutes to draw.":
    "{count} lettres : au moins {km} km. Dessiner un mot prend quelques minutes.",
  "Use {km} km": "Utiliser {km} km",
  Picture: "Photo",
  "Downloading map data for this area…": "Téléchargement de la carte de cette zone…",
  "Drawing the picture's outline, {km} km…": "Dessin du contour de la photo, {km} km…",
  "Drawing “{word}”, {km} km…": "Dessin de « {word} », {km} km…",
  "Drawing a {km} km {name}…": "Dessin en cours : {name}, {km} km…",

  // src/route/problems.ts (TASK-210, «Draw»)
  "This shape does not fit the roads here at this distance. It fits at about {km} km.":
    "Cette forme ne tient pas sur les routes ici à cette distance. Elle tient à environ {km} km.",
  "This word does not fit the roads here at this distance. It fits at about {km} km.":
    "Ce mot ne tient pas sur les routes ici à cette distance. Il tient à environ {km} km.",
  "This image does not fit the roads here at this distance. It fits at about {km} km.":
    "Cette image ne tient pas sur les routes ici à cette distance. Elle tient à environ {km} km.",
  "This word does not fit the roads here. Try a shorter word, or another start.":
    "Ce mot ne tient pas sur les routes ici. Essaie un mot plus court ou un autre départ.",
  "This outline does not fit the roads here. Try another distance, another start, or a simpler picture.":
    "Ce contour ne tient pas sur les routes ici. Essaie une autre distance, un autre départ ou une photo plus simple.",
  "This shape does not fit the roads here. Try another shape, or another start:":
    "Cette forme ne tient pas sur les routes ici. Essaie une autre forme ou un autre départ :",
  "The map service is busy, so this area could not be loaded. Try again in a few minutes.":
    "Le service de cartes est occupé et cette zone n'a pas pu être chargée. Réessaie dans quelques minutes.",
  "The route engine cannot find one clear outline in this picture.":
    "Aucun contour net n'a été trouvé dans cette photo.",
  "Only PNG and JPEG pictures work. Choose another one.":
    "Seules les photos PNG et JPEG fonctionnent. Choisis-en une autre.",
  "This picture could not be read. Choose another one.":
    "Cette photo n'a pas pu être lue. Choisis-en une autre.",
  "The background is too busy. Use one subject on a plain background, like a drawing on white paper or an object on a bare table.":
    "L'arrière-plan est trop chargé. Utilise un seul sujet sur un fond uni, comme un dessin sur papier blanc ou un objet sur une table vide.",
  "Nothing stands out from the background. Use a subject much darker or brighter than what is around it.":
    "Rien ne ressort de l'arrière-plan. Utilise un sujet bien plus sombre ou plus clair que ce qui l'entoure.",
  "The picture shows more than 4 separate things. Use a picture with 4 subjects at most.":
    "La photo montre plus de 4 éléments séparés. Utilise une photo avec 4 sujets au plus.",
  "The subject touches the edge of the picture. Leave some background all around it.":
    "Le sujet touche le bord de la photo. Laisse un peu de fond tout autour.",
  "The subject is too small. Get closer, or use a bigger picture.":
    "Le sujet est trop petit. Rapproche-toi ou utilise une photo plus grande.",
  "The outline is too jagged to run on roads. Try a simpler subject.":
    "Le contour est trop irrégulier pour être couru sur les routes. Essaie un sujet plus simple.",
  "This line cannot be added to the outline. Draw it again.":
    "Cette ligne ne peut pas être ajoutée au contour. Dessine-la à nouveau.",
  "This line is too short to add. Draw a longer one.":
    "Cette ligne est trop courte pour être ajoutée. Dessines-en une plus longue.",
  "This part covers where a detail starts. Undo the detail first, or draw the part elsewhere.":
    "Cette partie recouvre le départ d'un détail. Annule d'abord le détail, ou dessine la partie ailleurs.",
  "That is too much for one route. Undo something, or draw simpler lines.":
    "C'est trop pour un seul parcours. Annule quelque chose, ou dessine des lignes plus simples.",
  "Too many requests to the API in the last minute. Wait a minute, then try again.":
    "Trop de demandes dans la dernière minute. Attends une minute, puis réessaie.",
  "This phone cannot open the share sheet.":
    "Ce téléphone ne peut pas ouvrir la feuille de partage.",
  "The GPX could not be saved on the phone. Try again.":
    "Le GPX n'a pas pu être enregistré sur le téléphone. Réessaie.",
  "This picture is too large: {mb} MB, at most {most} MB. Choose a smaller one.":
    "Cette photo est trop grande : {mb} Mo, au plus {most} Mo. Choisis-en une plus petite.",
  "The picture could not be opened. Try again, or choose another one.":
    "La photo n'a pas pu être ouverte. Réessaie, ou choisis-en une autre.",

  // src/route/warnings.ts (TASK-210, «Draw»; the direction is the compass word)
  "The route starts {distance} {direction} of your start, where the shape fits the roads. Go to “Start here”.":
    "Le parcours commence à {distance} de ton départ, direction {direction}, là où la forme tient sur les routes. Va à « Départ ici ».",
  "There are {distance} of steps along the way.":
    "Il y a {distance} d'escaliers sur le chemin.",
  "{distance} runs along main roads, with traffic.":
    "{distance} longent des routes principales, avec de la circulation.",
  "{distance} runs through tunnels.": "{distance} passent dans des tunnels.",
  "About {share}% of the route goes over the same roads twice.":
    "Environ {share}% du parcours passe deux fois par les mêmes routes.",
  "About {share}% of the route runs alongside itself.":
    "Environ {share}% du parcours se longe lui-même.",
  "The route is {share}% longer than asked.":
    "Le parcours est {share}% plus long que demandé.",
  "The route is {share}% shorter than asked.":
    "Le parcours est {share}% plus court que demandé.",
  "The roads here follow the shape only roughly.":
    "Les routes ici ne suivent la forme qu'à peu près.",
  "Few roads here: the route follows the shape loosely.":
    "Peu de routes ici : le parcours suit la forme de loin.",
  "The nearest road is {distance} away: the route begins there.":
    "La route la plus proche est à {distance} : le parcours commence là.",
  "A bit of the shape has no road to follow, so the route skips it.":
    "Un bout de la forme n'a pas de route à suivre, et le parcours le saute.",

  // src/route/wordInput.ts (TASK-210, «Draw»)
  "Write a word to draw, with the letters A to Z.":
    "Écris un mot à dessiner, avec les lettres de A à Z.",
  "One word only, without spaces.": "Un seul mot, sans espaces.",
  "No letter “{letter}”: a word can use only the letters A to Z, without accents.":
    "Pas de « {letter} » : un mot ne peut utiliser que les lettres de A à Z, sans accents.",
  "At most {most} letters.": "Au plus {most} lettres.",
  "At most {most} letters: each needs {each} km, and the app goes up to {highest} km.":
    "Au plus {most} lettres : chacune demande {each} km, et l'app va jusqu'à {highest} km.",
  "“{word}” needs at least {km} km: {each} km for each letter.":
    "« {word} » demande au moins {km} km : {each} km par lettre.",

  // src/route/ImageChoice.tsx (TASK-210, «Draw»)
  "Choose another": "En choisir une autre",
  "Choose picture": "Choisir une photo",
  "Take photo": "Prendre une photo",
  "Hide the picture": "Masquer la photo",
  "Show the picture": "Afficher la photo",
  "Edit the outline": "Modifier le contour",
  // src/route/ImageChoice.tsx (TASK-297 C2: a picture with the pen up)
  "The yellow lines are what the route will draw: each part on its own, going from one to the next without drawing. If they do not look like the subject, the route will not either: try another picture.":
    "Les lignes jaunes sont ce que le parcours dessinera : chaque partie à part, en allant de l'une à l'autre sans dessiner. Si elles ne ressemblent pas au sujet, le parcours non plus : essaie une autre photo.",
  "One subject on a plain background works best: a drawing, a logo, an object on a bare table. The route follows its outside line. Up to 4 separate subjects are joined in one line.":
    "Un seul sujet sur un fond uni marche le mieux : un dessin, un logo, un objet sur une table vide. Le parcours suit sa ligne extérieure. Jusqu'à 4 sujets séparés sont reliés en une seule ligne.",
  "Tracing the outline…": "Tracé du contour…",
  "The yellow line is what the route will draw. If it does not look like the subject, the route will not either: try another picture, or edit the outline. Separate subjects are joined by a short line, which the route runs there and back.":
    "La ligne jaune est ce que le parcours dessinera. Si elle ne ressemble pas au sujet, le parcours non plus : essaie une autre photo, ou modifie le contour. Les sujets séparés sont reliés par une courte ligne, que le parcours fait aller et retour.",

  // src/route/OutlineBoard.tsx (TASK-210, «Draw»)
  "Add a part": "Ajouter une partie",
  "Add a detail": "Ajouter un détail",
  "Choose what to add. Two fingers zoom and move the picture.":
    "Choisis quoi ajouter. Deux doigts zooment et déplacent la photo.",
  "Draw a closed shape. Across the yellow line it becomes part of the outline; anywhere else it is joined to the nearest yellow line.":
    "Dessine une forme fermée. Sur la ligne jaune, elle devient partie du contour ; ailleurs, elle est reliée à la ligne jaune la plus proche.",
  "Draw a line anywhere: it is joined to the nearest yellow line, and the route runs along it and back. Close a loop to make an eye.":
    "Dessine une ligne n'importe où : elle est reliée à la ligne jaune la plus proche, et le parcours la fait aller et retour. Ferme une boucle pour faire un œil.",
  Fit: "Ajuster",
  "Adding the part…": "Ajout de la partie…",
  "Adding the detail…": "Ajout du détail…",
  Undo: "Annuler",

  // src/route/LoadingBar.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Still waiting": "Toujours en attente",
  "Drawing the route": "Dessin du parcours",
  "Reading the shape": "Lecture de la forme",
  "Loading the map": "Chargement de la carte",

  // src/route/DistanceStepper.tsx (TASK-210, «Draw»)
  "Distance in km": "Distance en km",
  Shorter: "Plus court",
  Longer: "Plus long",

  // src/route/RouteTiles.tsx, ImagePreview.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Route {label}, {distance}, {likeness} like the shape":
    "Parcours {label}, {distance}, ressemble à la forme à {likeness}",
  "Similarity {percent}%": "Similarité {percent}%",
  "The outline traced from the picture": "Le contour tracé d'après la photo",

  // src/route/RoutePanel.tsx (TASK-435: the first route is shown, the others are coming)
  "Looking for other routes…": "Recherche d'autres parcours…",

  // src/screens/PeopleScreen.tsx
  "Find friends": "Trouver des amis",

  // src/screens/ProfileLayer.tsx
  "Profile, log in again": "Profil, reconnecte-toi",
  "Profile, {count} follow request": "Profil, {count} demande d'abonnement",
  "Profile, {count} follow requests": "Profil, {count} demandes d'abonnement",
  Profile: "Profil",

  // src/screens/ProfileScreen.tsx
  "Your account and everything that was yours have been deleted.":
    "Ton compte et tout ce qui était à toi ont été supprimés.",
  "You are logged out on this phone.": "Ce téléphone n'est plus connecté à ton compte.",
  Back: "Retour",

  // src/screens/RunDashboard.tsx
  Speed: "Vitesse",
  "Kilometre {km}: {speed} km/h": "Kilomètre {km} : {speed} km/h",
  Mi: "Mi",
  miles: "miles",
  kilometres: "kilomètres",
  "Your first mile will show here.": "Ton premier mile s'affichera ici.",
  "Mile {mile}: {pace}": "Mile {mile} : {pace}",
  "Mile {mile}: {speed} mph": "Mile {mile} : {speed} mph",
  "Your first 500 metres will show here.": "Tes 500 premiers mètres s'afficheront ici.",
  "Your first 100 metres will show here.": "Tes 100 premiers mètres s'afficheront ici.",
  "{metres} metres: {pace}": "{metres} mètres : {pace}",

  // src/screens/RunPanel.tsx
  "Speed now": "Vitesse",
  "Avg speed": "Vit. moy.",
  "Last km": "Dernier km",
  "Last mi": "Dernier mi",
  "Avg /500 m": "Moy. /500 m",
  "Last 500 m": "Dern. 500 m",
  // A swim's (TASK-323 D).
  "Avg /100 m": "Moy. /100 m",
  "Last 100 m": "Dern. 100 m",

  // src/screens/FreeRunScreen.tsx, SnowFinishCard.tsx (TASK-375 part C)
  "Your day": "Ta journée",
  "White: where you skied.": "Blanc : là où tu as skié.",
  "Skied: {distance}": "Skié : {distance}",
  // The word under the ring of a day of skiing (TASK-523 part G2).
  Skied: "Skié",
  Descents: "Descentes",
  Vertical: "Dénivelé",
  "Top speed": "Vitesse max",
  Lifts: "Remontées",

  // src/social/SkiNamesList.tsx (TASK-375 part D)
  "Lifts and pistes": "Remontées et pistes",
  "{name}, {times} times": "{name}, {times} fois",
  "{name}, once": "{name}, une fois",

  // src/screens/SignInScreen.tsx
  "Sign up": "S'inscrire",
  "Log in": "Se connecter",
  EMAIL: "E-MAIL",
  "name@example.com": "nom@example.com",
  PASSWORD: "MOT DE PASSE",
  "At least 8 characters": "Au moins 8 caractères",
  "I am at least 16": "J'ai au moins 16 ans",
  "Signing up…": "Inscription…",
  "Logging in…": "Connexion…",

  // src/settings/LanguageSetting.tsx
  Language: "Langue",
  "Phone language": "Langue du téléphone",

  // src/settings/UnitsSetting.tsx
  Kilometres: "Kilomètres",
  Miles: "Miles",
  "Phone units": "Unités du téléphone",

  // src/settings/BodySetting.tsx, BodyPage.tsx, src/body/bodyFields.ts (TASK-374)
  Body: "Corps",
  "Not set": "Non défini",
  "Used only to estimate your calories and heart rate zones. It stays on this phone.":
    "Sert uniquement à estimer tes calories et tes zones de fréquence cardiaque. Reste sur ce téléphone.",
  Sex: "Sexe",
  Male: "Homme",
  Female: "Femme",
  "Prefer not to say": "Je préfère ne pas le dire",
  Weight: "Poids",
  Height: "Taille",
  "Year of birth": "Année de naissance",
  "Calories are an estimate. Weight matters most.":
    "Les calories sont une estimation. C'est surtout le poids qui compte.",
  "Enter a weight between {min} and {max} {unit}.":
    "Saisis un poids entre {min} et {max} {unit}.",
  "Enter a height between {min} and {max}.": "Saisis une taille entre {min} et {max}.",
  "Enter a year between {min} and {max}.": "Saisis une année entre {min} et {max}.",

  // src/settings/HeartZonesPage.tsx, BodyPage.tsx (TASK-374 part B)
  "Heart rate zones": "Zones de fréquence cardiaque",
  "Max heart rate": "Fréquence cardiaque maximale",
  "Estimated from your age": "Estimée d'après ton âge",
  "Set by you": "Définie par toi",
  "Resting heart rate": "Fréquence cardiaque au repos",
  "Zone 1 Recovery": "Zone 1 Récupération",
  "Zone 2 Endurance": "Zone 2 Endurance",
  "Zone 3 Tempo": "Zone 3 Tempo",
  "Zone 4 Threshold": "Zone 4 Seuil",
  "Zone 5 Max": "Zone 5 Maximum",
  "Back to calculated zones": "Revenir aux zones calculées",
  "Add your year of birth or your max heart rate to see your zones.":
    "Ajoute ton année de naissance ou ta fréquence maximale pour voir tes zones.",
  "Enter a heart rate between {min} and {max} bpm.":
    "Saisis une fréquence cardiaque entre {min} et {max} bpm.",

  // src/settings/ToneSetting.tsx
  Tone: "Apparence",
  Dark: "Sombre",
  Light: "Clair",
  Brightness: "Luminosité",
  "Brightness {step} of {count}": "Luminosité {step} sur {count}",
  Darker: "Plus sombre",
  Brighter: "Plus clair",
  "Preview of the tone": "Aperçu de l'apparence",
  Apply: "Appliquer",
  "MuW opens again in the new tone.": "MuW se rouvre avec la nouvelle apparence.",
  "The phone did not keep the tone. Try again.":
    "Le téléphone n'a pas enregistré l'apparence. Réessaie.",
  "Close MuW and open it again to see the new tone.":
    "Ferme MuW et rouvre-la pour voir la nouvelle apparence.",

  // src/settings/sport.ts
  "Ride without a route": "Rouler sans parcours",
  "Paddle without a route": "Pagayer sans parcours",
  "Walk without a route": "Marcher sans parcours",
  "Hike without a route": "Randonner sans parcours",
  "Skate without a route": "Rouler sans parcours",
  "Record your day": "Enregistrer la journée",
  "Run without a route": "Courir sans parcours",

  // src/share/PostImage.tsx
  "Drag it to move it. Tap it to take it off.":
    "Fais-le glisser pour le déplacer. Touche-le pour le retirer.",

  // src/share/SharePost.tsx
  "Drag the emoji to move them. Tap one to take it off.":
    "Fais glisser les emojis pour les déplacer. Touches-en un pour le retirer.",
  "Add {emoji}": "Ajouter {emoji}",
  "Up to {count} emoji: tap one on the post to take it off.":
    "{count} emojis au plus : touches-en un sur la publication pour le retirer.",
  "Making the picture…": "Création de l'image…",
  Share: "Partager",

  // src/share/editor/ (TASK-529: the share page as one editor)
  Background: "Fond",
  "Not available on this background": "Indisponible sur ce fond",
  Poster: "Affiche",
  Colour: "Couleur",
  Orange: "Orange",
  Purple: "Violet",
  Blue: "Bleu",
  Black: "Noir",
  Thin: "Fine",
  Thick: "Épaisse",

  // src/share/StravaPostRow.tsx
  "To send this post to Strava, save the run, then share it from «My activities».":
    "Pour envoyer cette publication sur Strava, enregistre la course, puis partage-la depuis « Mes activités ».",
  "Update on Strava": "Mettre à jour sur Strava",
  "The activity on Strava has this post's text now.":
    "L'activité sur Strava a maintenant le texte de cette publication.",
  "Strava did not let MuW change this activity. Change its text on Strava.":
    "Strava n'a pas laissé MuW modifier cette activité. Modifie son texte sur Strava.",
  "Strava takes no pictures from other apps: keep this one in Photos with «Save Image» and add it there.":
    "Strava n'accepte pas les images d'autres apps : garde celle-ci dans Photos avec « Enregistrer l'image » et ajoute-la là-bas.",

  // src/share/postRun.ts
  Distance: "Distance",
  Time: "Temps",
  Pace: "Allure",

  // src/share/sharePicture.ts
  "The picture could not be made. Try again.":
    "L'image n'a pas pu être créée. Réessaie.",

  // src/social/DrawingCard.tsx
  "Back to the profile": "Retour au profil",

  // src/social/DrawingComments.tsx
  "Opens the comments of this drawing.": "Ouvre les commentaires de ce dessin.",
  Comments: "Commentaires",
  "Delete this comment?": "Supprimer ce commentaire ?",
  Cancel: "Annuler",
  "Close the comments": "Fermer les commentaires",
  Close: "Fermer",
  "Add a comment…": "Ajouter un commentaire…",
  Comment: "Commentaire",
  Post: "Publier",
  "{count} of {max} characters": "{count} sur {max} caractères",
  "Loading the comments…": "Chargement des commentaires…",
  "No comments yet. Be the first.": "Pas encore de commentaires. Écris le premier.",
  "Show more comments": "Afficher plus de commentaires",
  "{name}, {ago}: {text}": "{name}, {ago} : {text}",
  "Touch and hold to delete.": "Maintiens appuyé pour supprimer.",
  Reply: "Répondre",
  "Replying to {name}": "Réponse à {name}",
  "View {count} more reply": "Voir {count} autre réponse",
  "View {count} more replies": "Voir {count} autres réponses",

  // src/social/DrawingReactions.tsx
  React: "Réagir",
  "Your reaction: {name}": "Ta réaction : {name}",
  "{count} reaction": "{count} réaction",
  "{count} reactions": "{count} réactions",

  // src/social/DrawingsGrid.tsx
  Drawings: "Dessins",
  "No public drawings yet. Make a run public in My activities.":
    "Pas encore de dessins publics. Rends une course publique dans Mes activités.",
  "No drawings yet.": "Pas encore de dessins.",

  // src/profile/ProfileStats.tsx, src/profile/ProfileGallery.tsx (TASK-324)
  Likes: "J'aime",
  Photos: "Photos",
  "No photos yet.": "Pas encore de photos.",
  "No photos yet. Add some to a public drawing in My activities.":
    "Pas encore de photos. Ajoutes-en à un dessin public dans Mes activités.",

  // src/profile/PersonalBests.tsx (TASK-368)
  "Personal bests": "Records personnels",
  "Half marathon": "Semi-marathon",
  Marathon: "Marathon",

  // src/social/SuperLikeSheet.tsx
  "Super like": "Super like",
  "Write a comment to send your super like":
    "Écris un commentaire pour envoyer ton super like",
  Send: "Envoyer",
  "A super like comes with a comment. Everyone who sees the post can read it.":
    "Un super like s'accompagne d'un commentaire. Tous ceux qui voient la publication peuvent le lire.",

  // src/social/reactionKinds.ts
  "MuW heart, super like": "Cœur MuW, super like",
  Fire: "Feu",
  Clap: "Applaudissement",
  Strong: "Force",
  Laugh: "Rire",
  Wow: "Wow",

  // src/social/commentText.ts
  "You can't write negative comments in this app. Try another app.":
    "Dans cette app, tu ne peux pas écrire de commentaires négatifs. Change d'app.",
  "just now": "à l'instant",
  "{count} min ago": "il y a {count} min",
  "{count} h ago": "il y a {count} h",
  "{count} d ago": "il y a {count} j",
  yesterday: "hier",
  "Write a comment": "Écrire un commentaire",
  "{count} comment": "{count} commentaire",
  "{count} comments": "{count} commentaires",

  // src/social/drawingsDoor.ts
  "This drawing is no longer public.": "Ce dessin n'est plus public.",

  // src/social/FollowButton.tsx
  "Stop following {name}?": "Ne plus suivre {name} ?",
  Unfollow: "Ne plus suivre",
  "Takes your request back.": "Retire ta demande.",
  Follow: "Suivre",
  Requested: "Demandé",
  Following: "Suivis",

  // src/social/FollowLists.tsx
  Requests: "Demandes",
  Followers: "Abonnés",
  "Nobody is asking to follow you.": "Personne ne demande à te suivre.",
  "Nobody follows you yet.": "Personne ne te suit encore.",
  "You are not following anyone yet. Find friends from Feed.":
    "Tu ne suis encore personne. Trouve des amis depuis Feed.",
  Accept: "Accepter",
  "Accept {name}": "Accepter {name}",
  Decline: "Refuser",
  "Decline {name}": "Refuser {name}",
  "Follow back": "Suivre en retour",
  "Follow {name} back": "Suivre {name} en retour",
  Remove: "Retirer",
  "Remove {name}": "Retirer {name}",
  "Remove {name} from your followers?": "Retirer {name} de tes abonnés ?",

  // src/social/PeopleSearch.tsx
  "Log in to find your friends.": "Connecte-toi pour trouver tes amis.",
  "This server cannot look for members yet.":
    "Ce serveur ne peut pas encore chercher des membres.",
  Name: "Nom",
  "Type at least 2 letters of a name.": "Tape au moins 2 lettres d'un nom.",
  "Nobody has a name like that.": "Personne n'a un nom comme ça.",

  // src/strava/StravaActivityRow.tsx
  "Sending to Strava…": "Envoi vers Strava…",
  "View on Strava": "Voir sur Strava",
  "This run is on Strava.": "Cette course est sur Strava.",
  "Strava is still reading this run.": "Strava lit encore cette course.",
  "Check again": "Vérifier à nouveau",
  "Send to Strava": "Envoyer vers Strava",
  "Strava takes no pictures from other apps: make your poster with «Share», keep it in Photos and add it there.":
    "Strava n'accepte pas les images d'autres apps : crée ton poster avec « Partager », garde-le dans Photos et ajoute-le là-bas.",

  // src/strava/StravaParts.tsx
  "Opening Strava…": "Ouverture de Strava…",
  "Connect with Strava": "Se connecter avec Strava",
  On: "Oui",
  Off: "Non",
  "Name on Strava": "Nom sur Strava",
  "Leave empty for an automatic name": "Laisse vide pour un nom automatique",

  // src/strava/StravaRunEnd.tsx
  "Connect Strava, and Save sends your runs there too.":
    "Connecte Strava, et Enregistrer y enverra aussi tes courses.",
  "To {athlete}'s Strava, with Save.":
    "Avec Enregistrer, elle part aussi sur le Strava de {athlete}.",

  // src/strava/StravaSetting.tsx
  "Strava, connected": "Strava, connecté",
  "Strava, connected as {athlete}": "Strava, connecté en tant que {athlete}",
  Connected: "Connecté",
  "Connected as {athlete}": "Connecté en tant que {athlete}",
  "Disconnect Strava? Runs already sent stay on Strava.":
    "Déconnecter Strava ? Les courses déjà envoyées restent sur Strava.",
  Disconnect: "Déconnecter",
  "Disconnecting…": "Déconnexion…",
  "Disconnect Strava": "Déconnecter Strava",
  "Send the runs you save in MuW to your Strava profile.":
    "Envoie vers ton profil Strava les courses que tu enregistres dans MuW.",

  // src/strava/useStrava.ts
  "Could not open Strava. Try again.": "Impossible d'ouvrir Strava. Réessaie.",

  // The run: src/screens/{NavigateScreen,FreeRunScreen,RunDashboard,RunPanel,
  // FinishScreen,Countdown,HoldButton,PocketScreen,MapScreen}.tsx and
  // src/navigation/runStats.ts (TASK-210, la corsa)
  "Finding your position…": "Recherche de ta position…",
  "You have arrived.": "Tu es à l'arrivée.",
  "Off the route": "Hors du parcours",
  "Head back to the yellow line.": "Reviens sur la ligne jaune.",
  "Follow the route to the end.": "Suis le parcours jusqu'au bout.",
  "Then {directions}": "Puis {directions}",
  "Heading {direction}": "Cap {direction}",
  north: "nord",
  "north-east": "nord-est",
  east: "est",
  "south-east": "sud-est",
  south: "sud",
  "south-west": "sud-ouest",
  west: "ouest",
  "north-west": "nord-ouest",
  "You are at your start": "Tu es au départ",
  "Your start: {distance} in a straight line, to the {direction}":
    "Ton départ : {distance} à vol d'oiseau, vers le {direction}",
  "Your start, in a straight line": "Ton départ, à vol d'oiseau",
  "Your run": "Ta course",
  "Distance: {distance}": "Distance : {distance}",
  "Distance: {distance} {units}": "Distance : {distance} {units}",
  "Keep running": "Continuer à courir",
  "Save & redo": "Enregistrer et refaire",
  "Redo@@run": "Refaire",
  "Save the run and draw the same shape again":
    "Enregistre la course et redessine la même forme",
  "Draw the same shape again": "Redessine la même forme",
  "Remember to stretch": "Pense à t'étirer",
  Stretch: "S'étirer",
  Skip: "Passer",
  Done: "Terminé",
  "Pocket mode": "Mode poche",
  Pocket: "Poche",
  Finish: "Terminer",
  Stop: "Stop",
  "Paused: you stopped moving": "En pause : tu t'es arrêté",
  Paused: "En pause",
  Resume: "Reprendre",
  Pause: "Pause",
  Music: "Musique",
  "Opens Spotify": "Ouvre Spotify",
  "Show the numbers": "Afficher les chiffres",
  "Hide the numbers": "Masquer les chiffres",
  Compass: "Boussole",
  Map: "Carte",
  Data: "Données",
  "Auto-pause": "Pause auto",
  Voice: "Voix",
  "Kilometre {km}: {pace}": "Kilomètre {km} : {pace}",
  Km: "Km",
  Change: "Écart",
  "Your first kilometre will show here.": "Ton premier kilomètre s'affichera ici.",
  "Pace now": "Allure actuelle",
  "Avg pace": "Allure moy.",
  "Elev. gain": "Dénivelé",
  Calories: "Calories",
  "{minutes} min": "{minutes} min",
  "{hours} h {minutes} min": "{hours} h {minutes} min",
  "about {minutes} min": "environ {minutes} min",
  "about {hours} h {minutes} min": "environ {hours} h {minutes} min",
  "Starting in {number}": "Départ dans {number}",
  "Get ready": "Prépare-toi",
  "Hold to end the run": "Maintiens pour terminer la course",
  "Hold to stop": "Maintiens pour arrêter",
  "The screen goes dark but stays on, so directions go on. Do not lock the phone: if you press the side button, directions stop. To come back, hold the screen for 2 seconds.":
    "L'écran s'assombrit mais reste allumé, les indications continuent. Ne verrouille pas le téléphone : si tu appuies sur le bouton latéral, les indications s'arrêtent. Pour revenir, maintiens l'écran enfoncé 2 secondes.",
  "Go dark": "Assombrir",
  "Pocket mode. Hold for 2 seconds to leave.":
    "Mode poche. Maintiens 2 secondes pour quitter.",
  "Keep holding…": "Continue à maintenir…",
  "Hold for 2 seconds to leave pocket mode":
    "Maintiens 2 secondes pour quitter le mode poche",
  // src/permissions/OpenSettings.tsx, src/location/LocationOff.tsx (TASK-259)
  "Open Settings": "Ouvrir Réglages",
  "Location is off": "La localisation est désactivée",
  "Allow it for MuW in Settings to follow the route.":
    "Autorise-la pour MuW dans Réglages pour suivre le parcours.",
  "Allow it for MuW in Settings to record your track.":
    "Autorise-la pour MuW dans Réglages pour enregistrer ta trace.",
  // src/activities/RunEnd.tsx, src/social/PublicParts.tsx, PublicRow.tsx,
  // DrawingCard.tsx (TASK-208)
  "This activity could not be kept on the phone. Try again.":
    "Cette activité n'a pas pu être gardée sur le téléphone. Réessaie.",
  "Save to My activities": "Enregistrer dans Mes activités",
  Tagged: "Identifiés",
  "{name}'s profile": "Profil de {name}",
  "Photo {n}": "Photo {n}",
  "Photos of a run only you can see stay on this phone. Delete the app or change phone and they are gone.":
    "Les photos d'une course que toi seul vois restent sur ce téléphone. Si tu supprimes l'app ou changes de téléphone, elles sont perdues.",
  "Its photos leave MuW and stay only on this phone.":
    "Ses photos quittent MuW et restent seulement sur ce téléphone.",
  "Every member sees it in your profile.": "Chaque membre la voit dans ton profil.",
  "Your followers see it in your profile.": "Tes abonnés la voient dans ton profil.",
  "Saved on the phone. It is sent when you are back online.":
    "Enregistrée sur le téléphone. Elle est envoyée quand tu seras de nouveau en ligne.",
  "Saved on the phone. Others see it when you are back online.":
    "Enregistrée sur le téléphone. Les autres la voient quand tu seras de nouveau en ligne.",
  Bike: "Vélo",
  Paddle: "Pagaie",
  Walk: "Marche",
  // src/sports/hiking.ts (TASK-377 part B), approved on 2026-11-05
  Hike: "Randonnée",
  "Trails can be demanding: check the route and the weather before you set off.":
    "Les sentiers peuvent être exigeants : vérifie le parcours et la météo avant de partir.",
  // src/sports/gravel_biking.ts, mountain_biking.ts (TASK-378 part B),
  // approved on 2026-11-05
  Gravel: "Gravel",
  MTB: "VTT",
  "Trails can be technical: check the route before you set off.":
    "Les sentiers peuvent être techniques : vérifie le parcours avant de partir.",
  // src/sports/inline_skating.ts (TASK-380 part B), approved on 2026-11-06
  Roller: "Roller",
  "Watch for traffic and steep descents: check the route before you set off.":
    "Attention à la circulation et aux descentes raides : vérifie le parcours avant de partir.",
  // src/sports/wheelchair.ts, settings/sport.ts (TASK-414 part B), approved on
  // 2026-11-08 (the user's choice 6)
  "Wheelchair & stroller": "Fauteuil et poussette",
  "Go without a route": "Partir sans parcours",
  "Map data can miss kerbs, steps and steep slopes: check the route before you set off.":
    "Les données de la carte peuvent oublier des bordures, des marches et des pentes raides : vérifie le parcours avant de partir.",
  // src/settings/sport.ts, social/PublicParts.tsx (TASK-375: a day on the snow)
  Ski: "Ski",
  "Cross-country ski": "Ski de fond",
  // src/sports/gym.ts, src/gym/ (TASK-385 B0: a workout at the gym)
  Gym: "Salle de sport",
  // The counts of a workout, one or more (TASK-453)
  "{count} exercise": "{count} exercice",
  "{count} exercises": "{count} exercices",
  "{count} set": "{count} série",
  "{count} sets": "{count} séries",
  "{count} rest": "{count} récup",
  "{count} rests": "{count} récups",
  "avg {time} · {total} resting": "moy. {time} · {total} de récup",
  // TASK-511: the summary at the end of a workout
  "No sets logged": "Aucune série notée",
  "{load} lifted": "{load} soulevés",
  // TASK-620: the gym post in the Feed
  Lifted: "Soulevés",
  // src/gym/ (TASK-385 part B), approved on 2026-11-04
  "Start workout": "Commencer la séance",
  "No route in the gym: MuW times your workout.":
    "Pas de parcours en salle : MuW chronomètre ta séance.",
  "+ Exercise": "+ Exercice",
  "Search exercises": "Rechercher un exercice",
  "How to do it": "Comment faire",
  "Watch out": "Attention",
  "Add to workout": "Ajouter à la séance",
  "Add “{name}”": "Ajouter « {name} »",
  "Set {n}": "Série {n}",
  Reps: "Répétitions",
  "Added weight": "Lest",
  Incline: "Inclinaison",
  Level: "Niveau",
  Floors: "Étages",
  "Log set": "Noter la série",
  "Same again": "Même chose",
  // TASK-511: the clock waits for the first exercise; − and + by the boxes
  "Starts with the first exercise": "Démarre avec le premier exercice",
  "Less {field}": "{field} : moins",
  "More {field}": "{field} : plus",
  Rest: "Récup",
  Custom: "Personnalisé",
  "Next: {exercise} · set {n}": "Ensuite : {exercise} · série {n}",
  "Rest over — next set": "Récup terminée : série suivante",
  // TASK-541 part A: what a screen reader says, never shown
  "{seconds} seconds less rest": "{seconds} secondes de récup en moins",
  "{seconds} seconds more rest": "{seconds} secondes de récup en plus",
  "Start time": "Heure de départ",
  // end of TASK-541 part A
  "Show exercises": "Afficher les exercices",
  "Still training?": "Tu t'entraînes encore ?",
  "Yes, keep going": "Oui, je continue",
  "Finish workout": "Terminer la séance",
  // src/gym/figures.ts, NewLevels.tsx (TASK-385 part E), approved on 2026-11-04
  Mouse: "Souris",
  Rabbit: "Lapin",
  Fox: "Renard",
  Wolf: "Loup",
  Bear: "Ours",
  Rhino: "Rhinocéros",
  Gorilla: "Gorille",
  "New level: {figure} · {exercise} {value}":
    "Nouveau niveau : {figure} · {exercise} {value}",
  // src/gym/Leaderboard.tsx (TASK-385 F)
  "Gym leaderboard · {month}": "Classement salle · {month}",
  "Pick an exercise from the grid": "Choisis un exercice dans la grille",
  "Find an exercise or start from a plan": "Trouve un exercice ou pars d'un plan",
  "Log each set: the rest starts by itself":
    "Note chaque série : la récup démarre toute seule",
  "«Save»: calories, milestones and leaderboard":
    "« Enregistrer » : calories, niveaux et classement",
  "Last workout: {when} · {time}": "Dernière séance : {when} · {time}",
  "This month: 1 time": "Ce mois-ci : 1 fois",
  "This month: {n} times": "Ce mois-ci : {n} fois",
  "Gym calendar": "Calendrier salle",
  Plans: "Programmes",
  "New plan": "Nouveau programme",
  "Plan name": "Nom du programme",
  Sets: "Séries",
  "{n} exercises": "{n} exercices",
  "1 exercise": "1 exercice",
  "Start without the plan": "Commencer sans programme",
  "Plan: {done}/{total} sets": "Programme : {done}/{total} séries",
  "Delete plan": "Supprimer le programme",
  "Delete “{name}”?": "Supprimer « {name} » ?",
  Planned: "Prévue",
  "Start “{plan}”": "Commencer « {plan} »",
  "{n} plans": "{n} programmes",
  "1 plan": "1 programme",
  "Set {n} of {total}": "Série {n} sur {total}",
  "Then: {exercise}": "Ensuite : {exercise}",
  "{n} times · {time}": "{n} fois · {time}",
  // src/gym/GymPlanWizard.tsx, GymPlans.tsx, SessionEditor.tsx, proposal.ts (the guided plans, 2026-11-10)
  "Week {n} of {total}": "Semaine {n} sur {total}",
  "More load each week": "Plus de charge chaque semaine",
  "{weight}, the last week lighter to recover":
    "{weight}, la dernière semaine plus légère pour récupérer",
  "More reps each week": "Plus de répétitions chaque semaine",
  "10, 11, 12, then more weight and back to 10":
    "10, 11, 12, puis plus de poids et retour à 10",
  "Weeks A / B in turn": "Semaines A / B en alternance",
  "Other exercises every other week": "D'autres exercices une semaine sur deux",
  "Always the same": "Toujours pareil",
  "As before: one week that repeats": "Comme avant : une semaine qui se répète",
  "rest {n} min": "récup {n} min",
  "rest {n} s": "récup {n} s",
  "By hand": "À la main",
  Lighter: "Plus légère",
  "Base@@week": "Base",
  "RUN@@mark": "COURSE",
  "+1 rep": "+1 rép.",
  "+{n} reps": "+{n} rép.",
  "Every week": "Chaque semaine",
  "{goal} · {count} day": "{goal} · {count} jour",
  "{goal} · {count} days": "{goal} · {count} jours",
  "Looks good": "C'est parfait",
  "Save plan": "Enregistrer le programme",
  Continue: "Continuer",
  "Step {n} of {total}": "Étape {n} sur {total}",
  "I'll write the plan myself": "J'écris le programme moi-même",
  "What do you want to achieve?": "Que veux-tu obtenir ?",
  "Sets, reps and rest come from here. You can change them later.":
    "Séries, répétitions et récup en découlent. Tu pourras les changer ensuite.",
  "to start with": "pour commencer",
  "How many days a week?": "Combien de jours par semaine ?",
  "How the work is split": "Comment le travail est réparti",
  "Your plan": "Ton programme",
  "Here is your plan": "Voici ton programme",
  "Add the exercises of each day.": "Ajoute les exercices de chaque jour.",
  "Ready to use. Touch an exercise to change it.":
    "Prêt à l'emploi. Touche un exercice pour le changer.",
  "Workout name": "Nom de la séance",
  "About {n} minutes": "Environ {n} minutes",
  "Write the weight at the first workout": "Tu notes le poids à la première séance",
  "The same week, again and again.": "La même semaine, encore et encore.",
  "Two weeks in turn, again and again.":
    "Deux semaines en alternance, encore et encore.",
  "A cycle of {n} weeks, then again with the new weights.":
    "Un cycle de {n} semaines, puis on recommence avec les nouvelles charges.",
  "How do the weeks change?": "Comment évoluent les semaines ?",
  "Week {n}": "Semaine {n}",
  "Wk {n}": "Sem. {n}",
  "Touch a week to change it.": "Touche une semaine pour la changer.",
  Weeks: "Semaines",
  "Written by hand.": "Écrite à la main.",
  "Back to the automatic week": "Revenir à la semaine automatique",
  "Monday {day}": "Lundi {day}",
  "Today, {day}": "Aujourd'hui, {day}",
  "{weight} a week · the last one lighter":
    "{weight} par semaine · la dernière plus légère",
  "A rep more each week": "Une répétition de plus chaque semaine",
  "All set": "Tout est prêt",
  "It starts": "Début",
  "days a week": "jours par sem.",
  week: "semaine",
  weeks: "semaines",
  exercises: "exercices",
  "My plans": "Mes programmes",
  "always the same": "toujours pareil",
  "New guided plan": "Nouveau programme guidé",
  "From {day}": "À partir du {day}",
  Edit: "Modifier",
  "Move up": "Monter",
  "Move down": "Descendre",
  Swap: "Changer",
  "Add exercise": "Ajouter un exercice",
  "More muscle": "Plus de muscle",
  "More strength": "Plus de force",
  "Tone up and lose weight": "Tonifier et maigrir",
  "Get back in shape": "Retrouver la forme",
  "Full body A": "Corps entier A",
  "Full body B": "Corps entier B",
  "Chest, shoulders, triceps": "Pectoraux, épaules, triceps",
  "Back, biceps": "Dos, biceps",
  "Legs, core": "Jambes, abdos",
  "Upper body A": "Haut du corps A",
  "Upper body B": "Haut du corps B",
  "Lower body A": "Bas du corps A",
  "Lower body B": "Bas du corps B",
  "Arms, core": "Bras, abdos",
  "Workout {letter}": "Séance {letter}",
  // src/gym/RunnerStep.tsx, runPace.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-452, approved 2026-11-11)
  "Pace@@run": "Allure",
  "Intermediate@@runner": "Intermédiaire",
  "Expert@@runner": "Confirmé",
  Yes: "Oui",
  "Your runs say {pace} over {race}: update the paces?":
    "Tes courses disent {pace} sur {race} : je mets à jour les allures ?",
  "From your {pace} over {race} and your long run of {long}.":
    "D'après ton {pace} sur {race} et ta sortie longue de {long}.",
  "How do you run today?": "Comment cours-tu aujourd'hui ?",
  "Make my paces": "Calculer mes allures",
  "Two answers and the plan's paces are yours.":
    "Deux réponses et les allures du programme sont les tiennes.",
  "Your paces": "Tes allures",
  "at {pace}": "à {pace}",
  "{race} in {time}": "{race} en {time}",
  "At the end of each cycle": "À la fin de chaque cycle",
  "Easy: your pace over {race} + {easy}. Long: + {long}. Intervals of 400 m: − {intervals}. The long run starts from yours and grows {step} a week; the easy run is about half of it.":
    "Lente : ton allure sur {race} + {easy}. Longue : + {long}. Fractionné de 400 m : − {intervals}. La sortie longue part de la tienne et grandit de {step} par semaine ; la lente en fait environ la moitié.",
  "How I work them out": "Comment je les calcule",
  "I don't know: I'll pick my level": "Je ne sais pas : je choisis mon niveau",
  "I look at your runs: if you got faster, I propose new paces.":
    "Je regarde tes courses : si tu es plus rapide, je te propose de nouvelles allures.",
  "The longest run you do without strain":
    "La plus longue course que tu fais sans peine",
  "Your long run, today": "Ta sortie longue, aujourd'hui",
  "Your pace over {race}": "Ton allure sur {race}",
  "minutes per km": "minutes au km",
  "minutes per mile": "minutes au mile",
  "{n} minutes": "{n} minutes",
  Beginner: "Débutant",
  // src/gym/SportsDoor.tsx, bodyweight.ts, GymPlanWizard.tsx (TASK-461 A2, approved 2026-11-11)
  "What do you want to train?": "Que veux-tu entraîner ?",
  "Choose one or more. Then we guide you in 5 steps.":
    "Choisis-en un ou plusieurs. Ensuite, on te guide en 5 étapes.",
  // src/gym/PlanTable.tsx (TASK-506 part A: the plan as a table; approved by the user on 2026-11-23)
  Table: "Tableau",
  "No exercises yet.": "Pas encore d'exercice.",
  "Change week {n}": "Change la semaine {n}",
  "{unit} · touch a week to change it": "{unit} · touche une semaine pour la changer",
  // src/gym/NextWorkout.tsx, GymPlans.tsx (TASK-506 part C: the next workout in «My plans»; approved by the user on 2026-11-23)
  Tomorrow: "Demain",
  "+ 1 more": "+ 1 autre",
  "+ {n} more": "+ {n} autres",
  "This week: {done} of {total} done": "Cette semaine : {done} sur {total} faits",
  "With weights and machines": "Avec poids et machines",
  Bodyweight: "Poids du corps",
  "At home or in the park, no equipment": "À la maison ou au parc, sans matériel",
  Mountains: "Montagne",
  "Hikes and trips, more climb each week":
    "Randonnées et sorties, plus de dénivelé chaque semaine",
  "Next · 1 chosen": "Suivant · 1 choisi",
  "Next · {n} chosen": "Suivant · {n} choisis",
  "More each week": "Plus chaque semaine",
  "+1 rep, +5 s held; week {n} lighter":
    "+1 répétition, +5 s en gainage ; la semaine {n} plus légère",
  "Without weights you grow with reps and seconds.":
    "Sans poids, on progresse avec les répétitions et les secondes.",
  "with the hardest exercises": "avec les exercices les plus durs",
  "What do you have?": "Qu'as-tu à disposition ?",
  "A pull-up bar": "Une barre de traction",
  "Bar and dip bars": "Barre et barres parallèles",
  "With the bar we add pull-ups, with the dip bars the dips.":
    "Avec la barre, on ajoute des tractions, avec les barres parallèles, des dips.",
  "How many days for each sport?": "Combien de jours pour chaque sport ?",
  "Already spread out, with rest in between. Touch a day to change it.":
    "Déjà répartis, avec du repos entre les deux. Touche un jour pour le changer.",
  "The whole body, {n} times a week. Touch an exercise to change it.":
    "Tout le corps, {n} fois par semaine. Touche un exercice pour le changer.",
  "No equipment": "Sans matériel",
  "A cycle of {n} weeks, then it starts again from where you got to.":
    "Un cycle de {n} semaines, puis on repart de là où tu es arrivé.",
  "{a} and {b}, for example.": "{a} et {b}, par exemple.",
  "Bodyweight · A": "Poids du corps · A",
  "Bodyweight · B": "Poids du corps · B",
  // src/gym/outingDay.ts, PlanTodayCard.tsx, TargetSteps.tsx, GymPlanWizard.tsx (TASK-461 B and C, approved 2026-11-11)
  "Long walk": "Longue marche",
  "Long hike": "Longue randonnée",
  "Long ride": "Longue sortie à vélo",
  "Long swim": "Longue nage",
  "Long paddle": "Longue sortie en canoë",
  "Easy walk": "Marche facile",
  "Easy hike": "Randonnée facile",
  "Easy ride": "Sortie facile à vélo",
  "Easy swim": "Nage facile",
  "Easy paddle": "Canoë facile",
  "Bike intervals": "Fractionné à vélo",
  "Swim sets": "Séries de nage",
  "Paddle intervals": "Fractionné en canoë",
  "Brisk walk uphill": "Marche rapide en montée",
  "Brisk walk": "Marche rapide",
  "Climb outing": "Sortie en montée",
  "A ride today marks the day done, even a shorter one.":
    "Une sortie à vélo aujourd'hui valide le jour, même plus courte.",
  "A swim today marks the day done, even a shorter one.":
    "Une nage aujourd'hui valide le jour, même plus courte.",
  "A paddle today marks the day done, even a shorter one.":
    "Une sortie en canoë aujourd'hui valide le jour, même plus courte.",
  "A hike today marks the day done, even with less climb.":
    "Une randonnée aujourd'hui valide le jour, même avec moins de dénivelé.",
  "A hike today marks the day done, even a shorter one.":
    "Une randonnée aujourd'hui valide le jour, même plus courte.",
  "A walk today marks the day done, even a shorter one.":
    "Une marche aujourd'hui valide le jour, même plus courte.",
  "Toward {target}, week {n} of {total}.":
    "Vers les {target}, semaine {n} sur {total}.",
  "Go to the day · {amount}": "Aller au jour · {amount}",
  "Look for at least {m} m of climb": "Cherche au moins {m} m de dénivelé",
  "Record freely and see how much climb is left.":
    "Enregistre librement et vois combien de dénivelé il reste.",
  "Draw draws the hike with its distance ({distance}); the climb depends on where you start. Or record freely and see how much climb is left.":
    "Draw dessine la randonnée avec sa distance ({distance}) ; le dénivelé dépend du départ. Ou enregistre librement et vois combien il en reste.",
  "Draw the hike · {distance}": "Dessine la randonnée · {distance}",
  "Record freely · {amount}": "Enregistrer librement · {amount}",
  "Draw draws {max} at most": "Draw dessine {max} au maximum",
  "Record freely and see how much is left to {amount}, or draw {max} of shape and do the rest freely.":
    "Enregistre librement et vois combien il reste jusqu'aux {amount}, ou dessine {max} de forme et fais le reste librement.",
  "Draw {max}": "Dessine {max}",
  "Record freely": "Enregistrer librement",
  "Today: {day}": "Aujourd'hui : {day}",
  "Already written from your runs: {amount} on {day}.":
    "Déjà écrit d'après tes courses : {amount} le {day}.",
  "Already written from your walks: {amount} on {day}.":
    "Déjà écrit d'après tes marches : {amount} le {day}.",
  "Already written from your hikes: {amount} on {day}.":
    "Déjà écrit d'après tes randonnées : {amount} le {day}.",
  "Already written from your rides: {amount} on {day}.":
    "Déjà écrit d'après tes sorties à vélo : {amount} le {day}.",
  "Already written from your swims: {amount} on {day}.":
    "Déjà écrit d'après tes nages : {amount} le {day}.",
  "Already written from your paddles: {amount} on {day}.":
    "Déjà écrit d'après tes sorties en canoë : {amount} le {day}.",
  Less: "Moins",
  "What trip do you want to do?": "Quelle sortie veux-tu faire ?",
  "How much climb in one day. The plan takes you there.":
    "Combien de dénivelé en une journée. Le plan t'y amène.",
  "Where do you want to get to?": "Jusqu'où veux-tu aller ?",
  "The distance of the plan's last day.": "La distance du dernier jour du plan.",
  Swimming: "Natation",
  Paddling: "Canoë",
  "Other@@target": "Autre",
  "Of climb uphill. 1000 m is, for example, a hut high above the village.":
    "De dénivelé en montée. 1000 m, c'est par exemple un refuge haut au-dessus du village.",
  "Just keep fit": "Juste rester en forme",
  "A plan that stays the same, with no target day":
    "Un plan qui reste le même, sans jour objectif",
  "Where do you swim?": "Où nages-tu ?",
  "How much climb do you do today?": "Combien de dénivelé fais-tu aujourd'hui ?",
  "The most of the last month, in one outing.":
    "Le plus du dernier mois, en une seule sortie.",
  "Where are you today?": "Où en es-tu aujourd'hui ?",
  "The longest you did in the last month without stopping.":
    "Le plus long fait le mois dernier sans t'arrêter.",
  "I'm starting from zero": "Je pars de zéro",
  "Starting from 200 m, on easy trails":
    "On commence à 200 m, sur des sentiers faciles",
  "Starting with walk-run: 1′ running and 2′ walking":
    "On commence en marche-course : 1′ de course et 2′ de marche",
  "Starting from {amount}": "On commence à {amount}",
  "By when?": "Pour quand ?",
  "When I'm ready": "Quand je suis prêt",
  "The plan counts the weeks by itself": "Le plan compte les semaines tout seul",
  "The plan counts the weeks by itself: {n} weeks":
    "Le plan compte les semaines tout seul : {n} semaines",
  "A date": "Une date",
  "A race, an outing: {day}": "Une course, une sortie : {day}",
  "In {have} weeks you get to {reach}.": "En {have} semaines tu arrives à {reach}.",
  "For {target} you need {needed} weeks, you have {have}.":
    "Pour {target} il faut {needed} semaines, tu en as {have}.",
  "Get to {reach}": "Arriver à {reach}",
  "Move the date": "Déplacer la date",
  "At most {n} weeks: choose a nearer date.":
    "Au plus {n} semaines : choisis une date plus proche.",
  "Toward {target}": "Vers les {target}",
  "{n} weeks. The climb grows by a tenth, every 4th lighter, the last day is the trip.":
    "{n} semaines. Le dénivelé augmente d'un dixième, une sur quatre plus légère, le dernier jour est la sortie.",
  "{n} weeks. The long one grows by a tenth, every 4th lighter, the last day is the race.":
    "{n} semaines. La sortie longue augmente d'un dixième, une sur quatre plus légère, le dernier jour est la course.",
  "Weeks: {first} · {second} · {third} … {last}":
    "Semaines : {first} · {second} · {third} … {last}",
  "Toward 5, 10, 21 or 42 km": "Vers 5, 10, 21 ou 42 km",
  "Toward 3.1 · 6.2 · 13.1 · 26.2 mi": "Vers 3,1 · 6,2 · 13,1 · 26,2 mi",
  "Walking and hiking": "Marche et randonnée",
  "Toward 10, 15, 20, 30 km": "Vers 10, 15, 20, 30 km",
  Cycling: "Vélo",
  "Road, gravel, MTB · toward 30–150 km": "Route, gravel, VTT · vers 30–150 km",
  "Swimming and paddling": "Natation et canoë",
  "Pool or open water": "Piscine ou eau libre",
  "Remind me at 8": "Rappelle-le-moi à 8 h",
  "Only on the plan's days": "Seulement les jours du plan",
  // src/gym/GymIntroSheet.tsx, GymDrawGuide.tsx (TASK-433 B, approved 2026-11-10)
  "Your plan, step by step": "Ton programme, étape par étape",
  "A minute to make it, then it guides you every time.":
    "Une minute pour le créer, puis il te guide à chaque fois.",
  "Choose your goal and days": "Choisis ton objectif et tes jours",
  "More muscle, more strength, tone up or get back in shape, 2 to 5 days.":
    "Plus de muscle, plus de force, tonifier ou retrouver la forme, de 2 à 5 jours.",
  "The plan is ready": "Le programme est déjà prêt",
  "Exercises, sets and reps proposed: touch an exercise to change it.":
    "Exercices, séries et répétitions proposés : touche un exercice pour le changer.",
  "The weeks change by themselves": "Les semaines changent d'elles-mêmes",
  "More load, more reps or weeks A / B. Here you find today's workout.":
    "Plus de charge, plus de répétitions ou semaines A / B. Ici, tu trouves la séance du jour.",
  "Create my plan": "Créer mon programme",
  "How plans work": "Comment marchent les programmes",
  // src/gym/RunDayEditor.tsx, runDay.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-433 C, approved 2026-11-10)
  "Go to the run · {amount}": "Aller à la course · {amount}",
  "Gym today instead": "Plutôt la salle aujourd'hui",
  "And running?": "Et la course ?",
  No: "Non",
  "Touch a day to change it: gym, run or rest.":
    "Touche un jour pour le changer : salle, course ou repos.",
  "Your week": "Ta semaine",
  "How much": "Combien",
  "The same every week.": "Pareil chaque semaine.",
  "Which run": "Quelle course",
  "With the weeks": "Au fil des semaines",
  minutes: "minutes",
  "{values}; week {n}: {last} to recover":
    "{values} ; semaine {n} : {last} pour récupérer",
  "Easy run": "Course lente",
  Intervals: "Fractionné",
  "Easy, at a pace you can talk at.": "Facile, à une allure où tu peux parler.",
  "Easy@@run": "Lente",
  "Fast stretches with a slow jog between.":
    "Des portions rapides avec un footing lent entre deux.",
  "Long@@run": "Longue",
  "Longer than the others, slowly.": "Plus longue que les autres, doucement.",
  "easy, you can talk": "facile, tu parles",
  "fast + recovery": "rapide + récup",
  "more km, slowly": "plus de km, doucement",
  "more miles, slowly": "plus de miles, doucement",
  Workout: "Séance",
  "Only sets logged live count.": "Seules les séries notées en direct comptent.",
  // src/screens/ChooseScreen.tsx (TASK-375)
  "No shapes on the slopes: MuW records your day.":
    "Pas de formes sur les pistes : MuW enregistre ta journée.",
  Title: "Titre",
  "Give it a name": "Donne-lui un nom",
  "How did it go?": "Comment ça s'est passé ?",
  Activity: "Activité",
  Everyone: "Tout le monde",
  "Only me": "Moi seulement",
  "Who can see it": "Qui peut la voir",
  "Tag people": "Identifier des personnes",
  "Remove photo {n}": "Retirer la photo {n}",
  "Add photo": "Ajouter une photo",
  "This photo could not be kept on the phone. Try again.":
    "Cette photo n'a pas pu être gardée sur le téléphone. Réessaie.",

  // «Explore»: src/explore/* (TASK-210, parte C)
  "ASK FOR A ROUTE": "DEMANDER UN PARCOURS",
  "A shape through real places {place}. Tap one to make it.":
    "Une forme à travers de vrais lieux {place}. Touches-en une pour la créer.",
  Food: "Gastronomie",
  "Famous Places": "Lieux célèbres",
  Romantic: "Romantique",
  "Best Views": "Belles vues",
  Shopping: "Shopping",
  Culture: "Culture",
  Nightlife: "Vie nocturne",
  "Hidden Gems": "Coins cachés",
  Running: "Course",
  Walking: "Promenade",
  Family: "Famille",
  Photography: "Photographie",
  "Local Experience": "Vie locale",
  "More categories": "Plus de catégories",
  "More…": "Plus…",
  "{count} more": "{count} de plus",
  "OR IN YOUR WORDS": "OU AVEC TES MOTS",
  "From {where}. Name a city in the words to go elsewhere.":
    "Départ {where}. Nomme une ville dans les mots pour aller ailleurs.",
  "Make my route": "Créer mon parcours",
  "EXAMPLES IN {city}": "EXEMPLES À {city}",
  "No recommended routes here yet: shapes of {distance} from the centre, drawn now.":
    "Pas encore de parcours recommandés ici : des formes de {distance} depuis le centre, dessinées maintenant.",
  "Three first, more while you choose.":
    "Trois d'abord, d'autres pendant que tu choisis.",
  "Starting within {distance} of {place}": "Départ à moins de {distance} de {place}",
  "your start": "ton départ",
  "Loading routes…": "Chargement des parcours…",
  "Choose a start first: the routes are the ones near it.":
    "Choisis d'abord un départ : les parcours sont ceux à proximité.",
  "The routes could not load. Check the connection and try again.":
    "Les parcours n'ont pas pu se charger. Vérifie la connexion et réessaie.",
  // src/explore/IdeasFromEurope.tsx, themedIdeas.ts, ThemedCard.tsx: our ideas
  "IDEAS FROM EUROPE": "IDÉES D'EUROPE",
  "Make it near me": "Le faire près de moi",
  Rome: "Rome",
  Paris: "Paris",
  London: "Londres",
  Barcelona: "Barcelone",
  Amsterdam: "Amsterdam",
  Lisbon: "Lisbonne",
  Prague: "Prague",
  Berlin: "Berlin",
  // src/explore/presets.ts: the cities to tap in «Explore» (TASK-508)
  "New York": "New York",
  Tokyo: "Tokyo",
  Milan: "Milan",
  Torino: "Turin",
  Dubai: "Dubaï",
  Sydney: "Sydney",
  "San Francisco": "San Francisco",
  "Getting directions…": "Récupération de l'itinéraire…",
  CITY: "VILLE",
  "Type a city or a place": "Saisis une ville ou un lieu",
  "No city or place matches “{typed}”.":
    "Aucune ville ni aucun lieu ne correspond à « {typed} ».",
  "The search did not answer. Try again.": "La recherche n'a pas répondu. Réessaie.",
  "A city you chose before": "Une ville choisie auparavant",
  "The routes near your start": "Les parcours près de ton départ",
  "{title} · {city} · looks {percent}% like it":
    "{title} · {city} · ressemble à {percent} %",
  "Loading the route…": "Chargement du parcours…",
  "The route could not load. Try again.":
    "Le parcours n'a pas pu se charger. Réessaie.",
  "Drawing a {distance} {title}…": "Dessin de {title} sur {distance}…",
  "The GPX could not be made. Try again.": "Le GPX n'a pas pu être créé. Réessaie.",
  "It passes by none of the {found} {theme} found: the shape did not fit near them.":
    "Il ne passe par aucun des {found} {theme} trouvés : la forme ne tenait pas à proximité.",
  "Passes by {passed} of the {found} {theme} found:":
    "Passe par {passed} des {found} {theme} trouvés :",
  "Back to Explore": "Retour à Explore",
  "MEANWHILE, FROM THE FEED": "EN ATTENDANT, DEPUIS LE FEED",
  "The first time in a city the map has to download: it can take a minute. The shapes show up above as they are ready.":
    "La première fois dans une ville, la carte doit se télécharger : cela peut prendre une minute. Les formes apparaissent ci-dessus dès qu'elles sont prêtes.",
  "The shapes of this city are ready above.":
    "Les formes de cette ville sont prêtes ci-dessus.",
  "Maps: {credit}": "Cartes : {credit}",
  "City centre": "Centre-ville",
  "The API did not answer. Check the connection and try again.":
    "Le serveur n'a pas répondu. Vérifie la connexion et réessaie.",
  "The map of this area could not be loaded for directions. Try again later.":
    "La carte de cette zone n'a pas pu se charger pour l'itinéraire. Réessaie plus tard.",
  "This route is not on the map the API has: it has no directions.":
    "Ce parcours n'est pas sur la carte du serveur : il n'a pas d'itinéraire.",
  "The directions could not be found. Try again.":
    "L'itinéraire n'a pas été trouvé. Réessaie.",
  "The API answered without directions. It may be out of date.":
    "Le serveur a répondu sans itinéraire. Il n'est peut-être pas à jour.",
  "near your start": "près de toi",
  "near {place}": "près de {place}",
  "in {city}": "à {city}",
  "e.g. a romantic heart, famous places, food 8 km":
    "ex. un cœur romantique, lieux célèbres, gastronomie 8 km",
  "e.g. a romantic heart in {city}, 8 km": "ex. un cœur romantique à {city}, 8 km",
  // «Sport»: src/settings/{SportSetting,SportButton}.tsx, sport.ts, and the voice
  // of «Data»: src/voice/VoiceSetting.tsx (TASK-210, parte E)
  SPORT: "SPORT",
  Soon: "Bientôt",
  "{sport}, coming soon": "{sport}, bientôt disponible",
  "Sport, {sport}": "Sport, {sport}",
  "Changes the sport": "Change le sport",
  // The families of the sport panel: src/settings/sportFamilies.ts
  "On foot": "À pied",
  "On wheels": "Sur roues",
  "Other@@sport": "Autres",
  Sport: "Sport",
  Default: "Par défaut",
  "Voice language and voice: {language}, {voice}":
    "Langue et voix : {language}, {voice}",
  "Changes the language and the voice": "Change la langue et la voix",
  Listen: "Écouter",
  "Says a turn with this voice": "Annonce un virage avec cette voix",
  "Turn on Voice to listen": "Active « Voix » pour écouter",
  "App language": "Langue de l'app",
  "This phone did not list its voices: its own voice speaks.":
    "Ce téléphone n'a pas listé ses voix : c'est sa propre voix qui parle.",
  "This phone has no {language} voice: the voice speaks English.":
    "Ce téléphone n'a pas de voix pour {language} : la voix parle anglais.",
  "{language} · Enhanced": "{language} · Améliorée",

  // The titles of the three pages: src/screens/pageTitles.ts (TASK-210, parte G)
  Feed: "Fil",
  Draw: "Dessiner",
  Explore: "Explorer",

  // src/feed/FeedPost.tsx (TASK-118: a member's drawing without a place)
  "{user}: {title}. {facts}.": "{user} : {title}. {facts}.",

  // The shapes' names, the map and «Explore»: src/route/shapeWords.ts,
  // src/map/mapPage.ts, src/explore/{ExploreScreen,ThemedCard}.tsx
  // (TASK-210, parte F)
  "{list} or {last}": "{list} ou {last}",
  "Start here": "Départ ici",
  "NEAR {city}": "PRÈS DE {city}",
  here: "ici",

  // src/explore/RecommendedRow.tsx (TASK-092)
  RECOMMENDED: "RECOMMANDÉS",

  // src/social/ReportMenu.tsx, BlockedPeople.tsx (TASK-121: report and block)
  More: "Plus",
  "Report or block": "Signaler ou bloquer",
  Report: "Signaler",
  "Block {user}": "Bloquer {user}",
  "Why are you reporting this?": "Pourquoi signales-tu ceci ?",
  Spam: "Spam",
  "Offensive or hateful": "Offensant ou haineux",
  "Harassment or bullying": "Harcèlement ou intimidation",
  "Nudity or sexual content": "Nudité ou contenu sexuel",
  "Something else": "Autre chose",
  "Remove my tag": "Retirer mon identification",
  "Your tag was removed.": "Ton identification a été retirée.",
  "Thanks for telling us. We will look at it.":
    "Merci de nous l'avoir signalé. Nous allons vérifier.",
  "Block {user}?": "Bloquer {user} ?",
  "You will not see each other's drawings, comments, messages or profile, any follow between you ends, the tags between you are removed and your conversation is deleted. They are not told.":
    "Vous ne verrez plus les dessins, commentaires, messages ni le profil l'un de l'autre, tout abonnement entre vous prend fin, les identifications entre vous sont retirées et votre conversation est supprimée. La personne n'est pas prévenue.",
  Block: "Bloquer",
  "Sending…": "Envoi…",
  "This is not available any more.": "Ce n'est plus disponible.",
  "Blocked people": "Personnes bloquées",
  "You have not blocked anyone.": "Tu n'as bloqué personne.",
  Unblock: "Débloquer",
  "Unblock {name}": "Débloquer {name}",
  "You blocked {user}. Unblock them from Blocked people in Settings.":
    "Tu as bloqué {user}. Tu peux le débloquer dans Personnes bloquées, dans Réglages.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts (TASK-262: push sent)
  "Push notifications tell you at once about follow requests, new followers, reactions, comments and tags. Email notifications sends the same news in one email a day at most. Email when I'm away: one email if you don't open MuW for 2 weeks.":
    "Les notifications push te préviennent tout de suite des demandes de suivi, des nouveaux abonnés, des réactions, des commentaires et des identifications. Les Notifications par e-mail envoient les mêmes nouvelles dans un e-mail par jour au plus. E-mail en cas d'absence : un e-mail si tu n'ouvres pas MuW pendant 2 semaines.",
  "Push notifications are off. Tap to turn them on.":
    "Les notifications push sont désactivées. Touche pour les activer.",
  "Notifications are off for MuW on this phone. Allow them in Settings to turn this on.":
    "Les notifications de MuW sont désactivées sur ce téléphone. Autorise-les dans Réglages pour les activer.",

  // src/paddle/PaddleExplore.tsx (TASK-269)
  Lakes: "Lacs",
  Sea: "Mer",
  "Suggested near {place}": "Suggérés près de {place}",
  "Suggested near where you usually start": "Suggérés près de ton départ habituel",
  "Suggested near your start": "Suggérés près de ton départ",

  // src/stretch (TASK-285 part B)
  "Quad stretch": "Étirement du quadriceps",
  "Stand tall. Pull one heel toward your glutes, knees together.":
    "Debout, bien droit. Ramène un talon vers la fesse, genoux serrés.",
  "Hamstring stretch": "Étirement des ischio-jambiers",
  "Put one heel forward, toes up. Lean from the hips, back straight.":
    "Un talon devant, pointe vers le haut. Penche-toi depuis les hanches, dos droit.",
  "Calf stretch": "Étirement du mollet",
  "Step back, heel down. Lean toward the wall until the calf pulls.":
    "Un pas en arrière, talon au sol. Penche-toi vers le mur jusqu'à sentir le mollet.",
  "Hip flexor stretch": "Étirement des fléchisseurs de hanche",
  "Kneel on one knee. Push your hips forward, chest up.":
    "Un genou au sol. Pousse le bassin vers l'avant, poitrine haute.",
  "Glute stretch": "Étirement du fessier",
  "Cross one ankle over the other knee. Sit back as if into a chair.":
    "Croise une cheville sur l'autre genou. Assieds-toi en arrière comme sur une chaise.",
  // src/stretch, the routines (TASK-466 part B)
  "Neck stretch": "Étirement du cou",
  "Stand tall. Let your chin drop toward your chest, shoulders low.":
    "Tiens-toi droit. Laisse le menton descendre vers la poitrine, épaules basses.",
  "Overhead reach": "Étirement vers le haut",
  "Reach both arms up high. Grow tall, chest open.":
    "Lève les deux bras bien haut. Grandis-toi, poitrine ouverte.",
  "Shoulder stretch": "Étirement de l'épaule",
  "Bring one arm across your chest. Pull it in with the other hand.":
    "Passe un bras devant la poitrine. Ramène-le avec l'autre main.",
  "Chest opener": "Ouverture de la poitrine",
  "Clasp your hands behind your back. Lift them a little, chest out.":
    "Joins les mains dans le dos. Lève-les un peu, poitrine en avant.",
  "Triceps stretch": "Étirement du triceps",
  "Raise one elbow, hand down your back. Press the elbow back gently.":
    "Lève un coude, la main dans le dos. Pousse doucement le coude vers l'arrière.",
  "Upper back stretch": "Étirement du haut du dos",
  "Reach your arms forward, hands together. Round your back, head down.":
    "Tends les bras devant toi, mains jointes. Arrondis le dos, tête basse.",
  "Forward fold": "Flexion avant",
  "Fold forward from the hips. Let your arms hang, knees soft.":
    "Penche-toi en avant depuis les hanches. Laisse pendre les bras, genoux souples.",
  "Cat stretch": "Posture du chat",
  "On hands and knees. Round your back up, let your head drop.":
    "À quatre pattes. Arrondis le dos vers le haut, laisse tomber la tête.",
  "Child's pose": "Posture de l'enfant",
  "Sit back on your heels. Reach your arms forward, forehead down.":
    "Assieds-toi sur les talons. Tends les bras devant, le front vers le sol.",
  "Knee hug": "Genou à la poitrine",
  "Stand on one leg. Hug the other knee to your chest.":
    "Tiens-toi sur une jambe. Ramène l'autre genou contre la poitrine.",
  // src/stretch, the new exercises (TASK-520 part B)
  "Thread the needle": "Enfiler l'aiguille",
  "On all fours, slide one arm under your body. Rest your shoulder down.":
    "À quatre pattes, glisse un bras sous le corps. Pose l'épaule au sol.",
  "Side child's pose": "Posture de l'enfant sur le côté",
  "From child's pose, walk both hands to one side. Breathe into your ribs.":
    "Depuis la posture de l'enfant, déplace les mains d'un côté. Respire dans les côtes.",
  "Wrist stretch, palm up": "Étirement du poignet, paume vers le haut",
  "Arm straight, palm up. Gently pull your fingers back with the other hand.":
    "Bras tendu, paume vers le haut. Tire doucement les doigts vers toi avec l'autre main.",
  "Wrist stretch, palm down": "Étirement du poignet, paume vers le bas",
  "Arm straight, palm down. Gently press the back of your hand toward you.":
    "Bras tendu, paume vers le bas. Pousse doucement le dos de la main vers toi.",
  "Biceps stretch": "Étirement du biceps",
  "Palm on a wall behind you, arm straight. Turn your chest away.":
    "Paume contre un mur derrière toi, bras tendu. Tourne la poitrine de l'autre côté.",
  "Doorway chest stretch": "Étirement de la poitrine à la porte",
  "Forearm on a door frame, elbow at shoulder height. Step through gently.":
    "Avant-bras contre le cadre de la porte, coude à hauteur d'épaule. Avance doucement d'un pas.",
  Sphinx: "Sphinx",
  "Lie on your belly, forearms down. Lift your chest gently.":
    "Allonge-toi sur le ventre, avant-bras au sol. Soulève doucement la poitrine.",
  "Seated twist": "Torsion assise",
  "Sit tall, one knee bent over the other leg. Turn toward the bent knee.":
    "Assieds-toi bien droit, un genou plié par-dessus l'autre jambe. Tourne vers le genou plié.",
  "Lizard lunge": "Fente du lézard",
  "From a low lunge, both hands inside your front foot. Sink your hips.":
    "Depuis une fente basse, les deux mains à l'intérieur du pied avant. Laisse descendre les hanches.",
  "Deep squat": "Squat profond",
  "Feet wide, sink low, heels down. Elbows press your knees open.":
    "Pieds écartés, descends bas, talons au sol. Les coudes écartent les genoux.",
  "Seated figure four": "Figure en quatre assise",
  "Sit on a chair, ankle over the other knee. Lean forward, back long.":
    "Assis sur une chaise, une cheville sur l'autre genou. Penche-toi en avant, dos long.",
  "Bent-knee calf stretch": "Mollet genou plié",
  "Step back, bend both knees. Keep the back heel down.":
    "Recule d'un pas, plie les deux genoux. Garde le talon arrière au sol.",
  "90/90 hips": "Hanches 90/90",
  "Sit with both knees bent at right angles, one in front, one to the side. Sit tall.":
    "Assieds-toi, les deux genoux pliés à angle droit, l'un devant, l'autre sur le côté. Dos droit.",
  "Figure four": "Figure en quatre",
  "On your back, ankle over the other knee. Pull that thigh toward you.":
    "Sur le dos, une cheville sur l'autre genou. Tire cette cuisse vers toi.",
  Pigeon: "Pigeon",
  "Front shin across your mat, back leg long. Fold forward over it.":
    "Tibia avant en travers du tapis, jambe arrière allongée. Penche-toi en avant par-dessus.",
  "Seated forward fold": "Flexion avant assise",
  "Sit with legs straight. Fold forward from your hips, back long.":
    "Assieds-toi jambes tendues. Penche-toi en avant depuis les hanches, dos long.",
  "Lying hamstring stretch": "Étirement des ischio-jambiers allongé",
  "On your back, raise one straight leg. Hold behind your thigh.":
    "Sur le dos, lève une jambe tendue. Tiens-la derrière la cuisse.",
  "Side-lying quad": "Quadriceps allongé sur le côté",
  "Lie on your side. Pull your top heel toward your glutes.":
    "Allonge-toi sur le côté. Ramène le talon du dessus vers la fesse.",
  "Half split": "Demi-grand écart",
  "Kneel, front leg straight, toes up. Fold over it with a long back.":
    "À genoux, jambe avant tendue, orteils vers le haut. Penche-toi dessus, dos long.",
  "Toe stretch": "Étirement des orteils",
  "Kneel with your toes tucked under. Sit back gently on your heels.":
    "À genoux, orteils retournés au sol. Assieds-toi doucement sur les talons.",
  "Shin stretch": "Étirement du tibia",
  "Kneel with the tops of your feet flat. Sit back on your heels.":
    "À genoux, dessus des pieds à plat. Assieds-toi sur les talons.",
  "Downward dog": "Chien tête en bas",
  "Hands and feet down, hips high. Press your heels toward the floor.":
    "Mains et pieds au sol, hanches hautes. Pousse les talons vers le sol.",
  "Legs up the wall": "Jambes au mur",
  "Lie down with your legs resting up a wall. Arms relaxed.":
    "Allonge-toi, jambes posées en haut contre un mur. Bras détendus.",
  "Resting breath": "Respiration au repos",
  "Lie on your back, eyes closed. Breathe slowly into your belly.":
    "Allonge-toi sur le dos, yeux fermés. Respire lentement par le ventre.",
  "Chin tuck": "Rétraction du menton",
  "Draw your chin straight back, then release. Eyes forward.":
    "Recule le menton bien droit, puis relâche. Regard devant.",
  "Arm circles": "Cercles de bras",
  "Swing your arms in big, slow circles. Change direction halfway.":
    "Fais de grands cercles lents avec les bras. Change de sens à mi-parcours.",
  "Shoulder rolls": "Roulements d'épaules",
  "Roll your shoulders up, back and down. Slow and wide.":
    "Roule les épaules vers le haut, l'arrière et le bas. Lentement, en grand.",
  "Wrist circles": "Cercles de poignets",
  "Make slow circles with both wrists. Change direction halfway.":
    "Fais des cercles lents avec les deux poignets. Change de sens à mi-parcours.",
  "Cat–cow": "Chat-vache",
  "On all fours, round your back, then let it dip. Move with your breath.":
    "À quatre pattes, arrondis le dos, puis laisse-le se creuser. Bouge avec la respiration.",
  "Pelvic tilt": "Bascule du bassin",
  "Lie on your back, knees bent. Press your lower back down, then release.":
    "Allonge-toi sur le dos, genoux pliés. Plaque le bas du dos au sol, puis relâche.",
  Bridge: "Pont",
  "On your back, knees bent. Lift your hips, then lower slowly.":
    "Sur le dos, genoux pliés. Soulève les hanches, puis redescends lentement.",
  "Leg swings": "Balancements de jambe",
  "Hold on to something. Swing one leg forward and back, relaxed.":
    "Tiens-toi à quelque chose. Balance une jambe d'avant en arrière, détendue.",
  "Lunge with reach": "Fente bras levés",
  "Step into a lunge and reach both arms up. Step back and switch.":
    "Avance en fente et lève les deux bras. Reviens et change.",
  "Calf raises": "Montées sur pointes",
  "Rise onto your toes, then lower slowly. Hold on if you need to.":
    "Monte sur la pointe des pieds, puis redescends lentement. Tiens-toi si besoin.",
  "Ankle circles": "Cercles de cheville",
  "Lift one foot and draw slow circles with your ankle.":
    "Soulève un pied et dessine des cercles lents avec la cheville.",
  Inchworm: "Chenille",
  "Fold down, walk your hands out to a plank, then walk them back.":
    "Penche-toi, avance les mains jusqu'à la planche, puis reviens.",
  "Neck side tilt": "Inclinaison latérale du cou",
  "Tilt one ear toward your shoulder. Keep both shoulders low.":
    "Incline une oreille vers l'épaule. Garde les deux épaules basses.",
  "Neck turn": "Rotation du cou",
  "Turn your head to look over one shoulder. Chin level.":
    "Tourne la tête pour regarder par-dessus une épaule. Menton droit.",
  "Goalpost arms": "Bras en chandelier",
  "Elbows at shoulder height, hands up. Draw your elbows back, chest open.":
    "Coudes à hauteur d'épaules, mains vers le haut. Tire les coudes en arrière, poitrine ouverte.",
  "Standing side bend": "Flexion latérale debout",
  "Reach one arm overhead and lean to the other side. Hips still.":
    "Lève un bras au-dessus de la tête et penche-toi de l'autre côté. Hanches immobiles.",
  "Lying twist": "Torsion allongée",
  "Lying down, drop both knees to one side. Shoulders stay on the floor.":
    "Allongé, laisse tomber les deux genoux d'un côté. Les épaules restent au sol.",
  "Sit with the soles of your feet together. Let your knees fall open.":
    "Assieds-toi, plantes des pieds jointes. Laisse les genoux s'ouvrir.",
  Frog: "Grenouille",
  "On all fours, knees wide. Push your hips gently back.":
    "À quatre pattes, genoux écartés. Pousse doucement les hanches vers l'arrière.",
  "Side lunge": "Fente latérale",
  "Feet wide, shift your weight into one bent knee. Other leg straight.":
    "Pieds écartés, porte le poids sur un genou plié. L'autre jambe tendue.",
  "Wide-leg forward fold": "Flexion avant jambes écartées",
  "Feet wide, fold forward from the hips. Hands to the floor.":
    "Pieds écartés, penche-toi en avant depuis les hanches. Mains au sol.",
  "Arm openers": "Ouvertures de bras",
  "Hug yourself, then open your arms wide. Squeeze your shoulder blades.":
    "Enlace-toi, puis ouvre grand les bras. Serre les omoplates.",
  "Open book": "Livre ouvert",
  "Lie on your side, knees bent. Open your top arm wide and follow it with your eyes.":
    "Allonge-toi sur le côté, genoux pliés. Ouvre grand le bras du dessus et suis-le du regard.",
  "Trunk turns": "Rotations du buste",
  "Feet wide, turn your upper body side to side. Let your arms swing.":
    "Pieds écartés, tourne le buste d'un côté à l'autre. Laisse les bras se balancer.",
  "Knee sways": "Balancement des genoux",
  "Lying, knees bent and feet wide. Let your knees sway side to side.":
    "Allongé, genoux pliés et pieds écartés. Laisse les genoux se balancer d'un côté à l'autre.",
  "Hip circles": "Cercles de hanches",
  "Hands on hips, draw big slow circles. Change direction halfway.":
    "Mains sur les hanches, dessine de grands cercles lents. Change de sens à mi-parcours.",
  // end of TASK-520 part B
  // src/yoga/exercisesYoga.ts (TASK-531 part A: the yoga poses, approved by the user
  // on 2026-12-02; Mountain, Chair, Dolphin, Boat and Fish are already above)
  "Warrior I": "Guerrier I",
  "Warrior II": "Guerrier II",
  "Warrior III": "Guerrier III",
  "Reverse warrior": "Guerrier inversé",
  Triangle: "Triangle",
  "Extended side angle": "Angle latéral étiré",
  Pyramid: "Pyramide",
  "Low lunge": "Fente basse",
  "High lunge": "Fente haute",
  Goddess: "Déesse",
  Tree: "Arbre",
  Eagle: "Aigle",
  "Half moon": "Demi-lune",
  Dancer: "Danseur",
  Plank: "Planche",
  "Low plank": "Planche basse",
  "Side plank": "Planche latérale",
  Cobra: "Cobra",
  "Upward dog": "Chien tête en haut",
  Locust: "Sauterelle",
  Bow: "Arc",
  Camel: "Chameau",
  "Puppy pose": "Posture du chiot",
  "Easy seat": "Assise facile",
  Staff: "Bâton",
  "Head to knee": "Tête au genou",
  "Cow face": "Tête de vache",
  Hero: "Héros",
  "Reverse table": "Table inversée",
  "Happy baby": "Bébé heureux",
  "Reclined butterfly": "Papillon allongé",
  Crow: "Corbeau",
  "Stand tall, feet together, arms by your sides. Grow up through the top of your head.":
    "Tiens-toi bien droit, pieds joints, bras le long du corps. Grandis-toi par le sommet de la tête.",
  "Bend your knees as if sitting back on a chair. Reach your arms up.":
    "Plie les genoux comme pour t'asseoir sur une chaise. Lève les bras.",
  "Step one foot back and bend your front knee. Hips face forward, arms up.":
    "Recule un pied et plie le genou avant. Hanches face à l'avant, bras levés.",
  "Feet wide, bend your front knee. Arms out level, look over your front hand.":
    "Pieds écartés, plie le genou avant. Bras tendus à l'horizontale, regarde au-delà de la main avant.",
  "Stand on one leg and tip forward. Back leg and body in one line.":
    "Debout sur une jambe, bascule vers l'avant. Jambe arrière et corps sur une même ligne.",
  "From warrior II, slide your back hand down the back leg. Reach your front arm up and back.":
    "Depuis le guerrier II, glisse la main arrière le long de la jambe arrière. Tends le bras avant vers le haut et l'arrière.",
  "Feet wide, both legs straight. Reach down to your front shin, other arm up.":
    "Pieds écartés, les deux jambes tendues. Descends la main vers le tibia avant, l'autre bras vers le haut.",
  "From warrior II, forearm on your front thigh. Reach your top arm over your ear.":
    "Depuis le guerrier II, avant-bras sur la cuisse avant. Tends le bras du haut par-dessus l'oreille.",
  "Take a short step back, both legs straight. Fold over your front leg with a long back.":
    "Fais un petit pas en arrière, les deux jambes tendues. Penche-toi sur la jambe avant, dos long.",
  "Front knee over the ankle, back knee on the floor. Lift your chest, arms up.":
    "Genou avant au-dessus de la cheville, genou arrière au sol. Soulève la poitrine, bras levés.",
  "Front knee bent, back leg straight, heel up. Reach your arms up.":
    "Genou avant plié, jambe arrière tendue, talon levé. Lève les bras.",
  "Feet wide, toes out. Bend your knees over your toes, elbows bent, palms forward.":
    "Pieds écartés, orteils vers l'extérieur. Plie les genoux au-dessus des orteils, coudes pliés, paumes vers l'avant.",
  "Stand on one leg, other foot on your calf or inner thigh, never on the knee. Hands together.":
    "Debout sur une jambe, l'autre pied sur le mollet ou l'intérieur de la cuisse, jamais sur le genou. Mains jointes.",
  "Cross one thigh over the other and sink. Cross your arms, elbows up.":
    "Croise une cuisse par-dessus l'autre et descends. Croise les bras, coudes vers le haut.",
  "Front hand on the floor, lift your back leg level. Open your chest to the side.":
    "Main avant au sol, lève la jambe arrière à l'horizontale. Ouvre la poitrine sur le côté.",
  "Stand on one leg and hold the other foot behind you. Kick into your hand and tip forward.":
    "Debout sur une jambe, attrape l'autre pied derrière toi. Pousse le pied dans la main et bascule vers l'avant.",
  "Hands under your shoulders, body in one line from head to heels. Keep your belly firm.":
    "Mains sous les épaules, corps sur une même ligne de la tête aux talons. Garde le ventre ferme.",
  "From plank, lower halfway down. Elbows close to your ribs.":
    "Depuis la planche, descends à mi-hauteur. Coudes près des côtes.",
  "From plank, turn onto one hand and the side of one foot. Top arm up.":
    "Depuis la planche, tourne-toi sur une main et le côté d'un pied. Bras du haut levé.",
  "Lie on your belly, hands under your shoulders. Lift your chest, elbows soft.":
    "Allonge-toi sur le ventre, mains sous les épaules. Soulève la poitrine, coudes souples.",
  "From your belly, press up with straight arms. Thighs off the floor, chest forward.":
    "Depuis le ventre, pousse sur les bras tendus. Cuisses décollées du sol, poitrine vers l'avant.",
  "Lie on your belly, arms by your sides. Lift your chest, arms and legs.":
    "Allonge-toi sur le ventre, bras le long du corps. Soulève la poitrine, les bras et les jambes.",
  "Lie on your belly and hold both ankles. Kick into your hands to lift chest and thighs.":
    "Allonge-toi sur le ventre et attrape les deux chevilles. Pousse les pieds dans les mains pour soulever la poitrine et les cuisses.",
  "Kneel tall, hands on your lower back. Lift your chest and lean back gently.":
    "À genoux, bien droit, mains sur le bas du dos. Soulève la poitrine et penche-toi doucement en arrière.",
  "Forearms on the floor, hips up and back. Let your head hang between your arms.":
    "Avant-bras au sol, hanches vers le haut et l'arrière. Laisse la tête pendre entre les bras.",
  "On all fours, walk your hands forward. Hips over your knees, chest toward the floor.":
    "À quatre pattes, avance les mains. Hanches au-dessus des genoux, poitrine vers le sol.",
  "Sit cross-legged, hands on your knees. Sit tall, shoulders soft.":
    "Assieds-toi jambes croisées, mains sur les genoux. Dos bien droit, épaules détendues.",
  "Sit with your legs straight ahead, hands by your hips. Sit tall, toes up.":
    "Assieds-toi jambes tendues devant toi, mains près des hanches. Dos bien droit, orteils vers le haut.",
  "Sit, lean back and lift your legs. Arms forward, chest open.":
    "Assieds-toi, penche-toi en arrière et lève les jambes. Bras vers l'avant, poitrine ouverte.",
  "One leg straight, other foot against your inner thigh. Fold over the straight leg.":
    "Une jambe tendue, l'autre pied contre l'intérieur de la cuisse. Penche-toi sur la jambe tendue.",
  "Stack one knee over the other. One arm up, one down, hands meet behind your back.":
    "Place un genou par-dessus l'autre. Un bras en haut, un en bas, les mains se rejoignent dans le dos.",
  "Kneel and sit back between your heels. Sit tall, hands on your thighs.":
    "À genoux, assieds-toi entre les talons. Dos bien droit, mains sur les cuisses.",
  "Sit, hands behind you, feet flat. Lift your hips level with your knees.":
    "Assieds-toi, mains derrière toi, pieds à plat. Soulève les hanches à hauteur des genoux.",
  "On your back, hold the outsides of your feet. Knees wide, toward your armpits.":
    "Sur le dos, attrape l'extérieur des pieds. Genoux écartés, vers les aisselles.",
  "On your back, soles together, knees fall open. Arms rest by your sides.":
    "Sur le dos, plantes des pieds jointes, les genoux s'ouvrent. Bras au repos le long du corps.",
  "On your back, forearms on the floor. Lift your chest; your weight stays on your forearms, not on your head.":
    "Sur le dos, avant-bras au sol. Soulève la poitrine ; le poids reste sur les avant-bras, pas sur la tête.",
  "Squat, hands on the floor, knees on your upper arms. Tip forward until your feet lift.":
    "Accroupis-toi, mains au sol, genoux sur le haut des bras. Bascule vers l'avant jusqu'à ce que les pieds décollent.",
  // end of TASK-531 part A
  // TASK-584 part A1
  "Half forward fold": "Demi-flexion avant",
  "Humble warrior": "Guerrier humble",
  "Revolved chair": "Chaise en torsion",
  "Revolved triangle": "Triangle en torsion",
  "Revolved high lunge": "Fente haute en torsion",
  "Revolved side angle": "Angle latéral en torsion",
  "Standing split": "Grand écart debout",
  "Hand to big toe": "Main au gros orteil",
  "Revolved half moon": "Demi-lune en torsion",
  Gate: "Porte",
  Tiger: "Tigre",
  Thunderbolt: "Diamant",
  "Half camel": "Demi-chameau",
  "Revolved low lunge": "Fente basse en torsion",
  "Three-legged dog": "Chien à trois pattes",
  "From a forward fold, lift your chest halfway, back flat, hands on your shins.":
    "Depuis la flexion avant, relève la poitrine à mi-hauteur, dos plat, mains sur les tibias.",
  "Step your feet wide and reach your arms out to the sides, like a star.":
    "Écarte largement les pieds et tends les bras sur les côtés, comme une étoile.",
  "From Warrior I, clasp your hands behind you and bow your chest inside the front knee.":
    "Depuis le Guerrier I, croise les mains dans le dos et descends la poitrine à l'intérieur du genou avant.",
  "Sit low in Chair, palms together, and twist to hook one elbow outside the opposite knee.":
    "Descends en Chaise, mains jointes, et tourne pour placer un coude à l'extérieur du genou opposé.",
  "Feet apart, hips facing forward. Bring the opposite hand to the front foot and reach the other arm up.":
    "Pieds écartés, hanches face à l'avant. Pose la main opposée près du pied avant et tends l'autre bras vers le haut.",
  "In a high lunge, palms together, twist toward the front leg, elbow outside the knee.":
    "En fente haute, mains jointes, tourne vers la jambe avant, coude à l'extérieur du genou.",
  "In a deep lunge, twist and bring the opposite hand down outside the front foot. Other arm up.":
    "En fente profonde, tourne et pose la main opposée à l'extérieur du pied avant. L'autre bras vers le haut.",
  "Fold forward on one leg, hands on the floor or shins, and lift the other leg high behind you.":
    "Penche-toi en avant sur une jambe, mains au sol ou sur les tibias, et lève haut l'autre jambe derrière toi.",
  "Stand on one leg, hold the other big toe and straighten that leg in front. A strap helps.":
    "Debout sur une jambe, attrape le gros orteil de l'autre et tends la jambe devant. Une sangle aide.",
  "Balance on one leg, the other lifted behind. Twist, opposite hand to the floor, other arm up.":
    "En équilibre sur une jambe, l'autre levée derrière. Tourne, main opposée au sol, l'autre bras en haut.",
  "Kneel, stretch one leg out to the side and lean over it, the other arm reaching overhead.":
    "À genoux, tends une jambe sur le côté et penche-toi dessus, l'autre bras tendu au-dessus de la tête.",
  "On hands and knees, reach one arm forward and the opposite leg back, long and level.":
    "À quatre pattes, tends un bras devant et la jambe opposée derrière, longs et à l'horizontale.",
  "Kneel and sit back on your heels, back tall, hands on your thighs. A cushion helps the knees.":
    "À genoux, assieds-toi sur les talons, dos droit, mains sur les cuisses. Un coussin soulage les genoux.",
  "Kneel, reach one hand back to the heel and the other arm up. Lift the chest.":
    "À genoux, porte une main vers le talon derrière et l'autre bras en haut. Ouvre la poitrine.",
  "Back knee down, twist toward the front leg, hand on the knee or the floor, other arm up.":
    "Genou arrière au sol, tourne vers la jambe avant, main sur le genou ou au sol, l'autre bras en haut.",
  "From Child's pose, hold your heels and roll forward onto the top of your head, hips up.":
    "Depuis la posture de l'enfant, tiens tes talons et roule vers l'avant sur le sommet du crâne, hanches en haut.",
  "From Downward dog, lift one leg high behind you, hips level.":
    "Depuis le Chien tête en bas, lève une jambe haut derrière toi, hanches à niveau.",
  // end of TASK-584 part A1
  // TASK-584 part A2
  "Half side plank": "Demi-planche latérale",
  "Eight points": "Huit points",
  "Forearm plank": "Planche sur les avant-bras",
  "Forearm side plank": "Planche latérale sur l'avant-bras",
  "Upward plank": "Planche inversée",
  "Half boat": "Demi-bateau",
  "Side crow": "Corbeau latéral",
  "Wild thing": "Wild thing",
  "Baby cobra": "Petit cobra",
  Crocodile: "Crocodile",
  "Supported bridge": "Pont soutenu",
  "Supported fish": "Poisson soutenu",
  Wheel: "Roue",
  "On one hand and the knee below it, the other leg long to the side. Lift your hips, top arm up.":
    "Sur une main et le genou en dessous, l'autre jambe longue sur le côté. Lève le bassin, bras du dessus en haut.",
  "From plank, lower knees, chest and chin to the floor. Hips stay up, elbows close to your ribs.":
    "Depuis la planche, descends genoux, poitrine et menton au sol. Le bassin reste haut, coudes près des côtes.",
  "On your forearms and toes, body in one line from head to heels. Elbows under your shoulders.":
    "Sur les avant-bras et la pointe des pieds, le corps aligné de la tête aux talons. Coudes sous les épaules.",
  "On one forearm, elbow under the shoulder, feet stacked. Lift your hips into one long line.":
    "Sur un avant-bras, coude sous l'épaule, pieds l'un sur l'autre. Lève le bassin pour former une longue ligne.",
  "Sit with legs long, hands behind you. Press up and lift your hips until your body is one straight line.":
    "Assieds-toi jambes tendues, mains derrière toi. Pousse et lève le bassin jusqu'à ce que le corps soit une ligne droite.",
  "Sit, lean back a little and lift your feet, knees bent, shins level. Arms reach forward.":
    "Assieds-toi, penche-toi un peu en arrière et lève les pieds, genoux pliés, tibias à l'horizontale. Bras devant.",
  "Squat and twist, hands on the floor beside you, knees on one upper arm. Tip forward, feet up.":
    "Accroupis-toi et tourne, mains au sol sur le côté, genoux sur un bras. Bascule en avant, pieds en l'air.",
  "From a side plank, step the top foot behind you and lift your hips high, top arm over your head.":
    "Depuis la planche latérale, pose le pied du dessus derrière toi et lève haut le bassin, bras du dessus au-dessus de la tête.",
  "Lie on your belly, hands by your chest. Lift your chest a little with your back, hands light.":
    "À plat ventre, mains près de la poitrine. Soulève un peu la poitrine avec le dos, mains légères.",
  "Lie on your belly, forehead on your stacked hands, legs relaxed. Breathe into your belly.":
    "À plat ventre, front sur les mains posées l'une sur l'autre, jambes relâchées. Respire dans le ventre.",
  "On your back, knees bent. Lift your hips and rest them on a block or cushion, arms by your sides.":
    "Sur le dos, genoux pliés. Lève le bassin et pose-le sur une brique ou un coussin, bras le long du corps.",
  "Lie back over a rolled blanket under your shoulder blades, head down. Arms open, palms up.":
    "Allonge-toi sur le dos, une couverture roulée sous les omoplates, tête au sol. Bras ouverts, paumes vers le haut.",
  "On your back, hands by your ears, feet flat. Press up into an arch, arms and legs straight.":
    "Sur le dos, mains près des oreilles, pieds à plat. Pousse en arche, bras et jambes tendus.",
  // end of TASK-584 part A2
  // TASK-584 part A3
  "Seated side bend": "Flexion latérale assise",
  "Seated cat-cow": "Chat-vache assis",
  Lion: "Lion",
  "Seated wide-angle fold": "Flexion jambes écartées assise",
  "Revolved head to knee": "Tête au genou en torsion",
  "Fire log": "Bûche de feu",
  "Half lotus": "Demi-lotus",
  "Garland twist": "Torsion en squat",
  "Reclined hero": "Héros allongé",
  "Supported shoulderstand": "Chandelle",
  Plow: "Charrue",
  "Headstand prep": "Préparation au poirier",
  "Ocean breath": "Respiration océane",
  "Alternate nostril breath": "Respiration alternée",
  "Bee breath": "Respiration de l'abeille",
  "Box breath": "Respiration carrée",
  "Cooling breath": "Respiration rafraîchissante",
  "Reclined eagle twist": "Torsion de l'aigle allongée",
  "Body scan": "Scan corporel",
  "Sit cross-legged, one hand on the floor beside you. Reach the other arm up and over.":
    "Assis en tailleur, une main au sol à côté de toi. Tends l'autre bras vers le haut et par-dessus.",
  "Sit cross-legged, hands on your knees. Breathing in, lift your chest; breathing out, round your back.":
    "Assis en tailleur, mains sur les genoux. En inspirant, lève la poitrine ; en expirant, arrondis le dos.",
  "Sit on your heels, hands on your knees. Breathe out hard through an open mouth, tongue out.":
    "Assis sur les talons, mains sur les genoux. Expire fort par la bouche ouverte, la langue sortie.",
  "Sit with your legs wide apart, toes up. Walk your hands forward and fold, back long.":
    "Assis jambes bien écartées, orteils vers le haut. Avance les mains et penche-toi, dos long.",
  "Sit with one leg out to the side, the other foot in. Lean over the long leg, top arm overhead.":
    "Assis, une jambe tendue sur le côté, l'autre pied rentré. Penche-toi sur la jambe tendue, bras au-dessus de la tête.",
  "Sit with your shins stacked, one ankle on the other knee. Sit tall or fold forward a little.":
    "Assis, tibias superposés, une cheville sur l'autre genou. Reste droit ou penche-toi un peu en avant.",
  "Sit cross-legged and lift one foot onto the opposite thigh. Sit tall, hands on your knees.":
    "Assis en tailleur, pose un pied sur la cuisse opposée. Tiens-toi droit, mains sur les genoux.",
  "In a deep squat, palms together, twist and hook one elbow outside the opposite knee.":
    "En squat profond, paumes jointes, tourne et place un coude à l'extérieur du genou opposé.",
  "Sit between your heels, then lean back onto your hands, elbows or the floor. Knees stay down.":
    "Assis entre les talons, descends en arrière sur les mains, les coudes ou le sol. Les genoux restent au sol.",
  "Legs up, hands on your back, weight on your shoulders. Not with neck pain, high blood pressure or pregnancy.":
    "Jambes en l'air, mains dans le dos, le poids sur les épaules. Pas en cas de douleur au cou, d'hypertension ou de grossesse.",
  "From shoulderstand, lower your feet behind your head. Not with neck pain, high blood pressure or pregnancy.":
    "Depuis la chandelle, descends les pieds derrière la tête. Pas en cas de douleur au cou, d'hypertension ou de grossesse.",
  "Head in your laced hands, hips high, walk your feet in. Not with neck pain, high blood pressure or pregnancy.":
    "Tête dans les mains croisées, bassin haut, rapproche les pieds. Pas en cas de douleur au cou, d'hypertension ou de grossesse.",
  "Sit tall. Breathe in and out through your nose, throat a little narrow, with a soft ocean sound.":
    "Assis bien droit. Inspire et expire par le nez, la gorge un peu serrée, avec un léger bruit de mer.",
  "Sit tall. Close one nostril, breathe in, switch and breathe out. Then in on that side and switch.":
    "Assis bien droit. Bouche une narine et inspire, change et expire. Puis inspire de ce côté et change.",
  "Sit tall, eyes closed. Breathe in through your nose, then hum softly as you breathe out.":
    "Assis bien droit, yeux fermés. Inspire par le nez, puis expire en bourdonnant doucement.",
  "Sit tall. Breathe in for four, hold for four, breathe out for four, hold for four.":
    "Assis bien droit. Inspire sur quatre temps, retiens sur quatre, expire sur quatre, retiens sur quatre.",
  "Sit tall. Breathe in through a rolled tongue or through your teeth, and out through your nose.":
    "Assis bien droit. Inspire par la langue roulée ou entre les dents, et expire par le nez.",
  "On your back, cross one thigh over the other and drop both knees to the side. Arms open.":
    "Sur le dos, croise une cuisse sur l'autre et laisse tomber les genoux sur le côté. Bras ouverts.",
  "Lie on your back, eyes closed. Move your attention slowly from your toes up to your head.":
    "Allongé sur le dos, yeux fermés. Fais passer ton attention lentement des orteils jusqu'à la tête.",
  // end of TASK-584 part A3
  // TASK-584 part B
  "Core strength": "Gainage",
  "Better balance": "Meilleur équilibre",
  "Open heart": "Cœur ouvert",
  Breathe: "Respire",
  Twists: "Torsions",
  "Arms and upside down": "Bras et inversions",
  "Yoga for cyclists": "Yoga pour cyclistes",
  "30-day journey": "Parcours de 30 jours",
  "From planks on your knees to Boat and Side plank, two weeks for a stronger middle.":
    "De la planche sur les genoux au Bateau et à la Planche latérale, deux semaines pour un centre plus fort.",
  "From Tree to Standing split, Hand to big toe and Half moon, ten days on one leg.":
    "De l'Arbre au Grand écart debout, à la Main au gros orteil et à la Demi-lune : dix jours sur une jambe.",
  "From Baby cobra to Camel and Wheel, one step at a time.":
    "Du Petit cobra au Chameau et à la Roue, pas à pas.",
  "Five minutes sitting tall, a new way of breathing each day.":
    "Cinq minutes assis bien droit, chaque jour une nouvelle façon de respirer.",
  "Standing, seated and lying twists for a spine that turns with ease.":
    "Des torsions debout, assises et allongées pour un dos qui tourne en douceur.",
  "Arms first, then Crow and the first upside-down poses. Not with neck pain, high blood pressure or pregnancy.":
    "D'abord les bras, puis le Corbeau et les premières inversions. Pas en cas de douleur au cou, d'hypertension ou de grossesse.",
  "Hips, thighs, back and neck after the bike, a week of gentle poses.":
    "Hanches, cuisses, dos et nuque après le vélo : une semaine de postures douces.",
  "A month through the whole catalogue: every week a new theme, from 10 to 20 minutes.":
    "Un mois dans tout le catalogue : chaque semaine un nouveau thème, de 10 à 20 minutes.",
  "Knees down": "Sur les genoux",
  "Full planks": "Planches complètes",
  "Boat and side plank": "Bateau et planche latérale",
  "Steady feet": "Pieds stables",
  "On one leg": "Sur une jambe",
  "Into Half moon": "Vers la Demi-lune",
  "Small backbends": "Petites flexions arrière",
  "Kneeling backbends": "Flexions arrière à genoux",
  "Toward the wheel": "Vers la roue",
  "A breath a day": "Une respiration par jour",
  "Standing twists": "Torsions debout",
  "Seated and lying": "Assis et allongé",
  "Strong arms": "Bras forts",
  "Crow and side crow": "Corbeau et corbeau latéral",
  "Upside down": "La tête en bas",
  "Hips and thighs": "Hanches et cuisses",
  "Back and neck": "Dos et nuque",
  Grounding: "Ancrage",
  "Building strength": "Construire la force",
  "Hips and heart": "Hanches et cœur",
  "Balance and twists": "Équilibre et torsions",
  "The whole month": "Tout le mois",
  // end of TASK-584 part B
  // src/stretch, the home and the category page (TASK-520 part D)
  "A good start to the day": "Un bon début de journée",
  "Wind down before sleep": "Détends-toi avant de dormir",
  "A break from sitting": "Une pause loin de la chaise",
  "A little of everything": "Un peu de tout",
  Gentle: "Doux",
  Intense: "Intense",
  "See the {count} exercises": "Voir les {count} exercices",
  Moments: "Moments",
  Sports: "Sports",
  Intimacy: "Intimité",
  "12 areas": "12 zones",
  "7 moments": "7 moments",
  "Before and after": "Avant et après",
  "Goals and gentle starts": "Objectifs et débuts en douceur",
  Before: "Avant",
  After: "Après",
  Neck: "Cou",
  Shoulders: "Épaules",
  "Arms & wrists": "Bras et poignets",
  Chest: "Poitrine",
  "Upper back": "Haut du dos",
  "Lower back": "Bas du dos",
  "Hips & pelvis": "Hanches et bassin",
  Glutes: "Fessiers",
  Legs: "Jambes",
  Calves: "Mollets",
  "Ankles & feet": "Chevilles et pieds",
  "Full body": "Tout le corps",
  Bedtime: "Avant de dormir",
  "Desk break": "Pause au bureau",
  "After sitting": "Après être resté assis",
  "After travel": "Après un voyage",
  Posture: "Posture",
  "Relax & breathe": "Détente et respiration",
  Skiing: "Ski",
  Snowboarding: "Snowboard",
  Motorbike: "Moto",
  Hiking: "Randonnée",
  Climbing: "Escalade",
  "Racket sports": "Sports de raquette",
  Golf: "Golf",
  "Football@@sport": "Football",
  "Before intimacy": "Avant l'intimité",
  "After intimacy": "Après l'intimité",
  "Hips, pelvis, lower back and breath": "Hanches, bassin, bas du dos et respiration",
  Beginners: "Débutants",
  "Joint mobility": "Mobilité articulaire",
  "Back care": "Soin du dos",
  "Touch your toes": "Touche tes orteils",
  "Splits@@stretch": "Grand écart",
  "Standing only": "Debout seulement",
  "Standing + floor": "Debout + sol",
  "Held stretches": "Étirements tenus",
  "Moving warm-up": "Échauffement en mouvement",
  "{seconds} s": "{seconds} s",
  "{seconds} s each side": "{seconds} s par côté",
  "This is not medical advice. If your back hurts, see a doctor.":
    "Ceci n'est pas un avis médical. Si tu as mal au dos, consulte un médecin.",
  "{count} sessions · {minutes} min": "{count} séances · {minutes} min",
  "{count} session · {minutes} min": "{count} séance · {minutes} min",
  "After your activity today": "Après ton activité du jour",
  // end of TASK-520 part D
  // src/stretch, the exercise's page (TASK-520 part E)
  "Breathe in": "Inspire",
  "Breathe out": "Expire",
  Hold: "Maintien",
  Sides: "Côtés",
  Position: "Position",
  Both: "Les deux",
  One: "Un seul",
  Standing: "Debout",
  Chair: "Chaise",
  Floor: "Sol",
  "How to": "Comment faire",
  "Good for": "Bon pour",
  "Try it · {minutes} min": "Essaie · {minutes} min",
  "Play@@timer": "Reprendre",
  // end of TASK-520 part E
  // src/stretch, «My routines» and the editor (TASK-466 part EB1, approved by the user on 2026-12-04: «Sì, approvo»)
  "My routines": "Mes routines",
  "New routine": "Nouvelle routine",
  "Edit routine": "Modifier la routine",
  "My routine": "Ma routine",
  "Add exercises": "Ajouter des exercices",
  "each side": "par côté",
  "Save routine": "Enregistrer la routine",
  "Delete routine": "Supprimer la routine",
  "Up to 20 exercises.": "Jusqu'à 20 exercices.",
  "You already have 20 routines: delete one to add this.":
    "Tu as déjà 20 routines : supprimes-en une pour ajouter celle-ci.",
  "Some exercises are from a newer MuW: update the app.":
    "Certains exercices viennent d'une version plus récente de MuW : mets l'app à jour.",
  // src/feed/RoutinePost*.tsx, AddToFeed (TASK-466 part EB2, English approved 2026-11-26, translations approved by the user on 2026-12-05: «Sì, approvo»)
  "Stretching routine": "Routine d'étirements",
  "Share one of your routines": "Partage une de tes routines",
  "Choose a routine": "Choisis une routine",
  "No routines yet: make one in Draw › Stretching.":
    "Aucune routine pour l'instant : crée-en une dans Dessiner › Étirements.",
  "Say something about this routine (optional)":
    "Dis quelque chose sur cette routine (facultatif)",
  "Do this routine": "Faire cette routine",
  "Save to my routines": "Enregistrer dans mes routines",
  "Added to your routines": "Ajoutée à tes routines",
  // end of TASK-466 part E
  Morning: "Matin",
  "After run": "Après la course",
  "After gym": "Après la salle",
  "How long?": "Combien de temps ?",
  // «Morning stretch» in «Settings» and its reminder (TASK-466 part D).
  "Morning stretch": "Étirements du matin",
  "{minutes} minutes to wake up your body. Tap to start.":
    "{minutes} minutes pour réveiller ton corps. Touche pour commencer.",
  "MuW can't read your phone's alarm. Set here the time it rings: {minutes} minutes later a reminder opens your Morning routine.":
    "MuW ne peut pas lire le réveil de ton téléphone. Règle ici l'heure à laquelle il sonne : {minutes} minutes plus tard, un rappel ouvre ta routine du matin.",
  "Alarm time": "Heure du réveil",
  Length: "Durée",
  Hour: "Heure",
  Minutes: "Minutes",
  "{index} of {total}": "{index} sur {total}",
  "Right side": "Côté droit",
  "Left side": "Côté gauche",
  "Switch sides": "Change de côté",
  End: "Terminer",
  "Next: {exercise}": "Ensuite : {exercise}",
  "{count} second left": "{count} seconde restante",
  "{count} seconds left": "{count} secondes restantes",
  "Stop if it hurts.": "Arrête si ça fait mal.",
  // «Draw»: src/route/samplePictures.ts (TASK-280)
  "Running shoe": "Basket",
  Dinosaur: "Dinosaure",
  Guitar: "Guitare",
  "Eiffel Tower": "Tour Eiffel",
  Rocket: "Fusée",
  Plane: "Avion",
  Balloon: "Ballon",
  Leaf: "Feuille",
  Mushroom: "Champignon",
  Car: "Voiture",
  "T-shirt": "T-shirt",
  Boot: "Botte",
  House: "Maison",
  Duck: "Canard",
  Trophy: "Trophée",
  Bone: "Os",

  // src/route/RoutePanel.tsx (TASK-340: first in «Draw», it opens the map
  // to draw on)
  Freehand: "À main levée",
  // src/mapdraw/DrawOnMap.tsx (TASK-281)
  Move: "Déplacer",
  "Draw with one finger. End where you started to close it. Two fingers move the map.":
    "Dessine avec un doigt. Termine là où tu as commencé pour la fermer. Deux doigts déplacent la carte.",
  "Each new line joins the drawing. Two fingers move the map.":
    "Chaque nouvelle ligne rejoint le dessin. Deux doigts déplacent la carte.",
  "Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize and turn it.":
    "Fais glisser la figure ou la carte. Garde le doigt immobile sur une ligne, puis fais glisser pour la plier. Deux doigts changent la taille et la font tourner.",
  // src/mapdraw/DrawOnMap.tsx (TASK-402)
  "Turn left 15 degrees": "Tourner de 15 degrés vers la gauche",
  "Turn right 15 degrees": "Tourner de 15 degrés vers la droite",
  "Angle, {deg} degrees. Double tap to type it":
    "Angle, {deg} degrés. Touche deux fois pour le saisir",
  // src/mapdraw/DrawOnMap.tsx (TASK-402 part B)
  "Change@@piece": "Changer",
  "Tap a piece to choose it, then drag, resize or turn it. Tap outside to take them all.":
    "Touche une pièce pour la choisir, puis fais-la glisser, redimensionne-la ou tourne-la. Touche à côté pour les prendre toutes.",
  "Delete piece": "Supprimer la pièce",
  "Up to 6 pieces in one drawing.": "Au plus 6 pièces dans un dessin.",
  Line: "Ligne",
  "Tap point after point. Tap the first point to close it, the last one to finish.":
    "Touche point après point. Touche le premier point pour la fermer, le dernier pour terminer.",
  "The outline cannot cross itself. Bend it less.":
    "Le contour ne peut pas se croiser. Plie-le moins.",
  Redo: "Rétablir",
  "Clear all": "Tout effacer",
  "Clear the whole drawing?": "Effacer tout le dessin ?",
  "+ photo": "+ photo",

  // src/screens/ChooseScreen.tsx, src/location/PickStart.tsx (TASK-292)
  "Choose on the map": "Choisir sur la carte",
  "Move the map to put the pin where you want to start.":
    "Déplace la carte pour mettre l'épingle là où tu veux partir.",

  // src/share/SharePost.tsx, src/share/videoFile.ts (TASK-295)
  "Export video": "Exporter la vidéo",
  "Making the video… {percent}%": "Création de la vidéo… {percent} %",
  "This phone cannot make the video.": "Ce téléphone ne peut pas créer la vidéo.",
  "The video could not be made. Try again.":
    "La vidéo n'a pas pu être créée. Réessaie.",

  // src/screens/pageTitles.ts, src/game/ (TASK-296: the shape game, «Play»)
  Play: "Jouer",
  "{distance} in total": "{distance} au total",
  "{distance} under {pace}": "{distance} sous {pace}",
  "Best {best} · target {target}": "Meilleur {best} · objectif {target}",
  "Longest run {distance}": "Plus longue course {distance}",
  "Unlocked {date}": "Débloquée {date}",
  "Sign in to collect shapes.": "Connecte-toi pour collectionner des formes.",
  "{distance} counted so far": "{distance} comptés jusqu'ici",
  "The game is not available right now.": "Le jeu n'est pas disponible pour le moment.",
  "New shape unlocked": "Nouvelle forme débloquée",
  "New shape unlocked: {name}": "Nouvelle forme débloquée : {name}",
  "It is in your collection.": "Elle est dans ta collection.",
  "See collection": "Voir la collection",
  // src/game/ (TASK-423 part D: the collections, the personal challenges,
  // the streak, the one list of «Challenges»)
  "One run of {distance}": "Une course de {distance}",
  "{name}, {unlocked} of {total} shapes": "{name}, {unlocked} formes sur {total}",
  "{unlocked} of {total} shapes": "{unlocked} formes sur {total}",
  "In progress": "En cours",
  Available: "Disponibles",
  Finished: "Terminés",
  "Nothing in progress.": "Rien en cours.",
  "Nothing finished yet.": "Rien de terminé pour l'instant.",
  "This week": "Cette semaine",
  "This month": "Ce mois-ci",
  "Shape completed": "Forme terminée",
  "Past monthly challenges": "Défis du mois passés",
  "Themes and winners of the past months": "Thèmes et gagnants des mois passés",
  "Other shapes": "Autres formes",
  Streak: "Série",
  "{count} outing a week": "{count} sortie par semaine",
  "{count} outings a week": "{count} sorties par semaine",
  "{count} week": "{count} semaine",
  "{count} weeks": "{count} semaines",
  "best {best}": "record {best}",
  "Kilometres this week": "Kilomètres de la semaine",
  "Active days": "Jours actifs",
  "Long outings": "Sorties longues",
  "Early bird": "Lève-tôt",
  Weekend: "Week-end",
  "Evening outings": "En soirée",
  "5 km pace": "Allure sur 5 km",
  "Long run": "Longue sortie",
  "Fast kilometre": "Kilomètre rapide",
  "10 km pace": "Allure sur 10 km",
  Double: "Doublé",
  "Kilometres this month": "Kilomètres du mois",
  "Long outings of the month": "Les longues du mois",
  "Active days of the month": "Jours actifs du mois",
  "Early riser": "Matinal",
  "Kilometres counted": "Kilomètres comptés",
  "Days with an outing": "Jours avec une sortie",
  "Outings of {distance} or more": "Sorties de {distance} ou plus",
  "Outings started before 8 am": "Sorties commencées avant 8 h",
  "Outings started after 7 pm": "Sorties commencées après 19 h",
  "Kilometres on Saturday and Sunday": "Kilomètres le samedi et le dimanche",
  "{distance} in one run, under the pace": "{distance} d'affilée, sous l'allure",
  "One outing of the distance": "Une sortie de cette distance",
  "Runs of {distance} or more": "Courses de {distance} ou plus",
  Bronze: "Bronze",
  Silver: "Argent",
  Gold: "Or",
  "No run of {distance} yet": "Pas encore de course de {distance}",
  "Week of {date}": "Semaine du {date}",
  "Month of {date}": "Mois du {date}",
  // src/game/goalText.ts, shapeProgress.ts (TASK-423 after use: the names
  // of the distances, the bar of a pace)
  "1 mile": "1 mile",
  "One half marathon": "Un semi-marathon",
  "One marathon": "Un marathon",
  "First run {distance} in one go · longest {longest}":
    "Cours d'abord {distance} d'affilée · jusqu'ici {longest}",
  "No time over {distance} yet": "Pas encore de temps sur {distance}",
  "Best {best} · {gap} to go": "Meilleur {best} · encore {gap}",
  // src/game/ (TASK-423 part E2a: the prizes in Play, the editions, the
  // unlock card of an edition or a collection)
  Prizes: "Récompenses",
  "Frames, titles and badges": "Cadres, titres et badges",
  "Prizes are not on this server yet.":
    "Les récompenses ne sont pas encore sur ce serveur.",
  "Silver editions: {count}": "Éditions argent : {count}",
  "Gold editions: {count}": "Éditions or : {count}",
  Frames: "Cadres",
  "Complete a collection to earn its frame.":
    "Complète une collection pour obtenir son cadre.",
  Titles: "Titres",
  Badges: "Badges",
  Earned: "Obtenu",
  "Complete the collection to earn it.": "Complète la collection pour l'obtenir.",
  "{collection} frame": "Cadre {collection}",
  "Bronze edition": "Édition bronze",
  "Silver edition": "Édition argent",
  "Gold edition": "Édition or",
  "{runs} of {need} runs for silver": "{runs} courses sur {need} pour l'argent",
  "{runs} of {need} runs for gold": "{runs} courses sur {need} pour l'or",
  Runner: "Coureur",
  Explorer: "Explorateur",
  Traveller: "Voyageur",
  Globetrotter: "Globe-trotteur",
  Marathoner: "Marathonien",
  Ultrarunner: "Ultra-traileur",
  Steady: "Régulier",
  Collector: "Collectionneur",
  "4-week streak": "Série de 4 semaines",
  "12-week streak": "Série de 12 semaines",
  "52-week streak": "Série de 52 semaines",
  "10 medals": "10 médailles",
  "50 medals": "50 médailles",
  "10 gold editions": "10 éditions or",
  "Team shape": "Forme d'équipe",
  "10 team shapes": "10 formes d'équipe",
  "Run a marathon": "Cours un marathon",
  "Run 50 km in one go": "Cours 50 km d'affilée",
  "Complete every collection": "Complète toutes les collections",
  "{count} week in a row with an outing": "{count} semaine d'affilée avec une sortie",
  "{count} weeks in a row with an outing": "{count} semaines d'affilée avec une sortie",
  "{count} medal in the personal challenges":
    "{count} médaille dans les défis personnels",
  "{count} medals in the personal challenges":
    "{count} médailles dans les défis personnels",
  "{count} shape in its gold edition": "{count} forme dans son édition or",
  "{count} shapes in their gold edition": "{count} formes dans leur édition or",
  "{count} team challenge completed": "{count} défi d'équipe réussi",
  "{count} team challenges completed": "{count} défis d'équipe réussis",
  "In your {collection} collection.": "Dans ta collection {collection}.",
  "You met its goal in {count} runs.": "Tu as atteint l'objectif en {count} courses.",
  "Collection complete": "Collection terminée",
  "A new frame for your profile.": "Un nouveau cadre pour ton profil.",
  "New in Play": "Nouveau dans Play",
  "See them in your collection.": "Tu les trouveras dans ta collection.",
  "{count} new shape": "{count} nouvelle forme",
  "{count} new shapes": "{count} nouvelles formes",
  "{count} new edition": "{count} nouvelle édition",
  "{count} new editions": "{count} nouvelles éditions",
  "{collection} complete": "{collection} terminée",
  // src/game/PrizesPage.tsx, GamePrizesRow.tsx (TASK-423 part E2b: what
  // the profile shows)
  "Touch a prize you have to show it on your profile. Nothing is shown until you choose.":
    "Touche une récompense que tu as pour la montrer sur ton profil. Tant que tu ne choisis pas, rien n'est montré.",
  "On your profile": "Sur ton profil",
  "Your profile shows up to {count} badges.":
    "Ton profil montre jusqu'à {count} badges.",
  "Title: {title}": "Titre : {title}",

  // src/navigation/runPosition.ts, the Android notification of a run (TASK-294)
  "MuW is recording your activity": "MuW enregistre ton activité",
  "It keeps going with the screen locked, voice included.":
    "Ça continue écran verrouillé, voix comprise.",

  // src/navigation/lockNotice.ts, the notice with the phone locked (TASK-401)
  "{distance} left": "encore {distance}",

  // src/location/startStatus.ts, src/screens/ChooseScreen.tsx,
  // src/explore/ExploreScreen.tsx, ThemedCard.tsx, src/screens/NavigateScreen.tsx,
  // RunPanel.tsx, src/navigation/runStats.ts, src/intro/SavedLogo.tsx
  // (TASK-210, parte H)
  "Starting from your position.": "Départ : ta position.",
  "Starting from {place}.": "Départ : {place}.",
  "Starting from a point on the map.": "Départ : un point sur la carte.",
  "Search for a city or street to start from.":
    "Cherche une ville ou une rue d'où partir.",
  "Location is off for MuW. Allow it in Settings, or search for a place to start from.":
    "La localisation est désactivée pour MuW. Autorise-la dans Réglages, ou cherche un lieu d'où partir.",
  "Your position is not available right now. Search for a place to start from.":
    "Ta position n'est pas disponible pour l'instant. Cherche un lieu d'où partir.",
  START: "DÉPART",
  "My position": "Ma position",
  "Another place": "Autre lieu",
  "No recommended routes near this start yet. Draw one: the best ones will show up here.":
    "Pas encore de parcours recommandés près de ce départ. Dessines-en un : les meilleurs apparaîtront ici.",
  "{distance} away": "à {distance}",
  "Finding the places and drawing the shape through them… This can take a minute.":
    "Recherche des lieux et dessin de la forme qui les traverse… Cela peut prendre une minute.",
  "{percent}% drawn": "{percent} % dessiné",
  N: "N",
  NE: "NE",
  E: "E",
  SE: "SE",
  S: "S",
  SW: "SO",
  W: "O",
  NW: "NO",
  // src/screens/RunPanel.tsx (TASK-461 B2c, approved 2026-11-11)
  "{m} m of climb to go": "encore {m} m de dénivelé",
  "{distance} to go": "encore {distance}",
  "Saved to My activities": "Enregistrée dans Mes activités",
  // src/social/ContactsFriends.tsx (TASK-262 C)
  "FROM YOUR CONTACTS": "DE TES CONTACTS",
  "Find friends in your contacts": "Trouver des amis dans tes contacts",
  "Only coded phone numbers leave the phone, never names. The server compares them with the numbers members saved and keeps none.":
    "Seuls des numéros codés quittent le téléphone, jamais les noms. Le serveur les compare aux numéros enregistrés par les membres et n'en garde aucun.",
  "Looking in your contacts…": "Recherche dans tes contacts…",
  "MuW cannot see your contacts.": "MuW ne peut pas voir tes contacts.",
  "No phone numbers in your contacts.": "Aucun numéro de téléphone dans tes contacts.",
  "None of your contacts is on MuW yet.": "Aucun de tes contacts n'est encore sur MuW.",
  "This server cannot look in your contacts yet.":
    "Ce serveur ne peut pas encore chercher dans tes contacts.",
  "The contacts could not be read.": "Impossible de lire les contacts.",
  // «Play», the «Challenges» tab: src/game/{PlayScreen,ChallengesTab,TeamView,
  // ChallengeView,NewChallenge}.tsx, teamsApi.ts, timeLeft.ts, shareCode.ts
  // (TASK-296, parte D)
  Collection: "Collection",
  Challenges: "Défis",
  "Sign in to play with a team.": "Connecte-toi pour jouer en équipe.",
  "Teams are not on this server yet.": "Les équipes ne sont pas encore sur ce serveur.",
  "No team yet. Create one, or join one with its code.":
    "Pas encore d'équipe. Crées-en une, ou rejoins-en une avec son code.",
  "Team name": "Nom de l'équipe",
  Create: "Créer",
  "Team code": "Code de l'équipe",
  Join: "Rejoindre",
  "{count} member": "{count} membre",
  "{count} members": "{count} membres",
  "No challenge yet": "Pas encore de défi",
  "{done} of {total} pieces done": "{done} pièces sur {total} terminées",
  "Code {code}": "Code {code}",
  "Share code": "Partager le code",
  "Join my team «{name}» on MuW: open Play, Challenges, and enter the code {code}.":
    "Rejoins mon équipe «{name}» sur MuW : ouvre Play, Défis, et saisis le code {code}.",
  MEMBERS: "MEMBRES",
  Owner: "Propriétaire",
  "Leave team": "Quitter l'équipe",
  "Leave this team?": "Quitter cette équipe ?",
  "New challenge": "Nouveau défi",
  Pieces: "Pièces",
  "Fewer pieces": "Moins de pièces",
  "More pieces": "Plus de pièces",
  "Each piece": "Chaque pièce",
  Fast: "Rapide",
  "Slower pace": "Allure plus lente",
  "Faster pace": "Allure plus rapide",
  Days: "Jours",
  "Fewer days": "Moins de jours",
  "More days": "Plus de jours",
  "Start the challenge": "Lancer le défi",
  "{count} pieces · {goal} each": "{count} pièces · {goal} chacune",
  "Piece {n}": "Pièce {n}",
  Free: "Libre",
  Yours: "À toi",
  "Taken by {name}": "Prise par {name}",
  "Done by {name}": "Terminée par {name}",
  "Take this piece": "Prendre cette pièce",
  Leave: "Laisser",
  "WHO GAVE WHAT": "QUI A DONNÉ QUOI",
  "Nobody has run yet.": "Personne n'a encore couru.",
  PIECES: "PIÈCES",
  "Complete! Your team drew it together.":
    "Complète ! Ton équipe l'a dessinée ensemble.",
  "Time ran out: {count} piece was missing.":
    "Temps écoulé : il manquait {count} pièce.",
  "Time ran out: {count} pieces were missing.":
    "Temps écoulé : il manquait {count} pièces.",
  "{count} day {hours} h left": "Plus que {count} jour et {hours} h",
  "{count} days {hours} h left": "Plus que {count} jours et {hours} h",
  "{hours} h {minutes} min left": "Plus que {hours} h {minutes} min",
  "{minutes} min {seconds} s left": "Plus que {minutes} min {seconds} s",
  "Time is up": "Temps écoulé",
  "No team with this code.": "Aucune équipe n'a ce code.",
  "You can't join this team.": "Tu ne peux pas rejoindre cette équipe.",
  "You are in 10 teams already: leave one first.":
    "Tu es déjà dans 10 équipes : quittes-en une d'abord.",
  "This team is not available any more.": "Cette équipe n'est plus disponible.",
  "This challenge is not available any more.": "Ce défi n'est plus disponible.",
  "The team has a challenge going already: wait for it to end.":
    "L'équipe a déjà un défi en cours : attends qu'il se termine.",
  "This challenge is over.": "Ce défi est terminé.",
  "This piece is not there any more.": "Cette pièce n'existe plus.",
  "This piece is done already.": "Cette pièce est déjà terminée.",
  "Someone holds this piece already.": "Quelqu'un a déjà cette pièce.",
  "You hold a piece of this challenge already: leave it first.":
    "Tu as déjà une pièce de ce défi : laisse-la d'abord.",
  "You don't hold this piece.": "Cette pièce n'est pas à toi.",
  "This name is not allowed. Choose another one.":
    "Ce nom n'est pas autorisé. Choisis-en un autre.",
  // src/screens/SignInScreen.tsx, src/settings/NotificationsSetting.tsx
  // (TASK-284 B: the email when away; the names as in its email)
  "If you don't open MuW for 2 weeks, we email you once with what's new.":
    "Si tu n'ouvres pas MuW pendant 2 semaines, on t'envoie un seul e-mail avec les nouveautés.",
  "Don't send me these emails": "Ne plus m'envoyer ces e-mails",
  "Email when I'm away": "E-mail en cas d'absence",
  None: "Aucune",
  Energy: "Énergie",
  Chill: "Détente",
  Epic: "Épique",
  Sprint: "Sprint",
  Rock: "Rock",
  Funk: "Funk",
  Sunny: "Ensoleillé",
  Trap: "Trap",
  Retro: "Rétro",
  Fiesta: "Fiesta",
  "Tap a track to hear it.": "Touche un morceau pour l'écouter.",

  // src/share/CharacterRow.tsx, videoCharacter.ts (TASK-408: the animal of
  // the video; «Horse», «Fox», «Wolf» are above)
  Character: "Personnage",
  "No animal": "Aucun animal",
  "White horse": "Cheval blanc",
  Stag: "Cerf",
  Deer: "Chevreuil",
  Husky: "Husky",
  "Shiba Inu": "Shiba Inu",
  Cow: "Vache",
  Bull: "Taureau",
  Donkey: "Âne",
  Alpaca: "Alpaga",
  // TASK-408 B2: the elephant
  Elephant: "Éléphant",

  // src/share/ (TASK-408 C1: «Edit video», the line's colour, the video's emoji)
  "2D": "2D",
  "Line colour": "Couleur de la ligne",
  "Along the way": "En chemin",
  "At the end": "À la fin",
  Nothing: "Rien",
  Yellow: "Jaune",
  "Light blue": "Bleu clair",
  Pink: "Rose",
  Green: "Vert",
  White: "Blanc",
  // src/share/ScenesRows.tsx, EndingRow.tsx, videoScenes.ts (TASK-408 C2, texts of choice 10)
  Scenes: "Scènes",
  Opening: "Ouverture",
  "The route": "Le parcours",
  Ending: "Fin",
  "Drawing in 2D": "Dessin en 2D",
  Cut: "Coupe",
  Fade: "Fondu",
  Numbers: "Chiffres",
  "Whole drawing": "Dessin entier",
  "All three": "Les trois",
  "At least one scene stays on.": "Au moins une scène reste active.",
  "Camera behind": "Caméra derrière",
  "Camera around": "Caméra autour",
  "Line in 2D": "Ligne en 2D",
  // src/share/VideoPreview.tsx (TASK-408 C2c, choice 13; «Resume» and «Pause» were there)
  "Video preview": "Aperçu de la vidéo",

  // src/contest/ (TASK-299 B: the contest card, its rules, the Winner badge)
  "MuW contest": "Concours MuW",
  "The post with the most reactions wins.":
    "La publication avec le plus de réactions gagne.",
  "{count} day left": "Encore {count} jour",
  "{count} days left": "Encore {count} jours",
  "Ends today": "Se termine aujourd'hui",
  "Ended · the winner is coming": "Terminé · le gagnant arrive bientôt",
  "Publish a run to take part.": "Publie une course pour participer.",
  "Your best post: #{rank}, {count} reaction":
    "Ta meilleure publication : n° {rank}, {count} réaction",
  "Your best post: #{rank}, {count} reactions":
    "Ta meilleure publication : n° {rank}, {count} réactions",
  "How it works": "Comment ça marche",
  "Official rules": "Règlement officiel",
  "Organised by MuW (Luca Pallaoro). Runs from {start} to {end}.":
    "Organisé par MuW (Luca Pallaoro). Du {start} au {end}.",
  "Anyone with a MuW account can take part, for free, by publishing a run for everyone in the app during the contest.":
    "Toute personne ayant un compte MuW peut participer gratuitement, en publiant une course visible par tous dans l'app pendant le concours.",
  "At the end, the post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "À la fin, la publication avec le plus de réactions des autres membres gagne. Une réaction par membre compte ; la tienne ne compte pas. En cas d'égalité, la publication avec le plus de cœurs MuW gagne, puis celle publiée en premier.",
  "The prize has no money value: the winner gets the Winner badge on their profile and their post shown at the top of the Feed for a week.":
    "Le prix n'a aucune valeur en argent : la personne gagnante reçoit le badge Gagnant sur son profil et sa publication est affichée en haut du Feed pendant une semaine.",
  "MuW may leave out a post that breaks the community rules.":
    "MuW peut écarter une publication qui enfreint les règles de la communauté.",
  "Apple and Google are not sponsors of this contest and are not involved in it in any way.":
    "Apple et Google ne sont pas sponsors de ce concours et n'y sont impliqués d'aucune manière.",
  Winner: "Gagnant",
  "{name} won the MuW contest": "{name} a gagné le concours MuW",
  // src/contest/ (TASK-343 B: the monthly challenge, not Play's «Challenges»)
  "Monthly challenge": "Défi du mois",
  "See the challenge": "Voir le défi",
  "Publish a run and enter it to take part.":
    "Publie une course et inscris-la pour participer.",
  "Enter “{theme}”": "Inscrire à « {theme} »",
  "From {start} to {end}": "Du {start} au {end}",
  Ended: "Terminé",
  "{count} person taking part": "{count} personne participe",
  "{count} people taking part": "{count} personnes participent",
  "You entered {count} drawing": "Tu as inscrit {count} dessin",
  "You entered {count} drawings": "Tu as inscrit {count} dessins",
  "Prize: the Winner badge on your profile and your post at the top of the Feed for a week.":
    "Prix : le badge Gagnant sur ton profil et ta publication en haut du Feed pendant une semaine.",
  Top: "Top",
  New: "Récents",
  "Past challenges": "Défis du mois passés",
  "No past challenges yet.": "Pas encore de défi du mois passé.",
  "No drawings entered yet.": "Pas encore de dessin inscrit.",
  "This challenge takes no entries now.":
    "Ce défi n'accepte pas d'inscriptions pour l'instant.",
  "This run cannot take part: it must be for everyone, recorded with MuW and published during the challenge.":
    "Cette course ne peut pas participer : elle doit être visible par tous, enregistrée avec MuW et publiée pendant le défi.",
  "The theme is “{theme}”.": "Le thème est « {theme} ».",
  "Anyone with a MuW account can take part, for free: publish a run recorded with MuW for everyone during the challenge, and enter it. You can enter as many drawings as you like, and withdraw them until the challenge ends.":
    "Toute personne ayant un compte MuW peut participer gratuitement : publie pendant le défi une course enregistrée avec MuW et visible par tous, puis inscris-la. Tu peux inscrire autant de dessins que tu veux, et les retirer jusqu'à la fin du défi.",
  "At the end, the entered post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "À la fin, parmi les publications inscrites, celle qui a le plus de réactions des autres membres gagne. Une réaction par membre compte ; la tienne ne compte pas. En cas d'égalité, la publication avec le plus de cœurs MuW gagne, puis celle publiée en premier.",
  "MuW may leave out a post that does not fit the theme or breaks the community rules.":
    "MuW peut écarter une publication hors sujet ou qui enfreint les règles de la communauté.",
  // src/route/NearYou.tsx (TASK-306: shapes ready near you, or in other cities)
  "NEAR YOU": "PRÈS DE TOI",
  "SHAPES TO TRY": "FORMES À ESSAYER",
  // src/game/PlayRow.tsx (TASK-327: «Play» under the distance of «Draw»)
  PLAY: "JOUER",
  "Collect shapes by running": "Collectionne des formes en courant",
  // src/screens/NavigateScreen.tsx (TASK-303)
  "The route is {distance} away, to the {direction}.":
    "Le parcours reprend à {distance}, direction {direction}.",
  "Follow the dotted line back to the route.":
    "Suis la ligne pointillée pour revenir sur le parcours.",
  // src/social/DrawingCard.tsx (TASK-307: «Start» on a drawing follows its track)
  "This route has no turn directions: follow the line on the map.":
    "Ce parcours n'a pas d'indications de virage : suis la ligne sur la carte.",
  // src/game/runStripData.ts (TASK-296 E: the game's line on the run screen)
  "Last km {pace} · target {target}": "Dernier km {pace} · objectif {target}",
  "Last mi {pace} · target {target}": "Dernier mi {pace} · objectif {target}",

  // src/settings/FeedbackSetting.tsx, feedbackFields.ts, SettingsPage.tsx (TASK-308)
  "Send feedback": "Envoie-nous ton avis",
  "Thank you! Your message reached us.": "Merci ! Ton message nous est bien parvenu.",
  "Ideas, problems, anything that would make MuW better: we read every message.":
    "Idées, problèmes, tout ce qui rendrait MuW meilleur : nous lisons chaque message.",
  "Write here…": "Écris ici…",
  "Your message": "Ton message",
  "It reaches us with your username, your email and the app's version, so we can answer you.":
    "Il nous parvient avec ton nom d'utilisateur, ton e-mail et la version de l'app, pour que nous puissions te répondre.",
  "Write something first.": "Écris d'abord quelque chose.",
  "You sent a lot of feedback today. Try again tomorrow.":
    "Tu nous as déjà beaucoup écrit aujourd'hui. Réessaie demain.",
  FEEDBACK: "AVIS",
  // src/settings/sport.ts (TASK-305 D0: paragliding, «Soon» in «Sport»)
  Paragliding: "Parapente",
  // src/sports/swimming.ts (TASK-400: «Swim», in open water or in a pool)
  Swim: "Natation",
  // src/pool/ (TASK-400 part B: a swim in a pool), approved on 2026-11-06
  "Open water": "Eau libre",
  Pool: "Piscine",
  "Pool length": "Longueur du bassin",
  Other: "Autre",
  "Length in meters": "Longueur en mètres",
  "Start swim": "Commencer la nage",
  "How many lengths?": "Combien de longueurs ?",
  Lengths: "Longueurs",
  "Pool swim": "Nage en piscine",
  "Pace /100 m": "Allure /100 m",
  // TASK-409 part B: the heart rate of a swim in a pool.
  "Add heart rate from Apple Health": "Ajouter la fréquence cardiaque depuis Santé",
  "No heart rate from your watch for this swim.":
    "Aucune fréquence cardiaque de ta montre pour cette nage.",
  "Show heart rate": "Afficher la fréquence cardiaque",
  "Avg heart rate": "FC moyenne",
  "Time in zones": "Temps par zone",
  "From your watch, via Apple Health": "De ta montre, via Santé",
  // src/explore/ExploredCard.tsx, src/social/DrawingCard.tsx (TASK-313)
  "Draw it near me": "La dessiner près de moi",
  // src/route/RoutePanel.tsx (TASK-311 B: a word in one line that did not come out)
  "This word may come out better with the pen up: each letter on its own.":
    "Ce mot peut être mieux dessiné avec le crayon levé : chaque lettre à part.",
  "Lift the pen": "Lever le crayon",
  // src/route/RoutePanel.tsx (TASK-317: the wait in «Draw»)
  "Warming up: {name}…": "Échauffement : {name}…",
  "Warming up: “{word}”…": "Échauffement : « {word} »…",
  "Warming up: the picture…": "Échauffement : la photo…",

  // src/api/messages.ts (TASK-319: private messages)
  "A message needs some words.": "Un message a besoin de quelques mots.",
  "A message is at most {max} characters.": "Un message fait au plus {max} caractères.",
  "Too many messages in a minute. Wait a moment and try again.":
    "Trop de messages en une minute. Attends un instant et réessaie.",
  "You can't send negative messages in this app.":
    "Dans cette app, tu ne peux pas envoyer de messages négatifs.",
  "This conversation is not available.": "Cette conversation n'est pas disponible.",

  // src/messages/ConversationList.tsx, MessagesOverlay.tsx, MessagesRow.tsx, MessageButton.tsx (TASK-319)
  Messages: "Messages",
  "Messages, {count} waiting": "Messages, {count} en attente",
  "Message requests": "Demandes de message",
  "Message requests, {count} waiting": "Demandes de message, {count} en attente",
  "No messages yet": "Pas encore de messages",
  "Open someone's profile and tap Message to write to them.":
    "Ouvre le profil de quelqu'un et touche Message pour lui écrire.",
  "No message requests.": "Aucune demande de message.",
  "You: {text}": "Toi : {text}",
  "{name}, new message: {text}": "{name}, nouveau message : {text}",
  Message: "Message",
  "Message {name}": "Écrire à {name}",

  // src/messages/ConversationScreen.tsx, MessageSheet.tsx (TASK-319)
  "Show earlier messages": "Afficher les messages précédents",
  "Touch and hold to delete it": "Maintiens appuyé pour le supprimer",
  "Touch and hold to report it": "Maintiens appuyé pour le signaler",
  "Message request sent. You can write again when {name} accepts it.":
    "Demande de message envoyée. Tu pourras écrire à nouveau quand {name} l'acceptera.",
  "{name} wants to send you a message.": "{name} veut t'envoyer un message.",
  "{name} gets this as a message request. You can send one message until they accept it.":
    "{name} le reçoit comme demande de message. Tant qu'elle n'est pas acceptée, tu peux envoyer un seul message.",
  "Write a message…": "Écris un message…",
  // src/screens/SignInScreen.tsx (TASK-458: the eye of the password; what VoiceOver says)
  "Show password": "Afficher le mot de passe",
  "Hide password": "Masquer le mot de passe",
  // src/messages/ConversationScreen.tsx (TASK-458: a conversation with nothing in it yet, the user's choice of 2026-11-23)
  "Say hi to {name}.": "Dis bonjour à {name}.",
  "Hi {name}!": "Salut {name} !",
  "I like your drawings": "J'aime tes dessins",
  "Shall we run together?": "On court ensemble ?",
  "Writes it in the box. Nothing is sent yet.":
    "L'écrit dans la zone de texte. Rien n'est encore envoyé.",
  "Photos, videos and drawings come after that.":
    "Les photos, les vidéos et les dessins viennent après.",
  // src/tabs/MessagesPage.tsx, src/messages/NewMessage.tsx (TASK-458: «New message» from the list)
  "New message": "Nouveau message",
  "Search someone by name to write to them.":
    "Cherche quelqu'un par son nom pour lui écrire.",
  "Delete this message for both of you?": "Supprimer ce message pour vous deux ?",
  "Report this message": "Signaler ce message",
  // src/explore/ExploredCard.tsx, social/DrawingCard.tsx, mapdraw/DrawOnMap.tsx,
  // RoutePanel.tsx, favorites/favoriteRoute.ts (TASK-320, TASK-331: the figure
  // drawn by hand on the map)
  "Edit the drawing": "Modifier le dessin",
  Erase: "Effacer",
  Drawing: "Dessin",
  "Rub a line to erase that piece. A piece cut off joins the drawing with a dash.":
    "Frotte une ligne pour en effacer le morceau. Un morceau coupé rejoint le dessin par un pointillé.",
  // src/imports/, activities/RunEnd.tsx, feed/FeedPost.tsx (TASK-312 B:
  // «Add past activity» from a GPX, TCX or FIT file, «Imported»)
  "Add past activity": "Ajouter une activité passée",
  "From a file": "Depuis un fichier",
  "GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…":
    "GPX, TCX, FIT ou IGC depuis Strava, Garmin, Komoot…",
  "Export the activity as a file from the other app or its website, save it in Files, then pick it here.":
    "Exporte l'activité en fichier depuis l'autre app ou son site, enregistre-la dans Fichiers, puis choisis-la ici.",
  Imported: "Importée",
  "Imported activities don't count for Play.":
    "Les activités importées ne comptent pas pour le jeu.",
  "This file is not GPX, TCX, FIT or IGC.":
    "Ce fichier n'est ni GPX, ni TCX, ni FIT, ni IGC.",
  "This file has no times: it is a route, not an activity.":
    "Ce fichier n'a pas d'horaires : c'est un parcours, pas une activité.",
  "This file has no positions.": "Ce fichier n'a pas de positions.",
  "This file is too big (over 25 MB).":
    "Ce fichier est trop volumineux (plus de 25 Mo).",
  "Activities before 2020 cannot be added.":
    "Impossible d'ajouter des activités antérieures à 2020.",
  "Already in My activities.": "Déjà dans Mes activités.",
  // The attachments of the private messages (TASK-333).
  "📷 Photo": "📷 Photo",
  "🎬 Video": "🎬 Vidéo",
  "🗺️ Drawing": "🗺️ Dessin",
  Photo: "Photo",
  Video: "Vidéo",
  "This video has expired.": "Cette vidéo a expiré.",
  "Video, {duration}": "Vidéo, {duration}",
  "Drawing: {title}, {distance}": "Dessin : {title}, {distance}",
  "Add a photo, a video or a drawing": "Ajouter une photo, une vidéo ou un dessin",
  "Add a message…": "Ajouter un message…",
  "Couldn't send. Tap to try again.": "Pas envoyé. Touche pour réessayer.",
  "This video is longer than {seconds} seconds. Choose a shorter one.":
    "Cette vidéo dure plus de {seconds} secondes. Choisis-en une plus courte.",
  "This video is too large: at most {mb} MB. Choose a shorter one.":
    "Cette vidéo est trop lourde : {mb} Mo au maximum. Choisis-en une plus courte.",
  "Too many videos today. Try again tomorrow.":
    "Trop de vidéos aujourd'hui. Réessaie demain.",
  "Too many photos today. Try again tomorrow.":
    "Trop de photos aujourd'hui. Réessaie demain.",
  "Videos can't be sent right now. Try again later.":
    "Impossible d'envoyer des vidéos pour l'instant. Réessaie plus tard.",
  // The Apple Watch (TASK-370 part B3a).
  "Send to watch": "Envoyer à la montre",
  "Sent to your watch": "Envoyé à la montre",
  "Your activity from the watch is ready": "Ton activité de la montre est prête",
  "Open MuW to save it.": "Ouvre MuW pour l'enregistrer.",
  "From your Apple Watch": "De ton Apple Watch",
  Open: "Ouvrir",
  "Send a route from MuW on your iPhone": "Envoie un parcours depuis MuW sur l'iPhone",
  "Off route": "Hors parcours",
  Arrived: "Arrivée",
  "Reach the route to start": "Rejoins le parcours pour démarrer",
  "To the {letter}": "Vers le {letter}",
  "Next part": "Partie suivante",
  // The drawings of the private messages (TASK-333 part C).
  "Send to a friend": "Envoyer à des amis",
  "Send to…": "Envoyer à…",
  "Search people": "Chercher des personnes",
  "Sent to {name}.": "Envoyé à {name}.",
  "Send a drawing": "Envoyer un dessin",
  "Photos, videos and drawings can be sent once {name} accepts your message.":
    "Tu pourras envoyer des photos, des vidéos et des dessins quand {name} acceptera ton message.",

  // src/profile/BadgeRow.tsx (TASK-341: the badges of a profile)
  "First drawing": "Premier dessin",
  "10 drawings": "10 dessins",
  "{distance} drawing": "Dessin de {distance}",
  "Not earned yet: {badge}": "Pas encore obtenu : {badge}",
  // src/messages/messageTime.ts, ConversationList.tsx (TASK-353: times in the chat)
  Today: "Aujourd’hui",
  Yesterday: "Hier",
  "{day} {month}": "{day} {month}",
  "{day} {month} {year}": "{day} {month} {year}",
  "{name}, {count} new messages: {text}": "{name}, {count} nouveaux messages : {text}",

  // The tabs of «Feed» (TASK-362).
  All: "Tous",
  "Follow people to see their drawings here.":
    "Suis des personnes pour voir leurs dessins ici.",
  "Find people to follow": "Trouver des personnes à suivre",
  "The people you follow have not published anything yet.":
    "Les personnes que tu suis n'ont encore rien publié.",
  "Couldn't load the Feed.": "Impossible de charger le Feed.",
  // src/screens/FeedScreen.tsx: «All» without examples (2026-11-22)
  "Log in from Profile to see the activities.":
    "Connecte-toi depuis le Profil pour voir les activités.",
  "Nobody has published anything yet.": "Personne n'a encore rien publié.",

  // src/route/runTime.ts (TASK-361: the time under the distance of «Draw»)
  "≈ {time} at {pace}": "≈ {time} à {pace}",
  "≈ {time} at {pace} (a usual pace)": "≈ {time} à {pace} (une allure habituelle)",

  // src/route/ShapePreview.tsx (TASK-361: the shape to scale)
  "{name}, about {size} on the map": "{name}, environ {size} sur la carte",

  // src/route/ShapeGrid.tsx (TASK-361: the shapes in two rows)
  "Show fewer shapes": "Afficher moins de formes",
  "See all {count} shapes": "Voir les {count} formes",
  "Show fewer": "Moins",
  "See all": "Tout voir",

  // src/route/SurprisePill.tsx (TASK-448: «Surprise me»)
  "Surprise me": "Surprends-moi",

  // src/route/DistanceDial.tsx (TASK-361: the distance by half a km)
  "Tap to type the distance": "Touche pour saisir la distance",

  // src/screens/RunNoRouteButton.tsx (TASK-361)
  "Records the run without drawing a route first":
    "Enregistre la course sans dessiner d'abord un parcours",

  // src/route/drawLabel.ts (TASK-361: the words of «Draw route»)
  "Draw a {distance} {name}": "Dessiner : {name} de {distance}",
  "Draw “{word}”, {distance}": "Dessiner « {word} », {distance}",
  "Draw the picture, {distance}": "Dessiner l'image, {distance}",

  // src/route/OtherShapeField.tsx (TASK-361: «Type another shape»)
  "Type another shape": "Saisir une autre forme",
  "Write a shape that is not among the tiles":
    "Écrire une forme qui n'est pas parmi les vignettes",

  // src/route/RoutePanel.tsx (TASK-361 part B: the steps of «Draw»)
  "WHAT YOU DRAW": "CE QUE TU DESSINES",
  "Write a word, e.g. CIAO": "Écris un mot, par ex. CIAO",

  // src/explore/RideItYourself.tsx (TASK-364)
  "RIDE IT YOURSELF": "À TOI DE PÉDALER",
  "Routes drawn by MuW. Nobody has ridden them yet.":
    "Parcours dessinés par MuW. Personne ne les a encore faits.",
  "By bike": "À vélo",
  Bat: "Chauve-souris",
  Madrid: "Madrid",
  Turin: "Turin",

  // src/search (TASK-344 part B: the search of «Feed»'s lens)
  "Search drawings, people, places": "Rechercher dessins, personnes, lieux",
  Clear: "Effacer",
  People: "Personnes",
  Routes: "Parcours",
  Filters: "Filtres",
  "Recent searches": "Recherches récentes",
  Categories: "Catégories",
  "Featured drawings": "Dessins à la une",
  Animals: "Animaux",
  Hearts: "Cœurs",
  Words: "Mots",
  Symbols: "Symboles",
  Emoji: "Emoji",
  Place: "Lieu",
  "Town or region": "Ville ou région",
  Complexity: "Complexité",
  Simple: "Simple",
  Medium: "Moyenne",
  Complex: "Complexe",
  "Sort by": "Trier par",
  "Most recent": "Les plus récents",
  Longest: "Les plus longs",
  "Most popular": "Les plus populaires",
  "Up to {distance}": "Jusqu'à {distance}",
  "Over {distance}": "Plus de {distance}",
  Reset: "Réinitialiser",
  "No drawings found": "Aucun dessin trouvé",
  "Try other words, or change the filters.":
    "Essaie d'autres mots ou change les filtres.",

  // src/feed/PostSheet.tsx, PostSettings.tsx, postSections.ts (TASK-410: approved 2026-11-07)
  Like: "J'aime",
  "Edit & run": "Modifier et courir",
  "Post settings": "Réglages de la publication",
  Summary: "Résumé",
  // src/feed/postSections.ts (TASK-410 part D: approved 2026-11-07)
  "Fastest km": "Km le plus rapide",
  "Fastest mile": "Mile la plus rapide",
  "Avg cadence": "Cadence moy.",
  "Elevation gain": "Dénivelé positif",
  Splits: "Temps intermédiaires",
  Mile: "Mile",
  "Fastest: km {n} · {pace}": "Le plus rapide : km {n} · {pace}",
  "Fastest: mile {n} · {pace}": "Le plus rapide : mile {n} · {pace}",
  Elevation: "Profil altimétrique",
  "Elevation along the route, from {min} to {max} m":
    "Altitude le long du parcours, de {min} à {max} m",
  "Heart rate": "Fréquence cardiaque",
  Average: "Moyenne",
  Max: "Max",

  // src/feed/muwLabel.ts (TASK-365: the routes MuW draws, labels approved)
  "Route created by MuW – ride it yourself": "Parcours créé par MuW – à toi de pédaler",
  "Route created by MuW – run it yourself": "Parcours créé par MuW – à toi de courir",
  "Route created by MuW – paddle it yourself":
    "Parcours créé par MuW – à toi de pagayer",

  // src/social/composer (TASK-348: the post composer, texts approved with «Approvo così»)
  "Your post": "Ta publication",
  "Hold and drag to reorder": "Maintiens et fais glisser pour changer l'ordre",
  "Move left": "Déplacer à gauche",
  "Move right": "Déplacer à droite",
  Layout: "Mise en page",
  "Drawing in the corner": "Dessin dans le coin",
  "Line on the photo": "Ligne sur la photo",
  "Half and half": "Moitié-moitié",
  "Photo in the corner": "Photo dans le coin",
  "Up to 10 in a post.": "Jusqu'à 10 par publication.",
  "Could not prepare this photo. Try again.":
    "Impossible de préparer cette photo. Réessaie.",
  // src/share/StyleRow.tsx, videoStyle.ts (TASK-351 part C: the video's styles)
  Style: "Style",
  Night: "Nuit",
  Day: "Jour",
  // src/bell/BellButton.tsx, BellOverlay.tsx (TASK-367 part C: the bell)
  Notifications: "Notifications",
  "Notifications, {count} new": "Notifications, {count} nouvelles",
  "No notifications yet. Reactions, comments, follows and tags will show up here.":
    "Pas encore de notifications. Les réactions, commentaires, abonnements et identifications apparaîtront ici.",
  // src/profile/Vo2MaxRow.tsx, OwnVo2Max.tsx, settings/Vo2MaxSetting.tsx (TASK-397 part B: the VO₂ max, texts approved)
  "VO₂ max": "VO₂ max",
  "Estimate from your {distance}": "Estimation d'après ton {distance}",
  "Estimate from their {distance}": "Estimation d'après son {distance}",
  "Show your VO₂ max?": "Afficher ta VO₂ max ?",
  "Everyone who can see your profile will see it. You can turn it off in Settings.":
    "Toutes les personnes qui peuvent voir ton profil la verront. Tu peux la désactiver dans Réglages.",
  "Show it": "L'afficher",
  "Only you see this": "Visible par toi seulement",
  "Show VO₂ max on my profile": "Afficher la VO₂ max sur mon profil",
  // src/ski/ResortList.tsx, ResortPage.tsx, ResortWeather.tsx (TASK-406 part C:
  // the ski resorts of «Search», texts approved)
  "Ski resorts": "Stations de ski",
  "Near you": "Près de toi",
  "No ski resort with this name.": "Aucune station avec ce nom.",
  "Lifts@@resort": "Remontées",
  Pistes: "Pistes",
  Novice: "Débutants",
  Easy: "Faciles",
  Intermediate: "Moyennes",
  Advanced: "Difficiles",
  Expert: "Experts",
  Freeride: "Freeride",
  Website: "Site web",
  Base: "Bas",
  "Top@@resort": "Sommet",
  "Next 24 hours": "Prochaines 24 heures",
  "Fresh snow": "Neige fraîche",
  "Estimated from the forecast, not a snow report.":
    "Estimée d'après les prévisions, pas un bulletin neige.",
  "Weather unavailable right now.": "Météo indisponible pour le moment.",
  "Older forecast: MET Norway is not answering.":
    "Prévision plus ancienne : MET Norway ne répond pas.",
  // src/sportSigns/WeatherIcon.tsx (TASK-510 part C): the sky of an hour,
  // read by VoiceOver in place of its emoji («Snow» is above)
  "Clear@@weather": "Dégagé",
  "Partly cloudy": "Partiellement nuageux",
  Cloudy: "Nuageux",
  "Light rain": "Bruine",
  Rain: "Pluie",
  Sleet: "Neige fondue",
  Thunder: "Orage",
  Fog: "Brouillard",
  "Weather: MET Norway (CC BY 4.0) · Resorts: OpenSkiMap.org, © OpenStreetMap contributors":
    "Météo : MET Norway (CC BY 4.0) · Stations : OpenSkiMap.org, © les contributeurs d'OpenStreetMap",
  // src/ski/DayResort.tsx, DayChoices.tsx, SkiDayLine.tsx, screens/SnowFinishCard.tsx
  // (TASK-406 part D2: the day of skiing, texts approved on 2026-11-08)
  "Where are you skiing?": "Où skies-tu ?",
  "Change@@resort": "Changer",
  "No ski resort nearby": "Aucune station de ski à proximité",
  "{temperature} now · {snow} fresh snow":
    "{temperature} maintenant · {snow} de neige fraîche",
  Total: "Total",
  "How was the snow?": "Comment était la neige ?",
  Powder: "Poudreuse",
  Groomed: "Damée",
  Icy: "Glacée",
  Spring: "De printemps",
  Heavy: "Lourde",
  "Your gear": "Ton équipement",
  "Ski or snowboard, brand and model": "Ski ou snowboard, marque et modèle",
  Resort: "Station",
  Snow: "Neige",
  Gear: "Équipement",
  // src/ski/ResortList.tsx, ResortSnow.tsx, ResortPosts.tsx (TASK-406 part D3b:
  // the resort's page, texts approved on 2026-11-08)
  "Your resorts": "Tes stations",
  "Snow today": "Neige du jour",
  "{snow} ×{days}": "{snow} ×{days}",
  "Marked by the members in the last 24 hours.":
    "Indiquée par les membres ces dernières 24 heures.",
  "Members' days here": "Les journées des membres ici",

  // src/liveShare/LiveShareButton.tsx (TASK-424 part B1; «Not now» above)
  "Share live": "Partager en direct",
  "Sharing live": "Partage en direct activé",
  "Sign in to share live": "Connecte-toi pour partager en direct",
  "Share this activity live": "Partager cette activité en direct",
  "Anyone with the link can follow you on a web page, without the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain, calories and your heart rate when a watch sends it.":
    "Toute personne qui a le lien peut te suivre sur une page web, sans l'app : ta position exacte sur la carte, le parcours déjà fait, la distance, le temps, l'allure ou la vitesse, le dénivelé, les calories et ta fréquence cardiaque quand une montre l'envoie.",
  "The link stops working one hour after you finish, or as soon as you stop sharing. Then your positions are deleted.":
    "Le lien cesse de fonctionner une heure après la fin, ou dès que tu arrêtes le partage. Tes positions sont alors supprimées.",
  "Share link": "Partager le lien",
  "Follow my activity live on MuW: {url}":
    "Suis mon activité en direct sur MuW : {url}",
  "Stop sharing?": "Arrêter le partage ?",
  "The link stops working now.": "Le lien cesse de fonctionner maintenant.",
  "Stop sharing": "Arrêter",
  "Keep sharing": "Continuer",
  "Couldn't create the link. Try again.": "Impossible de créer le lien. Réessaie.",
  // src/explore/ExploreScreen.tsx, FartherAway.tsx, AskLine.tsx (TASK-420: every
  // drawing of the catalog in «Explore», the nearest first)
  "{count} drawings in {cities} cities · the nearest first":
    "{count} dessins dans {cities} villes · les plus proches d'abord",
  "{count} drawings in {cities} city · the nearest first":
    "{count} dessins dans {cities} ville · les plus proches d'abord",
  "{count} drawing in {cities} city": "{count} dessin dans {cities} ville",
  "{count} drawings · the nearest first": "{count} dessins · les plus proches d'abord",
  "within {distance} · {count}": "à moins de {distance} · {count}",
  "FARTHER AWAY": "PLUS LOIN",
  "{count} drawing · by city": "{count} dessin · par ville",
  "{count} drawings · by city": "{count} dessins · par ville",
  "Ask for a route": "Demander un itinéraire",
  "Famous places, best views, food… in any city":
    "Lieux célèbres, panoramas, cuisine… dans n'importe quelle ville",
  "The rest could not load.": "La suite n'a pas pu être chargée.",
  "Loading more…": "Chargement de la suite…",
  // src/share/CharacterRow.tsx, MyImageChoices.tsx (TASK-417: the runner's
  // own image in place of the animal, texts approved, choice 5)
  "My image": "Mon image",
  "Choose a photo": "Choisir une photo",
  "Remove image": "Retirer l'image",
  "Your image stays on this phone. It leaves only in the video you share.":
    "Ton image reste sur ton téléphone. Elle n'en sort que dans la vidéo que tu partages.",
  "This image can't be read. The video goes out without it.":
    "Cette image est illisible. La vidéo sort sans elle.",
  "Anyone with the link can follow you on a web page, without the app: time, lengths or exercise, calories and your heart rate when a watch sends it.":
    "Toute personne qui a le lien peut te suivre sur une page web, sans l'app : le temps, les longueurs ou l'exercice, les calories et ta fréquence cardiaque quand une montre l'envoie.",

  // src/skimode/, settings/SportButton.tsx (TASK-429 part A: the ski mode)
  "Days@@ski": "Journées",
  Resorts: "Stations",
  "Your days": "Tes journées",
  "Ski mode": "Mode ski",
  "Turns MuW into your ski app": "Fait de MuW ton appli de ski",
  "Choose another sport to go back to MuW as always.":
    "Choisis un autre sport pour retrouver MuW comme toujours.",
  "Log in to see your days.": "Connecte-toi pour voir tes journées.",
  "No days on the snow yet.": "Pas encore de journée sur la neige.",

  // src/trainingmode/, settings/SportButton.tsx (TASK-490 part A: the training mode)
  "Training mode": "Mode entraînement",
  "Turns MuW into your training app": "Fait de MuW ton appli d'entraînement",
  Workouts: "Entraînements",
  "Log in to keep your plans and see your workouts.":
    "Connecte-toi pour garder tes programmes et voir tes entraînements.",
  Exercises: "Exercices",
  "Find an exercise": "Chercher un exercice",
  "Workout at the gym": "Séance en salle",

  // src/trainingmode/ (TASK-490 part B: the body of the week)
  "of your body trained": "de ton corps entraîné",
  "{percent}% of your body trained this week.":
    "{percent} % de ton corps entraîné cette semaine.",
  "10 sets or more: {muscles}.": "10 séries ou plus : {muscles}.",
  "5 to 9 sets: {muscles}.": "De 5 à 9 séries : {muscles}.",
  "1 to 4 sets: {muscles}.": "De 1 à 4 séries : {muscles}.",

  // src/skimode/ (TASK-429 part B: the day of skiing, its legend and its parts)
  "Runs@@ski": "Descentes",
  Legend: "Légende",
  "Descents · solid, numbered": "Descentes · trait plein, numérotées",
  "Lifts · dashed, L1, L2…": "Remontées · pointillés, L1, L2…",
  Lift: "Remontée",
  "{speed} top": "{speed} max",
  "Stopped {minutes} min": "Arrêt {minutes} min",

  // src/skimode/ (TASK-429 part C: the season and the saved day)
  "Season {years}": "Saison {years}",
  "Vertical this season": "Dénivelé de la saison",
  "On snow": "Sur la neige",
  "Piste without a name": "Piste sans nom",
  // TASK-415 part B: ski touring, its phases and its VAM (approved 2026-11-11).
  "Ski touring": "Ski de randonnée",
  Phase: "Phase",
  Climb: "Montée",
  Descent: "Descente",
  Changeover: "Transition",
  "VAM 5 min": "VAM 5 min",
  Altitude: "Altitude",
  "Elev. loss": "Dénivelé nég.",
  "Time up": "Temps de montée",
  "Time down": "Temps de descente",
  "Avg VAM": "VAM moy.",
  "Max altitude": "Alt. max",
  Phases: "Phases",
  "Climb {n}": "Montée {n}",
  "Descent {n}": "Descente {n}",
  "Lift {n}": "Remontée {n}",
  "Skins off": "Peaux enlevées",
  "Skins on": "Peaux mises",
  "Climbed: {metres} m": "Dénivelé : {metres} m",
  "{phase}, from {time}, for {duration}":
    "{phase}, à partir de {time}, pendant {duration}",
  "No heights from the phone: no phases for this tour.":
    "Le téléphone n'a pas donné d'altitudes : pas de phases pour cette sortie.",

  // src/activities/ (TASK-462: the calendar of every sport)
  Calendar: "Calendrier",
  "Last 12 months": "12 derniers mois",
  "{count} activity": "{count} activité",
  "{count} activities": "{count} activités",

  // src/settings/sport.ts, src/air/ (TASK-305 part R2, approved by the user on 2026-11-12)
  "Record your flight": "Enregistrer le vol",
  "Before you fly": "Avant de voler",
  "MuW is not a certified flight instrument. Its numbers come from the phone's GPS: they can be late or wrong. Fly with your licence and your judgement, and keep a backup instrument.":
    "MuW n'est pas un instrument de vol certifié. Ses valeurs viennent du GPS du téléphone : elles peuvent arriver en retard ou être fausses. Vole avec ta licence et ton jugement, et garde un instrument de secours.",
  "Got it": "Compris",
  Vario: "Vario",
  "Flight time": "Temps de vol",
  "Your flight": "Ton vol",
  "No shapes in the air yet: MuW records your flight.":
    "Pas encore de formes en vol : MuW enregistre ton vol.",
  "White: where you flew.": "Blanc : là où tu as volé.",

  // src/profile/FirstStep.tsx, BadgesSection.tsx (TASK-457: a new profile)
  "Your first drawing": "Ton premier dessin",
  "Start from a route that already draws a shape near you.":
    "Pars d'un parcours qui dessine déjà une forme près de toi.",
  "Find a route near you": "Trouver un parcours près de toi",
  "Record a run with MuW and publish its drawing.":
    "Enregistre une course avec MuW et publie son dessin.",
  "Publish 10 drawings of runs recorded with MuW.":
    "Publie 10 dessins de courses enregistrées avec MuW.",
  "Publish the drawing of a run of {distance} or more.":
    "Publie le dessin d'une course d'au moins {distance}.",
  // «Sleep last night» in a post (TASK-467 part B2): src/health/sleepText.ts,
  // SleepRunEnd.tsx, SleepCard.tsx
  "Sleep last night": "Sommeil de la nuit dernière",
  "Shown in this post. Turn it off to keep it to yourself.":
    "Visible dans cette publication. Désactive-le pour le garder pour toi.",
  "Sleep score": "Score de sommeil",
  "Poor@@sleep": "Faible",
  "Fair@@sleep": "Passable",
  "Good@@sleep": "Bon",
  "Very good@@sleep": "Très bon",
  "Excellent@@sleep": "Excellent",
  "Awake@@sleep": "Éveillé",
  "REM@@sleep": "Paradoxal",
  "Light@@sleep": "Léger",
  "Deep@@sleep": "Profond",
  "Worked out by MuW from Apple Health data. It can differ from the score in the Health app.":
    "Calculé par MuW à partir des données d'Apple Santé. Il peut différer du score de l'app Santé.",
  // TASK-305 part R5b: under «Record your flight» (approved 2026-11-12).
  "Your flights": "Tes vols",
  "{count} flight · {time}": "{count} vol · {time}",
  "{count} flights · {time}": "{count} vols · {time}",
  "No flights this month": "Aucun vol ce mois-ci",
  "Your best flights": "Tes records de vol",
  "Longest flight": "Vol le plus long",
  "Farthest flight": "Vol le plus lointain",
  "Ready to fly": "Prêt à décoller",
  "Waiting for GPS…": "En attente du GPS…",
  "GPS ready · ±{m} m": "GPS prêt · ±{m} m",
  "Weak GPS · ±{m} m: wait in the open": "GPS faible · ±{m} m : attends à découvert",
  "Share live at start": "Partager en direct au départ",
  "When the countdown ends, MuW makes the link and opens the share sheet.":
    "À la fin du compte à rebours, MuW crée le lien et ouvre le partage.",
  // src/feed/PostShareSheet.tsx, src/messages/messagePost.ts, attachmentText.ts
  // (TASK-455: a post shared and sent in a message; texts approved 2026-11-12)
  "Poster and video": "Affiche et vidéo",
  "Only people who follow {user} can open it.":
    "Seules les personnes qui suivent {user} peuvent l'ouvrir.",
  "by {user}": "de {user}",
  "This post is no longer available.": "Cette publication n'est plus disponible.",
  "🗺️ Post": "🗺️ Publication",
  // src/settings/PostLinksSetting.tsx (TASK-455 part E)
  // «Approve followers» (TASK-459 part B): the name approved by the user on
  // 2026-11-28, the note on 2026-12-01.
  "Approve followers": "Approuver les abonnés",
  "Off: anyone can follow you at once and see your «Followers» posts. On: you accept each request.":
    "Éteint : tout le monde peut te suivre tout de suite et voir tes publications pour tes «Abonnés». Allumé : tu acceptes chaque demande.",
  "Links to my posts": "Liens vers mes publications",
  "People who see your «Everyone» posts can share a link to them. Anyone with the link sees the drawing on the map, your username, the title, the sport and the distance, even without MuW. Turn this off and the links stop working.":
    "Qui voit tes publications pour «Tout le monde» peut partager leur lien. Qui a le lien voit le dessin sur la carte, ton nom d'utilisateur, le titre, le sport et la distance, même sans MuW. Désactive-le et les liens cessent de fonctionner.",
  // src/feed/AddToFeed.tsx and addToFeedEntries.ts (TASK-476, TASK-481:
  // the Feed's «+»; the English approved by the user, 2026-11-21).
  "Add to Feed": "Ajouter au fil",
  "Record now": "Enregistrer maintenant",
  "Start an activity now": "Commencer une activité maintenant",
  // src/feed/addToFeedEntries.ts and PastActivityPost.tsx (TASK-481 part F:
  // «Already recorded», an activity of «My activities» posted from the «+»).
  "Already recorded": "Déjà enregistrée",
  "Post an activity from My activities": "Publier une activité de Mes activités",
  "Your activities not in the Feed yet, the latest first.":
    "Tes activités pas encore dans le fil, la plus récente d'abord.",
  "All your activities are in the Feed already.":
    "Toutes tes activités sont déjà dans le fil.",
  "Choose «Everyone» or «Followers» and it goes in the Feed.":
    "Choisis «Tout le monde» ou «Abonnés» et elle va dans le fil.",
  // src/imports/PhotoPostForm.tsx, AddPastActivity.tsx and
  // src/feed/PhotoPostSettings.tsx (TASK-312 part C: posts of photos only;
  // the first three approved by the user, 2026-11-21, the deletion's with
  // the screenshots, 2026-11-22).
  "Photos only": "Photos seulement",
  "Up to 10 photos, also from Instagram": "Jusqu'à 10 photos, même depuis Instagram",
  "Add at least one photo.": "Ajoute au moins une photo.",
  "Delete this post? It cannot be undone.":
    "Supprimer cette publication ? C'est irréversible.",
  "Delete post": "Supprimer la publication",
  // Snowshoes (TASK-413 parts B and C, ADR-0342): approved by the user,
  // 2026-11-08 and 2026-11-12.
  Snowshoes: "Raquettes",
  "Off-trail on snow: check the avalanche bulletin first.":
    "Hors sentier sur la neige : consulte d'abord le bulletin d'avalanches.",
  "Before you head out on snowshoes": "Avant de partir en raquettes",
  "Check the avalanche bulletin and the weather before you go. MuW does not know them.":
    "Consulte le bulletin d'avalanches et la météo avant de partir. MuW ne les connaît pas.",
  "The route avoids slopes over 25°, woods, pistes and rock. That does not make it safe: an avalanche can come from above.":
    "Le parcours évite les pentes de plus de 25°, les bois, les pistes et les rochers. Cela ne le rend pas sûr : une avalanche peut venir d'en haut.",
  "Stay off the pistes and follow the local rules: parks, reserves, wildlife quiet zones, private land. MuW does not know them all.":
    "Ne marche pas sur les pistes et respecte les règles locales : parcs, réserves, zones de quiétude de la faune, terrains privés. MuW ne les connaît pas toutes.",
  "Never go alone, tell someone where you are going, and turn back if the snow or the weather changes.":
    "Ne pars pas seul, dis à quelqu'un où tu vas et fais demi-tour si la neige ou le temps changent.",
  "There is no open snow near this start. Start within 2 km of open snow, away from towns, woods and pistes.":
    "Il n'y a pas de neige dégagée près de ce départ. Pars à moins de 2 km d'une neige dégagée, loin des villes, des bois et des pistes.",
  "There is no open snow near this start. Start within 1 mile of open snow, away from towns, woods and pistes.":
    "Il n'y a pas de neige dégagée près de ce départ. Pars à moins de 1 mile d'une neige dégagée, loin des villes, des bois et des pistes.",
  "This shape does not fit on the snow here at this distance. It fits at about {km} km.":
    "Cette forme ne tient pas sur la neige ici à cette distance. Elle tient à environ {km} km.",
  "This shape does not fit on the snow here at this distance. It fits at about {mi} mi.":
    "Cette forme ne tient pas sur la neige ici à cette distance. Elle tient à environ {mi} mi.",
  "This shape does not fit on the snow here. Try a shorter distance, another shape, or another start:":
    "Cette forme ne tient pas sur la neige ici. Essaie une distance plus courte, une autre forme ou un autre départ :",
  "{name} · on the snow · target {km} km": "{name} · sur la neige · objectif {km} km",
  "{name} · on the snow · target {mi} mi": "{name} · sur la neige · objectif {mi} mi",
  "White: where you walked.": "Blanc : là où tu as marché.",
  // TASK-305 part R6b: on foot and in the air (approved 2026-11-12).
  "In the air": "En vol",
  "MuW switches by itself; touch to correct it.":
    "MuW change tout seul ; touche pour corriger.",
  "On foot {foot} · In the air {air}": "À pied {foot} · En vol {air}",
  // src/liveShare/ (TASK-468 part B1: «Send in MuW», the heart rate, the
  // live in the app; en and it approved by the user 2026-11-12)
  "Send in MuW": "Envoyer sur MuW",
  "Show my heart rate": "Montrer ma fréquence cardiaque",
  "Off: nobody sees your heart rate. On: they see it when a watch sends it.":
    "Désactivé : personne ne voit ta fréquence cardiaque. Activé : ils la voient quand une montre l'envoie.",
  "Choose who gets your live": "Choisis qui reçoit ton live",
  "They can follow you in the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain and calories.":
    "Ils te suivent dans l'app : ta position exacte sur la carte, le parcours fait, distance, temps, allure ou vitesse, dénivelé et calories.",
  "Send ({count})": "Envoyer ({count})",
  "Live ended": "Live terminé",
  "Finished · {distance} · {time}": "Terminé · {distance} · {time}",
  "No update since {time}": "Aucune mise à jour depuis {time}",
  "Updated {seconds} s ago": "Mis à jour il y a {seconds} s",
  "LIVE · {sport} · {distance}": "LIVE · {sport} · {distance}",
  "🔴 Live": "🔴 Live",
  // The «Sleep» card of the profile (TASK-467 part B3): src/profile/OwnSleep.tsx
  // («On your profile» is with the prizes, «Only you see this» with the VO₂ max)
  "Show my sleep from Apple Health": "Afficher mon sommeil depuis Apple Santé",
  "MuW works out a sleep score from your Apple Health sleep data.":
    "MuW calcule un score de sommeil à partir de tes données de sommeil d'Apple Santé.",
  "Share your sleep?": "Partager ton sommeil ?",
  "Your score, hours slept and sleep stages show on your profile, to everyone who can see it.":
    "Ton score, tes heures de sommeil et tes phases de sommeil s'affichent sur ton profil, pour toutes les personnes qui peuvent le voir.",
  "No sleep data for last night in Apple Health.":
    "Aucune donnée de sommeil pour la nuit dernière dans Apple Santé.",
  "MuW can't read your sleep. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW ne peut pas lire ton sommeil. Autorise-le dans l'app Santé : ton profil › Apps › MuW.",
  "Stop sharing@@sleep": "Ne plus partager",

  // src/share/SharePost.tsx (TASK-525; the old sheet gone in TASK-529 B4)
  "Photo with track": "Photo avec tracé",
  "Change photo": "Changer de photo",
  // src/settings/TrackPhotosRow.tsx (TASK-525 part C)
  "Photos of my activities": "Photos de mes activités",
  "People who can see your posts can share a photo with your track, your username, the distance and the time. Turn this off and they can't.":
    "Les personnes qui peuvent voir tes publications peuvent partager une photo avec ton tracé, ton nom d'utilisateur, la distance et le temps. Désactive-le et elles ne le pourront plus.",
  Sticker: "Autocollant",
  "Tap Copy, then paste it on your photo in an Instagram Story.":
    "Touche Copier, puis colle-le sur ta photo dans une story Instagram.",

  // src/sports/alpinism.ts, src/mountain/climbNotice.ts (TASK-463 part B, approved by the user on 2026-11-12)
  Mountaineering: "Alpinisme",
  "No shapes up a mountain: MuW records your day.":
    "Pas de formes en montagne : MuW enregistre ta journée.",
  // The sport of TASK-475 (ADR-0386): src/sports/stretching.ts.
  Stretching: "Étirements",
  // «Draw» with the sport «Stretching» (TASK-475 part B), approved by the
  // user on 2026-11-21.
  "Start stretching": "Commencer les étirements",
  "Before you climb": "Avant de grimper",
  "MuW records your climb and shares it: it does not guide you. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW enregistre ton ascension et la partage : il ne te guide pas. Pars avec ton matériel, ton expérience et ton jugement, et vérifie les conditions avant de partir.",
  // TASK-305 part R6c: the map of a race (approved 2026-11-12).
  "White: on foot. Yellow: in the air.": "Blanc : à pied. Jaune : en vol.",
  // src/liveShare/ (TASK-468 part B2a: the «Live» row, «Live in the Feed»,
  // the stop of a share without a link; en and it approved 2026-11-12)
  "Live in the Feed": "Live dans le Feed",
  "Who can follow": "Qui peut te suivre",
  "Remind me": "Me prévenir",
  "We'll notify you when it starts.": "On te prévient quand ça commence.",
  "Nobody can follow you any more.": "Plus personne ne peut te suivre.",
  "Live · {day} {time} · {title}": "Live · {day} {time} · {title}",
  // src/liveShare/ (TASK-468 part B2b1: «Plan a live», the start of a
  // planned live; en and it approved 2026-11-12, «Plan» and the error on 2026-11-18)
  "Plan a live": "Programmer un live",
  "Name (e.g. Milano Marathon)": "Nom (ex. Milano Marathon)",
  "Day and time": "Jour et heure",
  'Start live "{title}"?': "Lancer le live « {title} » ?",
  "Your followers can follow you now.": "Tes abonnés peuvent te suivre maintenant.",
  "Everyone can follow you now.": "Tout le monde peut te suivre maintenant.",
  "Start live": "Lancer le live",
  "Not this time": "Pas cette fois",
  Plan: "Programmer",
  "Couldn't plan the live. Try again.": "Impossible de programmer le live. Réessaie.",
  // src/liveShare/plannedPost.ts (TASK-468 part B2b2: the live becomes the
  // post; en and it approved by the user 2026-11-12)
  "Post it in the Feed?": "La publier dans le Feed ?",
  "Your live becomes the post of this activity.":
    "Ton live devient la publication de cette activité.",
  "Don't post": "Ne pas publier",
  // Group runs (TASK-309 part B; it from the proposal, de/es/fr for the user's yes).
  "Create group run": "Créer une course en groupe",
  "New group run": "Nouvelle course en groupe",
  "Where exactly": "Où exactement",
  Notes: "Notes",
  "e.g. MUSE entrance": "ex. entrée du MUSE",
  "Pace, what to bring…": "Allure, quoi apporter…",
  "Meet in a public place, never at your home. MuW doesn't organise or check group runs. Everyone on MuW is 16 or older.":
    "Retrouvez-vous dans un lieu public, jamais chez l'un de vous. MuW n'organise ni ne contrôle les courses en groupe. Sur MuW, tout le monde a au moins 16 ans.",
  Publish: "Publier",
  "Group runs": "Courses en groupe",
  "1 going": "1 participant",
  "{count} going": "{count} participants",
  "I'm going": "J'y vais",
  "You're going": "Tu y vas",
  "Not going": "Je n'y vais plus",
  Organiser: "Organise",
  "Cancel group run": "Annuler la course en groupe",
  "Cancel this group run? Everyone going gets a notice.":
    "Annuler cette course en groupe ? Les participants recevront un avis.",
  Cancelled: "Annulée",
  Over: "Terminée",
  Past: "Passées",
  // src/air/ (TASK-479 part B1: the flight screen; notices and texts approved by the user on 2026-11-21)
  "Flight screen": "Écran de vol",
  "GPS altitude": "Altitude GPS",
  "Above takeoff": "Au-dessus du déco",
  "Average vario": "Vario moyen",
  "Thermal average": "Moyenne thermique",
  "Thermal gain": "Gain thermique",
  "Ground speed": "Vitesse sol",
  Track: "Route",
  "Glide ratio": "Finesse",
  Wind: "Vent",
  "Thermal assistant": "Assistant thermique",
  Takeoff: "Déco",
  Clock: "Heure",
  "GPS accuracy": "Précision GPS",
  Live: "En direct",
  "Last 10 min": "10 dernières min",
  Thermal: "Thermique",
  XC: "XC",
  Minimal: "Minimal",
  Look: "Apparence",
  Sunlight: "Plein soleil",
  "Hold to unlock": "Maintiens pour déverrouiller",
  Lock: "Verrouiller",
  "Not sharing": "Non partagé",
  "From {bearing} · {minutes} min ago": "De {bearing} · il y a {minutes} min",
  "GPS numbers · not a certified instrument":
    "Valeurs GPS · pas un instrument certifié",
  // «Together» in «Edit video» (TASK-417 part D2b; approved by the user on 2026-11-08).
  Together: "Ensemble",
  "Your run and the runs of the people tagged here, on the same clock.":
    "Ta course et celles des personnes identifiées ici, sur la même horloge.",
  "No one tagged ran at the same time.":
    "Personne parmi les personnes identifiées n'a couru au même moment.",
  "Up to 4 people in one video.": "Jusqu'à 4 personnes dans une vidéo.",
  "Log in to see this drawing.": "Connecte-toi pour voir ce dessin.",
  // src/air/ (TASK-479 part B2: the flight screen's editor; texts approved by the user on 2026-11-21)
  "Edit layout": "Modifier la disposition",
  "Page {n} of {count}": "Page {n} sur {count}",
  Size: "Taille",
  Unit: "Unité",
  "Add page": "Ajouter une page",
  "Remove page": "Retirer la page",
  Duplicate: "Dupliquer",
  "Back to preset": "Revenir au préréglage",
  "Undo every change to this layout?":
    "Annuler toutes les modifications de cette disposition ?",
  "Delete this layout?": "Supprimer cette disposition ?",
  "Send file": "Envoyer le fichier",
  "Load file": "Charger un fichier",
  "No room there.": "Pas de place là.",
  "No room on this page.": "Plus de place sur cette page.",
  "No room for another size.": "Pas de place pour une autre taille.",
  "No room for another page.": "Pas de place pour une autre page.",
  "No room for another layout.": "Pas de place pour une autre disposition.",
  "This file is not a MuW layout.": "Ce fichier n'est pas une disposition MuW.",
  "This layout is from a newer MuW: update the app.":
    "Cette disposition vient d'une version plus récente de MuW : mets l'app à jour.",
  "MuW could not read this file.": "MuW n'a pas pu lire ce fichier.",
  "MuW could not share the file.": "MuW n'a pas pu partager le fichier.",
  // src/mapdraw/ (TASK-347 part C: a drawing anchored to the roads; texts approved by the user on 2026-11-22)
  "Snapping to roads…": "Ajustement aux routes…",
  "Roads follow your drawing: {percent}%":
    "Les routes suivent ton dessin : {percent} %",
  "No roads here: this line stays as you drew it.":
    "Pas de routes ici : la ligne reste comme tu l'as dessinée.",
  // TASK-483 B: the history of an exercise at the gym.
  "Last time · {day}": "La dernière fois · {day}",
  History: "Historique",
  "Try {set}": "Essaie {set}",
  "Try {set} again": "Réessaie {set}",
  "{count} rep": "{count} répétition",
  "{count} reps": "{count} répétitions",
  "Estimated max": "Max estimé",
  "Best set (reps)": "Meilleure série (reps)",
  "Longest set": "Série la plus longue",
  Farthest: "Distance max",
  "All time": "Tout",
  Records: "Records",
  Heaviest: "Plus lourd",
  "Most reps": "Plus de répétitions",
  "Best volume": "Meilleur volume",
  "Longest time": "Temps le plus long",
  "{count} workout": "{count} séance",
  "{count} workouts": "{count} séances",
  PR: "PR",
  "Estimated from your sets of up to 12 reps.":
    "Estimé à partir de tes séries jusqu'à 12 répétitions.",
  "No workouts in this period.": "Aucune séance sur cette période.",
  "No workouts with this exercise yet.": "Pas encore de séance avec cet exercice.",
  "From {low} to {high}, {count} workouts": "De {low} à {high}, {count} séances",
  // src/air/ (TASK-479 part C: the vario's sound; texts approved by the user on 2026-11-22)
  "Vario sound": "Son du vario",
  "Beeps from": "Bips dès",
  "Sink tone below": "Son de descente sous",
  Volume: "Volume",
  "From GPS: the sound comes 1–2 s after the climb.":
    "Depuis le GPS : le son arrive 1 à 2 s après la montée.",
  "Mute the vario": "Couper le son du vario",
  "Turn the vario sound on": "Activer le son du vario",

  // src/gear/ (TASK-486 part B, the gear), approved by the user on 2026-11-22
  Shoes: "Chaussures",
  Skis: "Skis",
  "Ski boots": "Chaussures de ski",
  Snowboard: "Snowboard",
  Poles: "Bâtons",
  Boots: "Chaussures de randonnée",
  "Climbing shoes": "Chaussons d'escalade",
  Harness: "Baudrier",
  Helmet: "Casque",
  Rope: "Corde",
  Crampons: "Crampons",
  "Ice axe": "Piolet",
  "Inline skates": "Rollers en ligne",
  Sail: "Voile",
  Board: "Planche",
  Boat: "Bateau",
  Wetsuit: "Combinaison",
  Paraglider: "Parapente",
  Wheelchair: "Fauteuil roulant",
  Clothing: "Vêtements",
  Backpack: "Sac à dos",
  Watch: "Montre",
  "Add gear": "Ajouter du matériel",
  "Add your shoes, your bike, your skis and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Ajoute tes chaussures, ton vélo, tes skis et tout ce que tu utilises. Chaque activité où tu les emportes s'ajoute à leurs kilomètres et à leurs heures.",
  "Past its limit": "Au-delà de sa limite",
  Retired: "Retiré",
  Kind: "Type",
  Brand: "Marque",
  Model: "Modèle",
  "Your name for it": "Ton nom pour lui",
  Bought: "Acheté",
  Month: "Mois",
  Year: "Année",
  "Month bought": "Mois d'achat",
  "Year bought": "Année d'achat",
  Note: "Note",
  "Where you bought it, a race you ran in it…":
    "Où tu l'as acheté, une course faite avec…",
  Limit: "Limite",
  "MuW tells you when it passes this.": "MuW te prévient quand il le dépasse.",
  "Use by default for": "Par défaut pour",
  "Activities of these sports start with it chosen.":
    "Les activités de ces sports commencent avec ce matériel choisi.",
  "Hide from profile": "Masquer du profil",
  "Others don't see it. Its kilometres still count.":
    "Les autres ne le voient pas. Ses kilomètres comptent quand même.",
  Retire: "Retirer",
  "Out of your choices, with its kilometres kept.":
    "Hors de tes choix, avec ses kilomètres gardés.",
  "Delete this gear?": "Supprimer ce matériel ?",
  "Its photo goes too. Your activities stay.":
    "Sa photo part aussi. Tes activités restent.",
  "Say the brand.": "Indique la marque.",
  "Write the month (1 to 12) and the year it was bought.":
    "Écris le mois (1 à 12) et l'année de l'achat.",
  "Write the limit as a number of {unit}.": "Écris la limite en nombre de {unit}.",
  "These words can't be used. Try other words.":
    "Ces mots ne peuvent pas être utilisés. Essaie d'autres mots.",
  "Links and special characters can't be used here.":
    "Les liens et les caractères spéciaux ne sont pas acceptés ici.",

  // src/gym/GymByHand.tsx (TASK-484 B: a gym workout written by hand)
  "Gym workout": "Séance de salle",
  Started: "Commencée à",
  Duration: "Durée",
  "Pick a time before now.": "Choisis une heure avant maintenant.",
  "From a plan": "D’un programme",
  "A workout you already did, written by hand":
    "Une séance déjà faite, écrite à la main",
  "Workouts written by hand don't count for Play, levels or the leaderboard.":
    "Les séances écrites à la main ne comptent ni pour le jeu, ni pour les niveaux, ni pour le classement.",
  // src/gear/GearPicker.tsx, ActivityGear.tsx (TASK-486 part C), approved by the user on 2026-11-23
  "Up to {count} items on an activity.": "Jusqu'à {count} équipements par activité.",
  "This activity is still on its way. Try again in a moment.":
    "Cette activité est encore en route. Réessaie dans un instant.",
  // src/gear/GearTagChoice.tsx (TASK-486 part F), approved by the user on 2026-11-23
  "From my gear": "Depuis mon équipement",

  // src/feed/addToFeedEntries.ts (TASK-485 B2, English approved 2026-11-21)
  "Share one of your gym plans": "Partage un de tes programmes de salle",
  // src/feed/PlanPostFlow.tsx, PlanPostTile.tsx, PlanPostDetail.tsx (TASK-485 B, English approved 2026-11-21)
  "Choose a plan": "Choisis un programme",
  "No plans yet: make one in Gym › Plans.":
    "Aucun programme pour l'instant : crée-en un dans Salle de sport › Programmes.",
  "Say something about this plan (optional)":
    "Dis quelque chose sur ce programme (facultatif)",
  "Who sees it: {who}": "Qui le voit : {who}",
  "Workout plan": "Programme d'entraînement",
  "{count} day a week": "{count} jour par semaine",
  "{count} days a week": "{count} jours par semaine",
  "Use this plan": "Utiliser ce programme",
  "Added to your plans": "Ajouté à tes programmes",
  "You already have 20 plans: delete one to add this.":
    "Tu as déjà 20 programmes : supprimes-en un pour ajouter celui-ci.",
  "Delete this post?": "Supprimer cette publication ?",
  "Copies already made stay with whoever made them.":
    "Les copies déjà faites restent à ceux qui les ont faites.",

  // The post of a night of sleep (TASK-467 part E).
  Sleep: "Sommeil",
  "Already in the Feed": "Déjà dans le Feed",
  "Remove post": "Retirer la publication",
  "Last night's sleep score, from Apple Health":
    "Le score de sommeil de la nuit dernière, depuis Apple Santé",
  "Your score, hours slept and sleep stages go in the Feed.":
    "Ton score, tes heures de sommeil et tes phases de sommeil vont dans le Feed.",
  // src/air/ (TASK-479 part A1: the flight map and the height above the ground; texts approved by the user on 2026-11-22)
  "Height above ground": "Hauteur sol",
  "Heading up": "Cap en haut",
  "North up": "Nord en haut",
  "Show the map in 2D": "Afficher la carte en 2D",
  "Show the map in 3D": "Afficher la carte en 3D",
  // The plan that adapts (TASK-488): gym/AdaptQuestion.tsx, gym/GymPlans.tsx.
  "Easy@@feel": "Facile",
  "Right@@feel": "Juste",
  "Hard@@feel": "Dur",
  "could do more": "j'aurais pu plus",
  "as planned": "comme prévu",
  "at my limit": "à la limite",
  "Next time the plan adjusts to your answer.":
    "La prochaine fois, le programme s'ajuste à ta réponse.",
  "No answer? It goes on as planned.": "Pas de réponse ? Il continue comme prévu.",
  "Easy: up we go": "Facile : on monte",
  "Right: as planned": "Juste : comme prévu",
  "Hard: the same next time": "Dur : pareil la prochaine fois",
  "Hard again: one step back": "Encore dur : un pas en arrière",
  "Change@@answer": "Changer",
  "Next {day}, {name}:": "La prochaine fois ({day}), {name} :",
  "Easy: one step more than planned. Right: as planned. Hard: the same next time; after two «Hard» in a row, one step back.":
    "Facile : un pas de plus que prévu. Juste : comme prévu. Dur : pareil la prochaine fois ; après deux « Dur » de suite, un pas en arrière.",
  "{run} of the plan: how did it go?": "{run} du programme : comment ça s'est passé ?",
  "↑ one step more · = the same · ↓ one step back":
    "↑ un pas de plus · = pareil · ↓ un pas en arrière",
  "Adapts to how it went": "S'adapte à comment ça s'est passé",
  "Off: no question at the end, the weeks grow as planned.":
    "Désactivé : pas de question à la fin, les semaines progressent comme prévu.",
  "Next week is the lighter one, to recover.":
    "La semaine prochaine est la plus légère, pour récupérer.",
  "How did the plan feel?": "Comment as-tu trouvé le programme ?",
  // src/air/ (TASK-479 part E1: the pilot's airspace file; notices 3 and 4 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "No airspace loaded. MuW does not include airspace data.":
    "Aucun espace aérien chargé. MuW ne fournit pas de données d'espace aérien.",
  "Data loaded by you: check the AIP and NOTAMs before you fly. · {file} · loaded {date}":
    "Données chargées par toi : vérifie l'AIP et les NOTAM avant de voler. · {file} · chargé le {date}",
  Airspace: "Espaces aériens",
  "Airspaces: {count}": "Espaces aériens : {count}",
  "Lines not read: {n}": "Lignes non lues : {n}",
  "This file has no airspace MuW can read.":
    "Ce fichier ne contient aucun espace aérien que MuW sait lire.",
  // src/route/warnings.ts (TASK-347 part C3: an anchored drawing longer or shorter on the roads; texts to approve)
  "On the roads your drawing is {share}% longer: {distance}. It stays where you drew it, at the same size.":
    "Sur les routes, ton dessin est {share} % plus long : {distance}. Il reste là où tu l'as dessiné, à la même taille.",
  "On the roads your drawing is {share}% shorter: {distance}. It stays where you drew it, at the same size.":
    "Sur les routes, ton dessin est {share} % plus court : {distance}. Il reste là où tu l'as dessiné, à la même taille.",
  // TASK-491 Coach: coach/CoachPage.tsx, coach/TipCard.tsx, coach/tipText.ts, coach/nextTime.ts.
  Coach: "Coach",
  "Based on your last 4 weeks": "D'après tes 4 dernières semaines",
  // TASK-535 part E (U10): the Coach with nothing done in 4 weeks, «Workouts»
  // under «This month»; texts approved by the user on 2026-12-04, choice 5
  "Tips come after your next workout":
    "Les conseils arrivent après ta prochaine séance",
  "{n} times": "{n} fois",
  "1 time": "1 fois",
  // end of TASK-535 part E
  "Apply to plan": "Appliquer au programme",
  "Add to {day}": "Ajouter au {day}",
  "Create an account to get tips from your workouts":
    "Crée un compte pour recevoir des conseils tirés de tes séances",
  "Log a few workouts and your tips will show up here":
    "Enregistre quelques séances et tes conseils apparaîtront ici",
  "Go to your workouts": "Voir tes séances",
  "Tips are general, not medical advice. If something hurts, stop and ask a professional.":
    "Ces conseils sont généraux, pas un avis médical. Si tu as mal, arrête-toi et demande à un professionnel.",
  "{exercise}: {load}": "{exercise} : {load}",
  "You did all your reps at {old} twice in a row. Add weight and start again from {min} reps.":
    "Tu as fait toutes tes répétitions à {old} deux fois de suite. Ajoute du poids et repars de {min} répétitions.",
  "{exercise}: one more rep": "{exercise} : une répétition de plus",
  "You did all your reps twice in a row. Add one rep to each set.":
    "Tu as fait toutes tes répétitions deux fois de suite. Ajoute une répétition à chaque série.",
  "You stopped below {min} reps twice in a row. A little less weight helps you finish your sets.":
    "Tu t'es arrêté sous les {min} répétitions deux fois de suite. Un peu moins de poids t'aidera à finir tes séries.",
  "{exercise} has stalled": "{exercise} stagne",
  "Your estimated max hasn't moved in 3 workouts. Try {min2}–{max2} reps for the next weeks.":
    "Ton max estimé n'a pas bougé en 3 séances. Essaie {min2}–{max2} répétitions les prochaines semaines.",
  "Add {count} set for {muscle}": "Ajoute {count} série pour {muscle}",
  "Add {count} sets for {muscle}": "Ajoute {count} séries pour {muscle}",
  "{muscle} got {count} set this week. Around 10 a week builds muscle better.":
    "{muscle} : {count} série cette semaine. Avec environ 10 par semaine, le muscle progresse mieux.",
  "{muscle} got {count} sets this week. Around 10 a week builds muscle better.":
    "{muscle} : {count} séries cette semaine. Avec environ 10 par semaine, le muscle progresse mieux.",
  "A lot for {muscle}": "Beaucoup pour {muscle}",
  "{muscle} got {sets} sets this week. Above 20 adds tiredness more than muscle.":
    "{muscle} : {sets} séries cette semaine. Au-delà de 20, on gagne plus de fatigue que de muscle.",
  "Train {muscle} twice a week": "Entraîne {muscle} deux fois par semaine",
  "All your {muscle} sets are on {day}. Split them over two days for more growth.":
    "Toutes tes séries pour {muscle} sont le {day}. Répartis-les sur deux jours pour progresser davantage.",
  "{muscle} is still recovering": "{muscle} récupère encore",
  "You trained it hard {hours} hours ago. Today pick another muscle, or keep it light.":
    "Tu l'as travaillé dur il y a {hours} heures. Aujourd'hui choisis un autre muscle, ou reste léger.",
  "Keep {distance} this week": "Garde {distance} cette semaine",
  "Last week you ran {pct}% more than your usual. Hold the distance before adding more.":
    "La semaine dernière tu as couru {pct} % de plus que d'habitude. Garde cette distance avant d'augmenter.",
  "Next run: slow and long": "Prochaine sortie : lente et longue",
  "Only {pct}% of your running was easy. Most of it should feel easy, around 80%.":
    "Seulement {pct} % de ta course était facile. La plupart devrait l'être, environ 80 %.",
  "Maybe a lighter week": "Peut-être une semaine plus légère",
  "This week's load is high compared with the last month.":
    "La charge de cette semaine est élevée par rapport au mois dernier.",
  "Time for an easy week": "C'est le moment d'une semaine facile",
  "{weeks} weeks of steady work. Do about half the sets this week, same weights.":
    "{weeks} semaines de travail régulier. Cette semaine, fais environ la moitié des séries, avec les mêmes poids.",
  "Short night: go lighter": "Nuit courte : vas-y plus doucement",
  "Your sleep score was {score}. Same workout today, one set less per exercise.":
    "Ton score de sommeil était de {score}. Même séance aujourd'hui, avec une série de moins par exercice.",
  "Welcome back": "Bon retour",
  "You've been away {days} days. Start this week at about 85% of your weights.":
    "Tu t'es arrêté {days} jours. Cette semaine, reprends à environ 85 % de tes poids.",
  "One more strength day": "Un jour de force en plus",
  "{count} strength day this week. Two a week keep muscles and bones strong.":
    "{count} jour de force cette semaine. Deux par semaine gardent muscles et os solides.",
  "{count} strength days this week. Two a week keep muscles and bones strong.":
    "{count} jours de force cette semaine. Deux par semaine gardent muscles et os solides.",
  "Why: {reason}": "Pourquoi : {reason}",
  "Double progression · ACSM 2009": "Double progression · ACSM 2009",
  "Load that fits the reps · ACSM 2009":
    "Une charge adaptée aux répétitions · ACSM 2009",
  "Change the stimulus · ACSM 2009": "Changer le stimulus · ACSM 2009",
  "Weekly volume · Schoenfeld 2017": "Volume hebdomadaire · Schoenfeld 2017",
  "Frequency · Schoenfeld 2016": "Fréquence · Schoenfeld 2016",
  "48 hours to recover · ACSM 2009": "48 heures pour récupérer · ACSM 2009",
  "Safe increase · Nielsen 2014": "Augmentation sûre · Nielsen 2014",
  "80/20 · Seiler 2010": "80/20 · Seiler 2010",
  "Workload ratio · Gabbett 2016": "Ratio de charge · Gabbett 2016",
  "Deload · Bosquet 2007": "Décharge · Bosquet 2007",
  "Sleep and performance · Fullagar 2015": "Sommeil et performance · Fullagar 2015",
  "Coming back · Mujika 2000": "La reprise · Mujika 2000",
  "WHO guidelines 2020": "Recommandations de l'OMS 2020",
  OK: "OK",
  "Nothing to change for now: keep going.":
    "Rien à changer pour l'instant : continue comme ça.",
  "Next time: {exercise} {load}": "La prochaine fois : {exercise} {load}",
  // src/air/ (TASK-479 part E2: airspaces in flight; notices 5 and 7 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "Nearest airspace": "Espace aérien le plus proche",
  inside: "dedans",
  "below · {height}": "en dessous · {height}",
  "above · {height}": "au-dessus · {height}",
  "{name} ({class}) · {dist} · floor {floor}":
    "{name} ({class}) · {dist} · plancher {floor}",
  "FL limits from GPS altitude (≈).": "Limites en FL d'après l'altitude GPS (≈).",
  "Warn within": "Avertir à moins de",
  "Warn above or below": "Avertir au-dessus ou en dessous",
  "Warning sound": "Son de l'avertissement",
  // src/nutrition (TASK-489 part B1)
  "Food@@nutrition": "Alimentation",
  Nutrition: "Nutrition",
  "Before you start": "Avant de commencer",
  "MuW does not provide diets, meal plans or medical advice. The plan here is the one you write: your own, or the one your dietitian gave you.":
    "MuW ne fournit ni régimes, ni plans de repas, ni conseils médicaux. Le plan ici est celui que tu écris : le tien, ou celui que ton diététicien t'a donné.",
  "Every number is an estimate, from food composition tables and from formulas for the energy you use.":
    "Chaque chiffre est une estimation, tirée de tables de composition des aliments et de formules pour l'énergie que tu dépenses.",
  "If you have a medical condition, are pregnant or have a history of eating disorders, talk to a doctor or a dietitian before counting calories.":
    "Si tu as un problème de santé, si tu es enceinte ou si tu as eu des troubles alimentaires, parle à un médecin ou à un diététicien avant de compter les calories.",
  "Estimates only. MuW does not provide diets or medical advice.":
    "Estimations uniquement. MuW ne fournit ni régimes ni conseils médicaux.",
  "Previous day": "Jour précédent",
  "Next day": "Jour suivant",
  Eaten: "Mangées",
  "Used (est.)": "Dépensées (est.)",
  Balance: "Bilan",
  "Set my daily target": "Fixer mon objectif du jour",
  "My daily target": "Mon objectif du jour",
  "(set by you)": "(fixé par toi)",
  Left: "Restent",
  "kcal a day": "kcal par jour",
  "Remove target": "Retirer l'objectif",
  Breakfast: "Petit-déjeuner",
  Lunch: "Déjeuner",
  Dinner: "Dîner",
  Snacks: "En-cas",
  "Add food": "Ajouter un aliment",
  "Add to breakfast": "Ajouter au petit-déjeuner",
  "Add to lunch": "Ajouter au déjeuner",
  "Add to dinner": "Ajouter au dîner",
  "Add to snacks": "Ajouter aux en-cas",
  "Search food": "Chercher un aliment",
  "My food": "Mon aliment",
  "No food found.": "Aucun aliment trouvé.",
  "Add my own food": "Ajouter mon propre aliment",
  Grams: "Grammes",
  Estimate: "Estimation",
  "My own food": "Mon aliment",
  "Calories in 100 g (kcal)": "Calories pour 100 g (kcal)",
  "Copy the number from the label, or from your dietitian's sheet.":
    "Recopie le chiffre de l'étiquette ou de la fiche de ton diététicien.",
  "Delete food": "Supprimer l'aliment",
  // src/nutrition (TASK-489 part B2)
  Diary: "Journal",
  "My plan": "Mon plan",
  "Eaten as planned": "Mangé comme prévu",
  "Copy this day to…": "Copier ce jour vers…",
  "This is the plan you write. MuW never changes it.":
    "C'est le plan que tu écris. MuW ne le modifie jamais.",
  "How we calculate": "Comment nous calculons",
  "Food@@numbers": "Aliments",
  "Energy you use": "Énergie que tu dépenses",
  Estimates: "Estimations",
  "Calories of the foods in the list come from USDA FoodData Central (SR Legacy, April 2018), a public-domain food composition table. Your own foods use the numbers you wrote.":
    "Les calories des aliments de la liste viennent de USDA FoodData Central (SR Legacy, avril 2018), une table de composition des aliments du domaine public. Tes propres aliments utilisent les chiffres que tu as écrits.",
  "At rest: the Mifflin-St Jeor equation, from the body data in your profile. Activities: ACSM equations and the 2024 Compendium of Physical Activities. On days when Apple Health has your active energy, that number is used instead.":
    "Au repos : l'équation de Mifflin-St Jeor, à partir des données corporelles de ton profil. Activités : équations de l'ACSM et le Compendium of Physical Activities 2024. Les jours où Santé d'Apple a ton énergie active, c'est ce chiffre qui est utilisé.",
  "Real values change with the product, the recipe and the person. MuW does not provide diets or medical advice.":
    "Les valeurs réelles varient selon le produit, la recette et la personne. MuW ne fournit ni régimes ni conseils médicaux.",
  // src/nutrition (TASK-489 part C1)
  "Today the energy at rest is counted up to now.":
    "Aujourd'hui, l'énergie au repos est comptée jusqu'à maintenant.",
  Surplus: "Excédent",
  Deficit: "Déficit",
  "At rest": "Au repos",
  Activities: "Activités",
  "No activities on this day.": "Aucune activité ce jour-là.",
  edited: "modifié",
  "Log in to count your activities.": "Connecte-toi pour compter tes activités.",
  "Your activities could not be loaded. Only the energy at rest is counted.":
    "Impossible de charger tes activités. Seule l'énergie au repos est comptée.",
  "Energy at rest": "Énergie au repos",
  "Your own number, for example the one your dietitian measured. It takes the place of MuW's estimate.":
    "Ton propre chiffre, par exemple celui mesuré par ton diététicien. Il remplace l'estimation de MuW.",
  "MuW's estimate: {kcal} kcal": "Estimation de MuW : {kcal} kcal",
  "Back to the estimate": "Revenir à l'estimation",
  "Calories of this activity": "Calories de cette activité",
  "Your number stays on this phone. Your post and Apple Health keep theirs.":
    "Ton chiffre reste sur ce téléphone. Ta publication et Santé d'Apple gardent les leurs.",
  // src/air/ (TASK-479 part E3: the airspace log after the flight; approved by the user on 2026-11-23)
  "Inside your airspaces: {count}": "Dans tes espaces aériens : {count}",
  "No fix inside the volumes of your file.":
    "Aucun point dans les volumes de ton fichier.",
  "{from}–{to} · {name} ({class}) · {min} min":
    "{from}–{to} · {name} ({class}) · {min} min",
  "Deepest: {dist} from the edge, {height} from floor or ceiling":
    "Au plus profond : {dist} du bord, {height} du plancher ou du plafond",
  "Only on your phone: not in the Feed.":
    "Uniquement sur ton téléphone : pas dans le Fil.",
  // src/air/ (TASK-479 part D1: the pilot's waypoints and task; approved by the user on 2026-11-23)
  Waypoints: "Balises",
  Task: "Manche",
  "Waypoints: {count} · Landings: {landings}":
    "Balises : {count} · Atterrissages : {landings}",
  "Turnpoints: {count}": "Balises de la manche : {count}",
  "First start: {time}": "Premier départ : {time}",
  "{file} · loaded {date}": "{file} · chargé le {date}",
  "This file has no waypoint MuW can read.":
    "Ce fichier ne contient aucune balise que MuW sait lire.",
  "This file is not a task MuW can read.":
    "Ce fichier n'est pas une manche que MuW sait lire.",
  // src/air/ (TASK-479 part D2: the task in flight; approved by the user on 2026-11-23)
  "Next turnpoint": "Prochaine balise",
  "Glide to goal": "Plané jusqu'au but",
  "Start gate": "Porte de départ",
  "Task distance": "Distance de la manche",
  Competition: "Compétition",
  "Gate open": "Porte ouverte",
  "Started {time}": "Parti à {time}",
  "Whole task: {distance}": "Manche entière : {distance}",
  "No task loaded": "Aucune manche chargée",
  "Goal taken": "But atteint",
  "Turnpoint {name} taken. Next: {next}.": "Balise {name} validée. Suivante : {next}.",
  "Goal {name} taken.": "But {name} atteint.",
  // src/air/ (TASK-479 part D3: the glide; approved by the user on 2026-11-23)
  "Glide to turnpoint": "Plané jusqu'à la balise",
  "Nearest landing": "Atterrissage le plus proche",
  "Glide ratio used": "Finesse utilisée",
  "Wind used": "Vent utilisé",
  Estimated: "Estimé",
  "No wind": "Pas de vent",
  "needs {height}": "il faut {height}",
  "No landings": "Aucun atterrissage",
  // src/nutrition (TASK-489 part D)
  "Calorie balance": "Bilan calorique",
  Used: "Dépensées",
  "Previous week": "Semaine précédente",
  "Next week": "Semaine suivante",
  "so far": "jusqu'ici",
  "Week total": "Total de la semaine",
  "Today is not in the total until the day is over.":
    "Aujourd'hui n'entre dans le total qu'une fois la journée terminée.",
  // src/nutrition (TASK-489 part D2: Nutrition from the profile; approved by the user on 2026-11-24)
  "Write what you eat and see your calorie balance.":
    "Note ce que tu manges et vois ton bilan calorique.",
  "Open Nutrition": "Ouvrir Nutrition",
  // src/nutrition (TASK-489 part G1)
  "Type the code": "Saisir le code",
  Barcode: "Code-barres",
  "Look up": "Rechercher",
  "Looking it up…": "Recherche en cours…",
  "Only the barcode goes to Open Food Facts, to find the product.":
    "Seul le code-barres est envoyé à Open Food Facts, pour trouver le produit.",
  "from Open Food Facts": "d'Open Food Facts",
  // TASK-541 part B: what a screen reader says, never shown
  "{kcal} per 100 g": "{kcal} pour 100 g",
  // end of TASK-541 part B
  "Check the numbers against the label: you can correct them.":
    "Vérifie les chiffres sur l'étiquette : tu peux les corriger.",
  "Use this food": "Utiliser cet aliment",
  "This product is not on Open Food Facts.":
    "Ce produit n'est pas sur Open Food Facts.",
  "Open Food Facts has no calories for this product.":
    "Open Food Facts n'a pas les calories de ce produit.",
  "The product could not be looked up. Check your connection and try again.":
    "Impossible de rechercher le produit. Vérifie ta connexion et réessaie.",
  "Products found by barcode contain data from Open Food Facts, available under the Open Database License. They are kept apart from the USDA list.":
    "Les produits trouvés par code-barres contiennent des données d'Open Food Facts, disponibles sous l'Open Database License. Ils restent séparés de la liste USDA.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.":
    "Toi seul vois cette page. Ce que tu écris ici reste sur ton téléphone ; un code-barres que tu recherches est envoyé à Open Food Facts.",

  // src/takeoffs (TASK-493 part C)
  Takeoffs: "Décos",
  "Zoom in to see the takeoffs.": "Zoome pour voir les décos.",
  "Zoom in to see all the takeoffs.": "Zoome pour voir tous les décos.",
  Landing: "Atterrissage",
  "Unnamed takeoff": "Déco sans nom",
  "Unnamed landing": "Atterrissage sans nom",
  "Official site": "Site officiel",
  Faces: "Orienté",
  "Landings nearby": "Atterrissages proches",
  "{distance} away · {drop} lower": "à {distance} · {drop} plus bas",
  "No landing within 15 km on OpenStreetMap.":
    "Aucun atterrissage à moins de 15 km sur OpenStreetMap.",
  "Takeoffs above": "Décos au-dessus",
  "Flights from here": "Vols d'ici",
  "{flights} flights by {pilots} pilots": "{flights} vols de {pilots} pilotes",
  "Today: {count}": "Aujourd'hui : {count}",
  "Few flights from here yet.": "Encore peu de vols d'ici.",
  "In the air now: {count}": "En l'air maintenant : {count}",
  "Watch live": "Voir en direct",
  Highest: "Le plus haut",
  "Missing a takeoff? Add it on OpenStreetMap.":
    "Il manque un déco ? Ajoute-le sur OpenStreetMap.",
  "The takeoffs could not be loaded.": "Impossible de charger les décos.",
  // src/air/ (TASK-479 part D4: the task passed on; approved by the user on 2026-11-23)
  "Share file": "Partager le fichier",
  "Show QR": "Afficher le QR",
  "Task for XCTrack": "Manche pour XCTrack",
  "This task is too long for a QR code.":
    "Cette manche est trop longue pour un code QR.",
  // src/air/ (TASK-479 part B3: widgets dragged in the editor; approved by the user on 2026-11-26)
  "Drag a widget to move it, or its corner to size it. Touch it for more.":
    "Fais glisser un widget pour le déplacer, ou son coin pour le redimensionner. Touche-le pour plus d'options.",
  // src/groups (TASK-495 part B)
  "Find your city": "Cherche ta ville",
  "New group": "Nouveau groupe",
  "Choose photo": "Choisir une photo",
  "Remove photo": "Retirer la photo",
  Description: "Description",
  "Sports (up to {count})": "Sports (jusqu'à {count})",
  City: "Ville",
  "Who can join": "Qui peut rejoindre",
  Invite: "Inviter",
  "Search by name": "Chercher par nom",
  "Nobody found.": "Aucun résultat.",
  Invited: "Invité",
  "Make admin": "Nommer admin",
  "Make {name} the admin? You become a member.":
    "Nommer {name} admin ? Tu deviens membre.",
  "Remove from group": "Retirer du groupe",
  "Remove {name} from the group?": "Retirer {name} du groupe ?",
  "Make co-admin": "Nommer co-admin",
  "Remove co-admin": "Retirer co-admin",
  Members: "Membres",
  "Leave group": "Quitter le groupe",
  "Delete group": "Supprimer le groupe",
  "Delete {name}? Its members, requests and invites go with it. This can't be undone.":
    "Supprimer {name} ? Ses membres, demandes et invitations partent avec lui. C'est définitif.",
  "Leave {name}?": "Quitter {name} ?",
  "See all activity": "Voir toute l'activité",
  "Before you leave, make another member the admin.":
    "Avant de partir, nomme un autre membre admin.",
  "Choose admin": "Choisir l'admin",
  "You're the only member: leaving deletes {name}. This can't be undone.":
    "Tu es le seul membre : en partant, tu supprimes {name}. Impossible d'annuler.",
  "Leave and delete": "Quitter et supprimer",
  Groups: "Groupes",
  "Withdraw the request": "Retirer la demande",
  "Accept invite": "Accepter l'invitation",
  Unmute: "Réactiver",
  Mute: "Sourdine",
  Chat: "Chat",
  "Mute stops the news of new outings and of the chat.":
    "La sourdine coupe les avis des nouvelles sorties et du chat.",
  "Requests ({count})": "Demandes ({count})",
  "Next outings": "Prochaines sorties",
  "No outings yet.": "Pas encore de sortie.",
  "All members ({count})": "Tous les membres ({count})",
  "Recent activity": "Activité récente",
  "No activity in the last 14 days.": "Aucune activité ces 14 derniers jours.",
  "Past outings": "Sorties passées",
  "No requests to join.": "Aucune demande pour rejoindre.",
  "Go out together: make a group, or join one.":
    "Sors avec d'autres : crée un groupe ou rejoins-en un.",
  Invites: "Invitations",
  "Meet in a public place, never at your home. MuW doesn't organise or check groups or their outings. Everyone on MuW is 16 or older.":
    "Retrouvez-vous dans un lieu public, jamais chez l'un de vous. MuW n'organise ni ne contrôle les groupes et leurs sorties. Sur MuW, tout le monde a au moins 16 ans.",
  "Mountaineering is dangerous. MuW doesn't organise, guide or check groups, outings, routes or difficulty, and isn't a mountain guide. Everyone is responsible for their own experience, gear and safety.":
    "L'alpinisme est dangereux. MuW n'organise, n'encadre ni ne contrôle les groupes, les sorties, les itinéraires ou la difficulté, et n'est pas un guide de montagne. Chacun est responsable de sa propre expérience, de son équipement et de sa sécurité.",
  "Public@@group": "Public",
  "Request to join": "Sur demande",
  "Invite only": "Sur invitation",
  Admin: "Admin",
  "Co-admin": "Co-admin",
  "This group isn't available.": "Ce groupe n'est pas disponible.",
  // src/nutrition (TASK-489 part C2)
  "Use Apple Health": "Utiliser Santé d'Apple",
  "MuW reads your active energy and the workouts other apps recorded, to count the energy you use. They are read on your phone and stay there.":
    "MuW lit ton énergie active et les entraînements enregistrés par d'autres apps, pour compter l'énergie que tu dépenses. Ils sont lus sur ton téléphone et y restent.",
  "Active energy": "Énergie active",
  "from Apple Health": "de Santé d'Apple",
  "Your activities are already inside Apple Health's active energy: they are not added again.":
    "Tes activités sont déjà comprises dans l'énergie active de Santé d'Apple : elles ne sont pas ajoutées une seconde fois.",
  "Apple Health has nothing for this day: your activities are counted.":
    "Santé d'Apple n'a rien pour ce jour : tes activités sont comptées.",
  "Stop using Apple Health": "Ne plus utiliser Santé d'Apple",
  // src/air/ (TASK-479 part D5: the pilot's own waypoints; approved by the user on 2026-11-26)
  "Mark this place": "Marquer cet endroit",
  "Waypoint here": "Balise ici",
  "Landing here": "Atterrissage ici",
  "My waypoints": "Mes balises",
  "Remove all": "Tout retirer",
  "Press the flight map long to add one.":
    "Appuie longuement sur la carte de vol pour en ajouter une.",
  // src/nutrition (TASK-489 part H: the animated day; approved by the user on 2026-11-24)
  "Protein, carbs and fat (est.)": "Protéines, glucides et lipides (est.)",
  Protein: "Protéines",
  Carbs: "Glucides",
  Fat: "Lipides",
  "{percent}% of the energy": "{percent}% de l'énergie",
  "Counted only for the foods that have these numbers.":
    "Comptés uniquement pour les aliments qui ont ces chiffres.",
  "No protein, carbs or fat to count for this day.":
    "Pas de protéines, de glucides ni de lipides à compter pour ce jour.",
  // src/air/ (TASK-479 part D6: landings from OpenStreetMap; approved by the user on 2026-11-26)
  "Landings from OpenStreetMap: {count}": "Atterrissages d'OpenStreetMap : {count}",
  // src/nutrition (TASK-489 part I: the invitation at the end of an activity; approved by the user on 2026-11-24)
  "Count what you eat too": "Compte aussi ce que tu manges",
  "Write your own diet and what you eat: MuW estimates the calories you eat and the ones you use, this activity included.":
    "Écris ton propre plan alimentaire et ce que tu manges : MuW estime les calories que tu manges et celles que tu dépenses, cette activité comprise.",
  "This activity: {kcal} kcal (est.)": "Cette activité : {kcal} kcal (est.)",
  "Add what you ate": "Ajoute ce que tu as mangé",
  // src/nutrition (TASK-489 part J: the door of Nutrition and MuW's estimate; approved by the user on 2026-11-24)
  "Your food diary: what you eat, what you use, and the balance.":
    "Ton journal alimentaire : ce que tu manges, ce que tu dépenses et le bilan.",
  Example: "Exemple",
  "Write your plan": "Écris ton plan",
  "Your own diet, or your dietitian's, day by day.":
    "Ton propre plan, ou celui de ton diététicien, jour après jour.",
  "Log what you eat": "Note ce que tu manges",
  "Foods and grams: MuW estimates the calories.":
    "Aliments et grammes : MuW estime les calories.",
  "See your balance": "Regarde ton bilan",
  "Eaten less used, with all your activities.":
    "Mangées moins dépensées, avec toutes tes activités.",
  "Next@@step": "Suivant",
  "What brings you here?": "Qu'est-ce qui t'amène ?",
  "Keep track of what I eat": "Suivre ce que je mange",
  "Lose weight": "Perdre du poids",
  "Gain weight": "Prendre du poids",
  "Follow my dietitian's plan": "Suivre le plan de mon diététicien",
  "You can skip this: it only changes what the page shows first.":
    "Tu peux passer : cela change seulement ce que la page montre en premier.",
  "To estimate, MuW needs your weight, height, year of birth and sex. They stay on your phone.":
    "Pour estimer, MuW a besoin de ton poids, de ta taille, de ton année de naissance et de ton sexe. Ils restent sur ton téléphone.",
  "You use about {kcal} kcal a day (est.)":
    "Tu dépenses environ {kcal} kcal par jour (est.)",
  "Eating less than you use is a deficit; more is a surplus.":
    "Manger moins que ce que tu dépenses est un déficit ; plus, un surplus.",
  "Best: write your own number, or your dietitian's.":
    "Le mieux : écris ton propre chiffre, ou celui de ton diététicien.",
  "See MuW's estimate (demo)": "Voir l'estimation de MuW (démo)",
  "MuW's estimate: {kcal} kcal a day": "Estimation de MuW : {kcal} kcal par jour",
  "A rough estimate from a public formula, only a demonstration. MuW is not made by health professionals: this is not medical advice.":
    "Une estimation approximative à partir d'une formule publique, à titre de démonstration seulement. MuW n'est pas faite par des professionnels de santé : ce n'est pas un avis médical.",
  "If you are pregnant or breastfeeding, have an illness, or have or had an eating disorder, this number is not for you: ask your doctor.":
    "Si tu es enceinte ou si tu allaites, si tu as une maladie, ou si tu as ou as eu un trouble alimentaire, ce chiffre n'est pas pour toi : demande à ton médecin.",
  "Use this number": "Utiliser ce chiffre",
  "I'll write my own": "J'écris le mien",
  "MuW suggests no calorie number to people under 18.":
    "MuW ne propose pas de chiffre de calories aux moins de 18 ans.",
  "From your data MuW suggests no number for this. Talk to your doctor or a dietitian.":
    "D'après tes données, MuW ne propose pas de chiffre pour cela. Parles-en à ton médecin ou à un diététicien.",
  "Start@@nutrition": "Commencer",
  "MuW's estimate of a daily target (demo)":
    "L'estimation de MuW pour l'objectif du jour (démo)",
  "A usual day is the average of what you used in your last seven days. To lose weight MuW takes 600 kcal a day off it, the amount the NHS gives, only for adults with a body mass index of 25 or more, and never below 1,400 kcal a day for women or 1,900 for men (NHS 12-week weight loss plan). To gain weight MuW suggests no number. Sources read on 24 November 2026. MuW is not made by health professionals: better to write your own number, or your dietitian's.":
    "Une journée habituelle est la moyenne de ce que tu as dépensé ces sept derniers jours. Pour perdre du poids, MuW en retire 600 kcal par jour, la quantité indiquée par le NHS, uniquement pour les adultes dont l'indice de masse corporelle est de 25 ou plus, et jamais en dessous de 1 400 kcal par jour pour les femmes ou 1 900 pour les hommes (plan du NHS de 12 semaines pour perdre du poids). Pour prendre du poids, MuW ne propose aucun chiffre. Sources lues le 24 novembre 2026. MuW n'est pas faite par des professionnels de santé : mieux vaut écrire ton propre chiffre, ou celui de ton diététicien.",

  // src/nutrition (TASK-563: the groups of the recipes; approved by the user on 2026-12-05)
  "First courses": "Premiers plats",
  "Main courses": "Plats principaux",
  Desserts: "Desserts",

  // src/nutrition (TASK-489 part L: the recipes; approved by the user on 2026-11-27)
  Recipes: "Recettes",
  "1 serving": "1 portion",
  "{count} servings": "{count} portions",
  "Preparation: {minutes} min": "Préparation : {minutes} min",
  "Cooking: {minutes} min": "Cuisson : {minutes} min",
  "{kcal} kcal per serving (est.)": "{kcal} kcal par portion (est.)",
  "Per serving (est.)": "Par portion (est.)",
  Ingredients: "Ingrédients",
  "How to make it": "Comment la préparer",
  "Salt, herbs and spices are in the steps: they are not counted.":
    "Le sel, les herbes et les épices sont dans les étapes : ils ne sont pas comptés.",
  "Check the ingredients if you have an allergy or an intolerance.":
    "Vérifie les ingrédients si tu as une allergie ou une intolérance.",
  Servings: "Portions",
  "Add to diary": "Ajouter au journal",
  "Add to my plan": "Ajouter à mon plan",
  "The ingredients for one serving are added to the meal: you can change the grams.":
    "Les ingrédients d'une portion sont ajoutés au repas : tu peux changer les grammes.",
  "Which meal?": "Quel repas ?",
  "Which day?": "Quel jour ?",
  Added: "Ajoutée",
  "Home recipes written by MuW, not by a chef.":
    "Recettes maison écrites par MuW, pas par un chef.",
  "Are you a chef? Write to us to work together.":
    "Tu es chef ? Écris-nous pour collaborer.",
  "Do you run a supermarket or an online grocery shop? We're looking for a partner: write to us.":
    "Tu as un supermarché ou une épicerie en ligne ? Nous cherchons une collaboration : écris-nous.",
  "Write to MuW": "Écrire à MuW",
  "Working with MuW": "Collaborer avec MuW",
  "Tap an ingredient to change its grams: the numbers follow.":
    "Touche un ingrédient pour changer les grammes : les chiffres se mettent à jour.",
  "Add an ingredient": "Ajouter un ingrédient",
  "Changed by you": "Modifiée par toi",
  "Back to MuW's recipe": "Revenir à la recette de MuW",
  "Cook step by step": "Cuisiner pas à pas",
  "Step {step} of {steps}": "Étape {step} sur {steps}",
  // src/nutrition/userRecipes (TASK-564 part B: writing your own recipe; approved by the user on 2026-12-05)
  "Write your recipe": "Écris ta recette",
  "Your recipe": "Ta recette",
  "Saved on this phone as you write.":
    "Elle s'enregistre sur ce téléphone pendant que tu écris.",
  "The dish": "Le plat",
  "E.g. Grandma's lasagne": "Ex. Les lasagnes de grand-mère",
  Category: "Catégorie",
  "Preparation, in minutes (optional)": "Préparation, en minutes (facultatif)",
  "Cooking, in minutes (optional)": "Cuisson, en minutes (facultatif)",
  "From 1 to 4 photos. The first is the cover.":
    "De 1 à 4 photos. La première est la couverture.",
  "You need at least one photo to publish the recipe.":
    "Pour publier la recette, il faut au moins une photo.",
  Cover: "Couverture",
  "Use as cover": "Utiliser comme couverture",
  "Search each ingredient in the list and type its grams, for all the servings.":
    "Cherche chaque ingrédient dans la liste et écris les grammes, pour toutes les portions.",
  "Can't find it? Type it by hand": "Tu ne le trouves pas ? Écris-le à la main",
  "Ingredient typed by hand": "Ingrédient écrit à la main",
  "E.g. a pinch of salt": "Ex. une pincée de sel",
  "Calories count only the ingredients from the list.":
    "Les calories ne comptent que les ingrédients de la liste.",
  "One action per step, in the order you do them.":
    "Une action par étape, dans l'ordre où tu les fais.",
  "Step {step}": "Étape {step}",
  "Write what to do": "Écris quoi faire",
  "Add a step": "Ajouter une étape",
  "Before you save:": "Avant d'enregistrer :",
  "Write the name.": "Écris le nom.",
  "Choose the category.": "Choisis la catégorie.",
  "Add at least one ingredient.": "Ajoute au moins un ingrédient.",
  "Write at least one step.": "Écris au moins une étape.",
  "This recipe could not be kept on the phone. Try again.":
    "Cette recette n'a pas pu être gardée sur le téléphone. Réessaie.",
  "My recipes": "Mes recettes",
  "No recipes of yours yet. Write the first one.":
    "Pas encore de recette à toi. Écris la première.",
  Draft: "Brouillon",
  "Untitled recipe": "Recette sans nom",
  "Delete recipe": "Supprimer la recette",
  "Delete this recipe? It is removed from this phone, with its photos.":
    "Supprimer cette recette ? Elle est retirée de ce téléphone, avec ses photos.",
  // src/nutrition/userRecipes (TASK-564 part C1: publishing, «Community recipes», the page of a recipe; approved by the user on 2026-12-05)
  "Community recipes": "Recettes de la communauté",
  "There's room for your recipe here.": "Il y a de la place ici pour ta recette.",
  "Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time.":
    "Partage le plat que tu réussis le mieux : une photo, les ingrédients et les étapes. On te guide pas à pas.",
  "1 · Take a photo of the dish": "1 · Prends le plat en photo",
  "2 · Choose the ingredients": "2 · Choisis les ingrédients",
  "3 · Write how to make it": "3 · Écris comment la préparer",
  "No recipes yet. Be the first to publish one.":
    "Pas encore de recettes. Publie la première.",
  "Recipe by {name}": "Recette de {name}",
  "Written by a user, not checked by MuW.":
    "Écrite par un utilisateur, non vérifiée par MuW.",
  "Your recipe is on MuW.": "Ta recette est sur MuW.",
  "Before you publish": "Avant de publier",
  "Everyone who uses MuW will see your recipe, with your name.":
    "Tous ceux qui utilisent MuW verront ta recette, avec ton nom.",
  "Publish only recipes and photos that are yours.":
    "Ne publie que des recettes et des photos à toi.",
  "Nothing copied from websites or books.": "Rien de copié de sites ou de livres.",
  "Nothing offensive.": "Rien d'offensant.",
  "No health or diet promises.": "Pas de promesses de santé ou de régime.",
  "MuW can hide a recipe that is reported.": "MuW peut masquer une recette signalée.",
  "I agree": "J'accepte",
  "Log in to publish your recipe.": "Connecte-toi pour publier ta recette.",
  "Publish this recipe? Everyone who uses MuW will see it, with your name.":
    "Publier cette recette ? Tous ceux qui utilisent MuW la verront, avec ton nom.",
  "Foods you added yourself are published as written lines: for others they are not counted in the calories.":
    "Les aliments que tu as ajoutés toi-même sont publiés comme des lignes écrites : pour les autres, ils ne comptent pas dans les calories.",
  "Publishing…": "Publication…",
  "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.":
    "Cette recette ne peut pas être publiée : son nom, un ingrédient écrit à la main ou une étape contient des mots qui ne peuvent pas être utilisés. Change-les et réessaie.",
  "The recipe could not be published. Try again.":
    "La recette n'a pas pu être publiée. Réessaie.",
  "The recipe is on MuW, but a photo could not be sent. Try again.":
    "La recette est sur MuW, mais une photo n'a pas pu être envoyée. Réessaie.",
  "On MuW": "Sur MuW",
  "Changed after publishing.": "Modifiée après la publication.",
  "Update on MuW": "Mettre à jour sur MuW",
  "Remove from MuW": "Retirer de MuW",
  "Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones.":
    "Retirer cette recette de MuW ? Elle reste sur ton téléphone. Les copies enregistrées par d'autres restent sur leurs téléphones.",
  "Removed from MuW.": "Retirée de MuW.",
  "Delete this recipe? It is removed from this phone, with its photos, and from MuW.":
    "Supprimer cette recette ? Elle est retirée de ce téléphone, avec ses photos, et de MuW.",
  "Log in to see the community's recipes.":
    "Connecte-toi pour voir les recettes de la communauté.",
  "The recipes could not be loaded.": "Les recettes n'ont pas pu être chargées.",
  "All@@recipes": "Toutes",
  "No recipes in this category yet.": "Pas encore de recettes dans cette catégorie.",
  "Saved@@recipe": "Enregistrée",
  "A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW.":
    "La copie enregistrée reste sur ton téléphone, avec le nom de l'auteur, même si la recette est retirée de MuW.",
  "Saved recipes": "Recettes enregistrées",
  "Remove from saved": "Retirer des enregistrées",
  "This recipe is no longer on MuW. This is the copy saved on your phone.":
    "Cette recette n'est plus sur MuW. Voici la copie enregistrée sur ton téléphone.",
  // src/feed, src/social (TASK-564 part C2: the recipe in the Feed, in the «+» and on the profile; approved by the user on 2026-12-05)
  Recipe: "Recette",
  "Share a recipe of yours, with photo and steps":
    "Partage une de tes recettes, avec photo et étapes",
  "Choose a recipe": "Choisis une recette",
  // end of TASK-564 part C2
  // src/nutrition/userRecipes (TASK-564 part D: a published recipe sent to a friend; approved by the user on 2026-12-05)
  "Send it to a friend": "Envoie-la à un ami",
  // src/nutrition/photo (TASK-489 part M: food from a photo; approved by the user on 2026-12-02, the wait on 2026-12-03)
  "Add from a photo": "Ajouter depuis une photo",
  "Choose a photo of your meal. It goes to MuW's server, where a model suggests the foods and grams in it; the server deletes it right after. The photo stays on your phone, next to the meal.":
    "Choisis une photo de ton repas. Elle est envoyée au serveur de MuW, où un modèle propose les aliments et les grammes qu'il y voit ; le serveur la supprime aussitôt après. La photo reste sur ton téléphone, à côté du repas.",
  "10 photos a day.": "10 photos par jour.",
  "Log in to add food from a photo.":
    "Connecte-toi pour ajouter des aliments depuis une photo.",
  "Reading your photo…": "Lecture de ta photo…",
  "This usually takes a minute or two. You can keep using MuW: the list will be here when it's ready.":
    "Cela prend en général une à deux minutes. Tu peux continuer à utiliser MuW : la liste t'attendra ici quand elle sera prête.",
  "Your photo has been read.": "Ta photo a été lue.",
  "Check the list": "Vérifier la liste",
  "This list expired before you opened it. Try again, or search for the food.":
    "Cette liste a expiré avant que tu l'ouvres. Réessaie, ou cherche l'aliment.",
  "From your photo": "D'après ta photo",
  "An estimate from a photo: foods and grams can be wrong. Check them before you add.":
    "Une estimation d'après une photo : les aliments et les grammes peuvent être faux. Vérifie-les avant d'ajouter.",
  "Don't rely on it for allergies: a photo can't show every ingredient.":
    "Ne t'y fie pas pour les allergies : une photo ne montre pas tous les ingrédients.",
  "«{word}» is not in the list.": "«{word}» n'est pas dans la liste.",
  "Change food": "Changer d'aliment",
  "Add a food": "Ajouter un aliment",
  "Total (est.)": "Total (est.)",
  "No food found in this photo. Search for it instead.":
    "Aucun aliment trouvé sur cette photo. Cherche-le à la main.",
  "The photo could not be read. Try again, or search for the food.":
    "Impossible de lire la photo. Réessaie, ou cherche l'aliment.",
  "You've used today's 10 photos. Search for the food instead.":
    "Tu as utilisé les 10 photos d'aujourd'hui. Cherche l'aliment à la main.",
  "Search for a food": "Chercher un aliment",
  "Photo of this meal": "Photo de ce repas",
  "Foods added from a photo are suggested by an AI model on MuW's server: it proposes foods from the list and grams, and it can be wrong. The calories are worked out by the app from the food list, as for any other food.":
    "Les aliments ajoutés depuis une photo sont proposés par un modèle d'IA sur le serveur de MuW : il propose des aliments de la liste et des grammes, et il peut se tromper. Les calories sont calculées par l'app à partir de la liste des aliments, comme pour tout autre aliment.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts, and a photo you add food from goes to MuW's server, which deletes it after reading it.":
    "Toi seul vois cette page. Ce que tu écris ici reste sur ton téléphone ; un code-barres que tu recherches est envoyé à Open Food Facts, et une photo depuis laquelle tu ajoutes des aliments est envoyée au serveur de MuW, qui la supprime après l'avoir lue.",

  // src/nutrition and src/body (TASK-489 part K1: the weight; approved by the user on 2026-11-27)
  "Time to weigh in": "C'est l'heure de te peser",
  "Last time: {date}, {weight}": "La dernière fois : {date}, {weight}",
  "Your first weigh-in starts the chart.": "Ta première pesée lance la courbe.",
  "Your weight": "Ton poids",
  "Write a weight between {min} and {max}.": "Écris un poids entre {min} et {max}.",
  "Saved. Your weight in Settings is now {weight}.":
    "Enregistré. Ton poids dans Réglages est maintenant de {weight}.",
  "Recalculate MuW's estimate": "Recalculer l'estimation de MuW",
  "{change} in {count} weeks": "{change} en {count} semaines",
  "Since your first weigh-in, {date}": "Depuis ta première pesée, {date}",
  "Of your starting weight, in {count} weeks":
    "De ton poids de départ, en {count} semaines",
  Months: "Mois",
  "All@@weight": "Tout",
  "Start@@weight": "Départ",
  "Highest@@weight": "Le plus haut",
  Lowest: "Le plus bas",
  "Per week": "Par semaine",
  "Weigh-ins": "Pesées",
  "{count} since {date}": "{count} depuis le {date}",
  "Same {count} weeks": "Les mêmes {count} semaines",
  "Balance {kcal} kcal (est.) · Weight {change}":
    "Bilan {kcal} kcal (est.) · Poids {change}",
  "One weigh-in so far: the line starts with the next.":
    "Une seule pesée pour l'instant : la ligne commence à la prochaine.",
  "No weigh-ins yet": "Pas encore de pesée",
  "Add a weigh-in": "Ajouter une pesée",
  "All weigh-ins": "Toutes les pesées",
  "Delete this weigh-in?": "Supprimer cette pesée ?",
  "Your weight in Settings stays {weight}.":
    "Ton poids dans Réglages reste de {weight}.",
  "My goal weight": "Mon poids objectif",
  "Set my goal weight": "Fixer mon poids objectif",
  "{done} of {total} so far": "{done} sur {total} pour l'instant",
  "My milestones": "Mes étapes",
  "Add a milestone": "Ajouter une étape",
  Reached: "Atteinte",
  "A milestone goes between your starting weight and your goal.":
    "Une étape se place entre ton poids de départ et ton objectif.",
  "To set a goal weight, add your height and year of birth in Settings.":
    "Pour fixer un poids objectif, ajoute ta taille et ton année de naissance dans Réglages.",
  "MuW has no weight goals for people under 18.":
    "MuW n'a pas d'objectif de poids pour les moins de 18 ans.",
  "Lowest goal for your height: {weight}":
    "Objectif le plus bas pour ta taille : {weight}",
  "Below {weight} your weight would be low for your height (body mass index under 18.5). MuW doesn't set goals there.":
    "En dessous de {weight}, ton poids serait bas pour ta taille (indice de masse corporelle sous 18,5). MuW n'y fixe pas d'objectif.",
  "Remove goal": "Retirer l'objectif",
  "Ask me to weigh in": "Demande-moi de me peser",
  "Every 2 weeks": "Toutes les 2 semaines",
  "Every 4 weeks": "Toutes les 4 semaines",
  Never: "Jamais",
  "The card shows in your diary on the day. You can always add a weigh-in yourself.":
    "La carte apparaît dans ton journal ce jour-là. Tu peux toujours ajouter une pesée toi-même.",
  "You reached {weight}": "Tu as atteint {weight}",
  "A milestone you set yourself.": "Une étape que tu as choisie toi-même.",
  "You reached your goal": "Tu as atteint ton objectif",
  "{weight}, the goal you set yourself.":
    "{weight}, l'objectif que tu as choisi toi-même.",
  "{count} weigh-ins": "{count} pesées",
  "{count} days in your diary": "{count} jours dans ton journal",
  "You kept at it.": "Tu as tenu bon.",
  "Weight and your goal": "Le poids et ton objectif",
  "The latest weigh-in becomes your weight in Settings: from that day on MuW uses it for your energy at rest and your activities. The percent is the change divided by your starting weight. A goal weight can't be below a body mass index of 18.5, the threshold for underweight in adults used by the World Health Organization and the US CDC (pages read on 27 November 2026), and there are no weight goals under 18. MuW is not made by health professionals: this is not medical advice.":
    "Ta dernière pesée devient ton poids dans Réglages : à partir de ce jour, MuW l'utilise pour ton énergie au repos et tes activités. Le pourcentage est la variation divisée par ton poids de départ. Un poids objectif ne peut pas être sous un indice de masse corporelle de 18,5, le seuil d'insuffisance pondérale chez l'adulte utilisé par l'Organisation mondiale de la santé et les CDC américains (pages lues le 27 novembre 2026), et il n'y a pas d'objectif de poids avant 18 ans. MuW n'est pas faite par des professionnels de santé : ce n'est pas un avis médical.",

  // src/feed/postSections.ts (TASK-410 part E: the weather of a post)
  Weather: "Météo",
  "Weather: {temperature}, wind {speed}": "Météo : {temperature}, vent {speed}",
  // src/air/ (TASK-479 part H: the wind aloft; approved by the user on 2026-11-26)
  "Wind aloft": "Vent en altitude",
  // TASK-534 part A (U8): under «Wind aloft», only «Not available»
  "Not available": "Indisponible",
  "{source} · run of {time}": "{source} · run de {time}",
  // src/groups/ExploreGroups.tsx (TASK-495 part D: the groups at the end of Explore)
  "GROUPS NEAR YOU": "GROUPES PRÈS DE TOI",
  "See all@@groups": "Tout voir",
  "No groups near you yet.": "Pas encore de groupe près de toi.",
  "No group found.": "Aucun groupe trouvé.",
  "Write at least {count} letters of a group's name.":
    "Écris au moins {count} lettres du nom d'un groupe.",
  "The groups could not load. Check the connection and try again.":
    "Impossible de charger les groupes. Vérifie la connexion et réessaie.",
  // src/groupRuns/GroupRunForm.tsx (TASK-495 part C2: the outings of a group)
  Group: "Groupe",
  "New outing": "Nouvelle sortie",
  "Members only": "Membres uniquement",
  Destination: "Destination",
  "e.g. Cima Tosa, normal route": "ex. Cima Tosa, voie normale",
  "Meeting point": "Point de rendez-vous",
  "Move the pin": "Déplacer l'épingle",
  // src/groupRuns/MeetingPointMap.tsx
  "Move the map to put the pin on the meeting point.":
    "Déplace la carte pour mettre l'épingle sur le point de rendez-vous.",
  // src/groupRuns/GroupRunPage.tsx
  "Finish the activity under way first.": "Termine d'abord l'activité en cours.",
  // src/groups/GroupOutings.tsx
  "With a route": "Avec un parcours",
  "Without a route": "Sans parcours",
  "Choose a favorite": "Choisis un favori",
  // src/air/FlightExport.tsx, src/imports/ (TASK-479 part F1: approved by the user on 2026-11-21 and 2026-11-28)
  "Export IGC": "Exporter IGC",
  "Not signed: competitions and online contests may not accept it.":
    "Non signé : les compétitions et les classements en ligne peuvent le refuser.",
  "This IGC file has no track points.": "Ce fichier IGC n'a aucun point de trace.",
  // src/air/FlightAnalysisPage.tsx, src/air/FlightCharts.tsx (TASK-479 part F3b: approved by the user on 2026-11-28)
  "Flight analysis": "Analyse du vol",
  "Altitude · Vario · Speed": "Altitude · Vario · Vitesse",
  "XC score": "Score XC",
  "{points} pt": "{points} pts",
  "Free distance": "Distance libre",
  "Flat triangle": "Triangle plat",
  "FAI triangle": "Triangle FAI",
  closed: "fermé",
  "Calculated on your phone · not an official score":
    "Calculé sur le téléphone · pas un score officiel",
  Thermals: "Thermiques",
  "{percent} of the time in thermals": "{percent} du temps en thermique",
  "Best climb": "Meilleure montée",
  "Average climb": "Montée moyenne",
  "In · Out": "Entrée · Sortie",
  Glides: "Transitions",
  "Same takeoff": "Même décollage",
  "This flight · Average · Best": "Ce vol · Moyenne · Meilleur",
  "Full analysis for flights recorded from this version or imported from IGC":
    "Analyse complète pour les vols enregistrés depuis cette version ou importés d'un IGC",
  // src/air/AnalysisMap.tsx (TASK-479 part F3c: approved by the user on 2026-11-28)
  Replay: "Rejouer",
  // src/runTiles/ (TASK-528 part A: approved by the user on 2026-12-01)
  "Small tile": "Petite",
  "Medium tile": "Moyenne",
  "Large tile": "Grande",
  "Edit tiles": "Modifier les tuiles",
  "Hold to edit the tiles.": "Maintiens pour modifier les tuiles.",
  "{name}: nothing yet": "{name} : rien pour l'instant",
  "Heart rate · zone {n}": "Fréquence cardiaque · zone {n}",
  Color: "Couleur",
  "Drag a tile to move it. Tap it to change its size and color.":
    "Fais glisser une tuile pour la déplacer. Touche-la pour changer sa taille et sa couleur.",
  Aurora: "Aurore",
  Sunset: "Coucher de soleil",
  Ocean: "Océan",
  Lime: "Citron vert",
  Mono: "Mono",
  "Color {n}": "Couleur {n}",
  "Add {name}": "Ajouter {name}",
  // src/runTiles/TileGuide.tsx (TASK-528 part C: approved by the user on 2026-12-01)
  "Your page, your numbers": "Ta page, tes chiffres",
  "Hold any tile to edit the page: add, remove and resize the tiles.":
    "Maintiens une tuile pour modifier la page : ajoute, retire et redimensionne les tuiles.",
  "Move and color": "Déplacer et colorer",
  "While editing, drag a tile to move it. Tap it to change its size and color.":
    "En modification, fais glisser une tuile pour la déplacer. Touche-la pour changer sa taille et sa couleur.",
  Themes: "Thèmes",
  "Pick a theme to color every tile at once. Each sport keeps its own page.":
    "Choisis un thème pour colorer toutes les tuiles d'un coup. Chaque sport garde sa propre page.",
  "{n} of {total}": "{n} sur {total}",
  "Next tip": "Suivant",
  // src/sportmode/ (TASK-526 part A: the «Outings» mode, approved by the user on 2026-11-29 and 2026-12-01)
  Outings: "Sorties",
  "Record your outing": "Enregistrer la sortie",
  "Last outing": "Dernière sortie",
  "Your best": "Tes records",
  "Most climb": "Plus de dénivelé",
  "Highest top": "Point le plus haut",
  "Longest outing": "Plus longue sortie",
  "Farthest@@outing": "Plus longue distance",
  "All outings": "Toutes les sorties",
  "{count} outing": "{count} sortie",
  "{count} outings": "{count} sorties",
  "Outings mode": "Mode sorties",
  "Turns MuW into your outings app": "Fait de MuW ton appli de sorties",
  "Top@@outing": "Alt. max",
  // TASK-526 part C: «Today» of the paragliding mode; approved by the user on 2026-12-04.
  "Last flight": "Dernier vol",
  // TASK-526 part C: the paragliding mode in the sport panel; approved by the user on 2026-12-05.
  "Paragliding mode": "Mode parapente",
  "Turns MuW into your paragliding app": "Fait de MuW ton appli de parapente",
  // TASK-526 part B: the page «Routines» of the Stretching mode; approved by the user on 2026-11-29 (Annex A) and 2026-12-05.
  Routines: "Routines",
  // TASK-526 part B: the Stretching mode in the sport panel; approved by the user on 2026-12-05.
  "Stretching mode": "Mode étirements",
  "Turns MuW into your stretching app": "Fait de MuW ton appli d'étirements",

  // src/groups/GroupChat.tsx, GroupMessageSheet.tsx, groupChatApi.ts (TASK-495 E)
  "Opens the group's page": "Ouvre la page du groupe",
  "No messages yet. Say hi to the group.":
    "Pas encore de messages. Dis bonjour au groupe.",
  "Write to the group…": "Écris au groupe…",
  "Delete this message for everyone?": "Supprimer ce message pour tout le monde ?",
  "This chat is only for the group's members.":
    "Ce chat est réservé aux membres du groupe.",

  // src/sports/sailing.ts, windsurfing.ts, kitesurfing.ts, surfing.ts (TASK-533 part B, approved by the user with #1877, #1883 and #1919)
  Sailing: "Voile",
  Windsurf: "Planche à voile",
  Kitesurf: "Kitesurf",
  Surf: "Surf",

  // src/water/WaterLive.tsx, WaterEnd.tsx, outNotice.ts (TASK-533 part B, approved by the user with #1877, #1883 and #1919)
  Waves: "Vagues",
  "Longest wave": "Plus longue vague",
  "Time in the water": "Temps dans l'eau",
  "Before you go out": "Avant de sortir",
  "Waves are counted from your GPS track: an estimate. Keep your phone on you, in a waterproof case.":
    "Les vagues sont comptées à partir de ta trace GPS : c'est une estimation. Garde ton téléphone sur toi, dans une pochette étanche.",
  "MuW records your session and shows the forecast wind: it does not tell you whether to go out. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW enregistre ta sortie et affiche le vent prévu : il ne te dit pas s'il faut sortir. Pars avec ton matériel, ton expérience et ton jugement, et vérifie les conditions avant de partir.",

  // src/water/WaterToday.tsx (TASK-533 part C, approved by the user on 2026-12-04)
  "Most waves": "Le plus de vagues",
  // src/water/WaterToday.tsx, WaterCharts.tsx, WaterLastOuting.tsx, WaterTodayEditor.tsx (TASK-533 part C3, proposed to the user on 2026-12-05)
  Customize: "Personnaliser",
  "Hours in the water": "Heures dans l'eau",
  "Waves caught": "Vagues prises",
  "Hours in the water by month": "Heures dans l'eau par mois",
  "Waves per outing": "Vagues par sortie",
  "Top speed per outing": "Vitesse max par sortie",
  "Last {count}": "{count} dernières",
  "Choose another number": "Choisir un autre chiffre",
  "Long press to choose another number": "Appui long pour choisir un autre chiffre",
  "Long press a tile of «Last outing» to choose its number.":
    "Appuie longuement sur une case de «Dernière sortie» pour choisir son chiffre.",
  "Restore defaults": "Rétablir",

  // src/spots/SpotsMap.tsx, SpotSheet.tsx, spotText.ts and the «Spots» tab (TASK-533 part E, approved by the user on 2026-12-05)
  "Zoom in to see the spots.": "Zoome pour voir les spots.",
  "Zoom in to see all the spots.": "Zoome pour voir tous les spots.",
  "The spots could not be loaded.": "Impossible de charger les spots.",
  "Unnamed spot": "Spot sans nom",
  "Missing a spot? Add it on OpenStreetMap.":
    "Il manque un spot ? Ajoute-le sur OpenStreetMap.",
  "No spots here on OpenStreetMap yet.": "OpenStreetMap n'a pas encore de spot ici.",
  Marina: "Port de plaisance",
  "Sailing club": "Club de voile",
  "Spots map": "Carte des spots",
  Spots: "Spots",
  "Search spots": "Chercher des spots",
  "Your outings here: {count}": "Tes sorties ici : {count}",

  // src/water/SurfaceWindCard.tsx (TASK-533 part D2, Allegato A approved 2026-12-02)
  "Gusts {speed}": "Rafales {speed}",
  "Wind not available": "Vent non disponible",

  // src/screens/FreeRunScreen.tsx (TASK-533 part B, approved by the user with #1883, in every language)
  "Your outing": "Ta sortie",
  "Yellow: the route. White: your track.": "Jaune : le parcours. Blanc : ta trace.",
  "White: your track.": "Blanc : ta trace.",

  // src/sports/yoga.ts (TASK-531 part B, the user's «Sì, approvo» to the 28 texts on 2026-12-02)
  Yoga: "Yoga",

  // src/yoga (TASK-531 part B3: the user's «Sì, approvo» of 2026-12-02 to the English texts,
  // of 2026-12-03 to these translations, the levels' lines and the teachers' line)
  Practice: "Pratique",
  Practices: "Pratiques",
  Courses: "Cours",
  Poses: "Postures",
  Suggested: "Suggérée",
  "Last session": "Dernière séance",
  Goals: "Objectifs",
  "Time of day": "Moment de la journée",
  Flexibility: "Souplesse",
  Strength: "Force",
  Balancing: "Équilibre",
  Relax: "Détente",
  Moderate: "Modéré",
  Midday: "Midi",
  Evening: "Soir",
  "{count} poses": "{count} postures",
  "No intense poses": "Sans postures intenses",
  "Standing and balance": "Debout et en équilibre",
  "Planks, Crow, Camel": "Planches, Corbeau, Chameau",
  "Are you a yoga teacher? Write to us to hold paid online classes in MuW.":
    "Tu enseignes le yoga ? Écris-nous pour donner des cours en ligne payants dans MuW.",

  // src/groupRuns, src/groups (TASK-537 part C: «Nuova uscita» and «Nuovo gruppo», texts proposed
  // to the user with the photos)
  "Still missing: {fields}": "À compléter : {fields}",
  "e.g. Riverside loop, 10 km": "ex. Boucle le long de la rivière, 10 km",
  "e.g. Lake loop, 60 km": "ex. Tour du lac, 60 km",
  "e.g. Across the lake to the beach": "ex. Traversée du lac jusqu'à la plage",
  "e.g. Ski area, slopes or trails": "ex. Domaine skiable, pistes ou boucles",
  "e.g. A hut, a summit, a lake": "ex. Un refuge, un sommet, un lac",
  // src/skimode/ (TASK-549 part D: «Days», the season's map and every day;
  // texts approved 2026-12-03)
  "Where you skied": "Où tu as skié",
  "{count} resort": "{count} station",
  "{count} resorts": "{count} stations",
  "{count} day@@ski": "{count} journée",
  "{count} days@@ski": "{count} journées",
  "Show all resorts": "Afficher toutes les stations",
  "No resort yet: choose one at the end of a day to see it here.":
    "Pas encore de station : choisis-en une en fin de journée pour la voir ici.",
  "Map of the resorts you skied this season":
    "Carte des stations où tu as skié cette saison",
  List: "Liste",
  "No days on the snow this month.": "Pas de journée sur la neige ce mois-ci.",
  "Not published": "Non publiée",
  "No resort": "Sans station",
  "{count} photo": "{count} photo",
  "{count} photos": "{count} photos",
  "No photos: a day keeps them only with a post others can see.":
    "Pas de photos : une journée ne les garde qu'avec une publication que d'autres peuvent voir.",
  "Photo {n} of {count}": "Photo {n} sur {count}",
  "Your days could not load.": "Tes journées n'ont pas pu se charger.",

  // src/ski/ and src/skimode/ (TASK-549 part E: the rating and the
  // après-ski of a day, on the phone only; texts approved 2026-12-04;
  // the drinks taken away by the user on 2026-12-04, for privacy)
  "Rate the day": "Note la journée",
  "{count} star of 5": "{count} étoile sur 5",
  "{count} stars of 5": "{count} étoiles sur 5",
  "No rating": "Sans note",
  "Après-ski": "Après-ski",
  "Après-ski: yes": "Après-ski : oui",
  "Après-ski: no": "Après-ski : non",
  "Rating and après-ski": "Note et après-ski",
  "Only on this phone: nobody else sees it.":
    "Seulement sur ce téléphone : personne d'autre ne le voit.",
  "Average rating": "Note moyenne",
  "Best day": "Meilleure journée",
  // src/yoga/classes/ (TASK-548 part B)
  Classes: "En direct",
  "Live classes": "Cours en direct",
  "Live classes are for adults (18+).":
    "Les cours en direct sont réservés aux adultes (18+).",
  "No classes yet": "Pas encore de cours",
  "Free class": "Cours gratuit",
  Booked: "Réservé",
  "Class full": "Cours complet",
  "{left} of {seats} seats left": "Places libres : {left} sur {seats}",
  "With {name}": "Avec {name}",
  "This class was cancelled": "Ce cours a été annulé",
  Book: "Réserver",
  "The link opens 15 minutes before the start":
    "Le lien s'ouvre 15 minutes avant le début",
  "Cancel booking": "Annuler la réservation",
  "The teacher runs this class on their own video call. MuW does not record it.":
    "Le cours a lieu sur l'appel vidéo de la personne qui l'anime. MuW ne l'enregistre pas.",
  "Your class": "Ton cours",
  // src/yoga/courses.ts, courseText.ts, CoursesPage.tsx, CoursePage.tsx (TASK-531 part C:
  // the user's «Sì, approvo» of 2026-12-04 to out/yoga-corsi/TESTI-C.md)
  "Yoga for beginners": "Yoga pour débutants",
  "Sun salutation": "Salutation au soleil",
  "Front splits": "Grand écart facial",
  "Open hips": "Hanches ouvertes",
  "Healthy back": "Dos en forme",
  "Desk posture": "Posture au bureau",
  "Mobility for runners": "Mobilité pour coureurs",
  "Better sleep": "Mieux dormir",
  "The basic poses, one small step a day. No experience needed.":
    "Les postures de base, un petit pas par jour. Aucune expérience requise.",
  "The classic sequence, learned one piece at a time.":
    "La séquence classique, apprise morceau par morceau.",
  "Five minutes a day for the back of the legs and the hips.":
    "Cinq minutes par jour pour l'arrière des jambes et les hanches.",
  "The back of the legs first, then the front of the hips. Go only as far as feels good.":
    "D'abord l'arrière des jambes, puis l'avant des hanches. Va seulement jusqu'où tu te sens bien.",
  "Three weeks of hip openers, from seated poses to Pigeon.":
    "Trois semaines pour ouvrir les hanches, des postures assises au Pigeon.",
  "Gentle moves and a little strength for the whole back.":
    "Des mouvements doux et un peu de force pour tout le dos.",
  "Five minutes for neck, shoulders and chest after hours at a desk.":
    "Cinq minutes pour la nuque, les épaules et la poitrine après des heures au bureau.",
  "Hips, legs and calves, on days with a run and days without.":
    "Hanches, jambes et mollets, les jours de course comme les autres.",
  "Slow poses, mostly lying down, for the evening before bed.":
    "Des postures lentes, surtout allongées, pour le soir avant de dormir.",
  "Breath and ground": "Souffle et ancrage",
  "Standing strong": "Debout et stable",
  "Opening up": "S'ouvrir",
  "All together": "Tout ensemble",
  "Back of the legs": "Arrière des jambes",
  "Hips and spine": "Hanches et colonne",
  "Folding deeper": "Plier plus loin",
  Hamstrings: "Ischio-jambiers",
  "Front of the hips": "Avant des hanches",
  "Toward the floor": "Vers le sol",
  "Gentle opening": "Ouverture douce",
  "Going deeper": "Aller plus loin",
  "Longer holds": "Tenir plus longtemps",
  "Moving the spine": "Bouger la colonne",
  "A stronger back": "Un dos plus fort",
  "Twist and release": "Torsion et relâchement",
  "Neck and shoulders": "Nuque et épaules",
  "Chest and upper back": "Poitrine et haut du dos",
  "Hips and calves": "Hanches et mollets",
  "Legs and back": "Jambes et dos",
  "Slowing down": "Ralentir",
  "Long breaths": "Longues respirations",
  Course: "Cours",
  "Day {day} of {days}": "Jour {day} sur {days}",
  "All courses": "Tous les cours",
  "{days} days": "{days} jours",
  "{minutes} min a day": "{minutes} min par jour",
  "{done} of {days} days": "{done} jours sur {days}",
  "A missed day resets nothing": "Un jour manqué ne remet rien à zéro",
  "Opens after the day before": "S'ouvre après la veille",
  "Start day {day}": "Commencer le jour {day}",
  "Day {day}": "Jour {day}",
  "Course done": "Cours terminé",
  "Start again": "Recommencer",
  "Your course": "Ton cours",
  // end of TASK-531 part C
  // TASK-531 part D: the stages of «Sun salutation».
  "Piece by piece": "Morceau par morceau",
  "Slow salutation": "Salutation lente",
  "The whole salutation": "La salutation complète",
  // end of TASK-531 part D
  // src/ski/ (TASK-549 part F1: «Near …» in the resorts' search; texts
  // approved 2026-12-04)
  "Near {place}": "Près de {place}",
  "No ski resort near {place}.": "Aucune station de ski près de {place}.",
  // src/ski/ (TASK-549 part F2: one's own days at a resort, its next
  // 7 days).
  "Your days here": "Tes journées ici",
  "No days here yet: choose this resort at the end of a day.":
    "Pas encore de journée ici : choisis cette station à la fin d'une journée.",
  "Pistes skied": "Pistes skiées",
  "Lifts taken": "Remontées prises",
  "{done} of {total}": "{done} sur {total}",
  "Still to ski": "Encore à skier",
  "Next 7 days": "7 prochains jours",

  // src/sports/football.ts … padel.ts, src/settings/sport.ts, sportFamilies.ts (TASK-552 part B1, approved by the user on 2026-12-04: «Sì, approvo»)
  "On the field": "Sur le terrain",
  "Five-a-side": "Foot à 5",
  Basketball: "Basket",
  Tennis: "Tennis",
  Padel: "Padel",
  "Record your match": "Enregistrer le match",
  "Record your round": "Enregistrer le parcours",
  // src/match/ (TASK-552 part B4b: the mode's «Today» and «Matches»; texts of Allegato A, approved by the user on 2026-12-05: «Approvo»)
  Matches: "Matchs",
  "Last match": "Dernier match",
  "Matches played": "Matchs joués",
  Wins: "Victoires",
  "Goals scored": "Buts marqués",
  // TASK-552 part B5c: the two taps on the pitch's corners (English in Annex A); approved by the user on 2026-12-05
  "Tap two opposite corners of the pitch": "Touche deux coins opposés du terrain",
  // TASK-552 part B5e: the «Match» page of an activity (English in Annex A); approved by the user on 2026-12-05
  Match: "Match",
  // TASK-552 part B6b: a match indoors (English in Annex A)
  Indoors: "En salle",
  "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.":
    "En salle le GPS ne te capte pas : la distance est estimée à partir de tes pas et il n'y a pas de carte du terrain.",
  "{distance} (estimate)": "{distance} (estimée)",
  // end of TASK-552 part B1
  // src/ski/ (TASK-549 part F3: the resort's pistes and lifts, the
  // season's leaderboard; texts approved 2026-12-04).
  "Pistes and lifts": "Pistes et remontées",
  "Skied@@pistes": "Déjà skiées",
  "Not yet": "Pas encore",
  "Map of the resort's pistes and lifts": "Carte des pistes et remontées de la station",
  "Season leaderboard": "Classement de la saison",
  "You and whom you follow, on published days.":
    "Toi et les personnes que tu suis, sur les journées publiées.",
  // TASK-549 part G: the shared rating and après-ski, the evenings.
  "Share rating and après-ski": "Partager la note et l'après-ski",
  "Shared: it counts on the evenings leaderboard once the day is published.":
    "Partagé : compte dans le classement des soirées une fois la journée publiée.",
  "Could not share. Try again.": "Le partage n'a pas marché. Réessaie.",
  "Evenings leaderboard": "Classement des soirées",
  "{count} evening": "{count} soirée",
  "{count} evenings": "{count} soirées",
  "No shared evenings yet.": "Pas encore de soirée partagée.",
  "The leaderboard could not load.": "Le classement n'a pas pu se charger.",

  // src/match/ (TASK-552 part B3: the match recorded; approved by the user on 2026-12-04: «Sì, approvo»)
  "11-a-side": "À 11",
  "7-a-side": "À 7",
  "Position@@match": "Poste",
  Goalkeeper: "Gardien",
  Defender: "Défenseur",
  Midfielder: "Milieu",
  Forward: "Attaquant",
  Winger: "Ailier",
  Pivot: "Pivot",
  Universal: "Universel",
  "Your team": "Ton équipe",
  Opponent: "Adversaire",
  Goal: "But",
  Assist: "Passe décisive",
  "Yellow card": "Jaune",
  "Red card": "Rouge",
  "1st half": "1re mi-temps",
  "Half-time": "Mi-temps",
  "2nd half": "2e mi-temps",
  "Final score": "Score final",
  Us: "Nous",
  Them: "Eux",
  Won: "Gagné",
  Lost: "Perdu",
  Tied: "Nul",
  "Where you played": "Où tu as joué",
  // end of TASK-552 part B3
  // TASK-552 part G3: the badges of a match and how each is earned (names approved by the user on 2026-12-08)
  "First match": "Premier match",
  "10 matches": "10 matchs",
  "50 matches": "50 matchs",
  "First goal": "Premier but",
  "Hat-trick": "Coup du chapeau",
  "{distance} in a match": "{distance} en un match",
  "Record a match with MuW and publish it.":
    "Enregistre un match avec MuW et publie-le.",
  "Publish 10 matches recorded with MuW.": "Publie 10 matchs enregistrés avec MuW.",
  "Publish 50 matches recorded with MuW.": "Publie 50 matchs enregistrés avec MuW.",
  "Publish a match with a goal of yours.": "Publie un match avec un de tes buts.",
  "Publish a match with 3 goals of yours.": "Publie un match avec 3 de tes buts.",
  "Publish a match of {distance} or more, recorded outdoors.":
    "Publie un match d'au moins {distance}, enregistré en extérieur.",
  // end of TASK-552 part G3

  // TASK-347 part E1: the magnet of «Draw on the map»
  Magnet: "Aimant",
  "Faithful@@magnet": "Fidèle",
  "Normal@@magnet": "Normal",
  "Roads@@magnet": "Routes",
  // end of TASK-347 part E1
  // TASK-347 part E3: «Trace a photo», the guide of «Draw on the map» (texts approved 2026-12-05)
  "Trace a photo": "Décalquer une photo",
  "The photo stays on your phone.": "La photo reste sur ton téléphone.",
  "That photo could not be opened.": "Impossible d'ouvrir cette photo.",
  "Move the photo": "Déplacer la photo",
  "Faint@@guide": "Légère",
  "Medium@@guide": "Moyenne",
  "Strong@@guide": "Forte",
  "One finger drags the photo, two resize it.":
    "Un doigt déplace la photo, deux la redimensionnent.",
  "Trace the photo with Draw or Line. It stays on your phone.":
    "Décalque la photo avec Dessiner ou Ligne. Elle reste sur ton téléphone.",
  // end of TASK-347 part E3

  // TASK-347 part E4: «Measure», the ruler of «Draw on the map»
  Measure: "Mesurer",
  "Tap two points to measure the distance as the crow flies. Tap again to start over.":
    "Touche deux points pour mesurer la distance à vol d'oiseau. Touche encore pour recommencer.",
  // end of TASK-347 part E4

  // TASK-347 part E5: «History» of «Draw on the map», «go back to» a step
  "History@@draw": "Historique",
  "Beginning@@history": "Début",
  "Turn@@history": "Tourner",
  "Start point@@history": "Départ",
  "Picture@@history": "Image",
  "Tap a step to go back to it. Redo takes you forward again.":
    "Touche une étape pour y revenir. Avec Rétablir, tu avances à nouveau.",
  // end of TASK-347 part E5

  // TASK-347 part E2: a corner of a tapped line moved with «Move»
  "Drag the figure or the map. Hold a line or a corner still, then drag it. Two fingers resize and turn it.":
    "Fais glisser la figure ou la carte. Garde le doigt immobile sur une ligne ou un coin, puis fais glisser. Deux doigts changent la taille et la font tourner.",
  // end of TASK-347 part E2

  // src/yoga/classes/ (TASK-548 part C)
  "New class": "Nouveau cours",
  Seats: "Places",
  "Link to the video call": "Lien de l'appel vidéo",
  "Leave it empty to keep the saved link.":
    "Laisse-le vide pour garder le lien enregistré.",
  "{count} booked": "Réservations : {count}",
  // TASK-548 part D: «Classes» signed out
  "Log in to book a live class.": "Connecte-toi pour réserver un cours en direct.",
  // TASK-548 part D3: the teachers' line on «Classes»
  "Are you a yoga teacher? Write to us to hold your classes in MuW.":
    "Tu enseignes le yoga ? Écris-nous pour donner tes cours dans MuW.",
  "Delete class": "Supprimer le cours",

  // src/explore/seasons.ts (TASK-595 part A1: the shapes of the season; the agent's translation of the user's texts of 2026-12-08 (previsione))
  CHRISTMAS: "NOËL",
  "NEW YEAR": "NOUVEL AN",
  "VALENTINE'S DAY": "SAINT-VALENTIN",
  EASTER: "PÂQUES",
  "WORLD HEART DAY": "JOURNÉE MONDIALE DU CŒUR",
  HALLOWEEN: "HALLOWEEN",
  SPRING: "PRINTEMPS",
  "SUMMER SOLSTICE": "SOLSTICE D'ÉTÉ",
  "SHAPE OF THE WEEK": "FORME DE LA SEMAINE",
  "A shape for the season, ready near you.": "Une forme de saison, prête près de toi.",
  "This week's shape, ready near you.": "La forme de cette semaine, prête près de toi.",
  "until {date}": "jusqu'au {date}",
  // end of TASK-595 part A1
  // src/imports/AddPastActivity.tsx, HealthWorkoutList.tsx and
  // feed/addToFeedEntries.ts (TASK-598 part A: «From Apple Health»)
  "From Apple Health": "Depuis Apple Santé",
  "Workouts with a route from your watch and other apps":
    "Entraînements avec un parcours, de ta montre et d'autres apps",
  "No route in Apple Health": "Pas de parcours dans Apple Santé",
  "No workouts from other apps in Apple Health.":
    "Aucun entraînement d'autres apps dans Apple Santé.",
  "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.":
    "Il manque un entraînement ? Dans l'app Santé, autorise MuW à lire les entraînements et leurs parcours.",
  // end of TASK-598 part A
  // TASK-600 part B: plans with shapes (texts approved by the user 2026-12-08)
  "A shape every run": "Une forme à chaque course",
  "Circles and hearts first, then animals and words. The distances stay the plan's.":
    "D'abord des cercles et des cœurs, puis des animaux et des mots. Les distances restent celles du plan.",
  "The shape changes the route, not the plan: each run is the plan's distance, within 10%. If something hurts, stop and rest. This plan does not replace a doctor or a coach.":
    "La forme change le parcours, pas le plan : chaque course fait la distance du plan, à 10 % près. Si quelque chose te fait mal, arrête-toi et repose-toi. Ce plan ne remplace ni un médecin ni un coach.",
  // end of TASK-600 part B
  // src/imports/NewWorkoutsCard.tsx (TASK-598 part B: «New from your watch»)
  "New from your watch": "Du nouveau de ta montre",
  "{count} workout with a route in Apple Health. Add it to MuW?":
    "{count} entraînement avec un parcours dans Apple Santé. L'ajouter à MuW ?",
  "{count} workouts with a route in Apple Health. Add them to MuW?":
    "{count} entraînements avec un parcours dans Apple Santé. Les ajouter à MuW ?",
  // end of TASK-598 part B
  // TASK-600 part C: a plan's run to «Draw» (texts approved by the user 2026-12-08)
  "Draw: {shape} · {distance}": "Dessiner : {shape} · {distance}",
  "Draw the word {word} · {distance}": "Dessine le mot {word} · {distance}",
  "Intervals: no shape today, just the pace.":
    "Fractionné : pas de forme aujourd'hui, juste le rythme.",
  "This shape does not fit the roads here. The circle almost always does.":
    "Cette forme ne rentre pas dans les rues ici. Le cercle rentre presque toujours.",
  "Try the circle": "Essaie le cercle",
  // end of TASK-600 part C
  // TASK-596 part C: «Public gallery» (texts approved by the user 2026-12-08; the last one new, for the user's look)
  "Public gallery": "Galerie publique",
  "Show my drawings on getmuw.app/gallery":
    "Montrer mes dessins sur getmuw.app/gallery",
  "Show your drawings in the gallery?": "Montrer tes dessins dans la galerie ?",
  "Your posts for Everyone that draw a shape, a word or a picture, old and new, can appear on getmuw.app/gallery, a public page that search engines can list. Only the line is shown, without a map and without its start and end, with your username, the sport and the distance.":
    "Tes publications pour Tout le monde qui dessinent une forme, un mot ou une image, anciennes et nouvelles, peuvent apparaître sur getmuw.app/gallery, une page publique que les moteurs de recherche peuvent répertorier. Seule la ligne est montrée, sans carte et sans son début ni sa fin, avec ton nom d'utilisateur, le sport et la distance.",
  "I'm 18 or older, turn on": "J'ai 18 ans ou plus, activer",
  "Remove from gallery": "Retirer de la galerie",
  "Show in gallery": "Montrer dans la galerie",
  "Waiting to be checked for the gallery": "En attente de vérification pour la galerie",
  "This post is not in the gallery.": "Cette publication n'est pas dans la galerie.",
  "Shows in the gallery 24 hours after the activity.":
    "Apparaît dans la galerie 24 heures après l'activité.",
  // end of TASK-596 part C
  // src/watch/SendCourseSheet.tsx (TASK-599 part A3: «Send to watch» for
  // every watch; texts approved by the user 2026-12-08)
  "Other watch (GPX)": "Autre montre (GPX)",
  "Wear OS watch": "Montre Wear OS",
  "Open the file in your watch's app: the route reaches your watch at the next sync.":
    "Ouvre le fichier dans l'app de ta montre : l'itinéraire arrive sur ta montre à la prochaine synchronisation.",
  "Preparing the file…": "Préparation du fichier…",
  "The file didn't come. Try again.": "Le fichier n'est pas arrivé. Réessaie.",
  // end of TASK-599 part A3
  // TASK-603 part B: «Ready today?» card and page (texts to approve with the screens)
  "Ready to train": "Prêt à t'entraîner",
  "Go easy today": "Doucement aujourd'hui",
  "Rest day": "Jour de repos",
  "Short night": "Nuit courte",
  "Little sleep this week": "Peu de sommeil cette semaine",
  "Much more training than usual": "Beaucoup plus d'entraînement que d'habitude",
  "Hard days in a row": "Jours durs d'affilée",
  "You ate much less than you used": "Tu as mangé bien moins que tu n'as dépensé",
  "Resting heart rate is up": "Fréquence cardiaque au repos élevée",
  "Heart rate variability is down": "Variabilité cardiaque basse",
  "You feel tired": "Tu te sens fatigué",
  "MuW is still learning your week: easy sessions only.":
    "MuW apprend encore ta semaine : séances faciles seulement.",
  "Back after a break: start easy.": "De retour après une pause : commence doucement.",
  "Lots of hard work this week: keep today easy.":
    "Beaucoup d'efforts durs cette semaine : reste facile aujourd'hui.",
  "Very tired": "Très fatigué",
  Tired: "Fatigué",
  "So-so": "Moyen",
  Good: "Bien",
  Great: "Super",
  "Nothing is holding you back.": "Rien ne te freine.",
  "A suggestion from your data. Listen to your body.":
    "Une suggestion à partir de tes données. Écoute ton corps.",
  "How do you feel?": "Comment te sens-tu ?",
  "Ready today?": "Prêt aujourd'hui ?",
  "Good morning. See if you're ready to train today.":
    "Bonjour. Regarde si tu es prêt à t'entraîner aujourd'hui.",
  "Morning reminder": "Rappel du matin",
  "Reminder time": "Heure du rappel",
  "What counts today": "Ce qui compte aujourd'hui",
  "Today's session": "Séance du jour",
  "{reps} × {distance} at {pace}, 2 min easy between":
    "{reps} × {distance} à {pace}, 2 min facile entre chaque",
  "{reps} × {distance} fast, 2 min easy between":
    "{reps} × {distance} vite, 2 min facile entre chaque",
  "{minutes} min easy at {pace}": "{minutes} min facile à {pace}",
  "{minutes} min easy, at a pace you can talk at":
    "{minutes} min facile, à une allure où tu peux parler",
  "As planned": "Comme prévu",
  "One set less per exercise, last time's weight":
    "Une série de moins par exercice, le poids de la dernière fois",
  "Rest today": "Repos aujourd'hui",
  // end of TASK-603 part B
  // src/groupShapes/ (TASK-602 part B: the group shapes; texts approved by the user on 2026-12-08, «Sì, approvati»)
  "Group shape": "Forme de groupe",
  "New group shape": "Nouvelle forme de groupe",
  "Draw one big shape together: each member runs one piece.":
    "Dessinez ensemble une grande forme : chacun court un morceau.",
  "Use an activity I did": "Utiliser une activité déjà faite",
  "This activity doesn't follow the piece enough: cover at least 80% of it.":
    "Cette activité ne suit pas assez le morceau : parcours-en au moins 80 %.",
  "Piece done!": "Morceau terminé !",
  "Done together": "Réalisée ensemble",
  "Time is up: {done} of {total} pieces drawn.":
    "Temps écoulé : {done} morceaux sur {total} dessinés.",
  "Cancel group shape": "Annuler la forme de groupe",
  "The group has a shape going already: wait for it to end.":
    "Le groupe a déjà une forme en cours : attends qu'elle se termine.",
  // TASK-602 part A2: a former member, and a refused change of a piece
  // (with «Someone holds this piece already.» and «This piece is done
  // already.», the game's, above).
  "Done by a former member": "Terminée par un ancien membre",
  "This group shape is over.": "Cette forme de groupe est terminée.",
  "This activity drew another piece of this shape already.":
    "Cette activité a déjà dessiné un autre morceau de cette forme.",
  // end of TASK-602 part B
  // src/liveMap/ and src/settings/LiveMapSetting.tsx (TASK-592 part D: the
  // Live map; texts approved by the user on 2026-12-08, «Testi» and «Testi
  // degli schermi»; de, fr, es and «{count}+ live now» on 2026-12-10, «Sì,
  // approvo»)
  "Live map": "Carte en direct",
  "Who can see me on the Live map": "Qui peut me voir sur la carte en direct",
  Nobody: "Personne",
  "Followers@@live map": "Abonnés",
  "You are not on the map.": "Tu n'es pas sur la carte.",
  "Followers see where you are while you are active, on the map and in their Feed.":
    "Tes abonnés voient où tu es pendant ton activité, sur la carte et dans leur fil.",
  "Everyone else sees an approximate dot, never your start or finish.":
    "Les autres voient un point approximatif, jamais ton départ ni ton arrivée.",
  "I am 18 or older": "J'ai 18 ans ou plus",
  "Nobody is out right now": "Personne n'est dehors en ce moment",
  "Approximate position": "Position approximative",
  "{count} live now": "{count} en direct maintenant",
  "{count}+ live now": "{count}+ en direct maintenant",
  // end of TASK-592 part D
  // src/settings/AppsDevicesSetting.tsx, AppsDevicesPage.tsx (TASK-607 part A; texts approved by the user on 2026-12-12, «Approvo»)
  "Apps and devices": "Apps et appareils",
  "Connect Strava, Apple Health, your watch or a file":
    "Connecte Strava, Apple Santé, ta montre ou un fichier",
  "Apple Health": "Apple Santé",
  "MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep.":
    "MuW peut y enregistrer tes activités et, quand tu le demandes, lire tes entraînements, ton rythme cardiaque et ton sommeil.",
  "Change what MuW can read in the iPhone's Settings.":
    "Change ce que MuW peut lire dans les Réglages de l'iPhone.",
  "Apple Watch": "Apple Watch",
  "Install MuW from the Watch app on your iPhone.":
    "Installe MuW depuis l'app Watch de ton iPhone.",
  // end of TASK-607 part A
  // src/settings/AppsDevicesPage.tsx (TASK-607 closing: Strava through Apple Health; texts approved by the user on 2026-12-22, «Sì, approvo»)
  "Bring your Strava activities to MuW": "Importe tes activités Strava dans MuW",
  "1. In Strava, turn on Apple Health in the settings.":
    "1. Dans Strava, active Apple Santé dans les réglages.",
  "2. In MuW, open «Add past activity», then «From Apple Health».":
    "2. Dans MuW, ouvre «Ajouter une activité passée», puis «Depuis Apple Santé».",
  // end of TASK-607 closing
  // src/settings/ShareMuwRow.tsx and RateMuwRow.tsx (TASK-608: «Share MuW»
  // and «Rate MuW»; the message is the store's short description)
  "Share MuW": "Partager MuW",
  "Rate MuW": "Noter MuW",
  "One app for every sport. Or draw a heart or a word as a real route near you.":
    "Une appli pour tous les sports. Ou dessine un cœur ou un mot en vrai parcours.",
  // end of TASK-608
  // TASK-552 part D2b: the basketball match (Annex A; the user's yes of
  // 2026-12-12 05:22Z).
  "Q{number}": "Quart-temps {number}",
  "2 points": "2 points",
  "3 points": "3 points",
  "Free throw": "Lancer franc",
  Rebound: "Rebond",
  Foul: "Faute",
  "Point guard": "Meneur",
  "Shooting guard": "Arrière",
  "Small forward": "Ailier",
  "Power forward": "Ailier fort",
  Center: "Pivot",
  "Points scored": "Points marqués",
  // end of TASK-552 D2b
  // src/takeoffs/TakeoffWind.tsx (TASK-609: the forecast wind on a takeoff's
  // card; texts approved by the user on 2026-12-16, «Sì, approvo»; the
  // notice with «tu», approved the same day)
  "Forecast wind aloft": "Vent en altitude prévu",
  "A model's forecast, not a measurement: the decision to fly is yours.":
    "Une prévision de modèle, pas une mesure : la décision de voler t'appartient.",
  // end of TASK-609
  // TASK-611: water in the diary
  Water: "Eau",
  "+ 1 glass": "+ 1 verre",
  "{done} of {target} {unit}": "{done} sur {target} {unit}",
  "Glass size": "Taille du verre",
  "My daily water": "Mon eau du jour",
  "{unit} a day": "{unit} par jour",
  "Optional. MuW doesn't suggest a number.":
    "Facultatif. MuW ne propose pas de chiffre.",
  "Add a glass of {size}": "Ajouter un verre de {size}",
  "Remove a glass": "Retirer un verre",
  // end of TASK-611
  // TASK-552 part H2b: the tennis and padel match (Annex A; the user's yes
  // of 2026-12-12 05:45Z; «Left side» and «Right side» are those above).
  Singles: "Simple",
  Doubles: "Double",
  Ace: "Ace",
  "Double fault": "Double faute",
  "Winning shot": "Coup gagnant",
  Error: "Faute",
  "Set {number}": "Set {number}",
  // end of TASK-552 H2b
  // TASK-552 J2: the court heat map at the end of a match
  "Both ends in one half": "Les deux moitiés en une",
  // end of TASK-552 J2
  // TASK-615 part A: «Send my landing spot» on a flight's end (the user's
  // yes of 2026-12-16).
  "Send my landing spot": "Envoyer mon point d'atterrissage",
  "Landed at {time}, I'm here: {link}": "Atterrissage à {time}, je suis ici : {link}",
  // end of TASK-615
  // TASK-552 G4: the badges of basketball, tennis and padel
  "20 points in a match": "20 points en un match",
  "First three-pointer": "Premier tir à 3 points",
  "First set won": "Premier set gagné",
  "10 aces": "10 aces",
  "Publish a basketball match with 20 points of yours.":
    "Publie un match de basket avec 20 de tes points.",
  "Publish a basketball match with a three-pointer of yours.":
    "Publie un match de basket avec un de tes tirs à 3 points.",
  "Publish a tennis or padel match with a set won.":
    "Publie un match de tennis ou de padel avec un set gagné.",
  "Publish tennis or padel matches with 10 aces of yours in all.":
    "Publie des matchs de tennis ou de padel avec 10 de tes aces au total.",
  // end of TASK-552 G4
  // TASK-552 C4: the golf round (Annex A and the new texts, the user's
  // yes of 2026-12-17).
  "18 holes": "18 trous",
  "9 holes": "9 trous",
  "Average to par": "Moyenne par rapport au par",
  "Back of the green": "Arrière",
  "Best round": "Meilleur parcours",
  "Birdies or better": "Birdies ou mieux",
  Bogeys: "Bogeys",
  "Double bogeys or worse": "Doubles bogeys ou pire",
  "Even par": "Dans le par",
  "Fairway hit": "Fairway touché",
  "Fairway missed": "Fairway manqué",
  Front: "Avant",
  "Hole {number}": "Trou {number}",
  "Holes played": "Trous joués",
  "Last round": "Dernier parcours",
  Middle: "Milieu",
  "Next hole": "Trou suivant",
  "No course found nearby": "Aucun parcours trouvé à proximité",
  "Par {number}": "Par {number}",
  Pars: "Pars",
  "Previous hole": "Trou précédent",
  Putt: "Putt",
  Putts: "Putts",
  Rounds: "Parcours",
  "Rounds played": "Parcours joués",
  Scorecard: "Carte de score",
  "Set the par": "Définir le par",
  Stroke: "Coup",
  Strokes: "Coups",
  "To the green": "Jusqu'au green",
  // end of TASK-552 C4
  // TASK-605 A2: the e-bike, «E-bike» in every language (the user's choice 2)
  "E-bike": "E-bike",
  // end of TASK-605 A2
  // TASK-666 H: the first entry of the Profile's selector (the user's yes,
  // 2026-12-23)
  Week: "Semaine",
  // end of TASK-666 H
  // TASK-603-C2: the bike on the FTP in «Ready today?» (texts to approve
  // with the screens).
  "{reps} × {minutes} min at {low}–{high} W, {rest} min easy between":
    "{reps} × {minutes} min à {low}–{high} W, {rest} min facile entre chaque",
  "{reps} × {minutes} min hard but steady, {rest} min easy between":
    "{reps} × {minutes} min dur mais régulier, {rest} min facile entre chaque",
  "{minutes} min easy at {low}–{high} W": "{minutes} min facile à {low}–{high} W",
  "Your FTP": "Ta FTP",
  "My FTP": "Ma FTP",
  "20-minute average": "Moyenne sur 20 minutes",
  "MuW takes {percent}% of it as your FTP.": "MuW en prend {percent} % comme ta FTP.",
  "Without it, the bike session goes by feel.":
    "Sans elle, la séance de vélo se fait aux sensations.",
  "Enter an FTP between {min} and {max} W.": "Saisis une FTP entre {min} et {max} W.",
  // end of TASK-603-C2
  // TASK-622 A: the sunset in «Ready to fly» (texts approved 2026-12-18)
  "Sunset {time}": "Coucher du soleil {time}",
  "Civil dusk {time}": "Fin du crépuscule {time}",
  // end of TASK-622 A
  // TASK-659 B: the flight note (texts approved 2026-12-23)
  "Flight note": "Note de vol",
  "Add a note": "Ajouter une note",
  "Conditions, exercises, anything to remember":
    "Conditions, exercices, tout ce qui compte",
  "Only you see this note. Kept on this phone only.":
    "Cette note n'est visible que par toi. Gardée uniquement sur ce téléphone.",
  "Your flight notes are in the file.": "Les notes de tes vols sont dans le fichier.",
  // end of TASK-659 B
  // TASK-623 A: the plates per side of the barbell (texts approved 2026-12-18)
  "Per side: {plates}": "Par côté : {plates}",
  "Just the bar": "Juste la barre",
  "Bar and plates": "Barre et disques",
  Bar: "Barre",
  "Plates you have": "Tes disques",
  "Change bar and plates": "Changer la barre et les disques",
  // end of TASK-623 A
  // TASK-655 B: the pilot's goal for the year in the logbook (texts approved 2026-12-23)
  "My goal for {year}": "Mon objectif pour {year}",
  "Set my goal for {year}": "Fixer mon objectif pour {year}",
  "{done} h of {goal} h": "{done} h sur {goal} h",
  "{done} of {count} flight": "{done} sur {count} vol",
  "{done} of {count} flights": "{done} sur {count} vols",
  // end of TASK-655 B
  // TASK-622 B: the «To sunset» widget of the flight screen (approved 2026-12-18)
  "To sunset": "Jusqu'au coucher",
  // end of TASK-622 B
  // TASK-673 A2: the page of «My cycle» (rows 1–34 and 50–58, approved 2026-12-23)
  "My cycle": "Mon cycle",
  "Log your period and see it next to your training.":
    "Note tes règles et vois-les à côté de tes entraînements.",
  "Before you start@@cycle": "Avant de commencer",
  "MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy.":
    "MuW calcule ses estimations à partir des dates que tu notes. L'app ne mesure rien : elles peuvent se tromper de plusieurs jours. Ne les utilise pas pour éviter ou pour prévoir une grossesse.",
  "Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone.":
    "Les données de ton cycle restent sur ce téléphone : MuW ne les envoie jamais à ses serveurs et elles ne sont pas dans la sauvegarde du téléphone. Si tu changes de téléphone ou supprimes l'app, elles sont perdues.",
  "Period started": "Début des règles",
  "Period ended": "Fin des règles",
  Flow: "Flux",
  "Light@@flow": "Léger",
  "Medium@@flow": "Moyen",
  "Heavy@@flow": "Abondant",
  Symptoms: "Symptômes",
  Cramps: "Crampes",
  Headache: "Mal de tête",
  "Tired@@cycle": "Fatigue",
  Bloating: "Ballonnements",
  "Back pain": "Mal de dos",
  "Sore breasts": "Seins sensibles",
  "Low mood": "Moral en baisse",
  "Poor sleep": "Mauvais sommeil",
  "Next period": "Prochaines règles",
  "Estimated@@cycle": "Estimation",
  "Around {date}": "Vers le {date}",
  "Between {from} and {to}": "Entre le {from} et le {to}",
  "Period@@phase": "Règles",
  "Follicular phase": "Phase folliculaire",
  Ovulation: "Ovulation",
  "Luteal phase": "Phase lutéale",
  "Estimated ovulation": "Ovulation estimée",
  "Estimated fertile days": "Jours fertiles estimés",
  "Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy.":
    "Estimations à partir de tes dates. MuW ne mesure rien : ne les utilise pas pour éviter ou pour prévoir une grossesse.",
  "Log the first day of your period to start.":
    "Note le premier jour de tes règles pour commencer.",
  "MuW counts 28 days until you have logged two full cycles.":
    "MuW compte 28 jours tant que tu n'as pas noté deux cycles complets.",
  "Turn off «My cycle»": "Désactiver «Mon cycle»",
  "It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it.":
    "Elle disparaît de «Aujourd’hui» et de tes entraînements. Tes données restent sur ce téléphone jusqu'à ce que tu les supprimes.",
  "Delete all my cycle data": "Supprimer toutes les données de mon cycle",
  "Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone.":
    "Supprimer toutes les données de ton cycle ? Les jours, les symptômes et les notes sont retirés de ce téléphone. C'est irréversible.",
  "General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor.":
    "Informations générales, pas un avis médical. Si tes règles sont très douloureuses, très irrégulières ou s'arrêtent, parles-en à ton médecin.",
  "Not enough data yet": "Pas encore assez de données",
  "Estimated ovulation and fertile days appear once you have logged two full cycles.":
    "L'ovulation et les jours fertiles estimés apparaissent dès que tu as noté deux cycles complets.",
  "Your recent cycles are too different in length for MuW to estimate a date.":
    "Tes derniers cycles ont des durées trop différentes pour que MuW estime une date.",
  "Log your latest period to see the estimates again.":
    "Note tes dernières règles pour revoir les estimations.",
  // the phone refuses a change or the deletion (approved 2026-12-25)
  "This could not be kept on the phone. Try again.":
    "Cela n'a pas pu être gardé sur le téléphone. Réessaie.",
  "Your cycle data could not be deleted from this phone. Try again.":
    "Les données de ton cycle n'ont pas pu être supprimées de ce téléphone. Réessaie.",
  // end of TASK-673 A2
  // TASK-612 B: «Who was there» on a group outing (texts approved 2026-12-16)
  "Who was there": "Qui était là",
  "{count} were there": "{count} étaient là",
  "1 was there": "1 personne était là",
  "Was this the outing?": "C'était la sortie ?",
  "The members of {group} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace.":
    "Les membres de {group} verront ton nom, ta photo ainsi que le sport, la distance et le tracé de cette activité sur la sortie. Jamais tes temps ni ton allure.",
  "I was there": "J'y étais",
  "Choose your activity": "Choisis ton activité",
  "None of your activities fits this outing's day and place.":
    "Aucune de tes activités ne correspond au jour et au lieu de la sortie.",
  "This activity doesn't fit the outing's day and place.":
    "Cette activité ne correspond pas au jour et au lieu de la sortie.",
  "This activity is already on another outing.":
    "Cette activité est déjà sur une autre sortie.",
  "Nobody has added an activity yet.": "Personne n'a encore ajouté d'activité.",
  "Remove my activity": "Retirer mon activité",
  "Remove your activity from {title}? The members won't see it here any more.":
    "Retirer ton activité de {title} ? Les membres ne la verront plus ici.",
  "Remove from the outing": "Retirer de la sortie",
  "Remove {name}'s activity from {title}?": "Retirer l'activité de {name} de {title} ?",
  // end of TASK-612 B
  // TASK-626 B: src/groupRuns/rides/RidesSection.tsx, SeatsStepper.tsx, ridesText.ts
  Rides: "Covoiturage",
  "I can drive": "Je peux conduire",
  "I need a ride": "J'ai besoin d'une place",
  Drivers: "Conducteurs",
  "Looking for a ride": "Cherchent une place",
  "1 seat": "1 place",
  "{count} seats": "{count} places",
  Full: "Complet",
  "Free seats": "Places libres",
  "Change seats": "Modifier les places",
  "1 driver": "1 conducteur",
  "{count} drivers": "{count} conducteurs",
  "1 looking for a ride": "1 cherche une place",
  "{count} looking for a ride": "{count} cherchent une place",
  "No rides yet.": "Pas encore de covoiturage.",
  "Agree on times and where to meet in the group chat.":
    "Horaires et lieu de rendez-vous : à voir dans le chat du groupe.",
  "Open group chat": "Ouvrir le chat du groupe",
  "Say «I'm going» first.": "Touche d'abord « J'y vais ».",
  "Rides are only for the group's members.":
    "Le covoiturage est réservé aux membres du groupe.",
  "Rides close when the outing starts.":
    "Le covoiturage se ferme quand la sortie commence.",
  // end of TASK-626 B
  // TASK-617: src/air/LogbookCard.tsx, LogbookSums.tsx, LogbookPage.tsx
  Logbook: "Carnet de vol",
  "This year": "Cette année",
  "In total": "Au total",
  "{count} flight": "{count} vol",
  "{count} flights": "{count} vols",
  "No flights yet": "Aucun vol pour l'instant",
  "Partial: your first {count} activities only":
    "Partiel : seulement tes {count} premières activités",
  "By year": "Par année",
  Wings: "Voiles",
  "No wing": "Sans voile",
  "Hours of a wing count every flight it is linked to in your gear.":
    "Les heures d'une voile comptent chaque vol auquel elle est liée dans ton matériel.",
  "Show all takeoffs": "Voir tous les décollages",
  // The CSV's headings: src/air/logbookExport.ts
  "Export CSV": "Exporter en CSV",
  Date: "Date",
  "Takeoff time": "Heure de décollage",
  Wing: "Voile",
  // end of TASK-617
  // TASK-552 N: src/match/tennisText.ts, TennisLive.tsx
  Advantage: "Avantage",
  "Tie-break": "Jeu décisif",
  // end of TASK-552 N
  // TASK-552 N2: src/match/play/FootballPlay.tsx (approved 2026-12-23)
  "My goal": "Mon but",
  // end of TASK-552 N2
  // TASK-552 N3: src/match/play/BasketPlay.tsx (approved 2026-12-23)
  Mine: "À moi",
  "End quarter": "Fin du quart-temps",
  // end of TASK-552 N3
  // TASK-633: src/gym/WorkoutBar.tsx, WorkoutScreen.tsx (approved 2026-12-21)
  "Minimize workout": "Réduire l'entraînement",
  "Back to workout": "Revenir à l'entraînement",
  // end of TASK-633
  // TASK-592 E1: the cheer from the Live map (texts approved 2026-12-08 and 2026-12-20)
  Cheer: "Encourager",
  "Bravo!": "Bravo !",
  "Go!": "Allez !",
  "Cheer sent": "Encouragement envoyé",
  "You can cheer again in {minutes} min":
    "Tu pourras encourager à nouveau dans {minutes} min",
  // end of TASK-592 E1
  // TASK-610 B2: the outings of a group that repeat
  Repeats: "Répétition",
  "Every {weekday} · {time}": "Chaque {weekday} · {time}",
  "Every other {weekday} · {time}": "Un {weekday} sur deux · {time}",
  "Only this date": "Seulement cette date",
  "This and the next dates": "Celle-ci et les suivantes",
  "Which dates?": "Quelles dates ?",
  "Stop repeating": "Ne plus répéter",
  "Stop repeating {title}? The next dates are cancelled and whoever is going is told.":
    "Ne plus répéter {title} ? Les prochaines dates sont annulées et les participants sont prévenus.",
  "You can have 3 repeating outings at most.":
    "Tu peux avoir au plus 3 sorties répétées.",
  "A group can have 5 repeating outings at most.":
    "Un groupe peut avoir au plus 5 sorties répétées.",
  // end of TASK-610 B2
  // TASK-628: src/air/preflight.ts, PreflightRow.tsx, PreflightSheet.tsx
  "Pre-flight check": "Vérifications prévol",
  "Your own list. MuW does not check your gear.":
    "Ta propre liste. MuW ne vérifie pas ton matériel.",
  "Leg and chest straps closed": "Cuissards et ventrale fermés",
  "Carabiners locked": "Mousquetons verrouillés",
  "Reserve handle and pin in place": "Poignée et goupille du secours en place",
  "Helmet strapped": "Casque attaché",
  "Lines clear, risers untwisted": "Suspentes dégagées, élévateurs non vrillés",
  "Radio on": "Radio allumée",
  // Part B: src/air/PreflightSheet.tsx
  "Add an item": "Ajouter un point",
  "New item": "Nouveau point",
  // end of TASK-628
  // TASK-616 B: src/groupRuns/weather/OutingWeather.tsx (texts approved 2026-12-17)
  "Weather at the meeting point": "Météo au point de rendez-vous",
  "Forecast for {time}": "Prévision pour {time}",
  "Rain {amount}": "Pluie {amount}",
  "No rain": "Pas de pluie",
  "MET Norway · updated {time}": "MET Norway · mise à jour à {time}",
  "The forecast shows from 48 hours before.": "La prévision s'affiche 48 heures avant.",
  "Weather at the meeting point at {time}: {temperature}, wind {speed}, rain {amount}":
    "Météo au point de rendez-vous à {time} : {temperature}, vent {speed}, pluie {amount}",
  // end of TASK-616 B
  // TASK-645: the flights before MuW in the logbook (texts approved 2026-12-22)
  "Before MuW": "Avant MuW",
  "Add flights before MuW": "Ajouter les vols avant MuW",
  Flights: "Vols",
  Hours: "Heures",
  "incl. {count} flight · {hours} before MuW": "dont {count} vol · {hours} avant MuW",
  "incl. {count} flights · {hours} before MuW": "dont {count} vols · {hours} avant MuW",
  "Written by you. Kept on this phone only.":
    "Saisi par toi. Gardé uniquement sur ce téléphone.",
  // end of TASK-645
  // TASK-693 A2: src/fishing/, approved by the user on 2026-12-25: «Sì, approvo»
  Catch: "Prise",
  "Before your first catch": "Avant ta première prise",
  "MuW is your fishing diary. It does not replace your official catch record or the rules of the lake: check those yourself.":
    "MuW est ton carnet de pêche personnel. Il ne remplace ni le carnet de captures officiel ni les règles du lac : vérifie-les toi-même.",
  "Your spots, catches and photos stay on this phone. If you delete the app or change phone without a backup, you lose them.":
    "Tes coins, tes prises et tes photos restent sur ce téléphone. Si tu supprimes l'app ou changes de téléphone sans sauvegarde, tu les perds.",
  "Catch saved": "Prise enregistrée",
  "No position yet: the catch is saved without a spot.":
    "Pas encore de position : la prise est enregistrée sans l'endroit.",
  "You already have 1000 catches: delete one to add this.":
    "Tu as déjà 1000 prises : supprimes-en une pour ajouter celle-ci.",
  // end of TASK-693 A2
  // TASK-665: the records a flight just beat, src/air/FlightRecordLines.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "Your highest flight": "Ton vol le plus haut",
  "Your longest flight": "Ton vol le plus long",
  "Your farthest flight": "Ton vol le plus lointain",
  "Your fastest flight": "Ton vol le plus rapide",
  // end of TASK-665
  // TASK-630: «My setup», a note per gym exercise (texts approved 2026-12-21)
  "My setup": "Mes réglages",
  "Change my setup": "Modifier mes réglages",
  "e.g. Seat 4 · narrow grip": "ex. Siège 4 · prise serrée",
  // end of TASK-630
  // TASK-634 B: «Prevention», src/prevention/texts.ts (texts approved 2026-12-21)
  Prevention: "Prévention",
  "Short routines to help you stay injury-free":
    "Des routines courtes pour aider à éviter les blessures",
  Shoulder: "Épaule",
  Knee: "Genou",
  Ankle: "Cheville",
  Hip: "Hanche",
  "How to avoid injuries": "Comment éviter les blessures",
  "Warm up first: 5–10 easy minutes before you load.":
    "Échauffe-toi d'abord : 5 à 10 minutes faciles avant de charger.",
  "Build up slowly: add no more than about 10% load or distance a week.":
    "Augmente peu à peu : pas plus d'environ 10 % de charge ou de distance par semaine.",
  "Technique before weight: if your form slips, take weight off.":
    "La technique avant la charge : si le geste se dégrade, enlève du poids.",
  "Rest: leave at least a day between two hard sessions on the same area, and sleep well.":
    "Repose-toi : au moins un jour entre deux séances dures sur la même zone, et dors bien.",
  "Listen to pain: tiredness is fine; sharp pain, or pain that stays, is not. Stop.":
    "Écoute la douleur : la fatigue, oui ; une douleur vive, ou qui dure, non. Arrête-toi.",
  "A little every week: two short routines beat one long one now and then.":
    "Un peu chaque semaine : deux routines courtes valent mieux qu'une longue de temps en temps.",
  "If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice.":
    "En cas de douleur, consulte un médecin ou un kinésithérapeute. MuW ne donne pas de conseils médicaux.",
  "about {min} min": "environ {min} min",
  "Not done yet": "Pas encore faite",
  "Done today": "Faite aujourd'hui",
  "Done yesterday": "Faite hier",
  "Done {count} day ago": "Faite il y a {count} jour",
  "Done {count} days ago": "Faite il y a {count} jours",
  // the eighteen exercises, src/prevention/exercisesPrevention.ts (texts
  // approved 2026-12-21 and 2026-12-22)
  "Shoulder internal rotation": "Rotation interne de l'épaule",
  "Shoulder external rotation": "Rotation externe de l'épaule",
  "Band pull-apart": "Écarté à l'élastique",
  "Wall slide": "Glissés au mur",
  "Prone Y-T-W": "Y-T-W sur le ventre",
  "Wall sit": "Chaise",
  "Single-leg step-down": "Descente de marche sur une jambe",
  "Terminal knee extension": "Extension terminale du genou",
  Clamshell: "Clamshell",
  "Single-leg balance": "Équilibre sur une jambe",
  "Bird dog": "Bird dog",
  "Dead bug": "Dead bug",
  "Band ankle dorsiflexion": "Flexion du pied à l'élastique",
  "Heel and toe walk": "Marche sur talons et pointes",
  "Lateral band walk": "Pas latéraux à l'élastique",
  "Fire hydrant": "Fire hydrant",
  "Single-leg glute bridge": "Pont fessier sur une jambe",
  "Elbow at your side, bent 90°. Pull the band in across your belly, then return slowly.":
    "Coude au flanc, plié à 90°. Tire l'élastique vers le ventre, puis reviens lentement.",
  "Elbow at your side, bent 90°. Turn your hand outward against the band, then return slowly.":
    "Coude au flanc, plié à 90°. Tourne la main vers l'extérieur contre l'élastique, puis reviens lentement.",
  "Hold a band at chest height, arms straight. Pull it apart, squeezing your shoulder blades.":
    "Tiens un élastique à hauteur de poitrine, bras tendus. Écarte-le en serrant les omoplates.",
  "Back and arms against a wall, elbows bent. Slide your arms up and down, staying in contact.":
    "Dos et bras contre un mur, coudes pliés. Fais glisser les bras de haut en bas sans les décoller.",
  "Lie face down. Lift your arms into a Y, then a T, then a W, thumbs up.":
    "Allonge-toi sur le ventre. Lève les bras en Y, puis en T, puis en W, pouces vers le haut.",
  "Stand on a step on one leg. Lower the other heel to the floor slowly, knee over your toes.":
    "Debout sur une marche, sur une jambe. Descends lentement l'autre talon au sol, genou au-dessus du pied.",
  "Band behind one knee, slightly bent. Straighten the knee against the band, then release.":
    "Élastique derrière un genou, légèrement plié. Tends le genou contre l'élastique, puis relâche.",
  "Lie on your side, knees bent, feet together. Open the top knee without rolling back.":
    "Sur le côté, genoux pliés, pieds joints. Ouvre le genou du dessus sans basculer en arrière.",
  "Stand on one leg, knee soft. Keep your hips level. Hold on if you need to.":
    "Debout sur une jambe, genou souple. Garde le bassin droit. Tiens-toi si besoin.",
  "On all fours, reach one arm and the opposite leg out. Keep your back still, then switch.":
    "À quatre pattes, tends un bras et la jambe opposée. Garde le dos immobile, puis change.",
  "On your back, arms and knees up. Lower one arm and the opposite leg, lower back down.":
    "Sur le dos, bras et genoux en l'air. Descends un bras et la jambe opposée, bas du dos au sol.",
  "On your side, elbow under your shoulder. Lift your hips into one straight line.":
    "Sur le côté, coude sous l'épaule. Soulève le bassin pour former une ligne droite.",
  "Back against a wall, slide down until your knees are bent. Hold, feet flat.":
    "Dos contre un mur, descends jusqu'à plier les genoux. Tiens, pieds à plat.",
  "Sit with a band around your foot. Pull your toes toward you against it, then release.":
    "Assis, un élastique autour du pied. Ramène les orteils vers toi contre l'élastique, puis relâche.",
  "Walk a few steps on your heels, then a few on your toes. Stay tall.":
    "Fais quelques pas sur les talons, puis quelques-uns sur les pointes. Reste droit.",
  "Band around your legs, knees soft. Step sideways, feet apart, without leaning.":
    "Élastique autour des jambes, genoux souples. Fais des pas de côté, pieds écartés, sans pencher.",
  "On all fours, lift one bent knee out to the side. Keep your hips square.":
    "À quatre pattes, lève un genou plié sur le côté. Le bassin reste droit.",
  "On your back, one knee bent, the other leg straight. Lift your hips, then lower slowly.":
    "Sur le dos, un genou plié, l'autre jambe tendue. Soulève le bassin, puis redescends lentement.",
  // end of TASK-634 B
  // TASK-634 D: the post of a «Prevention» routine done (block 3, approved 2026-12-21)
  "Routine done": "Routine terminée",
  "People who see your posts will see the body area and the exercises.":
    "Les personnes qui voient tes posts verront la zone du corps et les exercices.",
  "Prevention · {zone} · {min} min": "Prévention · {zone} · {min} min",
  // end of TASK-634 D
  // TASK-614: recent foods and same as yesterday in the diary
  Recent: "Récents",
  "Same as yesterday": "Comme hier",
  "Same as the day before": "Comme la veille",
  "Add {food}, {grams} g, {kcal}": "Ajouter {food}, {grams} g, {kcal}",
  "{meal}: same as yesterday": "{meal} : comme hier",
  "{meal}: same as the day before": "{meal} : comme la veille",
  // end of TASK-614
  // src/nutrition/DiarySendSheet.tsx (TASK-648 A)
  "Send to my dietitian": "Envoyer à mon diététicien",
  "Last week": "Semaine dernière",
  Meal: "Repas",
  "Food@@csv": "Aliment",
  Amount: "Quantité",
  "A CSV file with your diary, water and weight, day by day. You choose who gets it: MuW never sees it.":
    "Un fichier CSV avec ton journal, l'eau et le poids, jour par jour. Tu choisis à qui l'envoyer : MuW ne le voit jamais.",
  "Nothing to send: your diary is empty for these days.":
    "Rien à envoyer : ton journal est vide pour ces jours.",
  // end of TASK-648 A
  // TASK-552 G5: the badges of golf (the user's yes of 2026-12-16)
  "First par": "Premier par",
  "First birdie": "Premier birdie",
  "Under 100": "Moins de 100",
  "Under 90": "Moins de 90",
  "Publish a round of golf with a hole at par or better.":
    "Publie un parcours de golf avec un trou au par ou mieux.",
  "Publish a round of golf with a hole under par.":
    "Publie un parcours de golf avec un trou sous le par.",
  "Publish a full round of 18 holes in fewer than 100 strokes.":
    "Publie un parcours complet de 18 trous en moins de 100 coups.",
  "Publish a full round of 18 holes in fewer than 90 strokes.":
    "Publie un parcours complet de 18 trous en moins de 90 coups.",
  // end of TASK-552 G5
  // TASK-638 A: «Save as plan» at the end of a free workout (approved 2026-12-22)
  "Save as plan": "Enregistrer comme programme",
  "Workout {date}": "Séance du {date}",
  // end of TASK-638 A
  // TASK-664: what a workout beat, and how it went against the last one of
  // the same plan (texts to be confirmed by the user, 2026-12-25)
  "New best": "Nouveau record",
  "New bests": "Nouveaux records",
  "Most reps at {load}": "Plus de répétitions à {load}",
  "vs last {plan}: {changes}": "{plan}, par rapport à la dernière fois : {changes}",
  "{count} min faster": "{count} min de moins",
  "{count} min slower": "{count} min de plus",
  // end of TASK-664
  // TASK-625 B: «My thermals» on the flight map, src/air/FlightMap.tsx,
  // useMyThermals.ts (texts approved 2026-12-21)
  "Show my thermals": "Afficher mes thermiques",
  "Hide my thermals": "Masquer mes thermiques",
  "up to {altitude}": "jusqu'à {altitude}",
  "last {date}": "dernière {date}",
  // end of TASK-625 B
  // TASK-597 C1: «Safety contacts», src/safetyCheckin/ (texts approved
  // 2026-12-25)
  "Safety contacts": "Contacts de sécurité",
  "Add a contact": "Ajouter un contact",
  "From MuW": "Depuis MuW",
  "Email address": "Adresse e-mail",
  "Waiting for a yes": "En attente d'un oui",
  "No longer gets MuW emails": "Ne reçoit plus les e-mails de MuW",
  "No longer your contact": "N'est plus ton contact",
  "Send the invite again": "Renvoyer l'invitation",
  "Invite sent": "Invitation envoyée",
  "Remove this contact?": "Retirer ce contact ?",
  "If {name} isn't back in time, MuW notifies you and shows you their last position.":
    "Si {name} n'est pas de retour à temps, MuW te prévient et te montre sa dernière position.",
  "You're a safety contact for": "Tu es contact de sécurité pour",
  "Stop being a contact": "Ne plus être contact",
  "You won't be warned if {name} isn't back in time. {name} will see you're no longer a contact.":
    "MuW ne te préviendra pas si {name} n'est pas de retour à temps. {name} verra que tu n'es plus son contact.",
  // end of TASK-597 C1
  // TASK-597 C2: the safety check-in during an activity, src/safetyCheckin/
  // (texts approved 2026-12-25)
  "Safety check-in": "Contrôle de sécurité",
  "If you're not back in time, or you don't move for 20 minutes, we'll warn your contacts.":
    "Si tu n'es pas de retour à temps, ou si tu ne bouges pas pendant 20 minutes, nous prévenons tes contacts.",
  "Back by": "Retour avant",
  "Up to 3 contacts": "Jusqu'à 3 contacts",
  "MuW is not an emergency service. If you're in danger, call your local emergency number.":
    "MuW n'est pas un service d'urgence. Si tu es en danger, appelle le numéro d'urgence.",
  "Check-in on · back by {time}": "Contrôle activé · retour avant {time}",
  "I'm OK": "Je vais bien",
  "I've arrived": "J'y suis",
  "+30 min": "+30 min",
  "Your contacts have been warned. Tap «I'm OK» to tell them you're fine.":
    "Tes contacts ont été prévenus. Touche « Je vais bien » pour leur dire que tout va bien.",
  "Turn on notifications: we ask «Are you OK?» before we warn your contacts.":
    "Active les notifications : nous te demandons « Tout va bien ? » avant de prévenir tes contacts.",
  "Turn on notifications": "Activer les notifications",
  "You can choose a contact once they say yes.":
    "Tu peux choisir un contact dès qu'il a dit oui.",
  "Warning sent": "Alerte envoyée",
  "Warning not sent yet: we keep trying": "Alerte pas encore envoyée : nous réessayons",
  "A safety check-in is still open. If you're OK, we close it and share your new activity.":
    "Un contrôle de sécurité est encore ouvert. Si tu vas bien, nous le fermons et partageons ta nouvelle activité.",
  "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.":
    "Ton lien en direct est terminé, le contrôle est donc fermé aussi. Tes contacts ne seront pas prévenus.",
  "Tell your contacts you're OK?": "Dire à tes contacts que tu vas bien ?",
  "Couldn't turn on the check-in. Try again.":
    "Impossible d'activer le contrôle. Réessaie.",
  // end of TASK-597 C2
  // TASK-642 A: «Import several flights»
  "Import several flights": "Importer plusieurs vols",
  "Up to 100 IGC files at once. They are added as Only me and stay out of the Feed.":
    "Jusqu'à 100 fichiers IGC à la fois. Ils sont ajoutés en Moi seulement et restent hors du Feed.",
  "Choose up to 100 files at once.": "Choisis au plus 100 fichiers à la fois.",
  "Importing {done} of {total}…": "Import de {done} sur {total}…",
  "Waiting for a connection…": "En attente de connexion…",
  "Import stopped": "Import arrêté",
  "{count} flight added": "{count} vol ajouté",
  "{count} flights added": "{count} vols ajoutés",
  "{count} already in My activities": "{count} déjà dans Mes activités",
  "{count} file not read": "{count} fichier non lu",
  "{count} files not read": "{count} fichiers non lus",
  "Files not read": "Fichiers non lus",
  "This is not an IGC file.": "Ce n'est pas un fichier IGC.",
  // end of TASK-642 A
  // TASK-637: the shopping list of «My plan» (texts approved 2026-12-21)
  "Shopping list": "Liste de courses",
  "Whole week": "Toute la semaine",
  "From today": "À partir d'aujourd'hui",
  "Nothing to buy: your plan is empty.": "Rien à acheter : ton plan est vide.",
  "Nothing to buy from today to Sunday.": "Rien à acheter d'aujourd'hui à dimanche.",
  "Added up from your plan as you wrote it. Ticks clear on Monday.":
    "Additionné depuis ton plan, tel que tu l'as écrit. Les coches s'effacent le lundi.",
  // end of TASK-637
  // TASK-636 A: the guide's figure enlarged (texts approved 2026-12-22)
  "Slow motion": "Ralenti",
  Enlarge: "Agrandir",
  // end of TASK-636 A
  // TASK-636 B: the two new sections of the guide (titles approved 2026-12-21)
  Tips: "Conseils",
  "Make it easier": "Plus facile",
  // end of TASK-636 B
  // TASK-653: the exercises done lately, on top of «+ Exercise» (texts to be
  // confirmed by the user, 2026-12-25)
  "Recent@@exercises": "Récents",
  // end of TASK-653
  // TASK-624 B: the body measurements on the weight page (approved 2026-12-18)
  Measurements: "Mensurations",
  "Waist@@measure": "Tour de taille",
  "Hips@@measure": "Tour de hanches",
  "Chest@@measure": "Tour de poitrine",
  "Arm@@measure": "Tour de bras",
  "Thigh@@measure": "Tour de cuisse",
  "Add measurements": "Ajouter des mensurations",
  "No measurements yet": "Pas encore de mensurations",
  "Write only the ones you want.": "Note seulement celles que tu veux.",
  "Write a measurement between {min} and {max}.":
    "Écris une mesure entre {min} et {max}.",
  "Since your first measurement, {date}": "Depuis ta première mesure, {date}",
  "One measurement so far: the line starts with the next.":
    "Une seule mesure pour l'instant : la ligne commence avec la suivante.",
  "All measurements": "Toutes les mesures",
  "Delete this measurement?": "Supprimer cette mesure ?",
  "{value}, {change} since the first": "{value}, {change} depuis la première",
  // end of TASK-624 B
  // TASK-674 A: the monthly reminder of the body measurements and its card
  // in the diary (texts approved 2026-12-23)
  "Remind me every month": "Rappelle-le-moi chaque mois",
  "A notification on the 1st of each month.": "Une notification le 1er de chaque mois.",
  "Your monthly check-in": "Ton rendez-vous du mois",
  "Open MuW when you have a minute.": "Ouvre MuW quand tu as une minute.",
  "Time for your measurements": "C'est l'heure de tes mensurations",
  "Last time: {date}": "La dernière fois : {date}",
  // end of TASK-674 A
  // TASK-694 A2: the new «Add food» page (texts approved 2026-12-25)
  "Added@@food": "Ajouté",
  "My foods": "Mes aliments",
  "1 food": "1 aliment",
  "{count} foods": "{count} aliments",
  "Foods you add to your diary show up here.":
    "Tu retrouves ici les aliments de ton journal.",
  "No foods of yours yet. Add the first one.":
    "Pas encore d'aliment à toi. Ajoute le premier.",
  "Remove {name}@@food": "Retirer {name}",
  // end of TASK-694 A2
  // TASK-674 B: weight and height in «Add measurements» (texts approved 2026-12-23)
  "Saved as today's weigh-in.": "Enregistré comme pesée du jour.",
  "Your height in Settings changes too.": "Ta taille dans Réglages change aussi.",
  // end of TASK-674 B
  // TASK-674 C: the «Monthly table» and its summary (texts approved 2026-12-23)
  "Monthly table": "Tableau mensuel",
  "The table starts with your first measurements.":
    "Le tableau commence avec tes premières mensurations.",
  "{name}, {month}: {value}, {change} from the month before":
    "{name}, {month} : {value}, {change} par rapport au mois précédent",
  "{count} months": "{count} mois",
  "From {from} to {to}": "De {from} à {to}",
  "Per month": "Par mois",
  "The summary starts with your second month.":
    "Le résumé commence avec ton deuxième mois.",
  // end of TASK-674 C
  // src/pilates/texts.ts (TASK-676 C1, approved 2026-12-23)
  Pilates: "Pilates",
  Mat: "Tapis",
  Ring: "Anneau",
  "Small ball": "Petit ballon",
  Band: "Élastique",
  Reformer: "Reformer",
  "You need": "Il te faut",
  "How many": "Combien",
  "{count} slow reps": "{count} répétitions lentes",
  "Start when ready": "Commence quand tu veux",
  "Skip this exercise": "Passer cet exercice",
  Previous: "Précédent",
  "Session done": "Séance terminée",
  "Reps follow the figure. Pause if you need more time.":
    "Les répétitions suivent la figure. Mets en pause s'il te faut plus de temps.",
  "First steps": "Premiers pas",
  Core: "Abdos",
  "Strong core": "Abdos intenses",
  "Legs and glutes": "Jambes et fessiers",
  "Reformer basics": "Reformer : les bases",
  "Full reformer": "Reformer complet",
  "On your back": "Sur le dos",
  "On your side": "Sur le côté",
  "On your front": "Sur le ventre",
  Sitting: "En position assise",
  Kneeling: "À genoux",
  "In a plank": "En planche",
  Hundred: "Les cent",
  "Roll-up": "Enroulement",
  "Single leg circles": "Cercles d'une jambe",
  "Rolling like a ball": "Rouler comme une balle",
  "Single leg stretch": "Étirement d'une jambe",
  "Double leg stretch": "Étirement des deux jambes",
  "Spine stretch forward": "Étirement du dos vers l'avant",
  "Shoulder bridge": "Pont sur les épaules",
  "Side kick": "Battement latéral",
  Swimmer: "Le nageur",
  Teaser: "Teaser",
  "Bridge with ring": "Pont avec anneau",
  "Hundred with ring": "Les cent avec anneau",
  "Side-lying ring press": "Presse de l'anneau sur le côté",
  "Supported curl": "Enroulement soutenu",
  "Bridge with ball": "Pont avec ballon",
  "Leg lowers on the ball": "Descente des jambes sur le ballon",
  "Roll-down with band": "Déroulement avec élastique",
  "Seated row": "Tirage assis",
  "Leg press with band": "Presse jambes avec élastique",
  Footwork: "Travail des pieds",
  "Leg circles in straps": "Cercles des jambes en sangles",
  "Knee stretch": "Poussée à genoux",
  "Long stretch": "Planche sur le chariot",
  "Running in place": "Course sur place",
  "Pump your arms, five small beats": "Agite les bras, cinq petits battements",
  "Five more beats, belly in": "Encore cinq battements, ventre rentré",
  "Reach long through your arms": "Allonge bien les bras",
  "Roll slowly, one vertebra at a time": "Enroule lentement, vertèbre par vertèbre",
  "Start the circle across your body": "Commence le cercle vers l'autre jambe",
  "Close the circle, hips still": "Ferme le cercle, bassin immobile",
  "Roll back to your shoulders": "Roule en arrière jusqu'aux épaules",
  "Roll up and balance": "Remonte et garde l'équilibre",
  "Switch legs": "Change de jambe",
  "Switch again, shoulders lifted": "Change encore, épaules décollées",
  "Reach arms and legs away": "Allonge bras et jambes",
  "Circle your arms, hug your knees": "Fais un cercle des bras, serre les genoux",
  "Sit tall": "Grandis-toi",
  "Round forward, one vertebra at a time":
    "Arrondis le dos vers l'avant, vertèbre par vertèbre",
  "Stay where you are": "Reste où tu es",
  "Lift, then lower, one vertebra at a time":
    "Monte, puis descends, vertèbre par vertèbre",
  "Swing the leg forward": "Balance la jambe vers l'avant",
  "Swing it back, trunk still": "Ramène-la en arrière, buste immobile",
  "Small kicks, arms and legs": "Petits battements, bras et jambes",
  "Keep kicking, eyes on the mat": "Continue, regard vers le tapis",
  "Roll up into a V, then down slowly": "Monte en V, puis redescends lentement",
  "Breathe wide into your ribs": "Ouvre les côtes en respirant",
  "Press the mat away, hips high": "Repousse le tapis, bassin haut",
  "Hips high, let the ring open": "Bassin haut, laisse l'anneau s'ouvrir",
  "Squeeze the ring with your knees": "Serre l'anneau avec les genoux",
  "Five more beats, squeeze the ring": "Encore cinq battements, serre l'anneau",
  "Release the ring slowly": "Relâche l'anneau lentement",
  "Press down with the top leg": "Appuie avec la jambe du dessus",
  "Lean back over the ball": "Penche-toi en arrière sur le ballon",
  "Curl up, ribs down": "Remonte, côtes basses",
  "Hips high, let the ball open": "Bassin haut, relâche le ballon",
  "Squeeze the ball with your knees": "Serre le ballon avec les genoux",
  "Lower your legs, back still": "Descends les jambes, dos immobile",
  "Bring your legs back up": "Remonte les jambes",
  "Sit tall, keep the band firm": "Grandis-toi, élastique tendu",
  "Roll down, then up, with the band's help":
    "Descends, puis remonte, avec l'aide de l'élastique",
  "Let your arms go forward": "Laisse les bras partir vers l'avant",
  "Pull your elbows back": "Tire les coudes en arrière",
  "Bend your knees": "Plie les genoux",
  "Press your feet away": "Pousse les pieds loin de toi",
  "Come back with control": "Reviens en contrôlant",
  "Push the carriage away": "Repousse le chariot",
  "Open your legs, start the circle": "Ouvre les jambes, commence le cercle",
  "Push the carriage back with your legs":
    "Pousse le chariot en arrière avec les jambes",
  "Pull it in, belly working": "Ramène-le avec le ventre",
  "Push your knees back": "Pousse les genoux en arrière",
  "Pull your knees in, back still": "Ramène les genoux, dos immobile",
  "Let the carriage slide back": "Laisse le chariot glisser en arrière",
  "Come forward, body in one line": "Reviens vers l'avant, corps aligné",
  "Press one heel down": "Abaisse un talon",
  "Switch heels, hips still": "Change de talon, bassin immobile",
  // end of TASK-676 C1
  // src/pilates/PilatesSessions.tsx (TASK-676 D2, approved 2026-12-25)
  Sessions: "Séances",
  // end of TASK-676 D2
  // TASK-652 A: the weight «Trend» (approved 2026-12-22)
  "Trend {weight}": "Tendance {weight}",
  "The trend smooths out day-to-day changes in water and food.":
    "La tendance lisse les variations d'un jour à l'autre dues à l'eau et à la nourriture.",
  // end of TASK-652 A
  // TASK-592 E2: the cheers for who is active (push texts approved 2026-12-08, the rest 2026-12-20)
  "{name} cheers you on: {cheer}": "{name} t'encourage : {cheer}",
  "{name} and 1 other cheer you on": "{name} et 1 autre personne t'encouragent",
  "{name} and {n} others cheer you on": "{name} et {n} autres t'encouragent",
  "Mute cheers": "Couper les encouragements",
  "Unmute cheers": "Réactiver les encouragements",
  "1 person cheered you on": "1 personne t'a envoyé des encouragements",
  "{count} people cheered you on": "{count} personnes t'ont envoyé des encouragements",
  "Say thanks": "Dire merci",
  "Thanks sent": "Merci envoyé",
  "No alerts while you are active. At the end you see how many cheered you on.":
    "Aucune alerte pendant ton activité. À la fin, tu vois combien de personnes t'ont encouragé.",
  // end of TASK-592 E2
  // TASK-592 E3: the «started» bell on a followed profile (approved 2026-12-20)
  "Notify me when they go live": "Me prévenir quand la personne est en direct",
  // end of TASK-592 E3
  // TASK-647
  "On training days": "Les jours d'entraînement",
  "Optional. Your own number for days with a workout or another activity; walks don't count. MuW never suggests one.":
    "Facultatif. Ton propre chiffre pour les jours avec un entraînement ou une autre activité ; les marches ne comptent pas. MuW n'en propose jamais.",
  "Training day": "Jour d'entraînement",
  "Mark as training day": "Marquer comme jour d'entraînement",
  "Mark as rest day": "Marquer comme jour de repos",
  // end of TASK-647
  // TASK-640: «For reps» in the history of an exercise, src/gym/RepTableCard.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "For reps": "Par nombre de répétitions",
  "Estimated from your sets. Not a test.":
    "Estimé à partir de tes séries. Ce n'est pas un test.",
  // end of TASK-640
  // TASK-669 A1: the formats of the gym share card (texts approved 2026-12-22)
  "Post@@format": "Publication",
  Story: "Story",
  // end of TASK-669 A1
  // TASK-699 A2: the ready looks of «Share» (texts approved 2026-12-25)
  "Night map": "Carte de nuit",
  Print: "Affiche",
  // end of TASK-699 A2
  // TASK-629: «Quick add», calories without a food in the diary (texts approved 2026-12-21)
  "Quick add": "Ajout rapide",
  "Just the calories, no food or grams": "Juste les calories, sans aliment ni grammes",
  "Name (optional)": "Nom (facultatif)",
  "Calories (kcal)": "Calories (kcal)",
  "Protein (g)": "Protéines (g)",
  "Carbs (g)": "Glucides (g)",
  "Fat (g)": "Lipides (g)",
  "Optional. They count in protein, carbs and fat only if you write all three.":
    "Facultatifs. Ils comptent dans les protéines, glucides et lipides seulement si tu remplis les trois.",
  "Add {name}, {kcal}": "Ajouter {name}, {kcal}",
  // end of TASK-629
  // TASK-639 B: «My takeoffs», the row over the map of takeoffs,
  // src/takeoffs/MyTakeoffsRow.tsx (text approved 2026-12-22)
  "My takeoffs": "Mes décos",
  // end of TASK-639 B
  // TASK-639 A: «My takeoffs», the star on a takeoff's card,
  // src/takeoffs/MyTakeoffStar.tsx, TakeoffSheet.tsx (texts approved 2026-12-22)
  "Add to my takeoffs": "Ajouter à mes décos",
  "Remove from my takeoffs": "Retirer de mes décos",
  "You can keep up to 10 takeoffs.": "Tu peux garder jusqu'à 10 décos.",
  "This takeoff is no longer on OpenStreetMap.":
    "Ce déco n'est plus sur OpenStreetMap.",
  // end of TASK-639 A
  // src/match/lineup/ (TASK-579 part A1), approved by the user on 2026-12-23: «Sì, approvo»
  Lineup: "Composition",
  Formation: "Système",
  Squad: "Effectif",
  "On the pitch": "Sur le terrain",
  Bench: "Banc",
  Nickname: "Surnom",
  "No. {number}": "N° {number}",
  "Bring on": "Faire entrer",
  "Reset positions": "Replacer les joueurs",
  "Drag a player, or tap one and then tap a spot.":
    "Fais glisser un joueur, ou touche-le puis touche un endroit.",
  "First tap who goes off.": "Touche d'abord celui qui sort.",
  "Your lineup stays on this phone.": "Ta composition reste sur ce téléphone.",
  "Swap with {name}": "Échanger avec {name}",
  "{a} and {b} swapped": "{a} et {b} échangés",
  "{a} on, {b} off": "{a} entre, {b} sort",
  // end of TASK-579 A1
  // src/routesOnly (TASK-726)
  "The Feed shows runs and drawings only. Other activities stay in My activities.":
    "Le Feed ne montre que les courses et les dessins. Les autres activités restent dans Mes activités.",
  "This file is not GPX, TCX or FIT.":
    "Ce fichier n'est pas au format GPX, TCX ou FIT.",
  "GPX, TCX or FIT from Strava, Garmin, Komoot…":
    "GPX, TCX ou FIT de Strava, Garmin, Komoot…",
  "Other posts": "Autres publications",
  "Only the phone that published this post can delete it.":
    "Seul le téléphone qui a fait cette publication peut la supprimer.",
  "No walk, run, ride or paddle from other apps in Apple Health.":
    "Aucune marche, course, sortie à vélo ou en canoë d'autres apps dans Apple Santé.",
  "MuW can save your activities there and, when you ask it to, read your workouts and heart rate.":
    "MuW peut y enregistrer tes activités et, quand tu le demandes, lire tes entraînements et ton rythme cardiaque.",
  "Add your shoes, your bike and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Ajoute tes chaussures, ton vélo et tout ce que tu utilises. Chaque activité où tu les emportes s'ajoute à leurs kilomètres et à leurs heures.",
  "Draw a heart or a word as a real route near you.":
    "Dessine un cœur ou un mot en vrai parcours.",
  "Posts the Feed no longer shows here. People with an older MuW can still see them: open one to delete it or make it private.":
    "Publications que le Feed ne montre plus ici. Ceux qui ont une ancienne version de MuW les voient encore : ouvres-en une pour la supprimer ou la rendre privée.",
};
