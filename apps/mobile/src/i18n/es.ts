import type { Table } from "./translate";

/**
 * The app's texts in Spanish, by their English text (ADR-0172), in the
 * order of the files that show them. To confirm with someone who speaks it
 * (docs/UI.md).
 */
export const ES: Table = {
  // src/about/AboutPage.tsx
  "Draft — not final yet.": "Borrador: todavía no es definitivo.",
  "Last updated: {date}": "Última actualización: {date}",

  // src/account/fields.ts
  "You must be at least 16 to sign up.":
    "Debes tener al menos 16 años para registrarte.",
  "Enter the email of your account.": "Escribe el correo de tu cuenta.",
  "Enter your password.": "Escribe tu contraseña.",
  "A username is 3 to 20 letters, digits, _ or . (no spaces).":
    "Un nombre de usuario tiene de 3 a 20 letras, cifras, _ o . (sin espacios).",
  "Enter an email address, like name@example.com.":
    "Escribe una dirección de correo, como nombre@example.com.",
  "A password is at least {min} characters.":
    "Una contraseña tiene al menos {min} caracteres.",
  "A password is at most {max} characters.":
    "Una contraseña tiene como máximo {max} caracteres.",

  // src/account/messages.ts (TASK-256: words for whoever uses the phone)
  "The app cannot reach the service. Update the app.":
    "La app no puede conectar con el servicio. Actualiza la app.",
  "Your session has ended. Log in again.":
    "Tu sesión ha terminado. Inicia sesión de nuevo.",
  "Something went wrong on our side. Try again in a moment.":
    "Algo ha fallado por nuestra parte. Inténtalo de nuevo en un momento.",
  "No connection. Check the network and try again.":
    "Sin conexión. Comprueba la red e inténtalo de nuevo.",
  "This email already has an account. Log in instead.":
    "Este correo ya tiene una cuenta. Inicia sesión.",
  "This username is taken. Try another one.":
    "Este nombre de usuario ya está en uso. Prueba con otro.",
  "Wrong email or password.": "Correo o contraseña incorrectos.",
  "Accounts are not available right now. Try again later.":
    "Las cuentas no están disponibles ahora. Inténtalo más tarde.",
  "This version of the app is no longer allowed in. Update the app.":
    "Esta versión de la app ya no puede entrar. Actualiza la app.",
  "Too many tries. Wait a minute and try again.":
    "Demasiados intentos. Espera un minuto e inténtalo de nuevo.",
  "Too many tries. Wait {minutes} minutes and try again.":
    "Demasiados intentos. Espera {minutes} minutos e inténtalo de nuevo.",

  // src/activities/ActivitiesList.tsx
  "{count} run is on this phone, waiting for a connection.":
    "{count} carrera está en este teléfono, esperando conexión.",
  "{count} runs are on this phone, waiting for a connection.":
    "{count} carreras están en este teléfono, esperando conexión.",
  "Loading…": "Cargando…",
  "Show more": "Mostrar más",
  "Loading your activities…": "Cargando tus actividades…",
  "Your activities could not load.": "No se han podido cargar tus actividades.",
  "Try again": "Reintentar",
  "No activities yet. Save a run when you finish it, and it is kept here.":
    "Aún no hay actividades. Guarda una carrera cuando la termines y la encontrarás aquí.",
  "No activities yet": "Aún no hay actividades",
  "When you finish an activity and save it, you find it here.":
    "Cuando terminas una actividad y la guardas, la encuentras aquí.",
  "{when}, {where}, {facts}, public, open on the map":
    "{when}, {where}, {facts}, pública, abrir en el mapa",
  "{when}, {where}, {facts}, open on the map":
    "{when}, {where}, {facts}, abrir en el mapa",
  "Opening…": "Abriendo…",
  Public: "Pública",
  "Delete this run? It cannot be undone.":
    "¿Eliminar esta carrera? No se puede deshacer.",
  // «Keep it» answers two questions (a run, Strava): a word that fits both.
  "Keep it": "Cancelar",
  "Delete run": "Eliminar carrera",
  Delete: "Eliminar",
  // A run the API will not take (TASK-257).
  "The server could not take this run: {message}":
    "El servidor no pudo aceptar esta carrera: {message}",
  "Discard this run? It will not be saved.": "¿Descartar esta carrera? No se guardará.",
  "Discard run": "Descartar carrera",
  "Send the run of {when} again": "Volver a enviar la carrera del {when}",
  "Discard the run of {when}": "Descartar la carrera del {when}",
  Discard: "Descartar",

  // src/activities/ActivityCard.tsx
  "Yellow: the route. White: what you ran.":
    "Amarillo: la ruta. Blanco: lo que has corrido.",
  "White: what you ran.": "Blanco: lo que has corrido.",
  "Back to the list": "Volver a la lista",
  "Edit post": "Editar publicación",

  // src/activities/ActivityPost.tsx (TASK-546)
  "Post to Feed": "Publicar en el Feed",

  // src/share/SharePost.tsx («Post to Feed» in the editor, TASK-546 part B)
  "Added to your post.": "Añadida a tu publicación.",
  "Your post has {count} photos already. Remove one first.":
    "Tu publicación ya tiene {count} fotos. Quita una primero.",
  "Could not add it to your post. Try again.":
    "No se pudo añadir a tu publicación. Inténtalo de nuevo.",

  // src/activities/activitiesDoor.ts
  "Sign up or log in to keep your runs and share them as drawings.":
    "Regístrate o inicia sesión para guardar tus carreras y compartirlas como dibujos.",
  "This run is no longer in your activities.":
    "Esta carrera ya no está en tus actividades.",

  // src/activities/activityText.ts
  Sun: "Dom",
  Mon: "Lun",
  Tue: "Mar",
  Wed: "Mié",
  Thu: "Jue",
  Fri: "Vie",
  Sat: "Sáb",
  Jan: "ene",
  Feb: "feb",
  Mar: "mar",
  Apr: "abr",
  May: "may",
  Jun: "jun",
  Jul: "jul",
  Aug: "ago",
  Sep: "sept",
  Oct: "oct",
  Nov: "nov",
  Dec: "dic",
  "{weekday} {day} {month} {year}": "{weekday} {day} {month} {year}",
  Run: "Carrera",

  // src/activities/RunEnd.tsx
  "The phone holds {count} runs not sent yet. Discard one in My activities first.":
    "El teléfono ya tiene {count} carreras sin enviar. Descarta primero una en Mis actividades.",
  "The phone holds {count} runs not sent yet. They go when there is a connection; then save this one.":
    "El teléfono ya tiene {count} carreras sin enviar. Se envían cuando haya conexión; después guarda esta.",

  // src/api/comments.ts
  "A comment needs some words.": "Un comentario necesita algunas palabras.",
  "A comment is at most {max} characters.":
    "Un comentario tiene como máximo {max} caracteres.",
  "Too many comments in a minute. Wait a moment and try again.":
    "Demasiados comentarios en un minuto. Espera un momento e inténtalo de nuevo.",
  "The comments of this drawing are not available.":
    "Los comentarios de este dibujo no están disponibles.",

  // src/api/reactions.ts
  "At least 2 characters": "Al menos 2 caracteres",
  "Your reaction wasn't saved. Check the connection.":
    "Tu reacción no se ha guardado. Comprueba la conexión.",

  // src/api/strava.ts
  "No connection. Try again when you are online.":
    "Sin conexión. Inténtalo de nuevo cuando estés en línea.",
  "Strava is taking no more runs for now. Try again later.":
    "Strava no acepta más carreras por ahora. Inténtalo más tarde.",
  "Strava could not read this run.": "Strava no ha podido leer esta carrera.",
  "Strava is not connected. Connect it and try again.":
    "Strava no está conectado. Conéctalo e inténtalo de nuevo.",
  "Strava is not available on this API.": "Strava no está disponible en esta API.",
  "Strava did not answer. Try again in a while.":
    "Strava no ha respondido. Inténtalo dentro de un rato.",

  // src/engine/OfflineMapsSetting.tsx
  "Offline maps: {size}": "Mapas sin conexión: {size}",
  "Maps download on Wi-Fi and mobile data.":
    "Los mapas se descargan con wifi y con datos móviles.",
  "Add a place": "Añadir un lugar",
  "Preparing the map…": "Preparando el mapa…",
  "Trying again later": "Lo reintentamos más tarde",
  "Up to {count} places.": "Hasta {count} lugares.",
  "Places you add stay on the phone, so shapes there are drawn faster, even without signal.":
    "Los lugares que añades se quedan en el teléfono: allí las formas se dibujan más rápido, incluso sin señal.",
  // TASK-565 part F2: offline maps need an account for a new map
  "Sign in to get this map": "Inicia sesión para obtener este mapa",
  "To ask for a new map, sign in. Maps already ready download anyway.":
    "Para pedir un mapa nuevo, inicia sesión. Los mapas ya listos se descargan igualmente.",

  // src/engine/ZoneNotice.tsx
  "Downloading the maps of your area ({size}) so routes work without signal.":
    "Descargando los mapas de tu zona ({size}) para que las rutas funcionen sin señal.",

  // src/engine/sizeText.ts
  "{size} MB": "{size} MB",
  "{size} GB": "{size} GB",

  // src/favorites/FavoriteHeart.tsx
  "Remove from favorites": "Quitar de favoritos",
  "Add to favorites": "Añadir a favoritos",

  // src/favorites/FavoritesList.tsx
  "Kept {day} {month} {year}": "Guardado el {day} {month} {year}",
  "{title}, open on the map": "{title}, abrir en el mapa",
  "Remove {title} from favorites": "Quitar {title} de favoritos",
  "Loading your favorites…": "Cargando tus favoritos…",
  "Your favorites could not load.": "No se han podido cargar tus favoritos.",
  "No favorites yet": "Aún no hay favoritos",
  "Tap {heart} on a route on the map to keep it here.":
    "Toca {heart} en una ruta del mapa para guardarla aquí.",

  // src/favorites/favoriteRoute.ts
  Route: "Ruta",

  // src/favorites/favoritesDoor.ts
  "Sign up or log in to keep your favorite routes.":
    "Regístrate o inicia sesión para guardar tus rutas favoritas.",

  // src/feed/FeedAd.tsx
  Sponsored: "Patrocinado",

  // src/feed/FeedPost.tsx
  "OpenFreeMap © OpenMapTiles\nData from OpenStreetMap":
    "OpenFreeMap © OpenMapTiles\nDatos de OpenStreetMap",
  "{user} in {city}: {title}. {facts}.": "{user} en {city}: {title}. {facts}.",
  "Opens the route on the map": "Abre la ruta en el mapa",

  // src/health/HealthRunEnd.tsx (TASK-321: Apple Health and Health Connect)
  "Save to Apple Health": "Guardar en Apple Salud",
  "Save to Health Connect": "Guardar en Health Connect",
  "Your activities also go to the Fitness app, with the route.":
    "Tus actividades también van a la app Fitness, con la ruta.",
  "Your activities also go to Health Connect, with the route.":
    "Tus actividades también van a Health Connect, con la ruta.",
  "Also to Apple Health, with Save.": "Con Guardar va también a Apple Salud.",
  "Also to Health Connect, with Save.": "Con Guardar va también a Health Connect.",
  "MuW can't write to Apple Health. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW no puede escribir en Apple Salud. Permítelo en la app Salud: tu perfil › Apps › MuW.",
  "MuW can't write to Health Connect. Allow it in Health Connect › App permissions › MuW.":
    "MuW no puede escribir en Health Connect. Permítelo en Health Connect › Permisos de apps › MuW.",

  // src/i18n/shapeNames.ts
  Circle: "Círculo",
  Heart: "Corazón",
  Star: "Estrella",
  Horse: "Caballo",
  Moon: "Luna",
  Cat: "Gato",
  Fish: "Pez",
  Butterfly: "Mariposa",
  Snail: "Caracol",
  "Dog head": "Cabeza de perro",
  "Rabbit head": "Cabeza de conejo",
  Pumpkin: "Calabaza",
  "Christmas tree": "Árbol de Navidad",
  Smiley: "Carita sonriente",
  Ghost: "Fantasma",
  Donut: "Dónut",
  "The sun": "Sol",
  Airplane: "Avión",
  Anchor: "Ancla",
  "Bear head": "Cabeza de oso",
  Bicycle: "Bicicleta",
  Cherries: "Cerezas",
  "Espresso cup": "Taza de café",
  "Four-leaf clover": "Trébol de cuatro hojas",
  "Leaning Tower": "Torre inclinada",
  "Music note": "Nota musical",
  Pear: "Pera",
  Sailboat: "Velero",
  Swan: "Cisne",
  Windmill: "Molino de viento",
  "Wine glass": "Copa de vino",
  // TASK-516 (ADR-0411)
  Football: "Balón",
  Bell: "Campana",
  "Candy cane": "Bastón de caramelo",
  Colosseum: "Coliseo",
  Croissant: "Cruasán",
  Dolphin: "Delfín",
  Dome: "Cúpula",
  "Easter egg": "Huevo de Pascua",
  Flower: "Flor",
  "Fox head": "Cabeza de zorro",
  Gift: "Regalo",
  Infinity: "Infinito",
  "Light bulb": "Bombilla",
  Medal: "Medalla",
  Mountain: "Montaña",
  Owl: "Búho",
  Padlock: "Candado",
  "Peace sign": "Símbolo de la paz",
  Penguin: "Pingüino",
  "Pizza slice": "Porción de pizza",
  "Tennis racket": "Raqueta",
  Reindeer: "Reno",
  "Santa hat": "Gorro de Papá Noel",
  Scooter: "Escúter",
  Snowflake: "Copo de nieve",
  Snowman: "Muñeco de nieve",
  "Christmas stocking": "Calcetín navideño",
  Strawberry: "Fresa",
  "Triumphal arch": "Arco de triunfo",
  Turtle: "Tortuga",
  Umbrella: "Paraguas",

  // src/explore/NearbyTowns.tsx
  "NEARBY TOWNS": "LOCALIDADES CERCANAS",
  "{town}, {km} km away": "{town}, a {km} km",
  "{mi} mi away": "a {mi} mi",
  "{town}, {mi} mi away": "{town}, a {mi} mi",

  // src/explore/CityWords.tsx
  WORDS: "PALABRAS",

  // src/intro/AppBoundary.tsx
  "Something went wrong.": "Algo ha fallado.",

  // src/map/MapView.tsx
  "The map could not be loaded. Check the network.":
    "No se ha podido cargar el mapa. Comprueba la red.",
  Retry: "Reintentar",

  // src/map/NorthArrow.tsx
  "North arrow": "Flecha del norte",
  "Turns the map north up": "Pone el norte arriba",
  "Turns the map like the drawing": "Gira el mapa como el dibujo",
  "Turns the map where you face": "Gira el mapa hacia donde miras",

  // src/map/MapKindButton.tsx
  "Map type": "Tipo de mapa",
  Standard: "Estándar",
  Satellite: "Satélite",
  "3D": "3D",

  // src/paddle/PaddleExplore.tsx
  Next: "A continuación",
  "Drawing…": "Dibujando…",
  "Your start": "Tu salida",
  "On the water": "En el agua",
  "Shapes to paddle, within 1 km of the shore":
    "Formas para remar, a menos de 1 km de la orilla",
  // The swim's (TASK-323 C4).
  "Shapes to swim, within 150 m of the shore":
    "Formas para nadar, a menos de 150 m de la orilla",
  "LAKES AND SEA": "LAGOS Y MAR",
  "Near me": "Cerca de mí",
  "Choose a lake or a beach: eight shapes on its water, from the shore.":
    "Elige un lago o una playa: ocho formas en su agua, desde la orilla.",
  "Choose a start in Draw first: the shapes start from the shore nearest to it.":
    "Elige primero una salida en Draw: las formas empiezan en la orilla más cercana.",
  "Near your start": "Cerca de tu salida",
  "{km} km away": "a {km} km",
  "Type a lake or a beach": "Escribe un lago o una playa",
  "No lake or beach matches “{typed}”.": "Ningún lago o playa coincide con «{typed}».",
  "{shape}, {km} km, on the water": "{shape}, {km} km, en el agua",
  "{shape}, {mi} mi, on the water": "{shape}, {mi} mi, en el agua",
  "Not drawn": "No dibujado",

  // src/paddle/placeSpots.ts
  "Lake, beach, city or street": "Lago, playa, ciudad o calle",

  // src/paddle/PaddleNotice.tsx
  "Before you paddle": "Antes de remar",
  "Wear a life jacket.": "Ponte un chaleco salvavidas.",
  "Check the weather and the wind before you go out.":
    "Mira el tiempo y el viento antes de salir.",
  "Follow the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Respeta las normas del lugar: zonas de baño, canales de navegación, puertos. MuW no las conoce.",
  "The route stays within 1 km of the shore. That does not make it safe or allowed.":
    "La ruta se queda a menos de 1 km de la orilla. Eso no la hace segura ni permitida.",
  "I understand": "Entendido",
  "Not now": "Ahora no",

  // src/swim/SwimNotice.tsx, src/swim/SwimRouteNote.tsx (TASK-323 C: the swim's
  // notice and the line under every swim, approved by the user in English)
  "Before you swim": "Antes de nadar",
  "Never swim alone. Tow a bright swim buoy and wear a bright cap.":
    "No nades nunca solo. Lleva una boya de natación bien visible y un gorro de color llamativo.",
  "Check the water, the weather, the flags and the local rules: swimming areas, boat lanes, harbours. MuW does not know them.":
    "Mira el agua, el tiempo, las banderas y las normas del lugar: zonas de baño, canales de navegación, puertos. MuW no las conoce.",
  "The route stays between 20 and 150 m from the shore. That does not make it safe or allowed.":
    "La ruta se queda entre 20 y 150 m de la orilla. Eso no la hace segura ni permitida.",
  "If you feel tired or cold, head for the shore at once.":
    "Si te cansas o tienes frío, vuelve enseguida hacia la orilla.",
  "Within 150 m of the shore. Never swim alone.":
    "A menos de 150 m de la orilla. No nades nunca solo.",

  // src/swim/SwimTurns.tsx, src/swim/turns.ts (TASK-323 C: the turns of a
  // swim before «Start», the place's name as OpenStreetMap writes it)
  TURNS: "GIROS",
  "Turn left": "Gira a la izquierda",
  "Turn right": "Gira a la derecha",
  "Turn left · {place}": "Gira a la izquierda · {place}",
  "Turn right · {place}": "Gira a la derecha · {place}",
  "{distance} from the start": "A {distance} de la salida",
  "The same turns every lap, {laps} laps, then back to the shore.":
    "Los mismos giros en cada vuelta, {laps} vueltas, y luego vuelta a la orilla.",

  // src/swim/SwimResult.tsx, src/route/RoutePanel.tsx, src/settings/sport.ts
  // (TASK-323 C2: the laps of a swim, its size, the way out with the track)
  "Swim without a route": "Nadar sin ruta",
  "{count} lap of {distance}": "{count} vuelta de {distance}",
  "{count} laps of {distance}": "{count} vueltas de {distance}",
  "Bigger shape": "Forma más grande",
  "Smaller shape": "Forma más pequeña",
  "{drawn} km of drawing + {between} km swimming between the parts":
    "{drawn} km de dibujo + {between} km nadando entre las partes",
  "{drawn} mi of drawing + {between} mi swimming between the parts":
    "{drawn} mi de dibujo + {between} mi nadando entre las partes",

  // src/paddle/MoveShape.tsx, src/route/RoutePanel.tsx
  "Move the shape": "Mover la forma",
  "Drag the shape where you want it, then let go.":
    "Arrastra la forma adonde la quieras y suéltala.",
  "It stays on the water, off the shore, where it fits.":
    "Se queda en el agua, lejos de la orilla, donde cabe.",
  "The shape does not fit there: this is the nearest place.":
    "La forma no cabe ahí: este es el lugar más cercano.",

  // src/paddle/waterPlaces.ts
  "from Riva del Garda": "desde Riva del Garda",
  "from Como": "desde Como",
  "from the beach": "desde la playa",

  // src/places/PlaceSearch.tsx
  "City or street": "Ciudad o calle",
  Search: "Buscar",
  "Searching…": "Buscando…",
  "No place found. Try adding the city.":
    "No se ha encontrado ningún lugar. Prueba a añadir la ciudad.",
  "The search failed. Check the connection and try again.":
    "La búsqueda ha fallado. Comprueba la conexión e inténtalo de nuevo.",
  "© OpenStreetMap contributors": "© colaboradores de OpenStreetMap",

  // src/profile/EditProfile.tsx
  USERNAME: "NOMBRE DE USUARIO",
  "3 to 20 letters, digits, _ or .": "De 3 a 20 letras, cifras, _ o .",
  BIO: "BIO",
  "A few words about you": "Unas palabras sobre ti",
  "{length} of {max} characters": "{length} de {max} caracteres",
  "Saving…": "Guardando…",
  Save: "Guardar",
  Saved: "Guardado",

  // src/profile/PhotoChoices.tsx
  "Removing…": "Quitando…",
  "Choose a picture": "Elegir una foto",
  "Take a photo": "Hacer una foto",
  "Remove picture": "Quitar la foto",

  // src/profile/PhotoRow.tsx
  "Profile picture": "Foto de perfil",

  // src/profile/ProfileHome.tsx
  "Edit profile": "Editar perfil",
  Favorites: "Favoritos",
  "My activities": "Mis actividades",
  Settings: "Ajustes",

  // src/settings/EmailSetting.tsx, PhoneSetting.tsx, contactFields.ts (TASK-183)
  "NEW EMAIL": "NUEVO CORREO",
  "PHONE NUMBER": "NÚMERO DE TELÉFONO",
  Add: "Añadir",
  "Remove number": "Quitar el número",
  "Only you see your number. Friends who already have it will be able to find you on MuW.":
    "Solo tú ves tu número. Los amigos que ya lo tienen podrán encontrarte en MuW.",
  "Changing the email is not available on this API yet.":
    "En esta API todavía no se puede cambiar el correo.",
  "The phone number is not available on this API yet.":
    "En esta API todavía no hay número de teléfono.",
  "This is already the email of your account.": "Ya es el correo de tu cuenta.",
  "Write the number with its country code, like +39 333 123 4567.":
    "Escribe el número con el prefijo del país, como +39 333 123 4567.",
  "Wrong password.": "Contraseña incorrecta.",
  "Another account has this email.": "Otra cuenta tiene este correo.",

  // src/screens/SignInScreen.tsx, ForgotPassword.tsx, src/settings/EmailConfirmation.tsx,
  // src/account/accountEmail.ts (TASK-300: the emails of the account)
  "Forgot password?": "¿Olvidaste la contraseña?",
  "Write the email of your account: we send it a link to choose a new password.":
    "Escribe el correo de tu cuenta: le enviamos un enlace para elegir una nueva contraseña.",
  "Send the link": "Enviar el enlace",
  "If an account has this email, a link is on its way. It works for 1 hour; look in spam too.":
    "Si una cuenta tiene este correo, el enlace está en camino. Vale 1 hora; mira también en spam.",
  "Back to Log in": "Volver a Iniciar sesión",
  "Too many emails asked: wait a few minutes and try again.":
    "Demasiados correos pedidos: espera unos minutos y vuelve a intentarlo.",
  "Email not confirmed": "Correo no confirmado",
  "Send the link again": "Enviar el enlace otra vez",
  "Send again": "Enviar otra vez",
  "Cancel change": "Cancelar el cambio",
  "Link sent to {email}. Look in spam too.":
    "Enlace enviado a {email}. Mira también en spam.",
  "We sent a link to {email}. Your email changes when you open it.":
    "Enviamos un enlace a {email}. Tu correo cambia cuando lo abras.",
  "Waiting for {email}: open the link we sent there.":
    "Esperando a {email}: abre el enlace que enviamos allí.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts
  "Notifications are not available on this API yet.":
    "En esta API todavía no hay notificaciones.",

  // src/profile/SettingsPage.tsx
  "Change email": "Cambiar correo",
  "Phone number": "Número de teléfono",
  Units: "Unidades",
  NOTIFICATIONS: "NOTIFICACIONES",
  "Email notifications": "Notificaciones por correo",
  "Push notifications": "Notificaciones push",
  ABOUT: "INFORMACIÓN",
  Help: "Ayuda",
  Terms: "Términos",
  Privacy: "Privacidad",
  ACCOUNT: "CUENTA",
  PREFERENCES: "PREFERENCIAS",
  "Log out": "Cerrar sesión",
  "Delete your account? Everything that is yours goes with it, at once. It cannot be undone.":
    "¿Eliminar tu cuenta? Todo lo que es tuyo se va con ella, al momento. No se puede deshacer.",
  "Deleting…": "Eliminando…",
  "Delete my account": "Eliminar mi cuenta",
  "Keep my account": "Conservar mi cuenta",
  "Delete account": "Eliminar cuenta",

  // src/settings/DataCopySetting.tsx (TASK-574 part C)
  "Download my data": "Descargar mis datos",
  "A copy of everything you have on MuW: activities, photos, messages. We prepare it and let you know when it's ready.":
    "Una copia de todo lo que tienes en MuW: actividades, fotos, mensajes. La preparamos nosotros y te avisamos cuando esté lista.",
  "Prepare the copy": "Preparar la copia",
  "We're preparing your copy. We'll send you a notification when it's ready.":
    "Estamos preparando tu copia. Te enviaremos una notificación cuando esté lista.",
  "Your copy is ready · {size} · available until {date}":
    "Tu copia está lista · {size} · disponible hasta el {date}",
  Download: "Descargar",
  "You can ask for one copy a day. Try again tomorrow.":
    "Puedes pedir una copia al día. Vuelve a intentarlo mañana.",
  "We couldn't download the copy. Try again.":
    "No hemos podido descargar la copia. Vuelve a intentarlo.",

  // src/profile/UserProfilePage.tsx
  "Log in to see the profiles of the others.":
    "Inicia sesión para ver los perfiles de los demás.",
  "This profile is not available.": "Este perfil no está disponible.",
  "{count} drawing": "{count} dibujo",
  "{count} drawings": "{count} dibujos",
  "Loading the profile…": "Cargando el perfil…",
  "{count} follower": "{count} seguidor",
  "{count} followers": "{count} seguidores",
  "{count} following": "sigue a {count}",

  // src/profile/profileFields.ts
  "Editing the profile is not available on this API yet.":
    "Editar el perfil aún no está disponible en esta API.",
  "A bio is at most {max} characters.": "Una bio tiene como máximo {max} caracteres.",

  // src/profile/useProfilePhoto.ts
  "The camera is off for this app. Allow it in Settings, or choose a picture instead.":
    "Esta app no tiene acceso a la cámara. Permítelo en Ajustes o elige una foto.",
  "This picture is too large. Choose a smaller one.":
    "Esta foto es demasiado grande. Elige una más pequeña.",
  "Could not open the picture. Try again.":
    "No se ha podido abrir la foto. Inténtalo de nuevo.",
  "This picture cannot be used. Choose another one.":
    "Esta foto no se puede usar. Elige otra.",
  "Profile pictures are not available on this API yet.":
    "Las fotos de perfil aún no están disponibles en esta API.",

  // src/route/RoutePanel.tsx
  "{letters} km of letters + {between} km riding between them":
    "{letters} km de letras + {between} km en bici entre una y otra",
  "{drawn} km of drawing + {between} km walking between the parts":
    "{drawn} km de dibujo + {between} km a pie entre las partes",
  "{drawn} km of drawing + {between} km riding between the parts":
    "{drawn} km de dibujo + {between} km en bici entre las partes",
  "{drawn} km of drawing + {between} km paddling between the parts":
    "{drawn} km de dibujo + {between} km remando entre las partes",
  "On the water, the drawing goes where it fits near the start.":
    "En el agua, el dibujo va donde cabe cerca de la salida.",
  "On the water, a shape of the catalogue.": "En el agua, una forma del catálogo.",
  "{name} · on the water · target {km} km": "{name} · en el agua · objetivo {km} km",
  "{name} · on roads · target {km} km": "{name} · por carretera · objetivo {km} km",
  // «Draw» with «Miles» (TASK-182 part B): src/route/RoutePanel.tsx,
  // DistanceStepper.tsx, wordInput.ts
  "Distance in miles": "Distancia en millas",
  "Enter a distance between {lowest} and {highest} mi.":
    "Introduce una distancia entre {lowest} y {highest} mi.",
  "{count} letter: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} letra: al menos {mi} mi. Dibujar una palabra lleva unos minutos.",
  "{count} letters: at least {mi} mi. A word takes a few minutes to draw.":
    "{count} letras: al menos {mi} mi. Dibujar una palabra lleva unos minutos.",
  "Use {mi} mi": "Usar {mi} mi",
  "{letters} mi of letters + {between} mi riding between them":
    "{letters} mi de letras + {between} mi en bici entre una y otra",
  "{letters} mi of letters + {between} mi walking between them":
    "{letters} mi de letras + {between} mi a pie entre una y otra",
  "{drawn} mi of drawing + {between} mi walking between the parts":
    "{drawn} mi de dibujo + {between} mi a pie entre las partes",
  "{drawn} mi of drawing + {between} mi riding between the parts":
    "{drawn} mi de dibujo + {between} mi en bici entre las partes",
  "{drawn} mi of drawing + {between} mi paddling between the parts":
    "{drawn} mi de dibujo + {between} mi remando entre las partes",
  "{name} · on the water · target {mi} mi": "{name} · en el agua · objetivo {mi} mi",
  "{name} · on roads · target {mi} mi": "{name} · por carretera · objetivo {mi} mi",
  "Drawing the picture's outline, {mi} mi…":
    "Dibujando el contorno de la foto, {mi} mi…",
  "Drawing “{word}”, {mi} mi…": "Dibujando «{word}», {mi} mi…",
  "Drawing a {mi} mi {name}…": "Dibujando: {name}, {mi} mi…",
  "At most {most} letters: each needs {each} mi, and the app goes up to {highest} mi.":
    "Como máximo {most} letras: cada una necesita {each} mi, y la app llega hasta {highest} mi.",
  "“{word}” needs at least {mi} mi: {each} mi for each letter.":
    "«{word}» necesita al menos {mi} mi: {each} mi por cada letra.",

  // src/route/betterDistance.ts
  "This shape comes out better at about {km} km.":
    "Esta forma sale mejor a unos {km} km.",
  "This word comes out better at about {km} km.":
    "Esta palabra sale mejor a unos {km} km.",
  "This outline comes out better at about {km} km.":
    "Este contorno sale mejor a unos {km} km.",
  "Try {km} km": "Probar {km} km",
  "This shape comes out better at about {mi} mi.":
    "Esta forma sale mejor a unas {mi} mi.",
  "This word comes out better at about {mi} mi.":
    "Esta palabra sale mejor a unas {mi} mi.",
  "This outline comes out better at about {mi} mi.":
    "Este contorno sale mejor a unas {mi} mi.",
  "Try {mi} mi": "Probar {mi} mi",

  // src/route/problems.ts
  "The route could not be drawn. Try again, or try another start.":
    "No se ha podido dibujar la ruta. Inténtalo de nuevo o prueba otra salida.",
  "This word cannot be read right now. Try one of these: {list}.":
    "Esta palabra no se puede leer ahora. Prueba una de estas: {list}.",
  "Drawing this route is taking too long. Try again later, or a shorter distance.":
    "Dibujar esta ruta está tardando demasiado. Inténtalo más tarde o con una distancia más corta.",
  "This request was lost. Try again.":
    "Esta solicitud se ha perdido. Inténtalo de nuevo.",
  "There is no lake or sea near this start. Start from the shore, within 2 km of the water.":
    "No hay ningún lago ni mar cerca de esta salida. Sal desde la orilla, a menos de 2 km del agua.",
  "This drawing does not fit on the water near this start. Try a shorter distance, or another start.":
    "Este dibujo no cabe en el agua cerca de esta salida. Prueba una distancia más corta u otra salida.",
  "This drawing does not fit on the water here at this distance. It fits at about {km} km.":
    "Este dibujo no cabe en el agua aquí a esta distancia. Cabe a unos {km} km.",
  "This drawing does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Este dibujo no cabe en el agua aquí a esta distancia. Cabe a unas {mi} mi.",
  "This shape does not fit on the water here at this distance. It fits at about {km} km.":
    "Esta forma no cabe en el agua aquí a esta distancia. Cabe a unos {km} km.",
  "This shape does not fit on the water here. Try a shorter distance, another shape, or another start:":
    "Esta forma no cabe en el agua aquí. Prueba una distancia más corta, otra forma u otra salida:",
  "This shape does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Esta forma no cabe en las calles aquí a esta distancia. Cabe a unas {mi} mi.",
  "This word does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Esta palabra no cabe en las calles aquí a esta distancia. Cabe a unas {mi} mi.",
  "This image does not fit the roads here at this distance. It fits at about {mi} mi.":
    "Esta imagen no cabe en las calles aquí a esta distancia. Cabe a unas {mi} mi.",
  "There is no lake or sea near this start. Start from the shore, within 1 mile of the water.":
    "No hay ningún lago ni mar cerca de esta salida. Sal desde la orilla, a menos de 1 milla del agua.",
  "This shape does not fit on the water here at this distance. It fits at about {mi} mi.":
    "Esta forma no cabe en el agua aquí a esta distancia. Cabe a unas {mi} mi.",

  // src/route/warnings.ts
  "Includes {distance} walking the bike.": "Incluye {distance} caminando con la bici.",

  // src/route/RoutePanel.tsx (TASK-210, «Draw»)
  Shape: "Forma",
  Word: "Palabra",
  Image: "Imagen",
  Round: "Redondas",
  Square: "Cuadradas",
  LETTERS: "LETRAS",
  DISTANCE: "DISTANCIA",
  "heart, star, horse…": "corazón, estrella, caballo…",
  "Lift the pen between parts": "Levanta el lápiz entre las partes",
  "Lift the pen between letters": "Levanta el lápiz entre las letras",
  "Square letters follow the street grid: best for short words.":
    "Las letras cuadradas siguen la cuadrícula de las calles: mejor para palabras cortas.",
  "Enter a distance between {lowest} and {highest} km.":
    "Introduce una distancia entre {lowest} y {highest} km.",
  "Long routes take longer: up to a few minutes.":
    "Las rutas largas tardan más: hasta unos minutos.",
  "Draw route": "Dibujar la ruta",
  "Choose a start first": "Elige primero una salida",
  "Choose what to draw first": "Elige primero qué dibujar",
  Start: "Empezar",
  "Preparing GPX…": "Preparando el GPX…",
  "Export GPX": "Exportar GPX",
  "{letters} km of letters + {between} km walking between them":
    "{letters} km de letras + {between} km a pie entre una y otra",
  "Press Done and the AI will read it.": "Pulsa OK y la IA lo leerá.",
  "The AI is reading it…": "La IA lo está leyendo…",
  "No shape in the catalogue for “{text}”. Describe what it looks like (“prancing horse”, not “Ferrari badge”), or pick one:":
    "Ninguna forma del catálogo para «{text}». Describe cómo es («caballo encabritado», no «escudo de Ferrari»), o elige una:",
  "Unknown shape. Try: {list}.": "Forma desconocida. Prueba: {list}.",
  "{count} letter: at least {km} km. A word takes a few minutes to draw.":
    "{count} letra: al menos {km} km. Dibujar una palabra lleva unos minutos.",
  "{count} letters: at least {km} km. A word takes a few minutes to draw.":
    "{count} letras: al menos {km} km. Dibujar una palabra lleva unos minutos.",
  "Use {km} km": "Usar {km} km",
  Picture: "Imagen",
  "Downloading map data for this area…": "Descargando el mapa de esta zona…",
  "Drawing the picture's outline, {km} km…":
    "Dibujando el contorno de la foto, {km} km…",
  "Drawing “{word}”, {km} km…": "Dibujando «{word}», {km} km…",
  "Drawing a {km} km {name}…": "Dibujando: {name}, {km} km…",

  // src/route/problems.ts (TASK-210, «Draw»)
  "This shape does not fit the roads here at this distance. It fits at about {km} km.":
    "Esta forma no cabe en las calles aquí a esta distancia. Cabe a unos {km} km.",
  "This word does not fit the roads here at this distance. It fits at about {km} km.":
    "Esta palabra no cabe en las calles aquí a esta distancia. Cabe a unos {km} km.",
  "This image does not fit the roads here at this distance. It fits at about {km} km.":
    "Esta imagen no cabe en las calles aquí a esta distancia. Cabe a unos {km} km.",
  "This word does not fit the roads here. Try a shorter word, or another start.":
    "Esta palabra no cabe en las calles aquí. Prueba una palabra más corta u otro inicio.",
  "This outline does not fit the roads here. Try another distance, another start, or a simpler picture.":
    "Este contorno no cabe en las calles aquí. Prueba otra distancia, otro inicio o una foto más sencilla.",
  "This shape does not fit the roads here. Try another shape, or another start:":
    "Esta forma no cabe en las calles aquí. Prueba otra forma u otro inicio:",
  "The map service is busy, so this area could not be loaded. Try again in a few minutes.":
    "El servicio de mapas está ocupado y no se pudo cargar esta zona. Inténtalo de nuevo en unos minutos.",
  "The route engine cannot find one clear outline in this picture.":
    "En esta foto no se encuentra un contorno claro.",
  "Only PNG and JPEG pictures work. Choose another one.":
    "Solo funcionan fotos PNG y JPEG. Elige otra.",
  "This picture could not be read. Choose another one.":
    "Esta foto no se pudo leer. Elige otra.",
  "The background is too busy. Use one subject on a plain background, like a drawing on white paper or an object on a bare table.":
    "El fondo está demasiado cargado. Usa un solo sujeto sobre un fondo liso, como un dibujo en papel blanco o un objeto en una mesa vacía.",
  "Nothing stands out from the background. Use a subject much darker or brighter than what is around it.":
    "Nada destaca sobre el fondo. Usa un sujeto mucho más oscuro o más claro que lo que tiene alrededor.",
  "The picture shows more than 4 separate things. Use a picture with 4 subjects at most.":
    "La foto muestra más de 4 cosas separadas. Usa una foto con 4 sujetos como máximo.",
  "The subject touches the edge of the picture. Leave some background all around it.":
    "El sujeto toca el borde de la foto. Deja algo de fondo alrededor.",
  "The subject is too small. Get closer, or use a bigger picture.":
    "El sujeto es demasiado pequeño. Acércate o usa una foto más grande.",
  "The outline is too jagged to run on roads. Try a simpler subject.":
    "El contorno es demasiado irregular para correrlo por las calles. Prueba un sujeto más sencillo.",
  "This line cannot be added to the outline. Draw it again.":
    "Esta línea no se puede añadir al contorno. Dibújala de nuevo.",
  "This line is too short to add. Draw a longer one.":
    "Esta línea es demasiado corta para añadirla. Dibuja una más larga.",
  "This part covers where a detail starts. Undo the detail first, or draw the part elsewhere.":
    "Esta parte cubre donde empieza un detalle. Deshaz primero el detalle o dibuja la parte en otro sitio.",
  "That is too much for one route. Undo something, or draw simpler lines.":
    "Es demasiado para una sola ruta. Deshaz algo o dibuja líneas más sencillas.",
  "Too many requests to the API in the last minute. Wait a minute, then try again.":
    "Demasiadas solicitudes en el último minuto. Espera un minuto y vuelve a intentarlo.",
  "This phone cannot open the share sheet.":
    "Este teléfono no puede abrir la hoja para compartir.",
  "The GPX could not be saved on the phone. Try again.":
    "El GPX no se pudo guardar en el teléfono. Inténtalo de nuevo.",
  "This picture is too large: {mb} MB, at most {most} MB. Choose a smaller one.":
    "Esta foto es demasiado grande: {mb} MB, como máximo {most} MB. Elige una más pequeña.",
  "The picture could not be opened. Try again, or choose another one.":
    "La foto no se pudo abrir. Inténtalo de nuevo o elige otra.",

  // src/route/warnings.ts (TASK-210, «Draw»; the direction is the compass word)
  "The route starts {distance} {direction} of your start, where the shape fits the roads. Go to “Start here”.":
    "La ruta empieza a {distance} al {direction} de tu inicio, donde la forma cabe en las calles. Ve a «Empieza aquí».",
  "There are {distance} of steps along the way.":
    "Hay {distance} de escaleras por el camino.",
  "{distance} runs along main roads, with traffic.":
    "{distance} van por calles principales, con tráfico.",
  "{distance} runs through tunnels.": "{distance} pasan por túneles.",
  "About {share}% of the route goes over the same roads twice.":
    "Alrededor del {share}% de la ruta pasa dos veces por las mismas calles.",
  "About {share}% of the route runs alongside itself.":
    "Alrededor del {share}% de la ruta va paralela a sí misma.",
  "The route is {share}% longer than asked.":
    "La ruta es un {share}% más larga de lo pedido.",
  "The route is {share}% shorter than asked.":
    "La ruta es un {share}% más corta de lo pedido.",
  "The roads here follow the shape only roughly.":
    "Las calles de aquí siguen la forma solo a grandes rasgos.",
  "Few roads here: the route follows the shape loosely.":
    "Pocas calles aquí: la ruta sigue la forma de lejos.",
  "The nearest road is {distance} away: the route begins there.":
    "La calle más cercana está a {distance}: la ruta empieza allí.",
  "A bit of the shape has no road to follow, so the route skips it.":
    "Un trozo de la forma no tiene calle que seguir, y la ruta lo salta.",

  // src/route/wordInput.ts (TASK-210, «Draw»)
  "Write a word to draw, with the letters A to Z.":
    "Escribe una palabra para dibujar, con las letras de la A a la Z.",
  "One word only, without spaces.": "Solo una palabra, sin espacios.",
  "No letter “{letter}”: a word can use only the letters A to Z, without accents.":
    "Sin «{letter}»: una palabra solo puede usar las letras de la A a la Z, sin acentos.",
  "At most {most} letters.": "Como máximo {most} letras.",
  "At most {most} letters: each needs {each} km, and the app goes up to {highest} km.":
    "Como máximo {most} letras: cada una necesita {each} km, y la app llega hasta {highest} km.",
  "“{word}” needs at least {km} km: {each} km for each letter.":
    "«{word}» necesita al menos {km} km: {each} km por cada letra.",

  // src/route/ImageChoice.tsx (TASK-210, «Draw»)
  "Choose another": "Elegir otra",
  "Choose picture": "Elegir foto",
  "Take photo": "Hacer una foto",
  "Hide the picture": "Ocultar la foto",
  "Show the picture": "Mostrar la foto",
  "Edit the outline": "Editar el contorno",
  // src/route/ImageChoice.tsx (TASK-297 C2: a picture with the pen up)
  "The yellow lines are what the route will draw: each part on its own, going from one to the next without drawing. If they do not look like the subject, the route will not either: try another picture.":
    "Las líneas amarillas son lo que dibujará la ruta: cada parte por separado, yendo de una a otra sin dibujar. Si no se parecen al sujeto, la ruta tampoco: prueba otra foto.",
  "One subject on a plain background works best: a drawing, a logo, an object on a bare table. The route follows its outside line. Up to 4 separate subjects are joined in one line.":
    "Lo mejor es un solo sujeto sobre un fondo liso: un dibujo, un logo, un objeto en una mesa vacía. La ruta sigue su línea exterior. Hasta 4 sujetos separados se unen en una sola línea.",
  "Tracing the outline…": "Trazando el contorno…",
  "The yellow line is what the route will draw. If it does not look like the subject, the route will not either: try another picture, or edit the outline. Separate subjects are joined by a short line, which the route runs there and back.":
    "La línea amarilla es lo que dibujará la ruta. Si no se parece al sujeto, la ruta tampoco: prueba otra foto o edita el contorno. Los sujetos separados se unen con una línea corta, que la ruta recorre ida y vuelta.",

  // src/route/OutlineBoard.tsx (TASK-210, «Draw»)
  "Add a part": "Añadir una parte",
  "Add a detail": "Añadir un detalle",
  "Choose what to add. Two fingers zoom and move the picture.":
    "Elige qué añadir. Con dos dedos amplías y mueves la foto.",
  "Draw a closed shape. Across the yellow line it becomes part of the outline; anywhere else it is joined to the nearest yellow line.":
    "Dibuja una forma cerrada. Sobre la línea amarilla pasa a ser parte del contorno; en otro sitio se une a la línea amarilla más cercana.",
  "Draw a line anywhere: it is joined to the nearest yellow line, and the route runs along it and back. Close a loop to make an eye.":
    "Dibuja una línea donde quieras: se une a la línea amarilla más cercana, y la ruta la recorre ida y vuelta. Cierra un bucle para hacer un ojo.",
  Fit: "Ajustar",
  "Adding the part…": "Añadiendo la parte…",
  "Adding the detail…": "Añadiendo el detalle…",
  Undo: "Deshacer",

  // src/route/LoadingBar.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Still waiting": "Todavía esperando",
  "Drawing the route": "Dibujando la ruta",
  "Reading the shape": "Leyendo la forma",
  "Loading the map": "Cargando el mapa",

  // src/route/DistanceStepper.tsx (TASK-210, «Draw»)
  "Distance in km": "Distancia en km",
  Shorter: "Más corta",
  Longer: "Más larga",

  // src/route/RouteTiles.tsx, ImagePreview.tsx (TASK-210, «Draw»: what a screen reader hears)
  "Route {label}, {distance}, {likeness} like the shape":
    "Ruta {label}, {distance}, {likeness} parecida a la forma",
  "Similarity {percent}%": "Similitud {percent}%",
  "The outline traced from the picture": "El contorno trazado de la foto",

  // src/route/RoutePanel.tsx (TASK-435: the first route is shown, the others are coming)
  "Looking for other routes…": "Buscando otras rutas…",

  // src/screens/PeopleScreen.tsx
  "Find friends": "Buscar amigos",

  // src/screens/ProfileLayer.tsx
  "Profile, log in again": "Perfil, inicia sesión de nuevo",
  "Profile, {count} follow request": "Perfil, {count} solicitud de seguimiento",
  "Profile, {count} follow requests": "Perfil, {count} solicitudes de seguimiento",
  Profile: "Perfil",

  // src/screens/ProfileScreen.tsx
  "Your account and everything that was yours have been deleted.":
    "Tu cuenta y todo lo que era tuyo se han eliminado.",
  "You are logged out on this phone.": "Has cerrado sesión en este teléfono.",
  Back: "Atrás",

  // src/screens/RunDashboard.tsx
  Speed: "Velocidad",
  "Kilometre {km}: {speed} km/h": "Kilómetro {km}: {speed} km/h",
  Mi: "Mi",
  miles: "millas",
  kilometres: "kilómetros",
  "Your first mile will show here.": "Tu primera milla aparecerá aquí.",
  "Mile {mile}: {pace}": "Milla {mile}: {pace}",
  "Mile {mile}: {speed} mph": "Milla {mile}: {speed} mph",
  "Your first 500 metres will show here.": "Tus primeros 500 metros aparecerán aquí.",
  "Your first 100 metres will show here.": "Tus primeros 100 metros aparecerán aquí.",
  "{metres} metres: {pace}": "{metres} metros: {pace}",

  // src/screens/RunPanel.tsx
  "Speed now": "Vel. ahora",
  "Avg speed": "Vel. media",
  "Last km": "Último km",
  "Last mi": "Última mi",
  "Avg /500 m": "Med. /500 m",
  "Last 500 m": "Últ. 500 m",
  // A swim's (TASK-323 D).
  "Avg /100 m": "Med. /100 m",
  "Last 100 m": "Últ. 100 m",

  // src/screens/FreeRunScreen.tsx, SnowFinishCard.tsx (TASK-375 part C)
  "Your day": "Tu jornada",
  "White: where you skied.": "Blanco: donde esquiaste.",
  "Skied: {distance}": "Esquiado: {distance}",
  // The word under the ring of a day of skiing (TASK-523 part G2).
  Skied: "Esquiado",
  Descents: "Descensos",
  Vertical: "Desnivel",
  "Top speed": "Vel. máx.",
  Lifts: "Remontes",

  // src/social/SkiNamesList.tsx (TASK-375 part D)
  "Lifts and pistes": "Remontes y pistas",
  "{name}, {times} times": "{name}, {times} veces",
  "{name}, once": "{name}, una vez",

  // src/screens/SignInScreen.tsx
  "Sign up": "Registrarse",
  "Log in": "Iniciar sesión",
  EMAIL: "CORREO",
  "name@example.com": "nombre@example.com",
  PASSWORD: "CONTRASEÑA",
  "At least 8 characters": "Al menos 8 caracteres",
  "I am at least 16": "Tengo al menos 16 años",
  "Signing up…": "Registrando…",
  "Logging in…": "Iniciando sesión…",

  // src/settings/LanguageSetting.tsx
  Language: "Idioma",
  "Phone language": "Idioma del teléfono",

  // src/settings/UnitsSetting.tsx
  Kilometres: "Kilómetros",
  Miles: "Millas",
  "Phone units": "Unidades del teléfono",

  // src/settings/BodySetting.tsx, BodyPage.tsx, src/body/bodyFields.ts (TASK-374)
  Body: "Cuerpo",
  "Not set": "Sin definir",
  "Used only to estimate your calories and heart rate zones. It stays on this phone.":
    "Solo se usa para estimar tus calorías y zonas de frecuencia cardíaca. Se queda en este teléfono.",
  Sex: "Sexo",
  Male: "Hombre",
  Female: "Mujer",
  "Prefer not to say": "Prefiero no decirlo",
  Weight: "Peso",
  Height: "Altura",
  "Year of birth": "Año de nacimiento",
  "Calories are an estimate. Weight matters most.":
    "Las calorías son una estimación. Lo que más cuenta es el peso.",
  "Enter a weight between {min} and {max} {unit}.":
    "Escribe un peso entre {min} y {max} {unit}.",
  "Enter a height between {min} and {max}.": "Escribe una altura entre {min} y {max}.",
  "Enter a year between {min} and {max}.": "Escribe un año entre {min} y {max}.",

  // src/settings/HeartZonesPage.tsx, BodyPage.tsx (TASK-374 part B)
  "Heart rate zones": "Zonas de frecuencia cardíaca",
  "Max heart rate": "Frecuencia cardíaca máxima",
  "Estimated from your age": "Estimada a partir de tu edad",
  "Set by you": "Fijada por ti",
  "Resting heart rate": "Frecuencia cardíaca en reposo",
  "Zone 1 Recovery": "Zona 1 Recuperación",
  "Zone 2 Endurance": "Zona 2 Resistencia",
  "Zone 3 Tempo": "Zona 3 Ritmo",
  "Zone 4 Threshold": "Zona 4 Umbral",
  "Zone 5 Max": "Zona 5 Máximo",
  "Back to calculated zones": "Volver a las zonas calculadas",
  "Add your year of birth or your max heart rate to see your zones.":
    "Añade tu año de nacimiento o tu frecuencia máxima para ver tus zonas.",
  "Enter a heart rate between {min} and {max} bpm.":
    "Escribe una frecuencia cardíaca entre {min} y {max} bpm.",

  // src/settings/ToneSetting.tsx
  Tone: "Tono",
  Dark: "Oscuro",
  Light: "Claro",
  Brightness: "Brillo",
  "Brightness {step} of {count}": "Brillo {step} de {count}",
  Darker: "Más oscuro",
  Brighter: "Más claro",
  "Preview of the tone": "Vista previa del tono",
  Apply: "Aplicar",
  "MuW opens again in the new tone.": "MuW se vuelve a abrir con el nuevo tono.",
  "The phone did not keep the tone. Try again.":
    "El teléfono no ha guardado el tono. Inténtalo de nuevo.",
  "Close MuW and open it again to see the new tone.":
    "Cierra MuW y vuelve a abrirla para ver el nuevo tono.",

  // src/settings/sport.ts
  "Ride without a route": "Rodar sin ruta",
  "Paddle without a route": "Remar sin ruta",
  "Walk without a route": "Caminar sin ruta",
  "Hike without a route": "Senderismo sin ruta",
  "Skate without a route": "Patinar sin ruta",
  "Record your day": "Registra tu jornada",
  "Run without a route": "Correr sin ruta",

  // src/share/PostImage.tsx
  "Drag it to move it. Tap it to take it off.":
    "Arrástralo para moverlo. Tócalo para quitarlo.",

  // src/share/SharePost.tsx
  "Drag the emoji to move them. Tap one to take it off.":
    "Arrastra los emojis para moverlos. Toca uno para quitarlo.",
  "Add {emoji}": "Añadir {emoji}",
  "Up to {count} emoji: tap one on the post to take it off.":
    "Hasta {count} emojis: toca uno en la publicación para quitarlo.",
  "Making the picture…": "Creando la imagen…",
  Share: "Compartir",

  // src/share/editor/ (TASK-529: the share page as one editor)
  Background: "Fondo",
  "Not available on this background": "No disponible en este fondo",
  Poster: "Póster",
  Colour: "Color",
  Orange: "Naranja",
  Purple: "Morado",
  Blue: "Azul",
  Black: "Negro",
  Thin: "Fina",
  Thick: "Gruesa",

  // src/share/StravaPostRow.tsx
  "To send this post to Strava, save the run, then share it from «My activities».":
    "Para enviar esta publicación a Strava, guarda la carrera y luego compártela desde «Mis actividades».",
  "Update on Strava": "Actualizar en Strava",
  "The activity on Strava has this post's text now.":
    "La actividad en Strava ya tiene el texto de esta publicación.",
  "Strava did not let MuW change this activity. Change its text on Strava.":
    "Strava no dejó que MuW cambiara esta actividad. Cambia el texto en Strava.",
  "Strava takes no pictures from other apps: keep this one in Photos with «Save Image» and add it there.":
    "Strava no acepta imágenes de otras apps: guarda esta en Fotos con «Guardar imagen» y añádela allí.",

  // src/share/postRun.ts
  Distance: "Distancia",
  Time: "Tiempo",
  Pace: "Ritmo",

  // src/share/sharePicture.ts
  "The picture could not be made. Try again.":
    "No se pudo crear la imagen. Inténtalo de nuevo.",

  // src/social/DrawingCard.tsx
  "Back to the profile": "Volver al perfil",

  // src/social/DrawingComments.tsx
  "Opens the comments of this drawing.": "Abre los comentarios de este dibujo.",
  Comments: "Comentarios",
  "Delete this comment?": "¿Eliminar este comentario?",
  Cancel: "Cancelar",
  "Close the comments": "Cerrar los comentarios",
  Close: "Cerrar",
  "Add a comment…": "Añade un comentario…",
  Comment: "Comentario",
  Post: "Publicar",
  "{count} of {max} characters": "{count} de {max} caracteres",
  "Loading the comments…": "Cargando los comentarios…",
  "No comments yet. Be the first.": "Aún no hay comentarios. Escribe el primero.",
  "Show more comments": "Mostrar más comentarios",
  "{name}, {ago}: {text}": "{name}, {ago}: {text}",
  "Touch and hold to delete.": "Mantén pulsado para eliminar.",
  Reply: "Responder",
  "Replying to {name}": "Respuesta a {name}",
  "View {count} more reply": "Ver {count} respuesta más",
  "View {count} more replies": "Ver {count} respuestas más",

  // src/social/DrawingReactions.tsx
  React: "Reaccionar",
  "Your reaction: {name}": "Tu reacción: {name}",
  "{count} reaction": "{count} reacción",
  "{count} reactions": "{count} reacciones",

  // src/social/DrawingsGrid.tsx
  Drawings: "Dibujos",
  "No public drawings yet. Make a run public in My activities.":
    "Aún no hay dibujos públicos. Haz pública una carrera en Mis actividades.",
  "No drawings yet.": "Aún no hay dibujos.",

  // src/profile/ProfileStats.tsx, src/profile/ProfileGallery.tsx (TASK-324)
  Likes: "Me gusta",
  Photos: "Fotos",
  "No photos yet.": "Aún no hay fotos.",
  "No photos yet. Add some to a public drawing in My activities.":
    "Aún no hay fotos. Añade algunas a un dibujo público en Mis actividades.",

  // src/profile/PersonalBests.tsx (TASK-368)
  "Personal bests": "Mejores marcas",
  "Half marathon": "Media maratón",
  Marathon: "Maratón",

  // src/social/SuperLikeSheet.tsx
  "Super like": "Super like",
  "Write a comment to send your super like":
    "Escribe un comentario para enviar tu super like",
  Send: "Enviar",
  "A super like comes with a comment. Everyone who sees the post can read it.":
    "Un super like va con un comentario. Quien ve la publicación puede leerlo.",

  // src/social/reactionKinds.ts
  "MuW heart, super like": "Corazón de MuW, super like",
  Fire: "Fuego",
  Clap: "Aplauso",
  Strong: "Fuerza",
  Laugh: "Risa",
  Wow: "Wow",

  // src/social/commentText.ts
  "You can't write negative comments in this app. Try another app.":
    "En esta app no puedes escribir comentarios negativos. Usa otra app.",
  "just now": "ahora mismo",
  "{count} min ago": "hace {count} min",
  "{count} h ago": "hace {count} h",
  "{count} d ago": "hace {count} d",
  yesterday: "ayer",
  "Write a comment": "Escribe un comentario",
  "{count} comment": "{count} comentario",
  "{count} comments": "{count} comentarios",

  // src/social/drawingsDoor.ts
  "This drawing is no longer public.": "Este dibujo ya no es público.",

  // src/social/FollowButton.tsx
  "Stop following {name}?": "¿Dejar de seguir a {name}?",
  Unfollow: "Dejar de seguir",
  "Takes your request back.": "Retira tu solicitud.",
  Follow: "Seguir",
  Requested: "Solicitado",
  Following: "Siguiendo",

  // src/social/FollowLists.tsx
  Requests: "Solicitudes",
  Followers: "Seguidores",
  "Nobody is asking to follow you.": "Nadie pide seguirte.",
  "Nobody follows you yet.": "Todavía no te sigue nadie.",
  "You are not following anyone yet. Find friends from Feed.":
    "Todavía no sigues a nadie. Busca amigos desde Feed.",
  Accept: "Aceptar",
  "Accept {name}": "Aceptar a {name}",
  Decline: "Rechazar",
  "Decline {name}": "Rechazar a {name}",
  "Follow back": "Seguir también",
  "Follow {name} back": "Seguir también a {name}",
  Remove: "Quitar",
  "Remove {name}": "Quitar a {name}",
  "Remove {name} from your followers?": "¿Quitar a {name} de tus seguidores?",

  // src/social/PeopleSearch.tsx
  "Log in to find your friends.": "Inicia sesión para encontrar a tus amigos.",
  "This server cannot look for members yet.":
    "Este servidor todavía no puede buscar miembros.",
  Name: "Nombre",
  "Type at least 2 letters of a name.": "Escribe al menos 2 letras de un nombre.",
  "Nobody has a name like that.": "Nadie tiene un nombre así.",

  // src/strava/StravaActivityRow.tsx
  "Sending to Strava…": "Enviando a Strava…",
  "View on Strava": "Ver en Strava",
  "This run is on Strava.": "Esta carrera está en Strava.",
  "Strava is still reading this run.": "Strava aún está leyendo esta carrera.",
  "Check again": "Comprobar de nuevo",
  "Send to Strava": "Enviar a Strava",
  "Strava takes no pictures from other apps: make your poster with «Share», keep it in Photos and add it there.":
    "Strava no acepta imágenes de otras apps: crea tu póster con «Compartir», guárdalo en Fotos y añádelo allí.",

  // src/strava/StravaParts.tsx
  "Opening Strava…": "Abriendo Strava…",
  "Connect with Strava": "Conectar con Strava",
  On: "Sí",
  Off: "No",
  "Name on Strava": "Nombre en Strava",
  "Leave empty for an automatic name": "Déjalo vacío para un nombre automático",

  // src/strava/StravaRunEnd.tsx
  "Connect Strava, and Save sends your runs there too.":
    "Conecta Strava y Guardar enviará también allí tus carreras.",
  "To {athlete}'s Strava, with Save.": "Con Guardar va también al Strava de {athlete}.",

  // src/strava/StravaSetting.tsx
  "Strava, connected": "Strava, conectado",
  "Strava, connected as {athlete}": "Strava, conectado como {athlete}",
  Connected: "Conectado",
  "Connected as {athlete}": "Conectado como {athlete}",
  "Disconnect Strava? Runs already sent stay on Strava.":
    "¿Desconectar Strava? Las carreras ya enviadas se quedan en Strava.",
  Disconnect: "Desconectar",
  "Disconnecting…": "Desconectando…",
  "Disconnect Strava": "Desconectar Strava",
  "Send the runs you save in MuW to your Strava profile.":
    "Envía a tu perfil de Strava las carreras que guardas en MuW.",

  // src/strava/useStrava.ts
  "Could not open Strava. Try again.":
    "No se ha podido abrir Strava. Inténtalo de nuevo.",

  // The run: src/screens/{NavigateScreen,FreeRunScreen,RunDashboard,RunPanel,
  // FinishScreen,Countdown,HoldButton,PocketScreen,MapScreen}.tsx and
  // src/navigation/runStats.ts (TASK-210, la corsa)
  "Finding your position…": "Buscando tu posición…",
  "You have arrived.": "Has llegado.",
  "Off the route": "Fuera de la ruta",
  "Head back to the yellow line.": "Vuelve a la línea amarilla.",
  "Follow the route to the end.": "Sigue la ruta hasta el final.",
  "Then {directions}": "Luego {directions}",
  "Heading {direction}": "Rumbo {direction}",
  north: "norte",
  "north-east": "noreste",
  east: "este",
  "south-east": "sureste",
  south: "sur",
  "south-west": "suroeste",
  west: "oeste",
  "north-west": "noroeste",
  "You are at your start": "Estás en tu salida",
  "Your start: {distance} in a straight line, to the {direction}":
    "Tu salida: {distance} en línea recta, hacia el {direction}",
  "Your start, in a straight line": "Tu salida, en línea recta",
  "Your run": "Tu carrera",
  "Distance: {distance}": "Distancia: {distance}",
  "Distance: {distance} {units}": "Distancia: {distance} {units}",
  "Keep running": "Seguir corriendo",
  "Save & redo": "Guardar y repetir",
  "Redo@@run": "Repetir",
  "Save the run and draw the same shape again":
    "Guarda la carrera y dibuja otra vez la misma forma",
  "Draw the same shape again": "Dibuja otra vez la misma forma",
  "Remember to stretch": "Recuerda estirar",
  Stretch: "Estirar",
  Skip: "Omitir",
  Done: "Listo",
  "Pocket mode": "Modo bolsillo",
  Pocket: "Bolsillo",
  Finish: "Terminar",
  Stop: "Parar",
  "Paused: you stopped moving": "En pausa: te has detenido",
  Paused: "En pausa",
  Resume: "Reanudar",
  Pause: "Pausa",
  Music: "Música",
  "Opens Spotify": "Abre Spotify",
  "Show the numbers": "Mostrar los números",
  "Hide the numbers": "Ocultar los números",
  Compass: "Brújula",
  Map: "Mapa",
  Data: "Datos",
  "Auto-pause": "Pausa automática",
  Voice: "Voz",
  "Kilometre {km}: {pace}": "Kilómetro {km}: {pace}",
  Km: "Km",
  Change: "Cambio",
  "Your first kilometre will show here.": "Tu primer kilómetro aparecerá aquí.",
  "Pace now": "Ritmo ahora",
  "Avg pace": "Ritmo medio",
  "Elev. gain": "Desnivel",
  Calories: "Calorías",
  "{minutes} min": "{minutes} min",
  "{hours} h {minutes} min": "{hours} h {minutes} min",
  "about {minutes} min": "unos {minutes} min",
  "about {hours} h {minutes} min": "unas {hours} h {minutes} min",
  "Starting in {number}": "Empieza en {number}",
  "Get ready": "Prepárate",
  "Hold to end the run": "Mantén pulsado para terminar la carrera",
  "Hold to stop": "Mantén pulsado para parar",
  "The screen goes dark but stays on, so directions go on. Do not lock the phone: if you press the side button, directions stop. To come back, hold the screen for 2 seconds.":
    "La pantalla se oscurece pero sigue encendida, así las indicaciones continúan. No bloquees el teléfono: si pulsas el botón lateral, las indicaciones se detienen. Para volver, mantén pulsada la pantalla 2 segundos.",
  "Go dark": "Oscurecer",
  "Pocket mode. Hold for 2 seconds to leave.":
    "Modo bolsillo. Mantén pulsado 2 segundos para salir.",
  "Keep holding…": "Sigue pulsando…",
  "Hold for 2 seconds to leave pocket mode":
    "Mantén pulsado 2 segundos para salir del modo bolsillo",
  // src/permissions/OpenSettings.tsx, src/location/LocationOff.tsx (TASK-259)
  "Open Settings": "Abrir Ajustes",
  "Location is off": "La ubicación está desactivada",
  "Allow it for MuW in Settings to follow the route.":
    "Permítela a MuW en Ajustes para seguir la ruta.",
  "Allow it for MuW in Settings to record your track.":
    "Permítela a MuW en Ajustes para grabar tu recorrido.",
  // src/activities/RunEnd.tsx, src/social/PublicParts.tsx, PublicRow.tsx,
  // DrawingCard.tsx (TASK-208)
  "This activity could not be kept on the phone. Try again.":
    "Esta actividad no se ha podido guardar en el teléfono. Inténtalo de nuevo.",
  "Save to My activities": "Guardar en Mis actividades",
  Tagged: "Etiquetados",
  "{name}'s profile": "Perfil de {name}",
  "Photo {n}": "Foto {n}",
  "Photos of a run only you can see stay on this phone. Delete the app or change phone and they are gone.":
    "Las fotos de una carrera que solo ves tú se quedan en este teléfono. Si borras la app o cambias de teléfono, se pierden.",
  "Its photos leave MuW and stay only on this phone.":
    "Sus fotos salen de MuW y se quedan solo en este teléfono.",
  "Every member sees it in your profile.": "Todos los miembros la ven en tu perfil.",
  "Your followers see it in your profile.": "Tus seguidores la ven en tu perfil.",
  "Saved on the phone. It is sent when you are back online.":
    "Guardada en el teléfono. Se envía cuando vuelvas a estar en línea.",
  "Saved on the phone. Others see it when you are back online.":
    "Guardada en el teléfono. Los demás la ven cuando vuelvas a estar en línea.",
  Bike: "Bici",
  Paddle: "Remo",
  Walk: "Caminata",
  // src/sports/hiking.ts (TASK-377 part B), approved on 2026-11-05
  Hike: "Senderismo",
  "Trails can be demanding: check the route and the weather before you set off.":
    "Los senderos pueden ser exigentes: revisa la ruta y el tiempo antes de salir.",
  // src/sports/gravel_biking.ts, mountain_biking.ts (TASK-378 part B),
  // approved on 2026-11-05
  Gravel: "Gravel",
  MTB: "MTB",
  "Trails can be technical: check the route before you set off.":
    "Los senderos pueden ser técnicos: revisa la ruta antes de salir.",
  // src/sports/inline_skating.ts (TASK-380 part B), approved on 2026-11-06
  Roller: "Patines",
  "Watch for traffic and steep descents: check the route before you set off.":
    "Cuidado con el tráfico y las bajadas pronunciadas: revisa la ruta antes de salir.",
  // src/sports/wheelchair.ts, settings/sport.ts (TASK-414 part B), approved on
  // 2026-11-08 (the user's choice 6)
  "Wheelchair & stroller": "Silla y carrito",
  "Go without a route": "Salir sin ruta",
  "Map data can miss kerbs, steps and steep slopes: check the route before you set off.":
    "Los datos del mapa pueden no mostrar bordillos, escalones y cuestas pronunciadas: revisa la ruta antes de salir.",
  // src/settings/sport.ts, social/PublicParts.tsx (TASK-375: a day on the snow)
  Ski: "Esquí",
  "Cross-country ski": "Esquí de fondo",
  // src/sports/gym.ts, src/gym/ (TASK-385 B0: a workout at the gym)
  Gym: "Gimnasio",
  // The counts of a workout, one or more (TASK-453)
  "{count} exercise": "{count} ejercicio",
  "{count} exercises": "{count} ejercicios",
  "{count} set": "{count} serie",
  "{count} sets": "{count} series",
  "{count} rest": "{count} descanso",
  "{count} rests": "{count} descansos",
  "avg {time} · {total} resting": "media {time} · {total} descansando",
  // TASK-511: the summary at the end of a workout
  "No sets logged": "Ninguna serie anotada",
  "{load} lifted": "{load} levantados",
  // TASK-620: the gym post in the Feed
  Lifted: "Levantados",
  // src/gym/ (TASK-385 part B), approved on 2026-11-04
  "Start workout": "Empezar entrenamiento",
  "No route in the gym: MuW times your workout.":
    "En el gimnasio no hay ruta: MuW cronometra tu entrenamiento.",
  "+ Exercise": "+ Ejercicio",
  "Search exercises": "Buscar ejercicios",
  "How to do it": "Cómo se hace",
  "Watch out": "Cuidado",
  "Add to workout": "Añadir al entrenamiento",
  "Add “{name}”": "Añadir «{name}»",
  "Set {n}": "Serie {n}",
  Reps: "Repeticiones",
  "Added weight": "Lastre",
  Incline: "Inclinación",
  Level: "Nivel",
  Floors: "Pisos",
  "Log set": "Anotar serie",
  "Same again": "Otra igual",
  // TASK-511: the clock waits for the first exercise; − and + by the boxes
  "Starts with the first exercise": "Empieza con el primer ejercicio",
  "Less {field}": "{field}: menos",
  "More {field}": "{field}: más",
  Rest: "Descanso",
  Custom: "Personalizado",
  "Next: {exercise} · set {n}": "Siguiente: {exercise} · serie {n}",
  "Rest over — next set": "Descanso terminado: siguiente serie",
  // TASK-541 part A: what a screen reader says, never shown
  "{seconds} seconds less rest": "{seconds} segundos menos de descanso",
  "{seconds} seconds more rest": "{seconds} segundos más de descanso",
  "Start time": "Hora de salida",
  // end of TASK-541 part A
  "Show exercises": "Mostrar ejercicios",
  "Still training?": "¿Sigues entrenando?",
  "Yes, keep going": "Sí, sigo",
  "Finish workout": "Terminar entrenamiento",
  // src/gym/figures.ts, NewLevels.tsx (TASK-385 part E), approved on 2026-11-04
  Mouse: "Ratón",
  Rabbit: "Conejo",
  Fox: "Zorro",
  Wolf: "Lobo",
  Bear: "Oso",
  Rhino: "Rinoceronte",
  Gorilla: "Gorila",
  "New level: {figure} · {exercise} {value}":
    "Nuevo nivel: {figure} · {exercise} {value}",
  // src/gym/Leaderboard.tsx (TASK-385 F)
  "Gym leaderboard · {month}": "Clasificación gimnasio · {month}",
  "Pick an exercise from the grid": "Elige un ejercicio de la cuadrícula",
  "Find an exercise or start from a plan": "Busca un ejercicio o empieza con un plan",
  "Log each set: the rest starts by itself":
    "Anota cada serie: el descanso empieza solo",
  "«Save»: calories, milestones and leaderboard":
    "«Guardar»: calorías, niveles y clasificación",
  "Last workout: {when} · {time}": "Último entrenamiento: {when} · {time}",
  "This month: 1 time": "Este mes: 1 vez",
  "This month: {n} times": "Este mes: {n} veces",
  "Gym calendar": "Calendario gimnasio",
  Plans: "Rutinas",
  "New plan": "Nueva rutina",
  "Plan name": "Nombre de la rutina",
  Sets: "Series",
  "{n} exercises": "{n} ejercicios",
  "1 exercise": "1 ejercicio",
  "Start without the plan": "Empezar sin rutina",
  "Plan: {done}/{total} sets": "Rutina: {done}/{total} series",
  "Delete plan": "Eliminar la rutina",
  "Delete “{name}”?": "¿Eliminar «{name}»?",
  Planned: "Previsto",
  "Start “{plan}”": "Empezar «{plan}»",
  "{n} plans": "{n} rutinas",
  "1 plan": "1 rutina",
  "Set {n} of {total}": "Serie {n} de {total}",
  "Then: {exercise}": "Después: {exercise}",
  "{n} times · {time}": "{n} veces · {time}",
  // src/gym/GymPlanWizard.tsx, GymPlans.tsx, SessionEditor.tsx, proposal.ts (the guided plans, 2026-11-10)
  "Week {n} of {total}": "Semana {n} de {total}",
  "More load each week": "Más peso cada semana",
  "{weight}, the last week lighter to recover":
    "{weight}, la última semana más ligera para recuperar",
  "More reps each week": "Más repeticiones cada semana",
  "10, 11, 12, then more weight and back to 10":
    "10, 11, 12, luego más peso y vuelta a 10",
  "Weeks A / B in turn": "Semanas A / B alternas",
  "Other exercises every other week": "Otros ejercicios una semana sí y otra no",
  "Always the same": "Siempre igual",
  "As before: one week that repeats": "Como antes: una semana que se repite",
  "rest {n} min": "descanso {n} min",
  "rest {n} s": "descanso {n} s",
  "By hand": "A mano",
  Lighter: "Más ligera",
  "Base@@week": "Base",
  "RUN@@mark": "CARRERA",
  "+1 rep": "+1 rep.",
  "+{n} reps": "+{n} reps.",
  "Every week": "Cada semana",
  "{goal} · {count} day": "{goal} · {count} día",
  "{goal} · {count} days": "{goal} · {count} días",
  "Looks good": "Así está bien",
  "Save plan": "Guardar el plan",
  Continue: "Continuar",
  "Step {n} of {total}": "Paso {n} de {total}",
  "I'll write the plan myself": "Escribo yo el plan",
  "What do you want to achieve?": "¿Qué quieres conseguir?",
  "Sets, reps and rest come from here. You can change them later.":
    "De aquí salen series, repeticiones y descanso. Podrás cambiarlos después.",
  "to start with": "para empezar",
  "How many days a week?": "¿Cuántos días a la semana?",
  "How the work is split": "Cómo se reparte el trabajo",
  "Your plan": "Tu plan",
  "Here is your plan": "Aquí está tu plan",
  "Add the exercises of each day.": "Añade los ejercicios de cada día.",
  "Ready to use. Touch an exercise to change it.":
    "Listo para usar. Toca un ejercicio para cambiarlo.",
  "Workout name": "Nombre del entrenamiento",
  "About {n} minutes": "Unos {n} minutos",
  "Write the weight at the first workout":
    "El peso lo escribes en el primer entrenamiento",
  "The same week, again and again.": "La misma semana, una y otra vez.",
  "Two weeks in turn, again and again.": "Dos semanas alternas, una y otra vez.",
  "A cycle of {n} weeks, then again with the new weights.":
    "Un ciclo de {n} semanas y luego otra vez con los pesos nuevos.",
  "How do the weeks change?": "¿Cómo cambian las semanas?",
  "Week {n}": "Semana {n}",
  "Wk {n}": "Sem. {n}",
  "Touch a week to change it.": "Toca una semana para cambiarla.",
  Weeks: "Semanas",
  "Written by hand.": "Escrita a mano.",
  "Back to the automatic week": "Volver a la semana automática",
  "Monday {day}": "Lunes {day}",
  "Today, {day}": "Hoy, {day}",
  "{weight} a week · the last one lighter":
    "{weight} por semana · la última más ligera",
  "A rep more each week": "Una repetición más cada semana",
  "All set": "Todo listo",
  "It starts": "Empieza",
  "days a week": "días por semana",
  week: "semana",
  weeks: "semanas",
  exercises: "ejercicios",
  "My plans": "Mis planes",
  "always the same": "siempre igual",
  "New guided plan": "Nuevo plan guiado",
  "From {day}": "Desde el {day}",
  Edit: "Editar",
  "Move up": "Subir",
  "Move down": "Bajar",
  Swap: "Cambiar",
  "Add exercise": "Añadir ejercicio",
  "More muscle": "Más músculo",
  "More strength": "Más fuerza",
  "Tone up and lose weight": "Tonificar y adelgazar",
  "Get back in shape": "Volver a estar en forma",
  "Full body A": "Cuerpo completo A",
  "Full body B": "Cuerpo completo B",
  "Chest, shoulders, triceps": "Pecho, hombros, tríceps",
  "Back, biceps": "Espalda, bíceps",
  "Legs, core": "Piernas, abdomen",
  "Upper body A": "Tren superior A",
  "Upper body B": "Tren superior B",
  "Lower body A": "Tren inferior A",
  "Lower body B": "Tren inferior B",
  "Arms, core": "Brazos, abdomen",
  "Workout {letter}": "Entrenamiento {letter}",
  // src/gym/RunnerStep.tsx, runPace.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-452, approved 2026-11-11)
  "Pace@@run": "Ritmo",
  "Intermediate@@runner": "Intermedio",
  "Expert@@runner": "Experto",
  Yes: "Sí",
  "Your runs say {pace} over {race}: update the paces?":
    "Tus carreras dicen {pace} en {race}: ¿actualizo los ritmos?",
  "From your {pace} over {race} and your long run of {long}.":
    "A partir de tu {pace} en {race} y tu tirada larga de {long}.",
  "How do you run today?": "¿Cómo corres hoy?",
  "Make my paces": "Calcular mis ritmos",
  "Two answers and the plan's paces are yours.":
    "Dos respuestas y los ritmos del plan son los tuyos.",
  "Your paces": "Tus ritmos",
  "at {pace}": "a {pace}",
  "{race} in {time}": "{race} en {time}",
  "At the end of each cycle": "Al final de cada ciclo",
  "Easy: your pace over {race} + {easy}. Long: + {long}. Intervals of 400 m: − {intervals}. The long run starts from yours and grows {step} a week; the easy run is about half of it.":
    "Suave: tu ritmo en {race} + {easy}. Larga: + {long}. Series de 400 m: − {intervals}. La tirada larga parte de la tuya y crece {step} por semana; la suave es más o menos la mitad.",
  "How I work them out": "Cómo los calculo",
  "I don't know: I'll pick my level": "No lo sé: elijo mi nivel",
  "I look at your runs: if you got faster, I propose new paces.":
    "Miro tus carreras: si has mejorado, te propongo ritmos nuevos.",
  "The longest run you do without strain":
    "La carrera más larga que haces sin esfuerzo",
  "Your long run, today": "Tu tirada larga, hoy",
  "Your pace over {race}": "Tu ritmo en {race}",
  "minutes per km": "minutos por km",
  "minutes per mile": "minutos por milla",
  "{n} minutes": "{n} minutos",
  Beginner: "Principiante",
  // src/gym/SportsDoor.tsx, bodyweight.ts, GymPlanWizard.tsx (TASK-461 A2, approved 2026-11-11)
  "What do you want to train?": "¿Qué quieres entrenar?",
  "Choose one or more. Then we guide you in 5 steps.":
    "Elige uno o más. Luego te guiamos en 5 pasos.",
  // src/gym/PlanTable.tsx (TASK-506 part A: the plan as a table; approved by the user on 2026-11-23)
  Table: "Tabla",
  "No exercises yet.": "Todavía no hay ejercicios.",
  "Change week {n}": "Cambia la semana {n}",
  "{unit} · touch a week to change it": "{unit} · toca una semana para cambiarla",
  // src/gym/NextWorkout.tsx, GymPlans.tsx (TASK-506 part C: the next workout in «My plans»; approved by the user on 2026-11-23)
  Tomorrow: "Mañana",
  "+ 1 more": "+ 1 más",
  "+ {n} more": "+ {n} más",
  "This week: {done} of {total} done": "Esta semana: {done} de {total} hechos",
  "With weights and machines": "Con pesas y máquinas",
  Bodyweight: "Peso corporal",
  "At home or in the park, no equipment": "En casa o en el parque, sin material",
  Mountains: "Montaña",
  "Hikes and trips, more climb each week":
    "Rutas y excursiones, más desnivel cada semana",
  "Next · 1 chosen": "Siguiente · 1 elegido",
  "Next · {n} chosen": "Siguiente · {n} elegidos",
  "More each week": "Más cada semana",
  "+1 rep, +5 s held; week {n} lighter":
    "+1 repetición, +5 s en las isométricas; la semana {n} más ligera",
  "Without weights you grow with reps and seconds.":
    "Sin pesas se progresa con repeticiones y segundos.",
  "with the hardest exercises": "con los ejercicios más duros",
  "What do you have?": "¿Qué tienes a mano?",
  "A pull-up bar": "Una barra de dominadas",
  "Bar and dip bars": "Barra y paralelas",
  "With the bar we add pull-ups, with the dip bars the dips.":
    "Con la barra añadimos dominadas, con las paralelas los fondos.",
  "How many days for each sport?": "¿Cuántos días para cada deporte?",
  "Already spread out, with rest in between. Touch a day to change it.":
    "Ya repartidos, con descanso entre medias. Toca un día para cambiarlo.",
  "The whole body, {n} times a week. Touch an exercise to change it.":
    "Todo el cuerpo, {n} veces por semana. Toca un ejercicio para cambiarlo.",
  "No equipment": "Sin material",
  "A cycle of {n} weeks, then it starts again from where you got to.":
    "Un ciclo de {n} semanas, luego sigue desde donde llegaste.",
  "{a} and {b}, for example.": "{a} y {b}, por ejemplo.",
  "Bodyweight · A": "Peso corporal · A",
  "Bodyweight · B": "Peso corporal · B",
  // src/gym/outingDay.ts, PlanTodayCard.tsx, TargetSteps.tsx, GymPlanWizard.tsx (TASK-461 B and C, approved 2026-11-11)
  "Long walk": "Caminata larga",
  "Long hike": "Ruta larga",
  "Long ride": "Salida larga",
  "Long swim": "Nado largo",
  "Long paddle": "Remada larga",
  "Easy walk": "Caminata suave",
  "Easy hike": "Ruta suave",
  "Easy ride": "Salida suave",
  "Easy swim": "Nado suave",
  "Easy paddle": "Remada suave",
  "Bike intervals": "Series en bici",
  "Swim sets": "Series de nado",
  "Paddle intervals": "Series de remo",
  "Brisk walk uphill": "Caminata rápida cuesta arriba",
  "Brisk walk": "Caminata rápida",
  "Climb outing": "Salida en subida",
  "A ride today marks the day done, even a shorter one.":
    "Una salida en bici hoy marca el día como hecho, aunque sea más corta.",
  "A swim today marks the day done, even a shorter one.":
    "Un nado hoy marca el día como hecho, aunque sea más corto.",
  "A paddle today marks the day done, even a shorter one.":
    "Una remada hoy marca el día como hecho, aunque sea más corta.",
  "A hike today marks the day done, even with less climb.":
    "Una ruta hoy marca el día como hecho, aunque tenga menos desnivel.",
  "A hike today marks the day done, even a shorter one.":
    "Una ruta hoy marca el día como hecho, aunque sea más corta.",
  "A walk today marks the day done, even a shorter one.":
    "Una caminata hoy marca el día como hecho, aunque sea más corta.",
  "Toward {target}, week {n} of {total}.": "Hacia los {target}, semana {n} de {total}.",
  "Go to the day · {amount}": "Ir al día · {amount}",
  "Look for at least {m} m of climb": "Busca al menos {m} m de desnivel",
  "Record freely and see how much climb is left.":
    "Graba libre y mira cuánto desnivel falta.",
  "Draw draws the hike with its distance ({distance}); the climb depends on where you start. Or record freely and see how much climb is left.":
    "Draw dibuja la ruta con su distancia ({distance}); el desnivel depende de dónde salgas. O graba libre y mira cuánto falta.",
  "Draw the hike · {distance}": "Dibuja la ruta · {distance}",
  "Record freely · {amount}": "Graba libre · {amount}",
  "Draw draws {max} at most": "Draw dibuja como máximo {max}",
  "Record freely and see how much is left to {amount}, or draw {max} of shape and do the rest freely.":
    "Graba libre y mira cuánto falta para los {amount}, o dibuja {max} de forma y el resto hazlo libre.",
  "Draw {max}": "Dibuja {max}",
  "Record freely": "Graba libre",
  "Today: {day}": "Hoy: {day}",
  "Already written from your runs: {amount} on {day}.":
    "Ya escrito por tus carreras: {amount} el {day}.",
  "Already written from your walks: {amount} on {day}.":
    "Ya escrito por tus caminatas: {amount} el {day}.",
  "Already written from your hikes: {amount} on {day}.":
    "Ya escrito por tus rutas: {amount} el {day}.",
  "Already written from your rides: {amount} on {day}.":
    "Ya escrito por tus salidas en bici: {amount} el {day}.",
  "Already written from your swims: {amount} on {day}.":
    "Ya escrito por tus nados: {amount} el {day}.",
  "Already written from your paddles: {amount} on {day}.":
    "Ya escrito por tus remadas: {amount} el {day}.",
  Less: "Menos",
  "What trip do you want to do?": "¿Qué excursión quieres hacer?",
  "How much climb in one day. The plan takes you there.":
    "Cuánto desnivel en un día. El plan te lleva hasta ahí.",
  "Where do you want to get to?": "¿Hasta dónde quieres llegar?",
  "The distance of the plan's last day.": "La distancia del último día del plan.",
  Swimming: "Natación",
  Paddling: "Piragüismo",
  "Other@@target": "Otra",
  "Of climb uphill. 1000 m is, for example, a hut high above the village.":
    "De desnivel en subida. 1000 m son, por ejemplo, un refugio alto sobre el pueblo.",
  "Just keep fit": "Solo mantenerme en forma",
  "A plan that stays the same, with no target day":
    "Un plan que no cambia, sin un día objetivo",
  "Where do you swim?": "¿Dónde nadas?",
  "How much climb do you do today?": "¿Cuánto desnivel haces hoy?",
  "The most of the last month, in one outing.":
    "La mayor del último mes, en una sola salida.",
  "Where are you today?": "¿Dónde estás hoy?",
  "The longest you did in the last month without stopping.":
    "Lo más largo que hiciste el último mes sin parar.",
  "I'm starting from zero": "Empiezo de cero",
  "Starting from 200 m, on easy trails": "Se empieza con 200 m, por senderos fáciles",
  "Starting with walk-run: 1′ running and 2′ walking":
    "Se empieza alternando: 1′ corriendo y 2′ caminando",
  "Starting from {amount}": "Se empieza con {amount}",
  "By when?": "¿Para cuándo?",
  "When I'm ready": "Cuando esté listo",
  "The plan counts the weeks by itself": "El plan cuenta las semanas solo",
  "The plan counts the weeks by itself: {n} weeks":
    "El plan cuenta las semanas solo: {n} semanas",
  "A date": "Una fecha",
  "A race, an outing: {day}": "Una carrera, una salida: {day}",
  "In {have} weeks you get to {reach}.": "En {have} semanas llegas a {reach}.",
  "For {target} you need {needed} weeks, you have {have}.":
    "Para {target} hacen falta {needed} semanas, tienes {have}.",
  "Get to {reach}": "Llega a {reach}",
  "Move the date": "Mueve la fecha",
  "At most {n} weeks: choose a nearer date.":
    "Como máximo {n} semanas: elige una fecha más cercana.",
  "Toward {target}": "Hacia los {target}",
  "{n} weeks. The climb grows by a tenth, every 4th lighter, the last day is the trip.":
    "{n} semanas. El desnivel crece una décima parte, cada 4.ª más ligera, el último día es la excursión.",
  "{n} weeks. The long one grows by a tenth, every 4th lighter, the last day is the race.":
    "{n} semanas. La tirada larga crece una décima parte, cada 4.ª más ligera, el último día es la carrera.",
  "Weeks: {first} · {second} · {third} … {last}":
    "Semanas: {first} · {second} · {third} … {last}",
  "Toward 5, 10, 21 or 42 km": "Hacia 5, 10, 21 o 42 km",
  "Toward 3.1 · 6.2 · 13.1 · 26.2 mi": "Hacia 3,1 · 6,2 · 13,1 · 26,2 mi",
  "Walking and hiking": "Caminar y senderismo",
  "Toward 10, 15, 20, 30 km": "Hacia 10, 15, 20, 30 km",
  Cycling: "Bici",
  "Road, gravel, MTB · toward 30–150 km": "Carretera, gravel, MTB · hacia 30–150 km",
  "Swimming and paddling": "Natación y piragüismo",
  "Pool or open water": "Piscina o aguas abiertas",
  "Remind me at 8": "Recuérdamelo a las 8",
  "Only on the plan's days": "Solo los días del plan",
  // src/gym/GymIntroSheet.tsx, GymDrawGuide.tsx (TASK-433 B, approved 2026-11-10)
  "Your plan, step by step": "Tu plan, paso a paso",
  "A minute to make it, then it guides you every time.":
    "Un minuto para hacerlo y luego te guía cada vez.",
  "Choose your goal and days": "Elige objetivo y días",
  "More muscle, more strength, tone up or get back in shape, 2 to 5 days.":
    "Más músculo, más fuerza, tonificar o volver a estar en forma, de 2 a 5 días.",
  "The plan is ready": "El plan ya está listo",
  "Exercises, sets and reps proposed: touch an exercise to change it.":
    "Ejercicios, series y repeticiones propuestos: toca un ejercicio para cambiarlo.",
  "The weeks change by themselves": "Las semanas cambian solas",
  "More load, more reps or weeks A / B. Here you find today's workout.":
    "Más peso, más repeticiones o semanas A / B. Aquí encuentras el entrenamiento de hoy.",
  "Create my plan": "Crear mi plan",
  "How plans work": "Cómo funcionan los planes",
  // src/gym/RunDayEditor.tsx, runDay.ts, GymPlanWizard.tsx, GymDrawGuide.tsx (TASK-433 C, approved 2026-11-10)
  "Go to the run · {amount}": "Ir a la carrera · {amount}",
  "Gym today instead": "Hoy gimnasio en su lugar",
  "And running?": "¿Y correr?",
  No: "No",
  "Touch a day to change it: gym, run or rest.":
    "Toca un día para cambiarlo: gimnasio, carrera o descanso.",
  "Your week": "Tu semana",
  "How much": "Cuánto",
  "The same every week.": "Igual cada semana.",
  "Which run": "Qué carrera",
  "With the weeks": "Con las semanas",
  minutes: "minutos",
  "{values}; week {n}: {last} to recover":
    "{values}; semana {n}: {last} para recuperar",
  "Easy run": "Carrera suave",
  Intervals: "Series",
  "Easy, at a pace you can talk at.": "Suave, a un ritmo en el que puedes hablar.",
  "Easy@@run": "Suave",
  "Fast stretches with a slow jog between.":
    "Tramos rápidos con un trote suave entre medias.",
  "Long@@run": "Larga",
  "Longer than the others, slowly.": "Más larga que las otras, despacio.",
  "easy, you can talk": "suave, puedes hablar",
  "fast + recovery": "rápido + recuperación",
  "more km, slowly": "más km, despacio",
  "more miles, slowly": "más millas, despacio",
  Workout: "Entrenamiento",
  "Only sets logged live count.": "Solo cuentan las series anotadas en directo.",
  // src/screens/ChooseScreen.tsx (TASK-375)
  "No shapes on the slopes: MuW records your day.":
    "Sin formas en las pistas: MuW registra tu jornada.",
  Title: "Título",
  "Give it a name": "Ponle un nombre",
  "How did it go?": "¿Cómo ha ido?",
  Activity: "Actividad",
  Everyone: "Todos",
  "Only me": "Solo yo",
  "Who can see it": "Quién puede verla",
  "Tag people": "Etiquetar personas",
  "Remove photo {n}": "Quitar la foto {n}",
  "Add photo": "Añadir foto",
  "This photo could not be kept on the phone. Try again.":
    "Esta foto no se ha podido guardar en el teléfono. Inténtalo de nuevo.",

  // «Explore»: src/explore/* (TASK-210, parte C)
  "ASK FOR A ROUTE": "PIDE UNA RUTA",
  "A shape through real places {place}. Tap one to make it.":
    "Una forma por lugares reales {place}. Toca una para hacerla.",
  Food: "Comida",
  "Famous Places": "Lugares famosos",
  Romantic: "Romántico",
  "Best Views": "Mejores vistas",
  Shopping: "Compras",
  Culture: "Cultura",
  Nightlife: "Vida nocturna",
  "Hidden Gems": "Rincones ocultos",
  Running: "Correr",
  Walking: "Pasear",
  Family: "Familia",
  Photography: "Fotografía",
  "Local Experience": "Vida local",
  "More categories": "Más categorías",
  "More…": "Más…",
  "{count} more": "{count} más",
  "OR IN YOUR WORDS": "O CON TUS PALABRAS",
  "From {where}. Name a city in the words to go elsewhere.":
    "Se sale {where}. Nombra una ciudad en las palabras para ir a otro sitio.",
  "Make my route": "Crear mi ruta",
  "EXAMPLES IN {city}": "EJEMPLOS EN {city}",
  "No recommended routes here yet: shapes of {distance} from the centre, drawn now.":
    "Aquí aún no hay rutas recomendadas: formas de {distance} desde el centro, dibujadas ahora.",
  "Three first, more while you choose.": "Primero tres, más mientras eliges.",
  "Starting within {distance} of {place}":
    "Con salida a menos de {distance} de {place}",
  "your start": "tu salida",
  "Loading routes…": "Cargando rutas…",
  "Choose a start first: the routes are the ones near it.":
    "Elige primero una salida: las rutas son las cercanas.",
  "The routes could not load. Check the connection and try again.":
    "Las rutas no se han cargado. Comprueba la conexión e inténtalo de nuevo.",
  // src/explore/IdeasFromEurope.tsx, themedIdeas.ts, ThemedCard.tsx: our ideas
  "IDEAS FROM EUROPE": "IDEAS DE EUROPA",
  "Make it near me": "Hazlo cerca de mí",
  Rome: "Roma",
  Paris: "París",
  London: "Londres",
  Barcelona: "Barcelona",
  Amsterdam: "Ámsterdam",
  Lisbon: "Lisboa",
  Prague: "Praga",
  Berlin: "Berlín",
  // src/explore/presets.ts: the cities to tap in «Explore» (TASK-508)
  "New York": "Nueva York",
  Tokyo: "Tokio",
  Milan: "Milán",
  Torino: "Turín",
  Dubai: "Dubái",
  Sydney: "Sídney",
  "San Francisco": "San Francisco",
  "Getting directions…": "Obteniendo indicaciones…",
  CITY: "CIUDAD",
  "Type a city or a place": "Escribe una ciudad o un lugar",
  "No city or place matches “{typed}”.":
    "Ninguna ciudad ni lugar coincide con “{typed}”.",
  "The search did not answer. Try again.":
    "La búsqueda no ha respondido. Inténtalo de nuevo.",
  "A city you chose before": "Una ciudad que elegiste antes",
  "The routes near your start": "Las rutas cerca de tu salida",
  "{title} · {city} · looks {percent}% like it":
    "{title} · {city} · se parece al {percent}%",
  "Loading the route…": "Cargando la ruta…",
  "The route could not load. Try again.":
    "La ruta no se ha cargado. Inténtalo de nuevo.",
  "Drawing a {distance} {title}…": "Dibujando {title} de {distance}…",
  "The GPX could not be made. Try again.":
    "No se ha podido crear el GPX. Inténtalo de nuevo.",
  "It passes by none of the {found} {theme} found: the shape did not fit near them.":
    "No pasa por ninguno de los {found} {theme} encontrados: la forma no cabía cerca.",
  "Passes by {passed} of the {found} {theme} found:":
    "Pasa por {passed} de los {found} {theme} encontrados:",
  "Back to Explore": "Volver a Explore",
  "MEANWHILE, FROM THE FEED": "MIENTRAS TANTO, DEL FEED",
  "The first time in a city the map has to download: it can take a minute. The shapes show up above as they are ready.":
    "La primera vez en una ciudad hay que descargar el mapa: puede tardar un minuto. Las formas aparecen arriba a medida que están listas.",
  "The shapes of this city are ready above.":
    "Las formas de esta ciudad están listas arriba.",
  "Maps: {credit}": "Mapas: {credit}",
  "City centre": "Centro de la ciudad",
  "The API did not answer. Check the connection and try again.":
    "El servidor no ha respondido. Comprueba la conexión e inténtalo de nuevo.",
  "The map of this area could not be loaded for directions. Try again later.":
    "El mapa de esta zona no se ha podido cargar para las indicaciones. Inténtalo más tarde.",
  "This route is not on the map the API has: it has no directions.":
    "Esta ruta no está en el mapa del servidor: no tiene indicaciones.",
  "The directions could not be found. Try again.":
    "No se han encontrado las indicaciones. Inténtalo de nuevo.",
  "The API answered without directions. It may be out of date.":
    "El servidor ha respondido sin indicaciones. Puede que no esté actualizado.",
  "near your start": "cerca de ti",
  "near {place}": "cerca de {place}",
  "in {city}": "en {city}",
  "e.g. a romantic heart, famous places, food 8 km":
    "p. ej. un corazón romántico, lugares famosos, comida 8 km",
  "e.g. a romantic heart in {city}, 8 km":
    "p. ej. un corazón romántico en {city}, 8 km",
  // «Sport»: src/settings/{SportSetting,SportButton}.tsx, sport.ts, and the voice
  // of «Data»: src/voice/VoiceSetting.tsx (TASK-210, parte E)
  SPORT: "DEPORTE",
  Soon: "Próximamente",
  "{sport}, coming soon": "{sport}, próximamente",
  "Sport, {sport}": "Deporte, {sport}",
  "Changes the sport": "Cambia el deporte",
  // The families of the sport panel: src/settings/sportFamilies.ts
  "On foot": "A pie",
  "On wheels": "Sobre ruedas",
  "Other@@sport": "Otros",
  Sport: "Deporte",
  Default: "Predeterminada",
  "Voice language and voice: {language}, {voice}": "Idioma y voz: {language}, {voice}",
  "Changes the language and the voice": "Cambia el idioma y la voz",
  Listen: "Escuchar",
  "Says a turn with this voice": "Anuncia un giro con esta voz",
  "Turn on Voice to listen": "Activa «Voz» para escuchar",
  "App language": "Idioma de la app",
  "This phone did not list its voices: its own voice speaks.":
    "Este teléfono no ha mostrado sus voces: habla su propia voz.",
  "This phone has no {language} voice: the voice speaks English.":
    "Este teléfono no tiene voz para {language}: la voz habla inglés.",
  "{language} · Enhanced": "{language} · Mejorada",

  // The titles of the three pages: src/screens/pageTitles.ts (TASK-210, parte G)
  Feed: "Feed",
  Draw: "Dibuja",
  Explore: "Explora",

  // src/feed/FeedPost.tsx (TASK-118: a member's drawing without a place)
  "{user}: {title}. {facts}.": "{user}: {title}. {facts}.",

  // The shapes' names, the map and «Explore»: src/route/shapeWords.ts,
  // src/map/mapPage.ts, src/explore/{ExploreScreen,ThemedCard}.tsx
  // (TASK-210, parte F)
  "{list} or {last}": "{list} o {last}",
  "Start here": "Empieza aquí",
  "NEAR {city}": "CERCA DE {city}",
  here: "aquí",

  // src/explore/RecommendedRow.tsx (TASK-092)
  RECOMMENDED: "RECOMENDADAS",

  // src/social/ReportMenu.tsx, BlockedPeople.tsx (TASK-121: report and block)
  More: "Más",
  "Report or block": "Denunciar o bloquear",
  Report: "Denunciar",
  "Block {user}": "Bloquear a {user}",
  "Why are you reporting this?": "¿Por qué lo denuncias?",
  Spam: "Spam",
  "Offensive or hateful": "Ofensivo o de odio",
  "Harassment or bullying": "Acoso o bullying",
  "Nudity or sexual content": "Desnudos o contenido sexual",
  "Something else": "Otro motivo",
  "Remove my tag": "Quitar mi etiqueta",
  "Your tag was removed.": "Se quitó tu etiqueta.",
  "Thanks for telling us. We will look at it.":
    "Gracias por avisarnos. Lo revisaremos.",
  "Block {user}?": "¿Bloquear a {user}?",
  "You will not see each other's drawings, comments, messages or profile, any follow between you ends, the tags between you are removed and your conversation is deleted. They are not told.":
    "Dejaréis de ver los dibujos, comentarios, mensajes y perfil del otro, termina cualquier seguimiento entre vosotros, se quitan las etiquetas entre vosotros y se borra vuestra conversación. No recibirá ningún aviso.",
  Block: "Bloquear",
  "Sending…": "Enviando…",
  "This is not available any more.": "Ya no está disponible.",
  "Blocked people": "Personas bloqueadas",
  "You have not blocked anyone.": "No has bloqueado a nadie.",
  Unblock: "Desbloquear",
  "Unblock {name}": "Desbloquear a {name}",
  "You blocked {user}. Unblock them from Blocked people in Settings.":
    "Has bloqueado a {user}. Puedes desbloquearlo en Personas bloqueadas, en Ajustes.",

  // src/settings/NotificationsSetting.tsx, notificationFields.ts (TASK-262: push sent)
  "Push notifications tell you at once about follow requests, new followers, reactions, comments and tags. Email notifications sends the same news in one email a day at most. Email when I'm away: one email if you don't open MuW for 2 weeks.":
    "Las notificaciones push te avisan al momento de solicitudes para seguirte, nuevos seguidores, reacciones, comentarios y etiquetas. Las Notificaciones por correo envían las mismas novedades en un correo al día como mucho. Correo cuando no estoy: un correo si no abres MuW durante 2 semanas.",
  "Push notifications are off. Tap to turn them on.":
    "Las notificaciones push están desactivadas. Toca para activarlas.",
  "Notifications are off for MuW on this phone. Allow them in Settings to turn this on.":
    "Las notificaciones de MuW están desactivadas en este teléfono. Permítelas en Ajustes para activarlas.",

  // src/paddle/PaddleExplore.tsx (TASK-269)
  Lakes: "Lagos",
  Sea: "Mar",
  "Suggested near {place}": "Sugeridos cerca de {place}",
  "Suggested near where you usually start": "Sugeridos cerca de donde sueles salir",
  "Suggested near your start": "Sugeridos cerca de tu salida",

  // src/stretch (TASK-285 part B)
  "Quad stretch": "Estiramiento de cuádriceps",
  "Stand tall. Pull one heel toward your glutes, knees together.":
    "De pie, erguido. Lleva un talón hacia el glúteo, rodillas juntas.",
  "Hamstring stretch": "Estiramiento de isquiotibiales",
  "Put one heel forward, toes up. Lean from the hips, back straight.":
    "Un talón adelante, punta arriba. Inclínate desde la cadera, espalda recta.",
  "Calf stretch": "Estiramiento de pantorrilla",
  "Step back, heel down. Lean toward the wall until the calf pulls.":
    "Un paso atrás, talón en el suelo. Inclínate hacia la pared hasta sentir la pantorrilla.",
  "Hip flexor stretch": "Estiramiento de flexores de cadera",
  "Kneel on one knee. Push your hips forward, chest up.":
    "Apoya una rodilla en el suelo. Empuja la cadera adelante, pecho arriba.",
  "Glute stretch": "Estiramiento de glúteo",
  "Cross one ankle over the other knee. Sit back as if into a chair.":
    "Cruza un tobillo sobre la otra rodilla. Siéntate atrás como en una silla.",
  // src/stretch, the routines (TASK-466 part B)
  "Neck stretch": "Estiramiento de cuello",
  "Stand tall. Let your chin drop toward your chest, shoulders low.":
    "De pie, recto. Deja caer la barbilla hacia el pecho, hombros bajos.",
  "Overhead reach": "Estiramiento hacia arriba",
  "Reach both arms up high. Grow tall, chest open.":
    "Sube los dos brazos bien alto. Estírate, pecho abierto.",
  "Shoulder stretch": "Estiramiento de hombro",
  "Bring one arm across your chest. Pull it in with the other hand.":
    "Cruza un brazo delante del pecho. Acércalo con la otra mano.",
  "Chest opener": "Apertura de pecho",
  "Clasp your hands behind your back. Lift them a little, chest out.":
    "Junta las manos detrás de la espalda. Súbelas un poco, pecho fuera.",
  "Triceps stretch": "Estiramiento de tríceps",
  "Raise one elbow, hand down your back. Press the elbow back gently.":
    "Sube un codo, la mano hacia la espalda. Empuja el codo atrás con suavidad.",
  "Upper back stretch": "Estiramiento de espalda alta",
  "Reach your arms forward, hands together. Round your back, head down.":
    "Estira los brazos al frente, manos juntas. Redondea la espalda, cabeza abajo.",
  "Forward fold": "Flexión hacia delante",
  "Fold forward from the hips. Let your arms hang, knees soft.":
    "Dóblate hacia delante desde la cadera. Deja colgar los brazos, rodillas sueltas.",
  "Cat stretch": "Postura del gato",
  "On hands and knees. Round your back up, let your head drop.":
    "A cuatro patas. Arquea la espalda hacia arriba, deja caer la cabeza.",
  "Child's pose": "Postura del niño",
  "Sit back on your heels. Reach your arms forward, forehead down.":
    "Siéntate sobre los talones. Estira los brazos al frente, frente abajo.",
  "Knee hug": "Rodilla al pecho",
  "Stand on one leg. Hug the other knee to your chest.":
    "De pie sobre una pierna. Abraza la otra rodilla contra el pecho.",
  // src/stretch, the new exercises (TASK-520 part B)
  "Thread the needle": "Enhebrar la aguja",
  "On all fours, slide one arm under your body. Rest your shoulder down.":
    "A cuatro patas, desliza un brazo por debajo del cuerpo. Apoya el hombro en el suelo.",
  "Side child's pose": "Postura del niño lateral",
  "From child's pose, walk both hands to one side. Breathe into your ribs.":
    "Desde la postura del niño, lleva las manos hacia un lado. Respira hacia las costillas.",
  "Wrist stretch, palm up": "Estiramiento de muñeca, palma arriba",
  "Arm straight, palm up. Gently pull your fingers back with the other hand.":
    "Brazo estirado, palma hacia arriba. Con la otra mano tira suavemente de los dedos hacia ti.",
  "Wrist stretch, palm down": "Estiramiento de muñeca, palma abajo",
  "Arm straight, palm down. Gently press the back of your hand toward you.":
    "Brazo estirado, palma hacia abajo. Empuja suavemente el dorso de la mano hacia ti.",
  "Biceps stretch": "Estiramiento de bíceps",
  "Palm on a wall behind you, arm straight. Turn your chest away.":
    "Palma en una pared detrás de ti, brazo estirado. Gira el pecho hacia el otro lado.",
  "Doorway chest stretch": "Estiramiento de pecho en la puerta",
  "Forearm on a door frame, elbow at shoulder height. Step through gently.":
    "Antebrazo en el marco de la puerta, codo a la altura del hombro. Da un paso adelante con suavidad.",
  Sphinx: "Esfinge",
  "Lie on your belly, forearms down. Lift your chest gently.":
    "Túmbate boca abajo, antebrazos en el suelo. Levanta el pecho con suavidad.",
  "Seated twist": "Torsión sentado",
  "Sit tall, one knee bent over the other leg. Turn toward the bent knee.":
    "Siéntate erguido, una rodilla doblada sobre la otra pierna. Gira hacia la rodilla doblada.",
  "Lizard lunge": "Zancada del lagarto",
  "From a low lunge, both hands inside your front foot. Sink your hips.":
    "Desde una zancada baja, las dos manos por dentro del pie de delante. Deja bajar las caderas.",
  "Deep squat": "Sentadilla profunda",
  "Feet wide, sink low, heels down. Elbows press your knees open.":
    "Pies separados, baja mucho, talones en el suelo. Los codos empujan las rodillas hacia fuera.",
  "Seated figure four": "Figura de cuatro sentado",
  "Sit on a chair, ankle over the other knee. Lean forward, back long.":
    "Sentado en una silla, un tobillo sobre la otra rodilla. Inclínate hacia delante, espalda larga.",
  "Bent-knee calf stretch": "Gemelo con rodilla doblada",
  "Step back, bend both knees. Keep the back heel down.":
    "Da un paso atrás, dobla las dos rodillas. Mantén el talón de atrás en el suelo.",
  "90/90 hips": "Caderas 90/90",
  "Sit with both knees bent at right angles, one in front, one to the side. Sit tall.":
    "Siéntate con las dos rodillas dobladas en ángulo recto, una delante y otra al lado. Espalda erguida.",
  "Figure four": "Figura de cuatro",
  "On your back, ankle over the other knee. Pull that thigh toward you.":
    "Boca arriba, un tobillo sobre la otra rodilla. Tira de ese muslo hacia ti.",
  Pigeon: "Paloma",
  "Front shin across your mat, back leg long. Fold forward over it.":
    "La espinilla de delante cruzada sobre la esterilla, la pierna de atrás larga. Inclínate hacia delante sobre ella.",
  "Seated forward fold": "Flexión hacia delante sentado",
  "Sit with legs straight. Fold forward from your hips, back long.":
    "Siéntate con las piernas estiradas. Inclínate desde las caderas, espalda larga.",
  "Lying hamstring stretch": "Estiramiento de isquiotibiales tumbado",
  "On your back, raise one straight leg. Hold behind your thigh.":
    "Boca arriba, sube una pierna estirada. Sujétala por detrás del muslo.",
  "Side-lying quad": "Cuádriceps tumbado de lado",
  "Lie on your side. Pull your top heel toward your glutes.":
    "Túmbate de lado. Lleva el talón de arriba hacia el glúteo.",
  "Half split": "Medio spagat",
  "Kneel, front leg straight, toes up. Fold over it with a long back.":
    "De rodillas, pierna de delante estirada, dedos arriba. Inclínate sobre ella con la espalda larga.",
  "Toe stretch": "Estiramiento de dedos del pie",
  "Kneel with your toes tucked under. Sit back gently on your heels.":
    "De rodillas con los dedos de los pies apoyados. Siéntate suavemente sobre los talones.",
  "Shin stretch": "Estiramiento de espinilla",
  "Kneel with the tops of your feet flat. Sit back on your heels.":
    "De rodillas con los empeines apoyados. Siéntate sobre los talones.",
  "Downward dog": "Perro boca abajo",
  "Hands and feet down, hips high. Press your heels toward the floor.":
    "Manos y pies en el suelo, caderas arriba. Empuja los talones hacia el suelo.",
  "Legs up the wall": "Piernas en la pared",
  "Lie down with your legs resting up a wall. Arms relaxed.":
    "Túmbate con las piernas apoyadas en alto en una pared. Brazos relajados.",
  "Resting breath": "Respiración en reposo",
  "Lie on your back, eyes closed. Breathe slowly into your belly.":
    "Túmbate boca arriba, ojos cerrados. Respira despacio hacia la barriga.",
  "Chin tuck": "Mentón atrás",
  "Draw your chin straight back, then release. Eyes forward.":
    "Lleva el mentón recto hacia atrás y suelta. Mirada al frente.",
  "Arm circles": "Círculos de brazos",
  "Swing your arms in big, slow circles. Change direction halfway.":
    "Haz círculos grandes y lentos con los brazos. Cambia de sentido a la mitad.",
  "Shoulder rolls": "Rotación de hombros",
  "Roll your shoulders up, back and down. Slow and wide.":
    "Lleva los hombros arriba, atrás y abajo. Lento y amplio.",
  "Wrist circles": "Círculos de muñecas",
  "Make slow circles with both wrists. Change direction halfway.":
    "Haz círculos lentos con las dos muñecas. Cambia de sentido a la mitad.",
  "Cat–cow": "Gato-vaca",
  "On all fours, round your back, then let it dip. Move with your breath.":
    "A cuatro patas, redondea la espalda y luego déjala bajar. Muévete con la respiración.",
  "Pelvic tilt": "Basculación de pelvis",
  "Lie on your back, knees bent. Press your lower back down, then release.":
    "Túmbate boca arriba, rodillas dobladas. Presiona la zona lumbar contra el suelo y suelta.",
  Bridge: "Puente",
  "On your back, knees bent. Lift your hips, then lower slowly.":
    "Boca arriba, rodillas dobladas. Sube las caderas y baja despacio.",
  "Leg swings": "Balanceos de pierna",
  "Hold on to something. Swing one leg forward and back, relaxed.":
    "Agárrate a algo. Balancea una pierna adelante y atrás, relajada.",
  "Lunge with reach": "Zancada con brazos arriba",
  "Step into a lunge and reach both arms up. Step back and switch.":
    "Da un paso en zancada y sube los dos brazos. Vuelve y cambia.",
  "Calf raises": "Elevaciones de talones",
  "Rise onto your toes, then lower slowly. Hold on if you need to.":
    "Sube a las puntas de los pies y baja despacio. Agárrate si lo necesitas.",
  "Ankle circles": "Círculos de tobillo",
  "Lift one foot and draw slow circles with your ankle.":
    "Levanta un pie y dibuja círculos lentos con el tobillo.",
  Inchworm: "Gusano",
  "Fold down, walk your hands out to a plank, then walk them back.":
    "Inclínate, camina con las manos hasta la plancha y vuelve.",
  "Neck side tilt": "Inclinación lateral del cuello",
  "Tilt one ear toward your shoulder. Keep both shoulders low.":
    "Inclina una oreja hacia el hombro. Mantén los dos hombros bajos.",
  "Neck turn": "Giro de cuello",
  "Turn your head to look over one shoulder. Chin level.":
    "Gira la cabeza para mirar por encima de un hombro. Barbilla recta.",
  "Goalpost arms": "Brazos en cactus",
  "Elbows at shoulder height, hands up. Draw your elbows back, chest open.":
    "Codos a la altura de los hombros, manos arriba. Lleva los codos hacia atrás, pecho abierto.",
  "Standing side bend": "Flexión lateral de pie",
  "Reach one arm overhead and lean to the other side. Hips still.":
    "Lleva un brazo por encima de la cabeza e inclínate hacia el otro lado. Caderas quietas.",
  "Lying twist": "Torsión tumbado",
  "Lying down, drop both knees to one side. Shoulders stay on the floor.":
    "Tumbado, deja caer las dos rodillas hacia un lado. Los hombros siguen en el suelo.",
  "Sit with the soles of your feet together. Let your knees fall open.":
    "Siéntate con las plantas de los pies juntas. Deja que las rodillas se abran.",
  Frog: "Rana",
  "On all fours, knees wide. Push your hips gently back.":
    "A cuatro patas, rodillas separadas. Empuja las caderas suavemente hacia atrás.",
  "Side lunge": "Zancada lateral",
  "Feet wide, shift your weight into one bent knee. Other leg straight.":
    "Pies separados, lleva el peso a una rodilla doblada. La otra pierna estirada.",
  "Wide-leg forward fold": "Flexión con piernas abiertas",
  "Feet wide, fold forward from the hips. Hands to the floor.":
    "Pies separados, inclínate hacia delante desde las caderas. Manos al suelo.",
  "Arm openers": "Aperturas de brazos",
  "Hug yourself, then open your arms wide. Squeeze your shoulder blades.":
    "Abrázate y luego abre bien los brazos. Junta los omóplatos.",
  "Open book": "Libro abierto",
  "Lie on your side, knees bent. Open your top arm wide and follow it with your eyes.":
    "Túmbate de lado, rodillas dobladas. Abre bien el brazo de arriba y síguelo con la mirada.",
  "Trunk turns": "Giros de tronco",
  "Feet wide, turn your upper body side to side. Let your arms swing.":
    "Pies separados, gira el torso de un lado a otro. Deja que los brazos se balanceen.",
  "Knee sways": "Balanceo de rodillas",
  "Lying, knees bent and feet wide. Let your knees sway side to side.":
    "Tumbado, rodillas dobladas y pies separados. Deja que las rodillas se balanceen de un lado a otro.",
  "Hip circles": "Círculos de cadera",
  "Hands on hips, draw big slow circles. Change direction halfway.":
    "Manos en las caderas, dibuja círculos grandes y lentos. Cambia de sentido a la mitad.",
  // end of TASK-520 part B
  // src/yoga/exercisesYoga.ts (TASK-531 part A: the yoga poses, approved by the user
  // on 2026-12-02; Mountain, Chair, Dolphin, Boat and Fish are already above)
  "Warrior I": "Guerrero I",
  "Warrior II": "Guerrero II",
  "Warrior III": "Guerrero III",
  "Reverse warrior": "Guerrero invertido",
  Triangle: "Triángulo",
  "Extended side angle": "Ángulo lateral extendido",
  Pyramid: "Pirámide",
  "Low lunge": "Zancada baja",
  "High lunge": "Zancada alta",
  Goddess: "Diosa",
  Tree: "Árbol",
  Eagle: "Águila",
  "Half moon": "Media luna",
  Dancer: "Bailarín",
  Plank: "Plancha",
  "Low plank": "Plancha baja",
  "Side plank": "Plancha lateral",
  Cobra: "Cobra",
  "Upward dog": "Perro boca arriba",
  Locust: "Langosta",
  Bow: "Arco",
  Camel: "Camello",
  "Puppy pose": "Postura del cachorro",
  "Easy seat": "Postura fácil",
  Staff: "Bastón",
  "Head to knee": "Cabeza a la rodilla",
  "Cow face": "Cara de vaca",
  Hero: "Héroe",
  "Reverse table": "Mesa invertida",
  "Happy baby": "Bebé feliz",
  "Reclined butterfly": "Mariposa tumbada",
  Crow: "Cuervo",
  "Stand tall, feet together, arms by your sides. Grow up through the top of your head.":
    "De pie, erguido, pies juntos, brazos a los lados. Crece hacia arriba desde la coronilla.",
  "Bend your knees as if sitting back on a chair. Reach your arms up.":
    "Dobla las rodillas como si te sentaras en una silla. Sube los brazos.",
  "Step one foot back and bend your front knee. Hips face forward, arms up.":
    "Lleva un pie atrás y dobla la rodilla de delante. Caderas al frente, brazos arriba.",
  "Feet wide, bend your front knee. Arms out level, look over your front hand.":
    "Pies separados, dobla la rodilla de delante. Brazos abiertos en línea, mira por encima de la mano de delante.",
  "Stand on one leg and tip forward. Back leg and body in one line.":
    "De pie sobre una pierna, inclínate hacia delante. Pierna de atrás y cuerpo en una línea.",
  "From warrior II, slide your back hand down the back leg. Reach your front arm up and back.":
    "Desde el guerrero II, desliza la mano de atrás por la pierna de atrás. Lleva el brazo de delante arriba y hacia atrás.",
  "Feet wide, both legs straight. Reach down to your front shin, other arm up.":
    "Pies separados, las dos piernas estiradas. Baja la mano hacia la espinilla de delante, el otro brazo arriba.",
  "From warrior II, forearm on your front thigh. Reach your top arm over your ear.":
    "Desde el guerrero II, antebrazo sobre el muslo de delante. Estira el brazo de arriba por encima de la oreja.",
  "Take a short step back, both legs straight. Fold over your front leg with a long back.":
    "Da un paso corto atrás, las dos piernas estiradas. Inclínate sobre la pierna de delante con la espalda larga.",
  "Front knee over the ankle, back knee on the floor. Lift your chest, arms up.":
    "Rodilla de delante sobre el tobillo, rodilla de atrás en el suelo. Levanta el pecho, brazos arriba.",
  "Front knee bent, back leg straight, heel up. Reach your arms up.":
    "Rodilla de delante doblada, pierna de atrás estirada, talón arriba. Sube los brazos.",
  "Feet wide, toes out. Bend your knees over your toes, elbows bent, palms forward.":
    "Pies separados, puntas hacia fuera. Dobla las rodillas sobre las puntas, codos doblados, palmas al frente.",
  "Stand on one leg, other foot on your calf or inner thigh, never on the knee. Hands together.":
    "De pie sobre una pierna, el otro pie en la pantorrilla o en la cara interna del muslo, nunca en la rodilla. Manos juntas.",
  "Cross one thigh over the other and sink. Cross your arms, elbows up.":
    "Cruza un muslo sobre el otro y baja. Cruza los brazos, codos arriba.",
  "Front hand on the floor, lift your back leg level. Open your chest to the side.":
    "Mano de delante en el suelo, sube la pierna de atrás hasta la horizontal. Abre el pecho hacia el lado.",
  "Stand on one leg and hold the other foot behind you. Kick into your hand and tip forward.":
    "De pie sobre una pierna, sujeta el otro pie por detrás. Empuja el pie contra la mano e inclínate hacia delante.",
  "Hands under your shoulders, body in one line from head to heels. Keep your belly firm.":
    "Manos bajo los hombros, cuerpo en una línea de la cabeza a los talones. Mantén el abdomen firme.",
  "From plank, lower halfway down. Elbows close to your ribs.":
    "Desde la plancha, baja hasta la mitad. Codos cerca de las costillas.",
  "From plank, turn onto one hand and the side of one foot. Top arm up.":
    "Desde la plancha, gira sobre una mano y el lado de un pie. Brazo de arriba hacia el techo.",
  "Lie on your belly, hands under your shoulders. Lift your chest, elbows soft.":
    "Túmbate boca abajo, manos bajo los hombros. Levanta el pecho, codos relajados.",
  "From your belly, press up with straight arms. Thighs off the floor, chest forward.":
    "Desde boca abajo, empuja con los brazos estirados. Muslos despegados del suelo, pecho hacia delante.",
  "Lie on your belly, arms by your sides. Lift your chest, arms and legs.":
    "Túmbate boca abajo, brazos a los lados. Levanta el pecho, los brazos y las piernas.",
  "Lie on your belly and hold both ankles. Kick into your hands to lift chest and thighs.":
    "Túmbate boca abajo y sujeta los dos tobillos. Empuja los pies contra las manos para levantar el pecho y los muslos.",
  "Kneel tall, hands on your lower back. Lift your chest and lean back gently.":
    "De rodillas, erguido, manos en la zona lumbar. Levanta el pecho e inclínate hacia atrás con suavidad.",
  "Forearms on the floor, hips up and back. Let your head hang between your arms.":
    "Antebrazos en el suelo, caderas arriba y atrás. Deja colgar la cabeza entre los brazos.",
  "On all fours, walk your hands forward. Hips over your knees, chest toward the floor.":
    "A cuatro patas, camina con las manos hacia delante. Caderas sobre las rodillas, pecho hacia el suelo.",
  "Sit cross-legged, hands on your knees. Sit tall, shoulders soft.":
    "Siéntate con las piernas cruzadas, manos sobre las rodillas. Espalda erguida, hombros relajados.",
  "Sit with your legs straight ahead, hands by your hips. Sit tall, toes up.":
    "Siéntate con las piernas estiradas al frente, manos junto a las caderas. Espalda erguida, dedos arriba.",
  "Sit, lean back and lift your legs. Arms forward, chest open.":
    "Siéntate, inclínate hacia atrás y sube las piernas. Brazos al frente, pecho abierto.",
  "One leg straight, other foot against your inner thigh. Fold over the straight leg.":
    "Una pierna estirada, el otro pie contra la cara interna del muslo. Inclínate sobre la pierna estirada.",
  "Stack one knee over the other. One arm up, one down, hands meet behind your back.":
    "Coloca una rodilla sobre la otra. Un brazo arriba, otro abajo, las manos se encuentran detrás de la espalda.",
  "Kneel and sit back between your heels. Sit tall, hands on your thighs.":
    "De rodillas, siéntate entre los talones. Espalda erguida, manos sobre los muslos.",
  "Sit, hands behind you, feet flat. Lift your hips level with your knees.":
    "Siéntate, manos detrás de ti, pies apoyados. Sube las caderas a la altura de las rodillas.",
  "On your back, hold the outsides of your feet. Knees wide, toward your armpits.":
    "Boca arriba, sujeta el borde externo de los pies. Rodillas separadas, hacia las axilas.",
  "On your back, soles together, knees fall open. Arms rest by your sides.":
    "Boca arriba, plantas de los pies juntas, las rodillas se abren. Brazos en reposo a los lados.",
  "On your back, forearms on the floor. Lift your chest; your weight stays on your forearms, not on your head.":
    "Boca arriba, antebrazos en el suelo. Levanta el pecho; el peso se queda en los antebrazos, no en la cabeza.",
  "Squat, hands on the floor, knees on your upper arms. Tip forward until your feet lift.":
    "En cuclillas, manos en el suelo, rodillas sobre la parte alta de los brazos. Inclínate hacia delante hasta que los pies se despeguen.",
  // end of TASK-531 part A
  // TASK-584 part A1
  "Half forward fold": "Media flexión hacia delante",
  "Humble warrior": "Guerrero humilde",
  "Revolved chair": "Silla en torsión",
  "Revolved triangle": "Triángulo en torsión",
  "Revolved high lunge": "Zancada alta en torsión",
  "Revolved side angle": "Ángulo lateral en torsión",
  "Standing split": "Split de pie",
  "Hand to big toe": "Mano al dedo gordo",
  "Revolved half moon": "Media luna en torsión",
  Gate: "Puerta",
  Tiger: "Tigre",
  Thunderbolt: "Diamante",
  "Half camel": "Medio camello",
  "Revolved low lunge": "Zancada baja en torsión",
  "Three-legged dog": "Perro de tres patas",
  "From a forward fold, lift your chest halfway, back flat, hands on your shins.":
    "Desde la flexión hacia delante, sube el pecho a medias, espalda plana, manos en las espinillas.",
  "Step your feet wide and reach your arms out to the sides, like a star.":
    "Separa mucho los pies y estira los brazos a los lados, como una estrella.",
  "From Warrior I, clasp your hands behind you and bow your chest inside the front knee.":
    "Desde el Guerrero I, entrelaza las manos detrás y baja el pecho por dentro de la rodilla delantera.",
  "Sit low in Chair, palms together, and twist to hook one elbow outside the opposite knee.":
    "Baja en la Silla, manos juntas, y gira hasta enganchar un codo por fuera de la rodilla contraria.",
  "Feet apart, hips facing forward. Bring the opposite hand to the front foot and reach the other arm up.":
    "Pies separados, cadera al frente. Lleva la mano contraria al pie delantero y estira el otro brazo hacia arriba.",
  "In a high lunge, palms together, twist toward the front leg, elbow outside the knee.":
    "En zancada alta, manos juntas, gira hacia la pierna delantera, codo por fuera de la rodilla.",
  "In a deep lunge, twist and bring the opposite hand down outside the front foot. Other arm up.":
    "En zancada profunda, gira y apoya la mano contraria por fuera del pie delantero. El otro brazo arriba.",
  "Fold forward on one leg, hands on the floor or shins, and lift the other leg high behind you.":
    "Inclínate adelante sobre una pierna, manos en el suelo o en las espinillas, y sube alto la otra pierna atrás.",
  "Stand on one leg, hold the other big toe and straighten that leg in front. A strap helps.":
    "De pie sobre una pierna, toma el dedo gordo del otro pie y estira la pierna delante. Una correa ayuda.",
  "Balance on one leg, the other lifted behind. Twist, opposite hand to the floor, other arm up.":
    "En equilibrio sobre una pierna, la otra elevada atrás. Gira, mano contraria al suelo, el otro brazo arriba.",
  "Kneel, stretch one leg out to the side and lean over it, the other arm reaching overhead.":
    "De rodillas, estira una pierna al lado e inclínate sobre ella, el otro brazo estirado por encima de la cabeza.",
  "On hands and knees, reach one arm forward and the opposite leg back, long and level.":
    "A cuatro patas, estira un brazo adelante y la pierna contraria atrás, largos y en línea.",
  "Kneel and sit back on your heels, back tall, hands on your thighs. A cushion helps the knees.":
    "De rodillas, siéntate sobre los talones, espalda recta, manos en los muslos. Un cojín ayuda a las rodillas.",
  "Kneel, reach one hand back to the heel and the other arm up. Lift the chest.":
    "De rodillas, lleva una mano atrás al talón y el otro brazo arriba. Eleva el pecho.",
  "Back knee down, twist toward the front leg, hand on the knee or the floor, other arm up.":
    "Rodilla trasera en el suelo, gira hacia la pierna delantera, mano en la rodilla o el suelo, el otro brazo arriba.",
  "From Child's pose, hold your heels and roll forward onto the top of your head, hips up.":
    "Desde la postura del niño, sujeta los talones y rueda adelante sobre la coronilla, cadera arriba.",
  "From Downward dog, lift one leg high behind you, hips level.":
    "Desde el Perro boca abajo, sube una pierna alta atrás, cadera nivelada.",
  // end of TASK-584 part A1
  // TASK-584 part A2
  "Half side plank": "Media plancha lateral",
  "Eight points": "Ocho puntos",
  "Forearm plank": "Plancha sobre antebrazos",
  "Forearm side plank": "Plancha lateral sobre antebrazo",
  "Upward plank": "Plancha invertida",
  "Half boat": "Medio barco",
  "Side crow": "Cuervo lateral",
  "Wild thing": "Cosa salvaje",
  "Baby cobra": "Cobra baja",
  Crocodile: "Cocodrilo",
  "Supported bridge": "Puente con apoyo",
  "Supported fish": "Pez con apoyo",
  Wheel: "Rueda",
  "On one hand and the knee below it, the other leg long to the side. Lift your hips, top arm up.":
    "Sobre una mano y la rodilla de debajo, la otra pierna larga al lado. Sube la cadera, el brazo de arriba hacia arriba.",
  "From plank, lower knees, chest and chin to the floor. Hips stay up, elbows close to your ribs.":
    "Desde la plancha, baja al suelo rodillas, pecho y barbilla. La cadera se queda arriba, codos junto a las costillas.",
  "On your forearms and toes, body in one line from head to heels. Elbows under your shoulders.":
    "Sobre antebrazos y puntas de los pies, el cuerpo en línea de la cabeza a los talones. Codos bajo los hombros.",
  "On one forearm, elbow under the shoulder, feet stacked. Lift your hips into one long line.":
    "Sobre un antebrazo, codo bajo el hombro, pies uno sobre otro. Sube la cadera en una línea larga.",
  "Sit with legs long, hands behind you. Press up and lift your hips until your body is one straight line.":
    "Siéntate con las piernas estiradas, manos detrás. Empuja y sube la cadera hasta que el cuerpo forme una línea recta.",
  "Sit, lean back a little and lift your feet, knees bent, shins level. Arms reach forward.":
    "Siéntate, inclínate un poco atrás y sube los pies, rodillas dobladas, espinillas horizontales. Brazos al frente.",
  "Squat and twist, hands on the floor beside you, knees on one upper arm. Tip forward, feet up.":
    "Ponte en cuclillas y gira, manos en el suelo a un lado, rodillas sobre un brazo. Inclínate adelante, pies arriba.",
  "From a side plank, step the top foot behind you and lift your hips high, top arm over your head.":
    "Desde la plancha lateral, lleva el pie de arriba atrás y sube la cadera, el brazo de arriba por encima de la cabeza.",
  "Lie on your belly, hands by your chest. Lift your chest a little with your back, hands light.":
    "Boca abajo, manos junto al pecho. Sube un poco el pecho con la espalda, manos ligeras.",
  "Lie on your belly, forehead on your stacked hands, legs relaxed. Breathe into your belly.":
    "Boca abajo, la frente sobre las manos una encima de otra, piernas relajadas. Respira hacia el vientre.",
  "On your back, knees bent. Lift your hips and rest them on a block or cushion, arms by your sides.":
    "Boca arriba, rodillas dobladas. Sube la cadera y apóyala en un bloque o un cojín, brazos a los lados.",
  "Lie back over a rolled blanket under your shoulder blades, head down. Arms open, palms up.":
    "Túmbate boca arriba con una manta enrollada bajo los omóplatos, cabeza abajo. Brazos abiertos, palmas arriba.",
  "On your back, hands by your ears, feet flat. Press up into an arch, arms and legs straight.":
    "Boca arriba, manos junto a las orejas, pies apoyados. Empuja hacia un arco, brazos y piernas estirados.",
  // end of TASK-584 part A2
  // TASK-584 part A3
  "Seated side bend": "Flexión lateral sentado",
  "Seated cat-cow": "Gato-vaca sentado",
  Lion: "León",
  "Seated wide-angle fold": "Flexión sentado con piernas abiertas",
  "Revolved head to knee": "Cabeza a la rodilla en torsión",
  "Fire log": "Tronco de fuego",
  "Half lotus": "Medio loto",
  "Garland twist": "Torsión en sentadilla",
  "Reclined hero": "Héroe tumbado",
  "Supported shoulderstand": "Vela",
  Plow: "Arado",
  "Headstand prep": "Preparación para la parada de cabeza",
  "Ocean breath": "Respiración oceánica",
  "Alternate nostril breath": "Respiración alterna",
  "Bee breath": "Respiración de la abeja",
  "Box breath": "Respiración cuadrada",
  "Cooling breath": "Respiración refrescante",
  "Reclined eagle twist": "Torsión del águila tumbado",
  "Body scan": "Escaneo corporal",
  "Sit cross-legged, one hand on the floor beside you. Reach the other arm up and over.":
    "Sentado con las piernas cruzadas, una mano en el suelo a tu lado. Lleva el otro brazo arriba y por encima.",
  "Sit cross-legged, hands on your knees. Breathing in, lift your chest; breathing out, round your back.":
    "Sentado con las piernas cruzadas, manos en las rodillas. Al inspirar sube el pecho; al espirar redondea la espalda.",
  "Sit on your heels, hands on your knees. Breathe out hard through an open mouth, tongue out.":
    "Sentado sobre los talones, manos en las rodillas. Espira fuerte por la boca abierta, con la lengua fuera.",
  "Sit with your legs wide apart, toes up. Walk your hands forward and fold, back long.":
    "Sentado con las piernas muy abiertas, puntas arriba. Avanza las manos y inclínate, espalda larga.",
  "Sit with one leg out to the side, the other foot in. Lean over the long leg, top arm overhead.":
    "Sentado con una pierna estirada al lado y el otro pie dentro. Inclínate sobre ella, el brazo sobre la cabeza.",
  "Sit with your shins stacked, one ankle on the other knee. Sit tall or fold forward a little.":
    "Sentado con las espinillas una sobre otra, un tobillo sobre la otra rodilla. Espalda alta o inclínate un poco.",
  "Sit cross-legged and lift one foot onto the opposite thigh. Sit tall, hands on your knees.":
    "Sentado con las piernas cruzadas, sube un pie al muslo contrario. Espalda alta, manos en las rodillas.",
  "In a deep squat, palms together, twist and hook one elbow outside the opposite knee.":
    "En sentadilla profunda, palmas juntas, gira y apoya un codo por fuera de la rodilla contraria.",
  "Sit between your heels, then lean back onto your hands, elbows or the floor. Knees stay down.":
    "Sentado entre los talones, baja hacia atrás sobre las manos, los codos o el suelo. Las rodillas abajo.",
  "Legs up, hands on your back, weight on your shoulders. Not with neck pain, high blood pressure or pregnancy.":
    "Piernas arriba, manos en la espalda, el peso en los hombros. No con dolor de cuello, tensión alta o embarazo.",
  "From shoulderstand, lower your feet behind your head. Not with neck pain, high blood pressure or pregnancy.":
    "Desde la vela, baja los pies detrás de la cabeza. No con dolor de cuello, tensión alta o embarazo.",
  "Head in your laced hands, hips high, walk your feet in. Not with neck pain, high blood pressure or pregnancy.":
    "Cabeza entre las manos entrelazadas, cadera alta, acerca los pies. No con dolor de cuello, tensión alta o embarazo.",
  "Sit tall. Breathe in and out through your nose, throat a little narrow, with a soft ocean sound.":
    "Sentado recto. Inspira y espira por la nariz, la garganta algo cerrada, con un suave sonido de mar.",
  "Sit tall. Close one nostril, breathe in, switch and breathe out. Then in on that side and switch.":
    "Sentado recto. Tapa una fosa nasal e inspira, cambia y espira. Luego inspira por ese lado y cambia.",
  "Sit tall, eyes closed. Breathe in through your nose, then hum softly as you breathe out.":
    "Sentado recto, ojos cerrados. Inspira por la nariz y espira con un zumbido suave.",
  "Sit tall. Breathe in for four, hold for four, breathe out for four, hold for four.":
    "Sentado recto. Inspira contando cuatro, retén cuatro, espira contando cuatro, retén cuatro.",
  "Sit tall. Breathe in through a rolled tongue or through your teeth, and out through your nose.":
    "Sentado recto. Inspira por la lengua enrollada o entre los dientes, y espira por la nariz.",
  "On your back, cross one thigh over the other and drop both knees to the side. Arms open.":
    "Boca arriba, cruza un muslo sobre el otro y deja caer las rodillas a un lado. Brazos abiertos.",
  "Lie on your back, eyes closed. Move your attention slowly from your toes up to your head.":
    "Tumbado boca arriba, ojos cerrados. Lleva la atención despacio de los dedos de los pies a la cabeza.",
  // end of TASK-584 part A3
  // TASK-584 part B
  "Core strength": "Core fuerte",
  "Better balance": "Más equilibrio",
  "Open heart": "Corazón abierto",
  Breathe: "Respira",
  Twists: "Torsiones",
  "Arms and upside down": "Brazos e invertidas",
  "Yoga for cyclists": "Yoga para ciclistas",
  "30-day journey": "Recorrido de 30 días",
  "From planks on your knees to Boat and Side plank, two weeks for a stronger middle.":
    "De la plancha de rodillas al Barco y la Plancha lateral, dos semanas para un core más fuerte.",
  "From Tree to Standing split, Hand to big toe and Half moon, ten days on one leg.":
    "Del Árbol al Split de pie, la Mano al dedo gordo y la Media luna: diez días sobre una pierna.",
  "From Baby cobra to Camel and Wheel, one step at a time.":
    "De la Cobra pequeña al Camello y la Rueda, paso a paso.",
  "Five minutes sitting tall, a new way of breathing each day.":
    "Cinco minutos sentado recto, cada día una forma nueva de respirar.",
  "Standing, seated and lying twists for a spine that turns with ease.":
    "Torsiones de pie, sentado y tumbado para una espalda que gira con facilidad.",
  "Arms first, then Crow and the first upside-down poses. Not with neck pain, high blood pressure or pregnancy.":
    "Primero los brazos, luego el Cuervo y las primeras invertidas. No con dolor de cuello, tensión alta o embarazo.",
  "Hips, thighs, back and neck after the bike, a week of gentle poses.":
    "Caderas, muslos, espalda y cuello después de la bici: una semana de posturas suaves.",
  "A month through the whole catalogue: every week a new theme, from 10 to 20 minutes.":
    "Un mes por todo el catálogo: cada semana un tema nuevo, de 10 a 20 minutos.",
  "Knees down": "De rodillas",
  "Full planks": "Planchas completas",
  "Boat and side plank": "Barco y plancha lateral",
  "Steady feet": "Pies firmes",
  "On one leg": "Sobre una pierna",
  "Into Half moon": "Hacia la Media luna",
  "Small backbends": "Pequeñas extensiones",
  "Kneeling backbends": "Extensiones de rodillas",
  "Toward the wheel": "Hacia la rueda",
  "A breath a day": "Una respiración al día",
  "Standing twists": "Torsiones de pie",
  "Seated and lying": "Sentado y tumbado",
  "Strong arms": "Brazos fuertes",
  "Crow and side crow": "Cuervo y cuervo lateral",
  "Upside down": "Cabeza abajo",
  "Hips and thighs": "Caderas y muslos",
  "Back and neck": "Espalda y cuello",
  Grounding: "Enraizamiento",
  "Building strength": "Ganar fuerza",
  "Hips and heart": "Caderas y corazón",
  "Balance and twists": "Equilibrio y torsiones",
  "The whole month": "Todo el mes",
  // end of TASK-584 part B
  // src/stretch, the home and the category page (TASK-520 part D)
  "A good start to the day": "Un buen comienzo del día",
  "Wind down before sleep": "Relájate antes de dormir",
  "A break from sitting": "Una pausa de la silla",
  "A little of everything": "Un poco de todo",
  Gentle: "Suave",
  Intense: "Intenso",
  "See the {count} exercises": "Ver los {count} ejercicios",
  Moments: "Momentos",
  Sports: "Deportes",
  Intimacy: "Intimidad",
  "12 areas": "12 zonas",
  "7 moments": "7 momentos",
  "Before and after": "Antes y después",
  "Goals and gentle starts": "Objetivos y comienzos suaves",
  Before: "Antes",
  After: "Después",
  Neck: "Cuello",
  Shoulders: "Hombros",
  "Arms & wrists": "Brazos y muñecas",
  Chest: "Pecho",
  "Upper back": "Espalda alta",
  "Lower back": "Espalda baja",
  "Hips & pelvis": "Caderas y pelvis",
  Glutes: "Glúteos",
  Legs: "Piernas",
  Calves: "Gemelos",
  "Ankles & feet": "Tobillos y pies",
  "Full body": "Todo el cuerpo",
  Bedtime: "Antes de dormir",
  "Desk break": "Pausa en el escritorio",
  "After sitting": "Después de estar sentado",
  "After travel": "Después de un viaje",
  Posture: "Postura",
  "Relax & breathe": "Relájate y respira",
  Skiing: "Esquí",
  Snowboarding: "Snowboard",
  Motorbike: "Moto",
  Hiking: "Senderismo",
  Climbing: "Escalada",
  "Racket sports": "Deportes de raqueta",
  Golf: "Golf",
  "Football@@sport": "Fútbol",
  "Before intimacy": "Antes de la intimidad",
  "After intimacy": "Después de la intimidad",
  "Hips, pelvis, lower back and breath": "Caderas, pelvis, espalda baja y respiración",
  Beginners: "Principiantes",
  "Joint mobility": "Movilidad articular",
  "Back care": "Cuidado de la espalda",
  "Touch your toes": "Toca las puntas de los pies",
  "Splits@@stretch": "Espagat",
  "Standing only": "Solo de pie",
  "Standing + floor": "De pie + suelo",
  "Held stretches": "Estiramientos mantenidos",
  "Moving warm-up": "Calentamiento en movimiento",
  "{seconds} s": "{seconds} s",
  "{seconds} s each side": "{seconds} s por lado",
  "This is not medical advice. If your back hurts, see a doctor.":
    "Esto no es un consejo médico. Si te duele la espalda, ve al médico.",
  "{count} sessions · {minutes} min": "{count} sesiones · {minutes} min",
  "{count} session · {minutes} min": "{count} sesión · {minutes} min",
  "After your activity today": "Después de tu actividad de hoy",
  // end of TASK-520 part D
  // src/stretch, the exercise's page (TASK-520 part E)
  "Breathe in": "Inhala",
  "Breathe out": "Exhala",
  Hold: "Mantener",
  Sides: "Lados",
  Position: "Posición",
  Both: "Ambos",
  One: "Uno",
  Standing: "De pie",
  Chair: "Silla",
  Floor: "Suelo",
  "How to": "Cómo se hace",
  "Good for": "Bueno para",
  "Try it · {minutes} min": "Pruébalo · {minutes} min",
  "Play@@timer": "Reanudar",
  // end of TASK-520 part E
  // src/stretch, «My routines» and the editor (TASK-466 part EB1, approved by the user on 2026-12-04: «Sì, approvo»)
  "My routines": "Mis rutinas",
  "New routine": "Nueva rutina",
  "Edit routine": "Editar rutina",
  "My routine": "Mi rutina",
  "Add exercises": "Añadir ejercicios",
  "each side": "por lado",
  "Save routine": "Guardar rutina",
  "Delete routine": "Eliminar rutina",
  "Up to 20 exercises.": "Hasta 20 ejercicios.",
  "You already have 20 routines: delete one to add this.":
    "Ya tienes 20 rutinas: elimina una para añadir esta.",
  "Some exercises are from a newer MuW: update the app.":
    "Algunos ejercicios son de un MuW más reciente: actualiza la app.",
  // src/feed/RoutinePost*.tsx, AddToFeed (TASK-466 part EB2, English approved 2026-11-26, translations approved by the user on 2026-12-05: «Sì, approvo»)
  "Stretching routine": "Rutina de estiramientos",
  "Share one of your routines": "Comparte una de tus rutinas",
  "Choose a routine": "Elige una rutina",
  "No routines yet: make one in Draw › Stretching.":
    "Aún no tienes rutinas: crea una en Dibuja › Estiramientos.",
  "Say something about this routine (optional)": "Di algo sobre esta rutina (opcional)",
  "Do this routine": "Hacer esta rutina",
  "Save to my routines": "Guardar en mis rutinas",
  "Added to your routines": "Añadida a tus rutinas",
  // end of TASK-466 part E
  Morning: "Mañana",
  "After run": "Después de correr",
  "After gym": "Después del gimnasio",
  "How long?": "¿Cuánto tiempo?",
  // «Morning stretch» in «Settings» and its reminder (TASK-466 part D).
  "Morning stretch": "Estiramientos de la mañana",
  "{minutes} minutes to wake up your body. Tap to start.":
    "{minutes} minutos para despertar tu cuerpo. Toca para empezar.",
  "MuW can't read your phone's alarm. Set here the time it rings: {minutes} minutes later a reminder opens your Morning routine.":
    "MuW no puede leer la alarma de tu teléfono. Pon aquí la hora a la que suena: {minutes} minutos después, un recordatorio abre tu rutina de la mañana.",
  "Alarm time": "Hora de la alarma",
  Length: "Duración",
  Hour: "Hora",
  Minutes: "Minutos",
  "{index} of {total}": "{index} de {total}",
  "Right side": "Lado derecho",
  "Left side": "Lado izquierdo",
  "Switch sides": "Cambia de lado",
  End: "Terminar",
  "Next: {exercise}": "Siguiente: {exercise}",
  "{count} second left": "Queda {count} segundo",
  "{count} seconds left": "Quedan {count} segundos",
  "Stop if it hurts.": "Para si duele.",
  // «Draw»: src/route/samplePictures.ts (TASK-280)
  "Running shoe": "Zapatilla",
  Dinosaur: "Dinosaurio",
  Guitar: "Guitarra",
  "Eiffel Tower": "Torre Eiffel",
  Rocket: "Cohete",
  Plane: "Avión",
  Balloon: "Globo",
  Leaf: "Hoja",
  Mushroom: "Seta",
  Car: "Coche",
  "T-shirt": "Camiseta",
  Boot: "Bota",
  House: "Casa",
  Duck: "Pato",
  Trophy: "Trofeo",
  Bone: "Hueso",

  // src/route/RoutePanel.tsx (TASK-340: first in «Draw», it opens the map
  // to draw on)
  Freehand: "A mano alzada",
  // src/mapdraw/DrawOnMap.tsx (TASK-281)
  Move: "Mover",
  "Draw with one finger. End where you started to close it. Two fingers move the map.":
    "Dibuja con un dedo. Termina donde empezaste para cerrarla. Con dos dedos mueves el mapa.",
  "Each new line joins the drawing. Two fingers move the map.":
    "Cada línea nueva se une al dibujo. Con dos dedos mueves el mapa.",
  "Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize and turn it.":
    "Arrastra la figura o el mapa. Mantén el dedo quieto en una línea y arrastra para doblarla. Con dos dedos cambias el tamaño y la giras.",
  // src/mapdraw/DrawOnMap.tsx (TASK-402)
  "Turn left 15 degrees": "Girar 15 grados a la izquierda",
  "Turn right 15 degrees": "Girar 15 grados a la derecha",
  "Angle, {deg} degrees. Double tap to type it":
    "Ángulo, {deg} grados. Toca dos veces para escribirlo",
  // src/mapdraw/DrawOnMap.tsx (TASK-402 part B)
  "Change@@piece": "Cambiar",
  "Tap a piece to choose it, then drag, resize or turn it. Tap outside to take them all.":
    "Toca una pieza para elegirla y luego arrástrala, cambia su tamaño o gírala. Toca fuera para tomarlas todas.",
  "Delete piece": "Eliminar pieza",
  "Up to 6 pieces in one drawing.": "Como máximo 6 piezas en un dibujo.",
  Line: "Línea",
  "Tap point after point. Tap the first point to close it, the last one to finish.":
    "Toca punto tras punto. Toca el primer punto para cerrarla, el último para terminar.",
  "The outline cannot cross itself. Bend it less.":
    "El contorno no puede cruzarse. Dóblalo menos.",
  Redo: "Rehacer",
  "Clear all": "Borrar todo",
  "Clear the whole drawing?": "¿Borrar todo el dibujo?",
  "+ photo": "+ foto",

  // src/screens/ChooseScreen.tsx, src/location/PickStart.tsx (TASK-292)
  "Choose on the map": "Elegir en el mapa",
  "Move the map to put the pin where you want to start.":
    "Mueve el mapa para poner el marcador donde quieres empezar.",

  // src/share/SharePost.tsx, src/share/videoFile.ts (TASK-295)
  "Export video": "Exportar vídeo",
  "Making the video… {percent}%": "Creando el vídeo… {percent} %",
  "This phone cannot make the video.": "Este teléfono no puede crear el vídeo.",
  "The video could not be made. Try again.":
    "No se pudo crear el vídeo. Inténtalo de nuevo.",

  // src/screens/pageTitles.ts, src/game/ (TASK-296: the shape game, «Play»)
  Play: "Juega",
  "{distance} in total": "{distance} en total",
  "{distance} under {pace}": "{distance} por debajo de {pace}",
  "Best {best} · target {target}": "Mejor {best} · objetivo {target}",
  "Longest run {distance}": "Carrera más larga {distance}",
  "Unlocked {date}": "Desbloqueada {date}",
  "Sign in to collect shapes.": "Inicia sesión para coleccionar formas.",
  "{distance} counted so far": "{distance} contados hasta ahora",
  "The game is not available right now.": "El juego no está disponible ahora.",
  "New shape unlocked": "Nueva forma desbloqueada",
  "New shape unlocked: {name}": "Nueva forma desbloqueada: {name}",
  "It is in your collection.": "Está en tu colección.",
  "See collection": "Ver la colección",
  // src/game/ (TASK-423 part D: the collections, the personal challenges,
  // the streak, the one list of «Challenges»)
  "One run of {distance}": "Una carrera de {distance}",
  "{name}, {unlocked} of {total} shapes": "{name}, {unlocked} de {total} formas",
  "{unlocked} of {total} shapes": "{unlocked} de {total} formas",
  "In progress": "En curso",
  Available: "Disponibles",
  Finished: "Terminados",
  "Nothing in progress.": "Nada en curso.",
  "Nothing finished yet.": "Todavía nada terminado.",
  "This week": "Esta semana",
  "This month": "Este mes",
  "Shape completed": "Forma completada",
  "Past monthly challenges": "Retos del mes anteriores",
  "Themes and winners of the past months": "Temas y ganadores de los meses pasados",
  "Other shapes": "Otras formas",
  Streak: "Racha",
  "{count} outing a week": "{count} salida a la semana",
  "{count} outings a week": "{count} salidas a la semana",
  "{count} week": "{count} semana",
  "{count} weeks": "{count} semanas",
  "best {best}": "récord {best}",
  "Kilometres this week": "Kilómetros de la semana",
  "Active days": "Días activos",
  "Long outings": "Salidas largas",
  "Early bird": "Madrugador",
  Weekend: "Fin de semana",
  "Evening outings": "De tarde",
  "5 km pace": "Ritmo en 5 km",
  "Long run": "Tirada larga",
  "Fast kilometre": "Kilómetro rápido",
  "10 km pace": "Ritmo en 10 km",
  Double: "Doblete",
  "Kilometres this month": "Kilómetros del mes",
  "Long outings of the month": "Las largas del mes",
  "Active days of the month": "Días activos del mes",
  "Early riser": "Tempranero",
  "Kilometres counted": "Kilómetros contados",
  "Days with an outing": "Días con una salida",
  "Outings of {distance} or more": "Salidas de {distance} o más",
  "Outings started before 8 am": "Salidas empezadas antes de las 8:00",
  "Outings started after 7 pm": "Salidas empezadas después de las 19:00",
  "Kilometres on Saturday and Sunday": "Kilómetros el sábado y el domingo",
  "{distance} in one run, under the pace": "{distance} seguidos, por debajo del ritmo",
  "One outing of the distance": "Una salida de esa distancia",
  "Runs of {distance} or more": "Carreras de {distance} o más",
  Bronze: "Bronce",
  Silver: "Plata",
  Gold: "Oro",
  "No run of {distance} yet": "Aún ninguna carrera de {distance}",
  "Week of {date}": "Semana del {date}",
  "Month of {date}": "Mes desde el {date}",
  // src/game/goalText.ts, shapeProgress.ts (TASK-423 after use: the names
  // of the distances, the bar of a pace)
  "1 mile": "1 milla",
  "One half marathon": "Una media maratón",
  "One marathon": "Un maratón",
  "First run {distance} in one go · longest {longest}":
    "Primero corre {distance} seguidos · hasta ahora {longest}",
  "No time over {distance} yet": "Aún sin tiempo en {distance}",
  "Best {best} · {gap} to go": "Mejor {best} · faltan {gap}",
  // src/game/ (TASK-423 part E2a: the prizes in Play, the editions, the
  // unlock card of an edition or a collection)
  Prizes: "Premios",
  "Frames, titles and badges": "Marcos, títulos e insignias",
  "Prizes are not on this server yet.": "Los premios aún no están en este servidor.",
  "Silver editions: {count}": "Ediciones de plata: {count}",
  "Gold editions: {count}": "Ediciones de oro: {count}",
  Frames: "Marcos",
  "Complete a collection to earn its frame.":
    "Completa una colección para conseguir su marco.",
  Titles: "Títulos",
  Badges: "Insignias",
  Earned: "Conseguido",
  "Complete the collection to earn it.": "Completa la colección para conseguirlo.",
  "{collection} frame": "Marco {collection}",
  "Bronze edition": "Edición de bronce",
  "Silver edition": "Edición de plata",
  "Gold edition": "Edición de oro",
  "{runs} of {need} runs for silver": "{runs} de {need} carreras para la plata",
  "{runs} of {need} runs for gold": "{runs} de {need} carreras para el oro",
  Runner: "Corredor",
  Explorer: "Explorador",
  Traveller: "Viajero",
  Globetrotter: "Trotamundos",
  Marathoner: "Maratonista",
  Ultrarunner: "Ultramaratonista",
  Steady: "Constante",
  Collector: "Coleccionista",
  "4-week streak": "Racha de 4 semanas",
  "12-week streak": "Racha de 12 semanas",
  "52-week streak": "Racha de 52 semanas",
  "10 medals": "10 medallas",
  "50 medals": "50 medallas",
  "10 gold editions": "10 ediciones de oro",
  "Team shape": "Forma de equipo",
  "10 team shapes": "10 formas de equipo",
  "Run a marathon": "Corre un maratón",
  "Run 50 km in one go": "Corre 50 km seguidos",
  "Complete every collection": "Completa todas las colecciones",
  "{count} week in a row with an outing": "{count} semana seguida con una salida",
  "{count} weeks in a row with an outing": "{count} semanas seguidas con una salida",
  "{count} medal in the personal challenges": "{count} medalla en los retos personales",
  "{count} medals in the personal challenges":
    "{count} medallas en los retos personales",
  "{count} shape in its gold edition": "{count} forma en su edición de oro",
  "{count} shapes in their gold edition": "{count} formas en su edición de oro",
  "{count} team challenge completed": "{count} reto de equipo completado",
  "{count} team challenges completed": "{count} retos de equipo completados",
  "In your {collection} collection.": "En tu colección {collection}.",
  "You met its goal in {count} runs.": "Has cumplido el objetivo en {count} carreras.",
  "Collection complete": "Colección completada",
  "A new frame for your profile.": "Un nuevo marco para tu perfil.",
  "New in Play": "Novedades en Play",
  "See them in your collection.": "Las encontrarás en tu colección.",
  "{count} new shape": "{count} forma nueva",
  "{count} new shapes": "{count} formas nuevas",
  "{count} new edition": "{count} edición nueva",
  "{count} new editions": "{count} ediciones nuevas",
  "{collection} complete": "{collection} completada",
  // src/game/PrizesPage.tsx, GamePrizesRow.tsx (TASK-423 part E2b: what
  // the profile shows)
  "Touch a prize you have to show it on your profile. Nothing is shown until you choose.":
    "Toca un premio que tengas para mostrarlo en tu perfil. Hasta que elijas, no se muestra nada.",
  "On your profile": "En tu perfil",
  "Your profile shows up to {count} badges.":
    "Tu perfil muestra hasta {count} insignias.",
  "Title: {title}": "Título: {title}",

  // src/navigation/runPosition.ts, the Android notification of a run (TASK-294)
  "MuW is recording your activity": "MuW está registrando tu actividad",
  "It keeps going with the screen locked, voice included.":
    "Sigue con la pantalla bloqueada, voz incluida.",

  // src/navigation/lockNotice.ts, the notice with the phone locked (TASK-401)
  "{distance} left": "quedan {distance}",

  // src/location/startStatus.ts, src/screens/ChooseScreen.tsx,
  // src/explore/ExploreScreen.tsx, ThemedCard.tsx, src/screens/NavigateScreen.tsx,
  // RunPanel.tsx, src/navigation/runStats.ts, src/intro/SavedLogo.tsx
  // (TASK-210, parte H)
  "Starting from your position.": "Sales desde tu posición.",
  "Starting from {place}.": "Sales desde {place}.",
  "Starting from a point on the map.": "Sales desde un punto del mapa.",
  "Search for a city or street to start from.":
    "Busca una ciudad o una calle desde donde salir.",
  "Location is off for MuW. Allow it in Settings, or search for a place to start from.":
    "La ubicación está desactivada para MuW. Permítela en Ajustes o busca un lugar desde donde salir.",
  "Your position is not available right now. Search for a place to start from.":
    "Tu posición no está disponible ahora. Busca un lugar desde donde salir.",
  START: "SALIDA",
  "My position": "Mi posición",
  "Another place": "Otro lugar",
  "No recommended routes near this start yet. Draw one: the best ones will show up here.":
    "Aún no hay rutas recomendadas cerca de esta salida. Dibuja una: las mejores aparecerán aquí.",
  "{distance} away": "a {distance}",
  "Finding the places and drawing the shape through them… This can take a minute.":
    "Buscando los lugares y dibujando la forma que pasa por ellos… Puede tardar un minuto.",
  "{percent}% drawn": "{percent}% dibujado",
  N: "N",
  NE: "NE",
  E: "E",
  SE: "SE",
  S: "S",
  SW: "SO",
  W: "O",
  NW: "NO",
  // src/screens/RunPanel.tsx (TASK-461 B2c, approved 2026-11-11)
  "{m} m of climb to go": "faltan {m} m de desnivel",
  "{distance} to go": "faltan {distance}",
  "Saved to My activities": "Guardada en Mis actividades",
  // src/social/ContactsFriends.tsx (TASK-262 C)
  "FROM YOUR CONTACTS": "DE TUS CONTACTOS",
  "Find friends in your contacts": "Buscar amigos en tus contactos",
  "Only coded phone numbers leave the phone, never names. The server compares them with the numbers members saved and keeps none.":
    "Del teléfono solo salen los números cifrados, nunca los nombres. El servidor los compara con los números que guardaron los miembros y no conserva ninguno.",
  "Looking in your contacts…": "Buscando en tus contactos…",
  "MuW cannot see your contacts.": "MuW no puede ver tus contactos.",
  "No phone numbers in your contacts.": "No hay números de teléfono en tus contactos.",
  "None of your contacts is on MuW yet.":
    "Ninguno de tus contactos está todavía en MuW.",
  "This server cannot look in your contacts yet.":
    "Este servidor todavía no puede buscar en tus contactos.",
  "The contacts could not be read.": "No se han podido leer los contactos.",
  // «Play», the «Challenges» tab: src/game/{PlayScreen,ChallengesTab,TeamView,
  // ChallengeView,NewChallenge}.tsx, teamsApi.ts, timeLeft.ts, shareCode.ts
  // (TASK-296, parte D)
  Collection: "Colección",
  Challenges: "Retos",
  "Sign in to play with a team.": "Inicia sesión para jugar en equipo.",
  "Teams are not on this server yet.": "Los equipos todavía no están en este servidor.",
  "No team yet. Create one, or join one with its code.":
    "Todavía sin equipo. Crea uno, o únete a uno con su código.",
  "Team name": "Nombre del equipo",
  Create: "Crear",
  "Team code": "Código del equipo",
  Join: "Unirse",
  "{count} member": "{count} miembro",
  "{count} members": "{count} miembros",
  "No challenge yet": "Todavía sin reto",
  "{done} of {total} pieces done": "{done} de {total} piezas hechas",
  "Code {code}": "Código {code}",
  "Share code": "Compartir el código",
  "Join my team «{name}» on MuW: open Play, Challenges, and enter the code {code}.":
    "Únete a mi equipo «{name}» en MuW: abre Play, Retos, e introduce el código {code}.",
  MEMBERS: "MIEMBROS",
  Owner: "Propietario",
  "Leave team": "Salir del equipo",
  "Leave this team?": "¿Salir de este equipo?",
  "New challenge": "Nuevo reto",
  Pieces: "Piezas",
  "Fewer pieces": "Menos piezas",
  "More pieces": "Más piezas",
  "Each piece": "Cada pieza",
  Fast: "Rápida",
  "Slower pace": "Ritmo más lento",
  "Faster pace": "Ritmo más rápido",
  Days: "Días",
  "Fewer days": "Menos días",
  "More days": "Más días",
  "Start the challenge": "Empezar el reto",
  "{count} pieces · {goal} each": "{count} piezas · {goal} cada una",
  "Piece {n}": "Pieza {n}",
  Free: "Libre",
  Yours: "Tuya",
  "Taken by {name}": "Tomada por {name}",
  "Done by {name}": "Hecha por {name}",
  "Take this piece": "Tomar esta pieza",
  Leave: "Dejar",
  "WHO GAVE WHAT": "QUIÉN HA DADO QUÉ",
  "Nobody has run yet.": "Nadie ha corrido todavía.",
  PIECES: "PIEZAS",
  "Complete! Your team drew it together.":
    "¡Completa! Vuestro equipo la ha dibujado juntos.",
  "Time ran out: {count} piece was missing.":
    "Se acabó el tiempo: faltaba {count} pieza.",
  "Time ran out: {count} pieces were missing.":
    "Se acabó el tiempo: faltaban {count} piezas.",
  "{count} day {hours} h left": "Queda {count} día y {hours} h",
  "{count} days {hours} h left": "Quedan {count} días y {hours} h",
  "{hours} h {minutes} min left": "Quedan {hours} h {minutes} min",
  "{minutes} min {seconds} s left": "Quedan {minutes} min {seconds} s",
  "Time is up": "Se acabó el tiempo",
  "No team with this code.": "Ningún equipo tiene este código.",
  "You can't join this team.": "No puedes unirte a este equipo.",
  "You are in 10 teams already: leave one first.":
    "Ya estás en 10 equipos: sal de uno primero.",
  "This team is not available any more.": "Este equipo ya no está disponible.",
  "This challenge is not available any more.": "Este reto ya no está disponible.",
  "The team has a challenge going already: wait for it to end.":
    "El equipo ya tiene un reto en marcha: espera a que termine.",
  "This challenge is over.": "Este reto ha terminado.",
  "This piece is not there any more.": "Esta pieza ya no existe.",
  "This piece is done already.": "Esta pieza ya está hecha.",
  "Someone holds this piece already.": "Alguien ya tiene esta pieza.",
  "You hold a piece of this challenge already: leave it first.":
    "Ya tienes una pieza de este reto: déjala primero.",
  "You don't hold this piece.": "Esta pieza no es tuya.",
  "This name is not allowed. Choose another one.":
    "Este nombre no está permitido. Elige otro.",
  // src/screens/SignInScreen.tsx, src/settings/NotificationsSetting.tsx
  // (TASK-284 B: the email when away; the names as in its email)
  "If you don't open MuW for 2 weeks, we email you once with what's new.":
    "Si no abres MuW durante 2 semanas, te enviamos un solo correo con las novedades.",
  "Don't send me these emails": "No me envíes más estos correos",
  "Email when I'm away": "Correo cuando no estoy",
  None: "Ninguna",
  Energy: "Energía",
  Chill: "Relax",
  Epic: "Épica",
  Sprint: "Sprint",
  Rock: "Rock",
  Funk: "Funk",
  Sunny: "Alegre",
  Trap: "Trap",
  Retro: "Retro",
  Fiesta: "Fiesta",
  "Tap a track to hear it.": "Toca una pista para escucharla.",

  // src/share/CharacterRow.tsx, videoCharacter.ts (TASK-408: the animal of
  // the video; «Horse», «Fox», «Wolf» are above)
  Character: "Personaje",
  "No animal": "Ningún animal",
  "White horse": "Caballo blanco",
  Stag: "Ciervo",
  Deer: "Corzo",
  Husky: "Husky",
  "Shiba Inu": "Shiba Inu",
  Cow: "Vaca",
  Bull: "Toro",
  Donkey: "Burro",
  Alpaca: "Alpaca",
  // TASK-408 B2: the elephant
  Elephant: "Elefante",

  // src/share/ (TASK-408 C1: «Edit video», the line's colour, the video's emoji)
  "2D": "2D",
  "Line colour": "Color de la línea",
  "Along the way": "Por el camino",
  "At the end": "Al final",
  Nothing: "Nada",
  Yellow: "Amarillo",
  "Light blue": "Celeste",
  Pink: "Rosa",
  Green: "Verde",
  White: "Blanco",
  // src/share/ScenesRows.tsx, EndingRow.tsx, videoScenes.ts (TASK-408 C2, texts of choice 10)
  Scenes: "Escenas",
  Opening: "Inicio",
  "The route": "El recorrido",
  Ending: "Final",
  "Drawing in 2D": "Dibujo en 2D",
  Cut: "Corte",
  Fade: "Fundido",
  Numbers: "Números",
  "Whole drawing": "Dibujo entero",
  "All three": "Los tres",
  "At least one scene stays on.": "Al menos una escena sigue activa.",
  "Camera behind": "Cámara detrás",
  "Camera around": "Cámara alrededor",
  "Line in 2D": "Línea en 2D",
  // src/share/VideoPreview.tsx (TASK-408 C2c, choice 13; «Resume» and «Pause» were there)
  "Video preview": "Vista previa del vídeo",

  // src/contest/ (TASK-299 B: the contest card, its rules, the Winner badge)
  "MuW contest": "Concurso MuW",
  "The post with the most reactions wins.": "Gana la publicación con más reacciones.",
  "{count} day left": "Queda {count} día",
  "{count} days left": "Quedan {count} días",
  "Ends today": "Termina hoy",
  "Ended · the winner is coming": "Terminado · el ganador, muy pronto",
  "Publish a run to take part.": "Publica una carrera para participar.",
  "Your best post: #{rank}, {count} reaction":
    "Tu mejor publicación: n.º {rank}, {count} reacción",
  "Your best post: #{rank}, {count} reactions":
    "Tu mejor publicación: n.º {rank}, {count} reacciones",
  "How it works": "Cómo funciona",
  "Official rules": "Bases oficiales",
  "Organised by MuW (Luca Pallaoro). Runs from {start} to {end}.":
    "Organizado por MuW (Luca Pallaoro). Del {start} al {end}.",
  "Anyone with a MuW account can take part, for free, by publishing a run for everyone in the app during the contest.":
    "Puede participar gratis cualquier persona con una cuenta MuW, publicando una carrera para todos en la app durante el concurso.",
  "At the end, the post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "Al final gana la publicación con más reacciones de otros miembros. Cuenta una reacción por miembro; la tuya no cuenta. En caso de empate, gana la que tenga más corazones de MuW y, después, la publicada primero.",
  "The prize has no money value: the winner gets the Winner badge on their profile and their post shown at the top of the Feed for a week.":
    "El premio no tiene valor económico: quien gana recibe la insignia Ganador en su perfil y su publicación aparece arriba del Feed durante una semana.",
  "MuW may leave out a post that breaks the community rules.":
    "MuW puede excluir una publicación que incumpla las normas de la comunidad.",
  "Apple and Google are not sponsors of this contest and are not involved in it in any way.":
    "Apple y Google no patrocinan este concurso y no participan en él de ninguna manera.",
  Winner: "Ganador",
  "{name} won the MuW contest": "{name} ha ganado el concurso MuW",
  // src/contest/ (TASK-343 B: the monthly challenge, not Play's «Challenges»)
  "Monthly challenge": "Reto del mes",
  "See the challenge": "Ver el reto",
  "Publish a run and enter it to take part.":
    "Publica una carrera e inscríbela para participar.",
  "Enter “{theme}”": "Inscribir en “{theme}”",
  "From {start} to {end}": "Del {start} al {end}",
  Ended: "Terminado",
  "{count} person taking part": "{count} persona participa",
  "{count} people taking part": "{count} personas participan",
  "You entered {count} drawing": "Has inscrito {count} dibujo",
  "You entered {count} drawings": "Has inscrito {count} dibujos",
  "Prize: the Winner badge on your profile and your post at the top of the Feed for a week.":
    "Premio: la insignia Ganador en tu perfil y tu publicación arriba del Feed durante una semana.",
  Top: "Top",
  New: "Recientes",
  "Past challenges": "Retos del mes anteriores",
  "No past challenges yet.": "Aún no hay retos del mes anteriores.",
  "No drawings entered yet.": "Aún no hay dibujos inscritos.",
  "This challenge takes no entries now.": "Este reto no admite inscripciones ahora.",
  "This run cannot take part: it must be for everyone, recorded with MuW and published during the challenge.":
    "Esta carrera no puede participar: debe ser para todos, grabada con MuW y publicada durante el reto.",
  "The theme is “{theme}”.": "El tema es “{theme}”.",
  "Anyone with a MuW account can take part, for free: publish a run recorded with MuW for everyone during the challenge, and enter it. You can enter as many drawings as you like, and withdraw them until the challenge ends.":
    "Puede participar gratis cualquier persona con una cuenta MuW: publica para todos una carrera grabada con MuW durante el reto e inscríbela. Puedes inscribir todos los dibujos que quieras y retirarlos hasta que termine el reto.",
  "At the end, the entered post with the most reactions from other members wins. One reaction per member counts; your own does not. If two posts tie, the one with more MuW hearts wins, then the one published first.":
    "Al final gana, entre las publicaciones inscritas, la que tenga más reacciones de otros miembros. Cuenta una reacción por miembro; la tuya no cuenta. En caso de empate, gana la que tenga más corazones de MuW y, después, la publicada primero.",
  "MuW may leave out a post that does not fit the theme or breaks the community rules.":
    "MuW puede excluir una publicación que no se ajuste al tema o que incumpla las normas de la comunidad.",
  // src/route/NearYou.tsx (TASK-306: shapes ready near you, or in other cities)
  "NEAR YOU": "CERCA DE TI",
  "SHAPES TO TRY": "FORMAS PARA PROBAR",
  // src/game/PlayRow.tsx (TASK-327: «Play» under the distance of «Draw»)
  PLAY: "JUEGA",
  "Collect shapes by running": "Colecciona formas corriendo",
  // src/screens/NavigateScreen.tsx (TASK-303)
  "The route is {distance} away, to the {direction}.":
    "La ruta sigue a {distance}, hacia el {direction}.",
  "Follow the dotted line back to the route.":
    "Sigue la línea de puntos para volver a la ruta.",
  // src/social/DrawingCard.tsx (TASK-307: «Start» on a drawing follows its track)
  "This route has no turn directions: follow the line on the map.":
    "Esta ruta no tiene indicaciones de giro: sigue la línea en el mapa.",
  // src/game/runStripData.ts (TASK-296 E: the game's line on the run screen)
  "Last km {pace} · target {target}": "Último km {pace} · objetivo {target}",
  "Last mi {pace} · target {target}": "Última mi {pace} · objetivo {target}",

  // src/settings/FeedbackSetting.tsx, feedbackFields.ts, SettingsPage.tsx (TASK-308)
  "Send feedback": "Envíanos tus comentarios",
  "Thank you! Your message reached us.": "¡Gracias! Tu mensaje nos ha llegado.",
  "Ideas, problems, anything that would make MuW better: we read every message.":
    "Ideas, problemas, todo lo que haría mejor a MuW: leemos cada mensaje.",
  "Write here…": "Escribe aquí…",
  "Your message": "Tu mensaje",
  "It reaches us with your username, your email and the app's version, so we can answer you.":
    "Nos llega con tu nombre de usuario, tu correo y la versión de la app, para que podamos responderte.",
  "Write something first.": "Escribe algo primero.",
  "You sent a lot of feedback today. Try again tomorrow.":
    "Hoy ya nos has escrito mucho. Vuelve a intentarlo mañana.",
  FEEDBACK: "COMENTARIOS",
  // src/settings/sport.ts (TASK-305 D0: paragliding, «Soon» in «Sport»)
  Paragliding: "Parapente",
  // src/sports/swimming.ts (TASK-400: «Swim», in open water or in a pool)
  Swim: "Natación",
  // src/pool/ (TASK-400 part B: a swim in a pool), approved on 2026-11-06
  "Open water": "Aguas abiertas",
  Pool: "Piscina",
  "Pool length": "Longitud de la piscina",
  Other: "Otra",
  "Length in meters": "Longitud en metros",
  "Start swim": "Empezar a nadar",
  "How many lengths?": "¿Cuántos largos?",
  Lengths: "Largos",
  "Pool swim": "Natación en piscina",
  "Pace /100 m": "Ritmo /100 m",
  // TASK-409 part B: the heart rate of a swim in a pool.
  "Add heart rate from Apple Health": "Añadir la frecuencia cardiaca desde Salud",
  "No heart rate from your watch for this swim.":
    "Ninguna frecuencia cardiaca de tu reloj para esta sesión de natación.",
  "Show heart rate": "Mostrar la frecuencia cardiaca",
  "Avg heart rate": "FC media",
  "Time in zones": "Tiempo en zonas",
  "From your watch, via Apple Health": "De tu reloj, a través de Salud",
  // src/explore/ExploredCard.tsx, src/social/DrawingCard.tsx (TASK-313)
  "Draw it near me": "Dibujarla cerca de mí",
  // src/route/RoutePanel.tsx (TASK-311 B: a word in one line that did not come out)
  "This word may come out better with the pen up: each letter on its own.":
    "Esta palabra puede salir mejor con el lápiz levantado: cada letra por separado.",
  "Lift the pen": "Levantar el lápiz",
  // src/route/RoutePanel.tsx (TASK-317: the wait in «Draw»)
  "Warming up: {name}…": "Calentando: {name}…",
  "Warming up: “{word}”…": "Calentando: «{word}»…",
  "Warming up: the picture…": "Calentando: la foto…",

  // src/api/messages.ts (TASK-319: private messages)
  "A message needs some words.": "Un mensaje necesita algunas palabras.",
  "A message is at most {max} characters.":
    "Un mensaje tiene como máximo {max} caracteres.",
  "Too many messages in a minute. Wait a moment and try again.":
    "Demasiados mensajes en un minuto. Espera un momento y vuelve a intentarlo.",
  "You can't send negative messages in this app.":
    "En esta app no puedes enviar mensajes negativos.",
  "This conversation is not available.": "Esta conversación no está disponible.",

  // src/messages/ConversationList.tsx, MessagesOverlay.tsx, MessagesRow.tsx, MessageButton.tsx (TASK-319)
  Messages: "Mensajes",
  "Messages, {count} waiting": "Mensajes, {count} pendientes",
  "Message requests": "Solicitudes de mensaje",
  "Message requests, {count} waiting": "Solicitudes de mensaje, {count} pendientes",
  "No messages yet": "Todavía no hay mensajes",
  "Open someone's profile and tap Message to write to them.":
    "Abre el perfil de alguien y toca Mensaje para escribirle.",
  "No message requests.": "No hay solicitudes de mensaje.",
  "You: {text}": "Tú: {text}",
  "{name}, new message: {text}": "{name}, mensaje nuevo: {text}",
  Message: "Mensaje",
  "Message {name}": "Escribir a {name}",

  // src/messages/ConversationScreen.tsx, MessageSheet.tsx (TASK-319)
  "Show earlier messages": "Mostrar mensajes anteriores",
  "Touch and hold to delete it": "Mantén pulsado para eliminarlo",
  "Touch and hold to report it": "Mantén pulsado para denunciarlo",
  "Message request sent. You can write again when {name} accepts it.":
    "Solicitud de mensaje enviada. Podrás volver a escribir cuando {name} la acepte.",
  "{name} wants to send you a message.": "{name} quiere enviarte un mensaje.",
  "{name} gets this as a message request. You can send one message until they accept it.":
    "{name} lo recibirá como solicitud de mensaje. Hasta que la acepte, puedes enviar un solo mensaje.",
  "Write a message…": "Escribe un mensaje…",
  // src/screens/SignInScreen.tsx (TASK-458: the eye of the password; what VoiceOver says)
  "Show password": "Mostrar la contraseña",
  "Hide password": "Ocultar la contraseña",
  // src/messages/ConversationScreen.tsx (TASK-458: a conversation with nothing in it yet, the user's choice of 2026-11-23)
  "Say hi to {name}.": "Saluda a {name}.",
  "Hi {name}!": "¡Hola, {name}!",
  "I like your drawings": "Me gustan tus dibujos",
  "Shall we run together?": "¿Corremos juntos?",
  "Writes it in the box. Nothing is sent yet.":
    "Lo escribe en el cuadro. Todavía no se envía nada.",
  "Photos, videos and drawings come after that.":
    "Las fotos, los vídeos y los dibujos vienen después.",
  // src/tabs/MessagesPage.tsx, src/messages/NewMessage.tsx (TASK-458: «New message» from the list)
  "New message": "Nuevo mensaje",
  "Search someone by name to write to them.":
    "Busca a alguien por su nombre para escribirle.",
  "Delete this message for both of you?": "¿Eliminar este mensaje para los dos?",
  "Report this message": "Denunciar este mensaje",
  // src/explore/ExploredCard.tsx, social/DrawingCard.tsx, mapdraw/DrawOnMap.tsx,
  // RoutePanel.tsx, favorites/favoriteRoute.ts (TASK-320, TASK-331: the figure
  // drawn by hand on the map)
  "Edit the drawing": "Editar el dibujo",
  Erase: "Borrar",
  Drawing: "Dibujo",
  "Rub a line to erase that piece. A piece cut off joins the drawing with a dash.":
    "Pasa el dedo por una línea para borrar ese trozo. Un trozo separado se une al dibujo con una línea discontinua.",
  // src/imports/, activities/RunEnd.tsx, feed/FeedPost.tsx (TASK-312 B:
  // «Add past activity» from a GPX, TCX or FIT file, «Imported»)
  "Add past activity": "Añadir una actividad pasada",
  "From a file": "Desde un archivo",
  "GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…":
    "GPX, TCX, FIT o IGC de Strava, Garmin, Komoot…",
  "Export the activity as a file from the other app or its website, save it in Files, then pick it here.":
    "Exporta la actividad como archivo desde la otra app o su web, guárdala en Archivos y elígela aquí.",
  Imported: "Importada",
  "Imported activities don't count for Play.":
    "Las actividades importadas no cuentan para el juego.",
  "This file is not GPX, TCX, FIT or IGC.": "Este archivo no es GPX, TCX, FIT ni IGC.",
  "This file has no times: it is a route, not an activity.":
    "Este archivo no tiene horas: es una ruta, no una actividad.",
  "This file has no positions.": "Este archivo no tiene posiciones.",
  "This file is too big (over 25 MB).":
    "Este archivo es demasiado grande (más de 25 MB).",
  "Activities before 2020 cannot be added.":
    "No se pueden añadir actividades anteriores a 2020.",
  "Already in My activities.": "Ya está en Mis actividades.",
  // The attachments of the private messages (TASK-333).
  "📷 Photo": "📷 Foto",
  "🎬 Video": "🎬 Vídeo",
  "🗺️ Drawing": "🗺️ Dibujo",
  Photo: "Foto",
  Video: "Vídeo",
  "This video has expired.": "Este vídeo ha caducado.",
  "Video, {duration}": "Vídeo, {duration}",
  "Drawing: {title}, {distance}": "Dibujo: {title}, {distance}",
  "Add a photo, a video or a drawing": "Añade una foto, un vídeo o un dibujo",
  "Add a message…": "Añade un mensaje…",
  "Couldn't send. Tap to try again.":
    "No se ha enviado. Toca para volver a intentarlo.",
  "This video is longer than {seconds} seconds. Choose a shorter one.":
    "Este vídeo dura más de {seconds} segundos. Elige uno más corto.",
  "This video is too large: at most {mb} MB. Choose a shorter one.":
    "Este vídeo es demasiado grande: como máximo {mb} MB. Elige uno más corto.",
  "Too many videos today. Try again tomorrow.":
    "Hoy ya hay demasiados vídeos. Vuelve a intentarlo mañana.",
  "Too many photos today. Try again tomorrow.":
    "Hoy ya hay demasiadas fotos. Vuelve a intentarlo mañana.",
  "Videos can't be sent right now. Try again later.":
    "Ahora no se pueden enviar vídeos. Vuelve a intentarlo más tarde.",
  // The Apple Watch (TASK-370 part B3a).
  "Send to watch": "Enviar al reloj",
  "Sent to your watch": "Enviado al reloj",
  "Your activity from the watch is ready": "Tu actividad del reloj está lista",
  "Open MuW to save it.": "Abre MuW para guardarla.",
  "From your Apple Watch": "Desde tu Apple Watch",
  Open: "Abrir",
  "Send a route from MuW on your iPhone": "Envía una ruta desde MuW en el iPhone",
  "Off route": "Fuera de la ruta",
  Arrived: "Llegada",
  "Reach the route to start": "Llega a la ruta para empezar",
  "To the {letter}": "Hacia la {letter}",
  "Next part": "Siguiente parte",
  // The drawings of the private messages (TASK-333 part C).
  "Send to a friend": "Enviar a amigos",
  "Send to…": "Enviar a…",
  "Search people": "Buscar personas",
  "Sent to {name}.": "Enviado a {name}.",
  "Send a drawing": "Enviar un dibujo",
  "Photos, videos and drawings can be sent once {name} accepts your message.":
    "Podrás enviar fotos, vídeos y dibujos cuando {name} acepte tu mensaje.",

  // src/profile/BadgeRow.tsx (TASK-341: the badges of a profile)
  "First drawing": "Primer dibujo",
  "10 drawings": "10 dibujos",
  "{distance} drawing": "Dibujo de {distance}",
  "Not earned yet: {badge}": "Aún no conseguido: {badge}",
  // src/messages/messageTime.ts, ConversationList.tsx (TASK-353: times in the chat)
  Today: "Hoy",
  Yesterday: "Ayer",
  "{day} {month}": "{day} {month}",
  "{day} {month} {year}": "{day} {month} {year}",
  "{name}, {count} new messages: {text}": "{name}, {count} mensajes nuevos: {text}",

  // The tabs of «Feed» (TASK-362).
  All: "Todos",
  "Follow people to see their drawings here.":
    "Sigue a otras personas para ver aquí sus dibujos.",
  "Find people to follow": "Buscar personas a las que seguir",
  "The people you follow have not published anything yet.":
    "Las personas a las que sigues aún no han publicado nada.",
  "Couldn't load the Feed.": "No se pudo cargar el Feed.",
  // src/screens/FeedScreen.tsx: «All» without examples (2026-11-22)
  "Log in from Profile to see the activities.":
    "Inicia sesión desde el Perfil para ver las actividades.",
  "Nobody has published anything yet.": "Nadie ha publicado nada todavía.",

  // src/route/runTime.ts (TASK-361: the time under the distance of «Draw»)
  "≈ {time} at {pace}": "≈ {time} a {pace}",
  "≈ {time} at {pace} (a usual pace)": "≈ {time} a {pace} (un ritmo habitual)",

  // src/route/ShapePreview.tsx (TASK-361: the shape to scale)
  "{name}, about {size} on the map": "{name}, unos {size} en el mapa",

  // src/route/ShapeGrid.tsx (TASK-361: the shapes in two rows)
  "Show fewer shapes": "Mostrar menos formas",
  "See all {count} shapes": "Ver las {count} formas",
  "Show fewer": "Mostrar menos",
  "See all": "Ver todas",

  // src/route/SurprisePill.tsx (TASK-448: «Surprise me»)
  "Surprise me": "Sorpréndeme",

  // src/route/DistanceDial.tsx (TASK-361: the distance by half a km)
  "Tap to type the distance": "Toca para escribir la distancia",

  // src/screens/RunNoRouteButton.tsx (TASK-361)
  "Records the run without drawing a route first":
    "Graba la carrera sin dibujar antes una ruta",

  // src/route/drawLabel.ts (TASK-361: the words of «Draw route»)
  "Draw a {distance} {name}": "Dibujar: {name} de {distance}",
  "Draw “{word}”, {distance}": "Dibujar «{word}», {distance}",
  "Draw the picture, {distance}": "Dibujar la imagen, {distance}",

  // src/route/OtherShapeField.tsx (TASK-361: «Type another shape»)
  "Type another shape": "Escribe otra forma",
  "Write a shape that is not among the tiles":
    "Escribe una forma que no está entre las casillas",

  // src/route/RoutePanel.tsx (TASK-361 part B: the steps of «Draw»)
  "WHAT YOU DRAW": "QUÉ DIBUJAS",
  "Write a word, e.g. CIAO": "Escribe una palabra, p. ej. CIAO",

  // src/explore/RideItYourself.tsx (TASK-364)
  "RIDE IT YOURSELF": "RECÓRRELO EN BICI",
  "Routes drawn by MuW. Nobody has ridden them yet.":
    "Rutas dibujadas por MuW. Nadie las ha recorrido todavía.",
  "By bike": "En bici",
  Bat: "Murciélago",
  Madrid: "Madrid",
  Turin: "Turín",

  // src/search (TASK-344 part B: the search of «Feed»'s lens)
  "Search drawings, people, places": "Busca dibujos, personas, lugares",
  Clear: "Borrar",
  People: "Personas",
  Routes: "Rutas",
  Filters: "Filtros",
  "Recent searches": "Búsquedas recientes",
  Categories: "Categorías",
  "Featured drawings": "Dibujos destacados",
  Animals: "Animales",
  Hearts: "Corazones",
  Words: "Palabras",
  Symbols: "Símbolos",
  Emoji: "Emoji",
  Place: "Lugar",
  "Town or region": "Ciudad o región",
  Complexity: "Complejidad",
  Simple: "Sencilla",
  Medium: "Media",
  Complex: "Compleja",
  "Sort by": "Ordenar por",
  "Most recent": "Más recientes",
  Longest: "Más largos",
  "Most popular": "Más populares",
  "Up to {distance}": "Hasta {distance}",
  "Over {distance}": "Más de {distance}",
  Reset: "Restablecer",
  "No drawings found": "No se encontraron dibujos",
  "Try other words, or change the filters.":
    "Prueba otras palabras o cambia los filtros.",

  // src/feed/PostSheet.tsx, PostSettings.tsx, postSections.ts (TASK-410: approved 2026-11-07)
  Like: "Me gusta",
  "Edit & run": "Editar y correr",
  "Post settings": "Ajustes de la publicación",
  Summary: "Resumen",
  // src/feed/postSections.ts (TASK-410 part D: approved 2026-11-07)
  "Fastest km": "Km más rápido",
  "Fastest mile": "Milla más rápida",
  "Avg cadence": "Cadencia media",
  "Elevation gain": "Desnivel positivo",
  Splits: "Parciales",
  Mile: "Milla",
  "Fastest: km {n} · {pace}": "El más rápido: km {n} · {pace}",
  "Fastest: mile {n} · {pace}": "El más rápido: milla {n} · {pace}",
  Elevation: "Altimetría",
  "Elevation along the route, from {min} to {max} m":
    "Altitud a lo largo de la ruta, de {min} a {max} m",
  "Heart rate": "Pulso",
  Average: "Media",
  Max: "Máx.",

  // src/feed/muwLabel.ts (TASK-365: the routes MuW draws, labels approved)
  "Route created by MuW – ride it yourself": "Ruta creada por MuW – recórrela tú",
  "Route created by MuW – run it yourself": "Ruta creada por MuW – córrela tú",
  "Route created by MuW – paddle it yourself":
    "Ruta creada por MuW – recórrela remando",

  // src/social/composer (TASK-348: the post composer, texts approved with «Approvo così»)
  "Your post": "Tu publicación",
  "Hold and drag to reorder": "Mantén pulsado y arrastra para cambiar el orden",
  "Move left": "Mover a la izquierda",
  "Move right": "Mover a la derecha",
  Layout: "Diseño",
  "Drawing in the corner": "Dibujo en la esquina",
  "Line on the photo": "Línea sobre la foto",
  "Half and half": "Mitad y mitad",
  "Photo in the corner": "Foto en la esquina",
  "Up to 10 in a post.": "Hasta 10 en una publicación.",
  "Could not prepare this photo. Try again.":
    "No se ha podido preparar esta foto. Inténtalo de nuevo.",
  // src/share/StyleRow.tsx, videoStyle.ts (TASK-351 part C: the video's styles)
  Style: "Estilo",
  Night: "Noche",
  Day: "Día",
  // src/bell/BellButton.tsx, BellOverlay.tsx (TASK-367 part C: the bell)
  Notifications: "Notificaciones",
  "Notifications, {count} new": "Notificaciones, {count} nuevas",
  "No notifications yet. Reactions, comments, follows and tags will show up here.":
    "Aún no hay notificaciones. Aquí aparecerán reacciones, comentarios, seguimientos y etiquetas.",
  // src/profile/Vo2MaxRow.tsx, OwnVo2Max.tsx, settings/Vo2MaxSetting.tsx (TASK-397 part B: the VO₂ max, texts approved)
  "VO₂ max": "VO₂ máx",
  "Estimate from your {distance}": "Estimación a partir de tu {distance}",
  "Estimate from their {distance}": "Estimación a partir de su {distance}",
  "Show your VO₂ max?": "¿Mostrar tu VO₂ máx?",
  "Everyone who can see your profile will see it. You can turn it off in Settings.":
    "Lo verá cualquiera que pueda ver tu perfil. Puedes desactivarlo en Ajustes.",
  "Show it": "Mostrarlo",
  "Only you see this": "Solo lo ves tú",
  "Show VO₂ max on my profile": "Mostrar el VO₂ máx en mi perfil",
  // src/ski/ResortList.tsx, ResortPage.tsx, ResortWeather.tsx (TASK-406 part C:
  // the ski resorts of «Search», texts approved)
  "Ski resorts": "Estaciones de esquí",
  "Near you": "Cerca de ti",
  "No ski resort with this name.": "Ninguna estación con este nombre.",
  "Lifts@@resort": "Remontes",
  Pistes: "Pistas",
  Novice: "Principiantes",
  Easy: "Fáciles",
  Intermediate: "Intermedias",
  Advanced: "Difíciles",
  Expert: "Expertos",
  Freeride: "Freeride",
  Website: "Sitio web",
  Base: "Base",
  "Top@@resort": "Cima",
  "Next 24 hours": "Próximas 24 horas",
  "Fresh snow": "Nieve nueva",
  "Estimated from the forecast, not a snow report.":
    "Estimada a partir del pronóstico, no es un parte de nieve.",
  "Weather unavailable right now.": "Tiempo no disponible en este momento.",
  "Older forecast: MET Norway is not answering.":
    "Pronóstico más antiguo: MET Norway no responde.",
  // src/sportSigns/WeatherIcon.tsx (TASK-510 part C): the sky of an hour,
  // read by VoiceOver in place of its emoji («Snow» is above)
  "Clear@@weather": "Despejado",
  "Partly cloudy": "Parcialmente nublado",
  Cloudy: "Nublado",
  "Light rain": "Llovizna",
  Rain: "Lluvia",
  Sleet: "Aguanieve",
  Thunder: "Tormenta",
  Fog: "Niebla",
  "Weather: MET Norway (CC BY 4.0) · Resorts: OpenSkiMap.org, © OpenStreetMap contributors":
    "Tiempo: MET Norway (CC BY 4.0) · Estaciones: OpenSkiMap.org, © colaboradores de OpenStreetMap",
  // src/ski/DayResort.tsx, DayChoices.tsx, SkiDayLine.tsx, screens/SnowFinishCard.tsx
  // (TASK-406 part D2: the day of skiing, texts approved on 2026-11-08)
  "Where are you skiing?": "¿Dónde estás esquiando?",
  "Change@@resort": "Cambiar",
  "No ski resort nearby": "Ninguna estación de esquí cerca",
  "{temperature} now · {snow} fresh snow":
    "{temperature} ahora · {snow} de nieve nueva",
  Total: "Total",
  "How was the snow?": "¿Cómo estaba la nieve?",
  Powder: "Polvo",
  Groomed: "Pisada",
  Icy: "Helada",
  Spring: "Primavera",
  Heavy: "Pesada",
  "Your gear": "Tu equipo",
  "Ski or snowboard, brand and model": "Esquí o snowboard, marca y modelo",
  Resort: "Estación",
  Snow: "Nieve",
  Gear: "Equipo",
  // src/ski/ResortList.tsx, ResortSnow.tsx, ResortPosts.tsx (TASK-406 part D3b:
  // the resort's page, texts approved on 2026-11-08)
  "Your resorts": "Tus estaciones",
  "Snow today": "Nieve de hoy",
  "{snow} ×{days}": "{snow} ×{days}",
  "Marked by the members in the last 24 hours.":
    "Indicada por los miembros en las últimas 24 horas.",
  "Members' days here": "Las jornadas de los miembros aquí",

  // src/liveShare/LiveShareButton.tsx (TASK-424 part B1; «Not now» above)
  "Share live": "Compartir en directo",
  "Sharing live": "Compartiendo en directo",
  "Sign in to share live": "Inicia sesión para compartir en directo",
  "Share this activity live": "Compartir esta actividad en directo",
  "Anyone with the link can follow you on a web page, without the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain, calories and your heart rate when a watch sends it.":
    "Cualquiera que tenga el enlace puede seguirte en una página web, sin la app: tu posición exacta en el mapa, el recorrido hecho, distancia, tiempo, ritmo o velocidad, desnivel, calorías y tu pulso cuando un reloj lo envía.",
  "The link stops working one hour after you finish, or as soon as you stop sharing. Then your positions are deleted.":
    "El enlace deja de funcionar una hora después de terminar, o en cuanto dejas de compartir. Después se borran tus posiciones.",
  "Share link": "Compartir enlace",
  "Follow my activity live on MuW: {url}":
    "Sigue mi actividad en directo en MuW: {url}",
  "Stop sharing?": "¿Dejar de compartir?",
  "The link stops working now.": "El enlace deja de funcionar ahora.",
  "Stop sharing": "Dejar de compartir",
  "Keep sharing": "Seguir",
  "Couldn't create the link. Try again.":
    "No se ha podido crear el enlace. Inténtalo de nuevo.",
  // src/explore/ExploreScreen.tsx, FartherAway.tsx, AskLine.tsx (TASK-420: every
  // drawing of the catalog in «Explore», the nearest first)
  "{count} drawings in {cities} cities · the nearest first":
    "{count} dibujos en {cities} ciudades · primero los más cercanos",
  "{count} drawings in {cities} city · the nearest first":
    "{count} dibujos en {cities} ciudad · primero los más cercanos",
  "{count} drawing in {cities} city": "{count} dibujo en {cities} ciudad",
  "{count} drawings · the nearest first": "{count} dibujos · primero los más cercanos",
  "within {distance} · {count}": "a menos de {distance} · {count}",
  "FARTHER AWAY": "MÁS LEJOS",
  "{count} drawing · by city": "{count} dibujo · por ciudad",
  "{count} drawings · by city": "{count} dibujos · por ciudad",
  "Ask for a route": "Pedir una ruta",
  "Famous places, best views, food… in any city":
    "Lugares famosos, vistas, comida… en cualquier ciudad",
  "The rest could not load.": "El resto no se pudo cargar.",
  "Loading more…": "Cargando más…",
  // src/share/CharacterRow.tsx, MyImageChoices.tsx (TASK-417: the runner's
  // own image in place of the animal, texts approved, choice 5)
  "My image": "Mi imagen",
  "Choose a photo": "Elegir una foto",
  "Remove image": "Quitar la imagen",
  "Your image stays on this phone. It leaves only in the video you share.":
    "Tu imagen se queda en el móvil. Solo sale en el vídeo que compartes.",
  "This image can't be read. The video goes out without it.":
    "Esta imagen no se puede leer. El vídeo sale sin ella.",
  "Anyone with the link can follow you on a web page, without the app: time, lengths or exercise, calories and your heart rate when a watch sends it.":
    "Cualquiera que tenga el enlace puede seguirte en una página web, sin la app: tiempo, largos o ejercicio, calorías y tu pulso cuando un reloj lo envía.",

  // src/skimode/, settings/SportButton.tsx (TASK-429 part A: the ski mode)
  "Days@@ski": "Jornadas",
  Resorts: "Estaciones",
  "Your days": "Tus jornadas",
  "Ski mode": "Modo esquí",
  "Turns MuW into your ski app": "Convierte MuW en tu app de esquí",
  "Choose another sport to go back to MuW as always.":
    "Elige otro deporte para volver a MuW de siempre.",
  "Log in to see your days.": "Inicia sesión para ver tus jornadas.",
  "No days on the snow yet.": "Aún no hay jornadas en la nieve.",

  // src/trainingmode/, settings/SportButton.tsx (TASK-490 part A: the training mode)
  "Training mode": "Modo entrenamiento",
  "Turns MuW into your training app": "Convierte MuW en tu app de entrenamiento",
  Workouts: "Entrenamientos",
  "Log in to keep your plans and see your workouts.":
    "Inicia sesión para guardar tus rutinas y ver tus entrenamientos.",
  Exercises: "Ejercicios",
  "Find an exercise": "Buscar un ejercicio",
  "Workout at the gym": "Entrenamiento en el gimnasio",

  // src/trainingmode/ (TASK-490 part B: the body of the week)
  "of your body trained": "de tu cuerpo entrenado",
  "{percent}% of your body trained this week.":
    "{percent} % de tu cuerpo entrenado esta semana.",
  "10 sets or more: {muscles}.": "10 series o más: {muscles}.",
  "5 to 9 sets: {muscles}.": "De 5 a 9 series: {muscles}.",
  "1 to 4 sets: {muscles}.": "De 1 a 4 series: {muscles}.",

  // src/skimode/ (TASK-429 part B: the day of skiing, its legend and its parts)
  "Runs@@ski": "Descensos",
  Legend: "Leyenda",
  "Descents · solid, numbered": "Descensos · línea continua, numerados",
  "Lifts · dashed, L1, L2…": "Remontes · discontinuo, L1, L2…",
  Lift: "Remonte",
  "{speed} top": "{speed} máx.",
  "Stopped {minutes} min": "Parada {minutes} min",

  // src/skimode/ (TASK-429 part C: the season and the saved day)
  "Season {years}": "Temporada {years}",
  "Vertical this season": "Desnivel de la temporada",
  "On snow": "En la nieve",
  "Piste without a name": "Pista sin nombre",
  // TASK-415 part B: ski touring, its phases and its VAM (approved 2026-11-11).
  "Ski touring": "Esquí de travesía",
  Phase: "Fase",
  Climb: "Subida",
  Descent: "Bajada",
  Changeover: "Cambio de pieles",
  "VAM 5 min": "VAM 5 min",
  Altitude: "Altitud",
  "Elev. loss": "Desnivel neg.",
  "Time up": "Tiempo de subida",
  "Time down": "Tiempo de bajada",
  "Avg VAM": "VAM media",
  "Max altitude": "Alt. máx.",
  Phases: "Fases",
  "Climb {n}": "Subida {n}",
  "Descent {n}": "Bajada {n}",
  "Lift {n}": "Remonte {n}",
  "Skins off": "Pieles fuera",
  "Skins on": "Pieles puestas",
  "Climbed: {metres} m": "Desnivel: {metres} m",
  "{phase}, from {time}, for {duration}":
    "{phase}, desde las {time}, durante {duration}",
  "No heights from the phone: no phases for this tour.":
    "El teléfono no dio altitudes: no hay fases para esta salida.",

  // src/activities/ (TASK-462: the calendar of every sport)
  Calendar: "Calendario",
  "Last 12 months": "Últimos 12 meses",
  "{count} activity": "{count} actividad",
  "{count} activities": "{count} actividades",

  // src/settings/sport.ts, src/air/ (TASK-305 part R2, approved by the user on 2026-11-12)
  "Record your flight": "Registra tu vuelo",
  "Before you fly": "Antes de volar",
  "MuW is not a certified flight instrument. Its numbers come from the phone's GPS: they can be late or wrong. Fly with your licence and your judgement, and keep a backup instrument.":
    "MuW no es un instrumento de vuelo certificado. Sus datos vienen del GPS del teléfono: pueden llegar con retraso o ser erróneos. Vuela con tu licencia y tu criterio, y lleva un instrumento de reserva.",
  "Got it": "Entendido",
  Vario: "Variómetro",
  "Flight time": "Tiempo de vuelo",
  "Your flight": "Tu vuelo",
  "No shapes in the air yet: MuW records your flight.":
    "Todavía no hay formas en el aire: MuW registra tu vuelo.",
  "White: where you flew.": "Blanco: por donde volaste.",

  // src/profile/FirstStep.tsx, BadgesSection.tsx (TASK-457: a new profile)
  "Your first drawing": "Tu primer dibujo",
  "Start from a route that already draws a shape near you.":
    "Empieza con una ruta que ya dibuja una forma cerca de ti.",
  "Find a route near you": "Buscar una ruta cerca de ti",
  "Record a run with MuW and publish its drawing.":
    "Graba una carrera con MuW y publica su dibujo.",
  "Publish 10 drawings of runs recorded with MuW.":
    "Publica 10 dibujos de carreras grabadas con MuW.",
  "Publish the drawing of a run of {distance} or more.":
    "Publica el dibujo de una carrera de {distance} o más.",
  // «Sleep last night» in a post (TASK-467 part B2): src/health/sleepText.ts,
  // SleepRunEnd.tsx, SleepCard.tsx
  "Sleep last night": "Sueño de anoche",
  "Shown in this post. Turn it off to keep it to yourself.":
    "Se ve en esta publicación. Apágalo para guardártelo.",
  "Sleep score": "Puntuación del sueño",
  "Poor@@sleep": "Deficiente",
  "Fair@@sleep": "Aceptable",
  "Good@@sleep": "Bueno",
  "Very good@@sleep": "Muy bueno",
  "Excellent@@sleep": "Excelente",
  "Awake@@sleep": "Despierto",
  "REM@@sleep": "REM",
  "Light@@sleep": "Ligero",
  "Deep@@sleep": "Profundo",
  "Worked out by MuW from Apple Health data. It can differ from the score in the Health app.":
    "Calculada por MuW con los datos de Apple Salud. Puede ser distinta de la puntuación de la app Salud.",
  // TASK-305 part R5b: under «Record your flight» (approved 2026-11-12).
  "Your flights": "Tus vuelos",
  "{count} flight · {time}": "{count} vuelo · {time}",
  "{count} flights · {time}": "{count} vuelos · {time}",
  "No flights this month": "Ningún vuelo este mes",
  "Your best flights": "Tus récords de vuelo",
  "Longest flight": "Vuelo más largo",
  "Farthest flight": "Vuelo más lejano",
  "Ready to fly": "Listo para despegar",
  "Waiting for GPS…": "Esperando el GPS…",
  "GPS ready · ±{m} m": "GPS listo · ±{m} m",
  "Weak GPS · ±{m} m: wait in the open": "GPS débil · ±{m} m: espera al aire libre",
  "Share live at start": "Compartir en directo al empezar",
  "When the countdown ends, MuW makes the link and opens the share sheet.":
    "Al terminar la cuenta atrás, MuW crea el enlace y abre el menú para compartir.",
  // src/feed/PostShareSheet.tsx, src/messages/messagePost.ts, attachmentText.ts
  // (TASK-455: a post shared and sent in a message; texts approved 2026-11-12)
  "Poster and video": "Póster y vídeo",
  "Only people who follow {user} can open it.":
    "Solo quien sigue a {user} puede abrirla.",
  "by {user}": "de {user}",
  "This post is no longer available.": "Esta publicación ya no está disponible.",
  "🗺️ Post": "🗺️ Publicación",
  // src/settings/PostLinksSetting.tsx (TASK-455 part E)
  // «Approve followers» (TASK-459 part B): the name approved by the user on
  // 2026-11-28, the note on 2026-12-01.
  "Approve followers": "Aprobar seguidores",
  "Off: anyone can follow you at once and see your «Followers» posts. On: you accept each request.":
    "Apagado: cualquiera puede seguirte al momento y ver tus publicaciones para «Seguidores». Encendido: aceptas tú cada solicitud.",
  "Links to my posts": "Enlaces a mis publicaciones",
  "People who see your «Everyone» posts can share a link to them. Anyone with the link sees the drawing on the map, your username, the title, the sport and the distance, even without MuW. Turn this off and the links stop working.":
    "Quien ve tus publicaciones para «Todos» puede compartir su enlace. Quien tiene el enlace ve el dibujo en el mapa, tu nombre de usuario, el título, el deporte y la distancia, incluso sin MuW. Desactívalo y los enlaces dejan de funcionar.",
  // src/feed/AddToFeed.tsx and addToFeedEntries.ts (TASK-476, TASK-481:
  // the Feed's «+»; the English approved by the user, 2026-11-21).
  "Add to Feed": "Añadir al feed",
  "Record now": "Grabar ahora",
  "Start an activity now": "Empieza una actividad ahora",
  // src/feed/addToFeedEntries.ts and PastActivityPost.tsx (TASK-481 part F:
  // «Already recorded», an activity of «My activities» posted from the «+»).
  "Already recorded": "Ya registrada",
  "Post an activity from My activities": "Publica una actividad de Mis actividades",
  "Your activities not in the Feed yet, the latest first.":
    "Tus actividades que aún no están en el feed, la más reciente primero.",
  "All your activities are in the Feed already.":
    "Todas tus actividades ya están en el feed.",
  "Choose «Everyone» or «Followers» and it goes in the Feed.":
    "Elige «Todos» o «Seguidores» y va al feed.",
  // src/imports/PhotoPostForm.tsx, AddPastActivity.tsx and
  // src/feed/PhotoPostSettings.tsx (TASK-312 part C: posts of photos only;
  // the first three approved by the user, 2026-11-21, the deletion's with
  // the screenshots, 2026-11-22).
  "Photos only": "Solo fotos",
  "Up to 10 photos, also from Instagram": "Hasta 10 fotos, también de Instagram",
  "Add at least one photo.": "Añade al menos una foto.",
  "Delete this post? It cannot be undone.":
    "¿Eliminar esta publicación? No se puede deshacer.",
  "Delete post": "Eliminar publicación",
  // Snowshoes (TASK-413 parts B and C, ADR-0342): approved by the user,
  // 2026-11-08 and 2026-11-12.
  Snowshoes: "Raquetas",
  "Off-trail on snow: check the avalanche bulletin first.":
    "Fuera de sendero en la nieve: consulta antes el boletín de aludes.",
  "Before you head out on snowshoes": "Antes de salir con raquetas",
  "Check the avalanche bulletin and the weather before you go. MuW does not know them.":
    "Consulta el boletín de aludes y el tiempo antes de salir. MuW no los conoce.",
  "The route avoids slopes over 25°, woods, pistes and rock. That does not make it safe: an avalanche can come from above.":
    "La ruta evita las pendientes de más de 25°, los bosques, las pistas y las rocas. Eso no la hace segura: un alud puede venir desde arriba.",
  "Stay off the pistes and follow the local rules: parks, reserves, wildlife quiet zones, private land. MuW does not know them all.":
    "No camines por las pistas y respeta las normas del lugar: parques, reservas, zonas de tranquilidad para la fauna, terrenos privados. MuW no las conoce todas.",
  "Never go alone, tell someone where you are going, and turn back if the snow or the weather changes.":
    "No vayas solo, dile a alguien adónde vas y da la vuelta si la nieve o el tiempo cambian.",
  "There is no open snow near this start. Start within 2 km of open snow, away from towns, woods and pistes.":
    "No hay nieve abierta cerca de esta salida. Sal a menos de 2 km de nieve abierta, lejos de pueblos, bosques y pistas.",
  "There is no open snow near this start. Start within 1 mile of open snow, away from towns, woods and pistes.":
    "No hay nieve abierta cerca de esta salida. Sal a menos de 1 milla de nieve abierta, lejos de pueblos, bosques y pistas.",
  "This shape does not fit on the snow here at this distance. It fits at about {km} km.":
    "Esta forma no cabe en la nieve aquí a esta distancia. Cabe a unos {km} km.",
  "This shape does not fit on the snow here at this distance. It fits at about {mi} mi.":
    "Esta forma no cabe en la nieve aquí a esta distancia. Cabe a unos {mi} mi.",
  "This shape does not fit on the snow here. Try a shorter distance, another shape, or another start:":
    "Esta forma no cabe en la nieve aquí. Prueba una distancia más corta, otra forma u otra salida:",
  "{name} · on the snow · target {km} km": "{name} · en la nieve · objetivo {km} km",
  "{name} · on the snow · target {mi} mi": "{name} · en la nieve · objetivo {mi} mi",
  "White: where you walked.": "Blanco: donde caminaste.",
  // TASK-305 part R6b: on foot and in the air (approved 2026-11-12).
  "In the air": "En el aire",
  "MuW switches by itself; touch to correct it.":
    "MuW cambia solo; toca para corregir.",
  "On foot {foot} · In the air {air}": "A pie {foot} · En el aire {air}",
  // src/liveShare/ (TASK-468 part B1: «Send in MuW», the heart rate, the
  // live in the app; en and it approved by the user 2026-11-12)
  "Send in MuW": "Enviar en MuW",
  "Show my heart rate": "Mostrar mi frecuencia cardiaca",
  "Off: nobody sees your heart rate. On: they see it when a watch sends it.":
    "Desactivado: nadie ve tu frecuencia cardiaca. Activado: la ven cuando un reloj la envía.",
  "Choose who gets your live": "Elige quién recibe tu directo",
  "They can follow you in the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain and calories.":
    "Te siguen en la app: tu posición exacta en el mapa, el recorrido hecho, distancia, tiempo, ritmo o velocidad, desnivel y calorías.",
  "Send ({count})": "Enviar ({count})",
  "Live ended": "Directo terminado",
  "Finished · {distance} · {time}": "Terminado · {distance} · {time}",
  "No update since {time}": "Sin actualizaciones desde las {time}",
  "Updated {seconds} s ago": "Actualizado hace {seconds} s",
  "LIVE · {sport} · {distance}": "EN DIRECTO · {sport} · {distance}",
  "🔴 Live": "🔴 En directo",
  // The «Sleep» card of the profile (TASK-467 part B3): src/profile/OwnSleep.tsx
  // («On your profile» is with the prizes, «Only you see this» with the VO₂ max)
  "Show my sleep from Apple Health": "Mostrar mi sueño de Apple Salud",
  "MuW works out a sleep score from your Apple Health sleep data.":
    "MuW calcula una puntuación del sueño con tus datos de sueño de Apple Salud.",
  "Share your sleep?": "¿Compartir tu sueño?",
  "Your score, hours slept and sleep stages show on your profile, to everyone who can see it.":
    "Tu puntuación, las horas dormidas y las fases del sueño se ven en tu perfil, para cualquiera que pueda verlo.",
  "No sleep data for last night in Apple Health.":
    "No hay datos de sueño de anoche en Apple Salud.",
  "MuW can't read your sleep. Allow it in the Health app: your profile › Apps › MuW.":
    "MuW no puede leer tu sueño. Permítelo en la app Salud: tu perfil › Apps › MuW.",
  "Stop sharing@@sleep": "Dejar de compartir",

  // src/share/SharePost.tsx (TASK-525; the old sheet gone in TASK-529 B4)
  "Photo with track": "Foto con recorrido",
  "Change photo": "Cambiar foto",
  // src/settings/TrackPhotosRow.tsx (TASK-525 part C)
  "Photos of my activities": "Fotos de mis actividades",
  "People who can see your posts can share a photo with your track, your username, the distance and the time. Turn this off and they can't.":
    "Quien puede ver tus publicaciones puede compartir una foto con tu recorrido, tu nombre de usuario, la distancia y el tiempo. Desactívalo y ya no podrá.",
  Sticker: "Sticker",
  "Tap Copy, then paste it on your photo in an Instagram Story.":
    "Toca Copiar y luego pégalo sobre tu foto en una historia de Instagram.",

  // src/sports/alpinism.ts, src/mountain/climbNotice.ts (TASK-463 part B, approved by the user on 2026-11-12)
  Mountaineering: "Alpinismo",
  "No shapes up a mountain: MuW records your day.":
    "Sin formas en la montaña: MuW registra tu jornada.",
  // The sport of TASK-475 (ADR-0386): src/sports/stretching.ts.
  Stretching: "Estiramientos",
  // «Draw» with the sport «Stretching» (TASK-475 part B), approved by the
  // user on 2026-11-21.
  "Start stretching": "Empezar a estirar",
  "Before you climb": "Antes de subir",
  "MuW records your climb and shares it: it does not guide you. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW registra tu ascensión y la comparte: no te guía. Ve con tu equipo, tu experiencia y tu criterio, y revisa las condiciones antes de salir.",
  // TASK-305 part R6c: the map of a race (approved 2026-11-12).
  "White: on foot. Yellow: in the air.": "Blanco: a pie. Amarillo: en el aire.",
  // src/liveShare/ (TASK-468 part B2a: the «Live» row, «Live in the Feed»,
  // the stop of a share without a link; en and it approved 2026-11-12)
  "Live in the Feed": "Directo en el Feed",
  "Who can follow": "Quién puede seguirte",
  "Remind me": "Avísame",
  "We'll notify you when it starts.": "Te avisamos cuando empiece.",
  "Nobody can follow you any more.": "Ya nadie puede seguirte.",
  "Live · {day} {time} · {title}": "Directo · {day} {time} · {title}",
  // src/liveShare/ (TASK-468 part B2b1: «Plan a live», the start of a
  // planned live; en and it approved 2026-11-12, «Plan» and the error on 2026-11-18)
  "Plan a live": "Programar un directo",
  "Name (e.g. Milano Marathon)": "Nombre (p. ej. Milano Marathon)",
  "Day and time": "Día y hora",
  'Start live "{title}"?': "¿Iniciar el directo «{title}»?",
  "Your followers can follow you now.": "Tus seguidores pueden seguirte ahora.",
  "Everyone can follow you now.": "Todos pueden seguirte ahora.",
  "Start live": "Iniciar el directo",
  "Not this time": "Esta vez no",
  Plan: "Programar",
  "Couldn't plan the live. Try again.":
    "No se pudo programar el directo. Inténtalo de nuevo.",
  // src/liveShare/plannedPost.ts (TASK-468 part B2b2: the live becomes the
  // post; en and it approved by the user 2026-11-12)
  "Post it in the Feed?": "¿Publicarlo en el Feed?",
  "Your live becomes the post of this activity.":
    "Tu directo se convierte en la publicación de esta actividad.",
  "Don't post": "No publicar",
  // Group runs (TASK-309 part B; it from the proposal, de/es/fr for the user's yes).
  "Create group run": "Crear carrera en grupo",
  "New group run": "Nueva carrera en grupo",
  "Where exactly": "Dónde exactamente",
  Notes: "Notas",
  "e.g. MUSE entrance": "p. ej. entrada del MUSE",
  "Pace, what to bring…": "Ritmo, qué llevar…",
  "Meet in a public place, never at your home. MuW doesn't organise or check group runs. Everyone on MuW is 16 or older.":
    "Quedad en un lugar público, nunca en tu casa. MuW no organiza ni controla las carreras en grupo. En MuW todos tienen al menos 16 años.",
  Publish: "Publicar",
  "Group runs": "Carreras en grupo",
  "1 going": "1 participante",
  "{count} going": "{count} participantes",
  "I'm going": "Voy",
  "You're going": "Vas",
  "Not going": "Ya no voy",
  Organiser: "Organiza",
  "Cancel group run": "Cancelar la carrera en grupo",
  "Cancel this group run? Everyone going gets a notice.":
    "¿Cancelar esta carrera en grupo? Quien vaya recibirá un aviso.",
  Cancelled: "Cancelada",
  Over: "Terminada",
  Past: "Pasadas",
  // src/air/ (TASK-479 part B1: the flight screen; notices and texts approved by the user on 2026-11-21)
  "Flight screen": "Pantalla de vuelo",
  "GPS altitude": "Altitud GPS",
  "Above takeoff": "Sobre el despegue",
  "Average vario": "Vario medio",
  "Thermal average": "Media de térmica",
  "Thermal gain": "Ganancia en térmica",
  "Ground speed": "Velocidad sobre el suelo",
  Track: "Rumbo",
  "Glide ratio": "Planeo",
  Wind: "Viento",
  "Thermal assistant": "Asistente de térmica",
  Takeoff: "Despegue",
  Clock: "Hora",
  "GPS accuracy": "Precisión GPS",
  Live: "En directo",
  "Last 10 min": "Últimos 10 min",
  Thermal: "Térmica",
  XC: "XC",
  Minimal: "Mínimo",
  Look: "Aspecto",
  Sunlight: "Pleno sol",
  "Hold to unlock": "Mantén pulsado para desbloquear",
  Lock: "Bloquear",
  "Not sharing": "Sin compartir",
  "From {bearing} · {minutes} min ago": "Desde {bearing} · hace {minutes} min",
  "GPS numbers · not a certified instrument":
    "Datos del GPS · no es un instrumento certificado",
  // «Together» in «Edit video» (TASK-417 part D2b; approved by the user on 2026-11-08).
  Together: "Juntos",
  "Your run and the runs of the people tagged here, on the same clock.":
    "Tu carrera y las de las personas etiquetadas aquí, con el mismo reloj.",
  "No one tagged ran at the same time.": "Nadie etiquetado corrió a la misma hora.",
  "Up to 4 people in one video.": "Hasta 4 personas en un vídeo.",
  "Log in to see this drawing.": "Inicia sesión para ver este dibujo.",
  // src/air/ (TASK-479 part B2: the flight screen's editor; texts approved by the user on 2026-11-21)
  "Edit layout": "Editar diseño",
  "Page {n} of {count}": "Página {n} de {count}",
  Size: "Tamaño",
  Unit: "Unidad",
  "Add page": "Añadir página",
  "Remove page": "Quitar página",
  Duplicate: "Duplicar",
  "Back to preset": "Volver al ajuste inicial",
  "Undo every change to this layout?": "¿Deshacer todos los cambios de este diseño?",
  "Delete this layout?": "¿Eliminar este diseño?",
  "Send file": "Enviar archivo",
  "Load file": "Cargar archivo",
  "No room there.": "Ahí no hay sitio.",
  "No room on this page.": "No hay sitio en esta página.",
  "No room for another size.": "No hay sitio para otro tamaño.",
  "No room for another page.": "No hay sitio para otra página.",
  "No room for another layout.": "No hay sitio para otro diseño.",
  "This file is not a MuW layout.": "Este archivo no es un diseño de MuW.",
  "This layout is from a newer MuW: update the app.":
    "Este diseño es de un MuW más reciente: actualiza la app.",
  "MuW could not read this file.": "MuW no pudo leer este archivo.",
  "MuW could not share the file.": "MuW no pudo compartir el archivo.",
  // src/mapdraw/ (TASK-347 part C: a drawing anchored to the roads; texts approved by the user on 2026-11-22)
  "Snapping to roads…": "Ajustando a las calles…",
  "Roads follow your drawing: {percent}%": "Las calles siguen tu dibujo: {percent} %",
  "No roads here: this line stays as you drew it.":
    "Aquí no hay calles: la línea queda como la dibujaste.",
  // TASK-483 B: the history of an exercise at the gym.
  "Last time · {day}": "La última vez · {day}",
  History: "Historial",
  "Try {set}": "Prueba {set}",
  "Try {set} again": "Repite {set}",
  "{count} rep": "{count} repetición",
  "{count} reps": "{count} repeticiones",
  "Estimated max": "Máximo estimado",
  "Best set (reps)": "Mejor serie (reps)",
  "Longest set": "Serie más larga",
  Farthest: "Distancia máxima",
  "All time": "Todo",
  Records: "Récords",
  Heaviest: "Más peso",
  "Most reps": "Más repeticiones",
  "Best volume": "Mejor volumen",
  "Longest time": "Tiempo más largo",
  "{count} workout": "{count} entrenamiento",
  "{count} workouts": "{count} entrenamientos",
  PR: "PR",
  "Estimated from your sets of up to 12 reps.":
    "Estimado con tus series de hasta 12 repeticiones.",
  "No workouts in this period.": "Ningún entrenamiento en este periodo.",
  "No workouts with this exercise yet.":
    "Aún no hay entrenamientos con este ejercicio.",
  "From {low} to {high}, {count} workouts": "De {low} a {high}, {count} entrenamientos",
  // src/air/ (TASK-479 part C: the vario's sound; texts approved by the user on 2026-11-22)
  "Vario sound": "Sonido del vario",
  "Beeps from": "Pitidos desde",
  "Sink tone below": "Tono de descenso bajo",
  Volume: "Volumen",
  "From GPS: the sound comes 1–2 s after the climb.":
    "Desde el GPS: el sonido llega 1–2 s después del ascenso.",
  "Mute the vario": "Silenciar el vario",
  "Turn the vario sound on": "Activar el sonido del vario",

  // src/gear/ (TASK-486 part B, the gear), approved by the user on 2026-11-22
  Shoes: "Zapatillas",
  Skis: "Esquís",
  "Ski boots": "Botas de esquí",
  Snowboard: "Snowboard",
  Poles: "Bastones",
  Boots: "Botas",
  "Climbing shoes": "Pies de gato",
  Harness: "Arnés",
  Helmet: "Casco",
  Rope: "Cuerda",
  Crampons: "Crampones",
  "Ice axe": "Piolet",
  "Inline skates": "Patines en línea",
  Sail: "Vela",
  Board: "Tabla",
  Boat: "Barco",
  Wetsuit: "Neopreno",
  Paraglider: "Parapente",
  Wheelchair: "Silla de ruedas",
  Clothing: "Ropa",
  Backpack: "Mochila",
  Watch: "Reloj",
  "Add gear": "Añadir equipo",
  "Add your shoes, your bike, your skis and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Añade tus zapatillas, tu bici, tus esquís y todo lo que usas. Cada actividad en la que los llevas suma a sus kilómetros y sus horas.",
  "Past its limit": "Ha pasado su límite",
  Retired: "Retirado",
  Kind: "Tipo",
  Brand: "Marca",
  Model: "Modelo",
  "Your name for it": "Tu nombre para él",
  Bought: "Comprado",
  Month: "Mes",
  Year: "Año",
  "Month bought": "Mes de compra",
  "Year bought": "Año de compra",
  Note: "Nota",
  "Where you bought it, a race you ran in it…":
    "Dónde lo compraste, una carrera con él…",
  Limit: "Límite",
  "MuW tells you when it passes this.": "MuW te avisa cuando lo pase.",
  "Use by default for": "Úsalo por defecto para",
  "Activities of these sports start with it chosen.":
    "Las actividades de estos deportes empiezan con esto elegido.",
  "Hide from profile": "Ocultar del perfil",
  "Others don't see it. Its kilometres still count.":
    "Los demás no lo ven. Sus kilómetros siguen contando.",
  Retire: "Retirar",
  "Out of your choices, with its kilometres kept.":
    "Fuera de tus opciones, con sus kilómetros guardados.",
  "Delete this gear?": "¿Eliminar este equipo?",
  "Its photo goes too. Your activities stay.":
    "Su foto también se va. Tus actividades se quedan.",
  "Say the brand.": "Indica la marca.",
  "Write the month (1 to 12) and the year it was bought.":
    "Escribe el mes (1 a 12) y el año en que lo compraste.",
  "Write the limit as a number of {unit}.": "Escribe el límite como número de {unit}.",
  "These words can't be used. Try other words.":
    "Estas palabras no se pueden usar. Prueba con otras.",
  "Links and special characters can't be used here.":
    "Aquí no se pueden usar enlaces ni caracteres especiales.",

  // src/gym/GymByHand.tsx (TASK-484 B: a gym workout written by hand)
  "Gym workout": "Entrenamiento de gimnasio",
  Started: "Empezó a las",
  Duration: "Duración",
  "Pick a time before now.": "Elige una hora anterior a ahora.",
  "From a plan": "De un plan",
  "A workout you already did, written by hand":
    "Un entrenamiento que ya hiciste, escrito a mano",
  "Workouts written by hand don't count for Play, levels or the leaderboard.":
    "Los entrenamientos escritos a mano no cuentan para el juego, los niveles ni la clasificación.",
  // src/gear/GearPicker.tsx, ActivityGear.tsx (TASK-486 part C), approved by the user on 2026-11-23
  "Up to {count} items on an activity.": "Hasta {count} equipos por actividad.",
  "This activity is still on its way. Try again in a moment.":
    "Esta actividad todavía está en camino. Vuelve a intentarlo en un momento.",
  // src/gear/GearTagChoice.tsx (TASK-486 part F), approved by the user on 2026-11-23
  "From my gear": "De mi equipo",

  // src/feed/addToFeedEntries.ts (TASK-485 B2, English approved 2026-11-21)
  "Share one of your gym plans": "Comparte uno de tus planes de gimnasio",
  // src/feed/PlanPostFlow.tsx, PlanPostTile.tsx, PlanPostDetail.tsx (TASK-485 B, English approved 2026-11-21)
  "Choose a plan": "Elige un plan",
  "No plans yet: make one in Gym › Plans.":
    "Aún no tienes planes: crea uno en Gimnasio › Planes.",
  "Say something about this plan (optional)": "Di algo sobre este plan (opcional)",
  "Who sees it: {who}": "Quién lo ve: {who}",
  "Workout plan": "Plan de entrenamiento",
  "{count} day a week": "{count} día a la semana",
  "{count} days a week": "{count} días a la semana",
  "Use this plan": "Usar este plan",
  "Added to your plans": "Añadido a tus planes",
  "You already have 20 plans: delete one to add this.":
    "Ya tienes 20 planes: elimina uno para añadir este.",
  "Delete this post?": "¿Eliminar esta publicación?",
  "Copies already made stay with whoever made them.":
    "Las copias ya hechas se quedan con quien las hizo.",

  // The post of a night of sleep (TASK-467 part E).
  Sleep: "Sueño",
  "Already in the Feed": "Ya está en el Feed",
  "Remove post": "Quitar la publicación",
  "Last night's sleep score, from Apple Health":
    "La puntuación del sueño de anoche, de Apple Salud",
  "Your score, hours slept and sleep stages go in the Feed.":
    "Tu puntuación, las horas dormidas y las fases del sueño van al Feed.",
  // src/air/ (TASK-479 part A1: the flight map and the height above the ground; texts approved by the user on 2026-11-22)
  "Height above ground": "Altura sobre el suelo",
  "Heading up": "Rumbo arriba",
  "North up": "Norte arriba",
  "Show the map in 2D": "Mostrar el mapa en 2D",
  "Show the map in 3D": "Mostrar el mapa en 3D",
  // The plan that adapts (TASK-488): gym/AdaptQuestion.tsx, gym/GymPlans.tsx.
  "Easy@@feel": "Fácil",
  "Right@@feel": "Bien",
  "Hard@@feel": "Duro",
  "could do more": "podía más",
  "as planned": "como estaba previsto",
  "at my limit": "al límite",
  "Next time the plan adjusts to your answer.":
    "La próxima vez el plan se ajusta a tu respuesta.",
  "No answer? It goes on as planned.": "¿Sin respuesta? Sigue como estaba previsto.",
  "Easy: up we go": "Fácil: subimos",
  "Right: as planned": "Bien: como estaba previsto",
  "Hard: the same next time": "Duro: igual la próxima vez",
  "Hard again: one step back": "Otra vez duro: un paso atrás",
  "Change@@answer": "Cambiar",
  "Next {day}, {name}:": "La próxima vez ({day}), {name}:",
  "Easy: one step more than planned. Right: as planned. Hard: the same next time; after two «Hard» in a row, one step back.":
    "Fácil: un paso más de lo previsto. Bien: como estaba previsto. Duro: igual la próxima vez; tras dos «Duro» seguidos, un paso atrás.",
  "{run} of the plan: how did it go?": "{run} del plan: ¿cómo ha ido?",
  "↑ one step more · = the same · ↓ one step back":
    "↑ un paso más · = igual · ↓ un paso atrás",
  "Adapts to how it went": "Se adapta a cómo ha ido",
  "Off: no question at the end, the weeks grow as planned.":
    "Desactivado: sin pregunta al final, las semanas suben como estaba previsto.",
  "Next week is the lighter one, to recover.":
    "La próxima es la semana más ligera, para recuperar.",
  "How did the plan feel?": "¿Qué tal te pareció el plan?",
  // src/air/ (TASK-479 part E1: the pilot's airspace file; notices 3 and 4 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "No airspace loaded. MuW does not include airspace data.":
    "Ningún espacio aéreo cargado. MuW no incluye datos de espacio aéreo.",
  "Data loaded by you: check the AIP and NOTAMs before you fly. · {file} · loaded {date}":
    "Datos cargados por ti: comprueba el AIP y los NOTAM antes de volar. · {file} · cargado el {date}",
  Airspace: "Espacios aéreos",
  "Airspaces: {count}": "Espacios aéreos: {count}",
  "Lines not read: {n}": "Líneas no leídas: {n}",
  "This file has no airspace MuW can read.":
    "Este archivo no tiene espacios aéreos que MuW pueda leer.",
  // src/route/warnings.ts (TASK-347 part C3: an anchored drawing longer or shorter on the roads; texts to approve)
  "On the roads your drawing is {share}% longer: {distance}. It stays where you drew it, at the same size.":
    "Por las calles tu dibujo es un {share} % más largo: {distance}. Se queda donde lo dibujaste, del mismo tamaño.",
  "On the roads your drawing is {share}% shorter: {distance}. It stays where you drew it, at the same size.":
    "Por las calles tu dibujo es un {share} % más corto: {distance}. Se queda donde lo dibujaste, del mismo tamaño.",
  // TASK-491 Coach: coach/CoachPage.tsx, coach/TipCard.tsx, coach/tipText.ts, coach/nextTime.ts.
  Coach: "Coach",
  "Based on your last 4 weeks": "Según tus últimas 4 semanas",
  // TASK-535 part E (U10): the Coach with nothing done in 4 weeks, «Workouts»
  // under «This month»; texts approved by the user on 2026-12-04, choice 5
  "Tips come after your next workout":
    "Los consejos llegan después de tu próximo entrenamiento",
  "{n} times": "{n} veces",
  "1 time": "1 vez",
  // end of TASK-535 part E
  "Apply to plan": "Aplicar a la rutina",
  "Add to {day}": "Añadir al {day}",
  "Create an account to get tips from your workouts":
    "Crea una cuenta para recibir consejos de tus entrenamientos",
  "Log a few workouts and your tips will show up here":
    "Registra algunos entrenamientos y aquí aparecerán tus consejos",
  "Go to your workouts": "Ir a tus entrenamientos",
  "Tips are general, not medical advice. If something hurts, stop and ask a professional.":
    "Son consejos generales, no consejo médico. Si algo te duele, para y consulta a un profesional.",
  "{exercise}: {load}": "{exercise}: {load}",
  "You did all your reps at {old} twice in a row. Add weight and start again from {min} reps.":
    "Hiciste todas las repeticiones con {old} dos veces seguidas. Sube el peso y vuelve a empezar desde {min} repeticiones.",
  "{exercise}: one more rep": "{exercise}: una repetición más",
  "You did all your reps twice in a row. Add one rep to each set.":
    "Hiciste todas las repeticiones dos veces seguidas. Añade una repetición a cada serie.",
  "You stopped below {min} reps twice in a row. A little less weight helps you finish your sets.":
    "Te quedaste por debajo de {min} repeticiones dos veces seguidas. Con un poco menos de peso terminarás tus series.",
  "{exercise} has stalled": "{exercise} se ha estancado",
  "Your estimated max hasn't moved in 3 workouts. Try {min2}–{max2} reps for the next weeks.":
    "Tu máximo estimado no se ha movido en 3 entrenamientos. Prueba {min2}–{max2} repeticiones las próximas semanas.",
  "Add {count} set for {muscle}": "Añade {count} serie para {muscle}",
  "Add {count} sets for {muscle}": "Añade {count} series para {muscle}",
  "{muscle} got {count} set this week. Around 10 a week builds muscle better.":
    "{muscle}: {count} serie esta semana. Con unas 10 a la semana el músculo crece mejor.",
  "{muscle} got {count} sets this week. Around 10 a week builds muscle better.":
    "{muscle}: {count} series esta semana. Con unas 10 a la semana el músculo crece mejor.",
  "A lot for {muscle}": "Mucho para {muscle}",
  "{muscle} got {sets} sets this week. Above 20 adds tiredness more than muscle.":
    "{muscle}: {sets} series esta semana. Más de 20 suman más cansancio que músculo.",
  "Train {muscle} twice a week": "Entrena {muscle} dos veces por semana",
  "All your {muscle} sets are on {day}. Split them over two days for more growth.":
    "Todas tus series de {muscle} son el {day}. Repártelas en dos días para crecer más.",
  "{muscle} is still recovering": "{muscle} aún se está recuperando",
  "You trained it hard {hours} hours ago. Today pick another muscle, or keep it light.":
    "Lo entrenaste fuerte hace {hours} horas. Hoy elige otro músculo o hazlo suave.",
  "Keep {distance} this week": "Mantén {distance} esta semana",
  "Last week you ran {pct}% more than your usual. Hold the distance before adding more.":
    "La semana pasada corriste un {pct} % más de lo habitual. Mantén la distancia antes de aumentar.",
  "Next run: slow and long": "Próxima carrera: lenta y larga",
  "Only {pct}% of your running was easy. Most of it should feel easy, around 80%.":
    "Solo el {pct} % de tu carrera fue suave. Casi toda debería serlo, alrededor del 80 %.",
  "Maybe a lighter week": "Quizá una semana más ligera",
  "This week's load is high compared with the last month.":
    "La carga de esta semana es alta comparada con el último mes.",
  "Time for an easy week": "Toca una semana suave",
  "{weeks} weeks of steady work. Do about half the sets this week, same weights.":
    "{weeks} semanas de trabajo constante. Esta semana haz más o menos la mitad de las series, con los mismos pesos.",
  "Short night: go lighter": "Noche corta: más suave",
  "Your sleep score was {score}. Same workout today, one set less per exercise.":
    "Tu puntuación de sueño fue {score}. Hoy el mismo entrenamiento, con una serie menos por ejercicio.",
  "Welcome back": "Bienvenido de nuevo",
  "You've been away {days} days. Start this week at about 85% of your weights.":
    "Llevas {days} días sin entrenar. Esta semana empieza con un 85 % de tus pesos.",
  "One more strength day": "Un día más de fuerza",
  "{count} strength day this week. Two a week keep muscles and bones strong.":
    "{count} día de fuerza esta semana. Dos por semana mantienen fuertes músculos y huesos.",
  "{count} strength days this week. Two a week keep muscles and bones strong.":
    "{count} días de fuerza esta semana. Dos por semana mantienen fuertes músculos y huesos.",
  "Why: {reason}": "Por qué: {reason}",
  "Double progression · ACSM 2009": "Doble progresión · ACSM 2009",
  "Load that fits the reps · ACSM 2009":
    "Una carga adecuada a las repeticiones · ACSM 2009",
  "Change the stimulus · ACSM 2009": "Cambiar el estímulo · ACSM 2009",
  "Weekly volume · Schoenfeld 2017": "Volumen semanal · Schoenfeld 2017",
  "Frequency · Schoenfeld 2016": "Frecuencia · Schoenfeld 2016",
  "48 hours to recover · ACSM 2009": "48 horas para recuperarse · ACSM 2009",
  "Safe increase · Nielsen 2014": "Aumento seguro · Nielsen 2014",
  "80/20 · Seiler 2010": "80/20 · Seiler 2010",
  "Workload ratio · Gabbett 2016": "Relación de carga · Gabbett 2016",
  "Deload · Bosquet 2007": "Descarga · Bosquet 2007",
  "Sleep and performance · Fullagar 2015": "Sueño y rendimiento · Fullagar 2015",
  "Coming back · Mujika 2000": "La vuelta · Mujika 2000",
  "WHO guidelines 2020": "Directrices de la OMS 2020",
  OK: "OK",
  "Nothing to change for now: keep going.": "Por ahora nada que cambiar: sigue así.",
  "Next time: {exercise} {load}": "La próxima vez: {exercise} {load}",
  // src/air/ (TASK-479 part E2: airspaces in flight; notices 5 and 7 approved by the user on 2026-11-21, the other texts on 2026-11-23)
  "Nearest airspace": "Espacio aéreo más cercano",
  inside: "dentro",
  "below · {height}": "debajo · {height}",
  "above · {height}": "encima · {height}",
  "{name} ({class}) · {dist} · floor {floor}":
    "{name} ({class}) · {dist} · base {floor}",
  "FL limits from GPS altitude (≈).": "Límites en FL según la altitud GPS (≈).",
  "Warn within": "Avisar a menos de",
  "Warn above or below": "Avisar por encima o por debajo",
  "Warning sound": "Sonido del aviso",
  // src/nutrition (TASK-489 part B1)
  "Food@@nutrition": "Comida",
  Nutrition: "Nutrición",
  "Before you start": "Antes de empezar",
  "MuW does not provide diets, meal plans or medical advice. The plan here is the one you write: your own, or the one your dietitian gave you.":
    "MuW no ofrece dietas, planes de comidas ni consejos médicos. El plan de aquí es el que escribes tú: el tuyo o el que te dio tu dietista.",
  "Every number is an estimate, from food composition tables and from formulas for the energy you use.":
    "Cada número es una estimación, a partir de tablas de composición de alimentos y de fórmulas para la energía que gastas.",
  "If you have a medical condition, are pregnant or have a history of eating disorders, talk to a doctor or a dietitian before counting calories.":
    "Si tienes una enfermedad, estás embarazada o has tenido trastornos alimentarios, habla con un médico o un dietista antes de contar calorías.",
  "Estimates only. MuW does not provide diets or medical advice.":
    "Solo estimaciones. MuW no ofrece dietas ni consejos médicos.",
  "Previous day": "Día anterior",
  "Next day": "Día siguiente",
  Eaten: "Ingeridas",
  "Used (est.)": "Gastadas (est.)",
  Balance: "Balance",
  "Set my daily target": "Poner mi objetivo diario",
  "My daily target": "Mi objetivo diario",
  "(set by you)": "(lo pones tú)",
  Left: "Quedan",
  "kcal a day": "kcal al día",
  "Remove target": "Quitar objetivo",
  Breakfast: "Desayuno",
  Lunch: "Comida",
  Dinner: "Cena",
  Snacks: "Tentempiés",
  "Add food": "Añadir alimento",
  "Add to breakfast": "Añadir al desayuno",
  "Add to lunch": "Añadir a la comida",
  "Add to dinner": "Añadir a la cena",
  "Add to snacks": "Añadir a los tentempiés",
  "Search food": "Buscar alimento",
  "My food": "Alimento mío",
  "No food found.": "Ningún alimento encontrado.",
  "Add my own food": "Añadir un alimento mío",
  Grams: "Gramos",
  Estimate: "Estimación",
  "My own food": "Mi alimento",
  "Calories in 100 g (kcal)": "Calorías en 100 g (kcal)",
  "Copy the number from the label, or from your dietitian's sheet.":
    "Copia el número de la etiqueta o de la hoja de tu dietista.",
  "Delete food": "Eliminar alimento",
  // src/nutrition (TASK-489 part B2)
  Diary: "Diario",
  "My plan": "Mi plan",
  "Eaten as planned": "Comido según el plan",
  "Copy this day to…": "Copiar este día a…",
  "This is the plan you write. MuW never changes it.":
    "Este es el plan que escribes tú. MuW nunca lo cambia.",
  "How we calculate": "Cómo calculamos",
  "Food@@numbers": "Alimentos",
  "Energy you use": "Energía que gastas",
  Estimates: "Estimaciones",
  "Calories of the foods in the list come from USDA FoodData Central (SR Legacy, April 2018), a public-domain food composition table. Your own foods use the numbers you wrote.":
    "Las calorías de los alimentos de la lista vienen de USDA FoodData Central (SR Legacy, abril de 2018), una tabla de composición de alimentos de dominio público. Tus alimentos usan los números que escribiste.",
  "At rest: the Mifflin-St Jeor equation, from the body data in your profile. Activities: ACSM equations and the 2024 Compendium of Physical Activities. On days when Apple Health has your active energy, that number is used instead.":
    "En reposo: la ecuación de Mifflin-St Jeor, con los datos del cuerpo de tu perfil. Actividades: ecuaciones del ACSM y el Compendium of Physical Activities 2024. Los días en que Salud de Apple tiene tu energía activa, se usa ese número.",
  "Real values change with the product, the recipe and the person. MuW does not provide diets or medical advice.":
    "Los valores reales cambian con el producto, la receta y la persona. MuW no ofrece dietas ni consejos médicos.",
  // src/nutrition (TASK-489 part C1)
  "Today the energy at rest is counted up to now.":
    "Hoy la energía en reposo se cuenta hasta ahora.",
  Surplus: "Superávit",
  Deficit: "Déficit",
  "At rest": "En reposo",
  Activities: "Actividades",
  "No activities on this day.": "Ninguna actividad este día.",
  edited: "editado",
  "Log in to count your activities.": "Inicia sesión para contar tus actividades.",
  "Your activities could not be loaded. Only the energy at rest is counted.":
    "No se han podido cargar tus actividades. Solo se cuenta la energía en reposo.",
  "Energy at rest": "Energía en reposo",
  "Your own number, for example the one your dietitian measured. It takes the place of MuW's estimate.":
    "Tu propio número, por ejemplo el que midió tu dietista. Sustituye a la estimación de MuW.",
  "MuW's estimate: {kcal} kcal": "Estimación de MuW: {kcal} kcal",
  "Back to the estimate": "Volver a la estimación",
  "Calories of this activity": "Calorías de esta actividad",
  "Your number stays on this phone. Your post and Apple Health keep theirs.":
    "Tu número se queda en este teléfono. Tu publicación y Salud de Apple conservan los suyos.",
  // src/air/ (TASK-479 part E3: the airspace log after the flight; approved by the user on 2026-11-23)
  "Inside your airspaces: {count}": "Dentro de tus espacios aéreos: {count}",
  "No fix inside the volumes of your file.":
    "Ningún punto dentro de los volúmenes de tu archivo.",
  "{from}–{to} · {name} ({class}) · {min} min":
    "{from}–{to} · {name} ({class}) · {min} min",
  "Deepest: {dist} from the edge, {height} from floor or ceiling":
    "Lo más dentro: {dist} del borde, {height} de la base o el techo",
  "Only on your phone: not in the Feed.": "Solo en tu teléfono: no va al Feed.",
  // src/air/ (TASK-479 part D1: the pilot's waypoints and task; approved by the user on 2026-11-23)
  Waypoints: "Balizas",
  Task: "Manga",
  "Waypoints: {count} · Landings: {landings}":
    "Balizas: {count} · Aterrizajes: {landings}",
  "Turnpoints: {count}": "Balizas de la manga: {count}",
  "First start: {time}": "Primera salida: {time}",
  "{file} · loaded {date}": "{file} · cargado el {date}",
  "This file has no waypoint MuW can read.":
    "Este archivo no tiene balizas que MuW pueda leer.",
  "This file is not a task MuW can read.":
    "Este archivo no es una manga que MuW pueda leer.",
  // src/air/ (TASK-479 part D2: the task in flight; approved by the user on 2026-11-23)
  "Next turnpoint": "Próxima baliza",
  "Glide to goal": "Planeo hasta el gol",
  "Start gate": "Puerta de salida",
  "Task distance": "Distancia de la manga",
  Competition: "Competición",
  "Gate open": "Puerta abierta",
  "Started {time}": "Salida a las {time}",
  "Whole task: {distance}": "Manga completa: {distance}",
  "No task loaded": "Ninguna manga cargada",
  "Goal taken": "Gol alcanzado",
  "Turnpoint {name} taken. Next: {next}.": "Baliza {name} tomada. Siguiente: {next}.",
  "Goal {name} taken.": "Gol {name} alcanzado.",
  // src/air/ (TASK-479 part D3: the glide; approved by the user on 2026-11-23)
  "Glide to turnpoint": "Planeo hasta la baliza",
  "Nearest landing": "Aterrizaje más cercano",
  "Glide ratio used": "Fineza usada",
  "Wind used": "Viento usado",
  Estimated: "Estimado",
  "No wind": "Sin viento",
  "needs {height}": "se necesitan {height}",
  "No landings": "Ningún aterrizaje",
  // src/nutrition (TASK-489 part D)
  "Calorie balance": "Balance de calorías",
  Used: "Gastadas",
  "Previous week": "Semana anterior",
  "Next week": "Semana siguiente",
  "so far": "hasta ahora",
  "Week total": "Total de la semana",
  "Today is not in the total until the day is over.":
    "Hoy no entra en el total hasta que acabe el día.",
  // src/nutrition (TASK-489 part D2: Nutrition from the profile; approved by the user on 2026-11-24)
  "Write what you eat and see your calorie balance.":
    "Escribe lo que comes y mira tu balance de calorías.",
  "Open Nutrition": "Abrir Nutrición",
  // src/nutrition (TASK-489 part G1)
  "Type the code": "Escribir el código",
  Barcode: "Código de barras",
  "Look up": "Buscar",
  "Looking it up…": "Buscando…",
  "Only the barcode goes to Open Food Facts, to find the product.":
    "A Open Food Facts solo va el código de barras, para encontrar el producto.",
  "from Open Food Facts": "de Open Food Facts",
  // TASK-541 part B: what a screen reader says, never shown
  "{kcal} per 100 g": "{kcal} por 100 g",
  // end of TASK-541 part B
  "Check the numbers against the label: you can correct them.":
    "Comprueba los números con la etiqueta: puedes corregirlos.",
  "Use this food": "Usar este alimento",
  "This product is not on Open Food Facts.":
    "Este producto no está en Open Food Facts.",
  "Open Food Facts has no calories for this product.":
    "Open Food Facts no tiene las calorías de este producto.",
  "The product could not be looked up. Check your connection and try again.":
    "No se ha podido buscar el producto. Comprueba tu conexión e inténtalo de nuevo.",
  "Products found by barcode contain data from Open Food Facts, available under the Open Database License. They are kept apart from the USDA list.":
    "Los productos encontrados por código de barras contienen datos de Open Food Facts, disponibles bajo la Open Database License. Se mantienen separados de la lista del USDA.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.":
    "Esta página solo la ves tú. Lo que escribes aquí se queda en tu teléfono; un código de barras que buscas va a Open Food Facts.",

  // src/takeoffs (TASK-493 part C)
  Takeoffs: "Despegues",
  "Zoom in to see the takeoffs.": "Acerca el mapa para ver los despegues.",
  "Zoom in to see all the takeoffs.": "Acerca el mapa para verlos todos.",
  Landing: "Aterrizaje",
  "Unnamed takeoff": "Despegue sin nombre",
  "Unnamed landing": "Aterrizaje sin nombre",
  "Official site": "Sitio oficial",
  Faces: "Orientado al",
  "Landings nearby": "Aterrizajes cercanos",
  "{distance} away · {drop} lower": "a {distance} · {drop} más abajo",
  "No landing within 15 km on OpenStreetMap.":
    "Ningún aterrizaje a menos de 15 km en OpenStreetMap.",
  "Takeoffs above": "Despegues encima",
  "Flights from here": "Vuelos desde aquí",
  "{flights} flights by {pilots} pilots": "{flights} vuelos de {pilots} pilotos",
  "Today: {count}": "Hoy: {count}",
  "Few flights from here yet.": "Aún pocos vuelos desde aquí.",
  "In the air now: {count}": "En el aire ahora: {count}",
  "Watch live": "Ver en directo",
  Highest: "El más alto",
  "Missing a takeoff? Add it on OpenStreetMap.":
    "¿Falta un despegue? Añádelo en OpenStreetMap.",
  "The takeoffs could not be loaded.": "No se pudieron cargar los despegues.",
  // src/air/ (TASK-479 part D4: the task passed on; approved by the user on 2026-11-23)
  "Share file": "Compartir archivo",
  "Show QR": "Mostrar QR",
  "Task for XCTrack": "Manga para XCTrack",
  "This task is too long for a QR code.":
    "Esta manga es demasiado larga para un código QR.",
  // src/air/ (TASK-479 part B3: widgets dragged in the editor; approved by the user on 2026-11-26)
  "Drag a widget to move it, or its corner to size it. Touch it for more.":
    "Arrastra un widget para moverlo, o su esquina para cambiar su tamaño. Tócalo para más opciones.",
  // src/groups (TASK-495 part B)
  "Find your city": "Busca tu ciudad",
  "New group": "Nuevo grupo",
  "Choose photo": "Elegir foto",
  "Remove photo": "Quitar foto",
  Description: "Descripción",
  "Sports (up to {count})": "Deportes (hasta {count})",
  City: "Ciudad",
  "Who can join": "Quién puede entrar",
  Invite: "Invitar",
  "Search by name": "Buscar por nombre",
  "Nobody found.": "No se ha encontrado a nadie.",
  Invited: "Invitado",
  "Make admin": "Hacer admin",
  "Make {name} the admin? You become a member.":
    "¿Hacer admin a {name}? Tú pasas a ser miembro.",
  "Remove from group": "Quitar del grupo",
  "Remove {name} from the group?": "¿Quitar a {name} del grupo?",
  "Make co-admin": "Hacer coadmin",
  "Remove co-admin": "Quitar coadmin",
  Members: "Miembros",
  "Leave group": "Salir del grupo",
  "Delete group": "Eliminar grupo",
  "Delete {name}? Its members, requests and invites go with it. This can't be undone.":
    "¿Eliminar {name}? Sus miembros, solicitudes e invitaciones se van con él. No se puede deshacer.",
  "Leave {name}?": "¿Salir de {name}?",
  "See all activity": "Ver toda la actividad",
  "Before you leave, make another member the admin.":
    "Antes de salir, haz admin a otro miembro.",
  "Choose admin": "Elegir admin",
  "You're the only member: leaving deletes {name}. This can't be undone.":
    "Eres el único miembro: al salir eliminas {name}. No se puede deshacer.",
  "Leave and delete": "Salir y eliminar",
  Groups: "Grupos",
  "Withdraw the request": "Retirar la solicitud",
  "Accept invite": "Aceptar la invitación",
  Unmute: "Reactivar",
  Mute: "Silenciar",
  Chat: "Chat",
  "Mute stops the news of new outings and of the chat.":
    "Silenciar detiene los avisos de nuevas salidas y del chat.",
  "Requests ({count})": "Solicitudes ({count})",
  "Next outings": "Próximas salidas",
  "No outings yet.": "Aún no hay salidas.",
  "All members ({count})": "Todos los miembros ({count})",
  "Recent activity": "Actividad reciente",
  "No activity in the last 14 days.": "Sin actividad en los últimos 14 días.",
  "Past outings": "Salidas pasadas",
  "No requests to join.": "No hay solicitudes para entrar.",
  "Go out together: make a group, or join one.":
    "Sal con otros: crea un grupo o únete a uno.",
  Invites: "Invitaciones",
  "Meet in a public place, never at your home. MuW doesn't organise or check groups or their outings. Everyone on MuW is 16 or older.":
    "Quedad en un lugar público, nunca en tu casa. MuW no organiza ni controla los grupos ni sus salidas. En MuW todos tienen al menos 16 años.",
  "Mountaineering is dangerous. MuW doesn't organise, guide or check groups, outings, routes or difficulty, and isn't a mountain guide. Everyone is responsible for their own experience, gear and safety.":
    "El alpinismo es peligroso. MuW no organiza, no guía ni comprueba grupos, salidas, rutas ni dificultad, y no es un guía de montaña. Cada persona es responsable de su propia experiencia, equipo y seguridad.",
  "Public@@group": "Público",
  "Request to join": "Con solicitud",
  "Invite only": "Solo con invitación",
  Admin: "Admin",
  "Co-admin": "Coadmin",
  "This group isn't available.": "Este grupo no está disponible.",
  // src/nutrition (TASK-489 part C2)
  "Use Apple Health": "Usar Salud de Apple",
  "MuW reads your active energy and the workouts other apps recorded, to count the energy you use. They are read on your phone and stay there.":
    "MuW lee tu energía activa y los entrenamientos que registraron otras apps, para contar la energía que gastas. Se leen en tu teléfono y se quedan ahí.",
  "Active energy": "Energía activa",
  "from Apple Health": "de Salud de Apple",
  "Your activities are already inside Apple Health's active energy: they are not added again.":
    "Tus actividades ya están dentro de la energía activa de Salud de Apple: no se suman otra vez.",
  "Apple Health has nothing for this day: your activities are counted.":
    "Salud de Apple no tiene nada para este día: se cuentan tus actividades.",
  "Stop using Apple Health": "Dejar de usar Salud de Apple",
  // src/air/ (TASK-479 part D5: the pilot's own waypoints; approved by the user on 2026-11-26)
  "Mark this place": "Marcar este lugar",
  "Waypoint here": "Baliza aquí",
  "Landing here": "Aterrizaje aquí",
  "My waypoints": "Mis balizas",
  "Remove all": "Quitar todas",
  "Press the flight map long to add one.":
    "Mantén pulsado el mapa de vuelo para añadir una.",
  // src/nutrition (TASK-489 part H: the animated day; approved by the user on 2026-11-24)
  "Protein, carbs and fat (est.)": "Proteínas, carbohidratos y grasas (est.)",
  Protein: "Proteínas",
  Carbs: "Carbohidratos",
  Fat: "Grasas",
  "{percent}% of the energy": "{percent}% de la energía",
  "Counted only for the foods that have these numbers.":
    "Se cuentan solo para los alimentos que tienen estos números.",
  "No protein, carbs or fat to count for this day.":
    "No hay proteínas, carbohidratos ni grasas que contar para este día.",
  // src/air/ (TASK-479 part D6: landings from OpenStreetMap; approved by the user on 2026-11-26)
  "Landings from OpenStreetMap: {count}": "Aterrizajes de OpenStreetMap: {count}",
  // src/nutrition (TASK-489 part I: the invitation at the end of an activity; approved by the user on 2026-11-24)
  "Count what you eat too": "Cuenta también lo que comes",
  "Write your own diet and what you eat: MuW estimates the calories you eat and the ones you use, this activity included.":
    "Escribe tu propia dieta y lo que comes: MuW estima las calorías que comes y las que gastas, incluida esta actividad.",
  "This activity: {kcal} kcal (est.)": "Esta actividad: {kcal} kcal (est.)",
  "Add what you ate": "Añade lo que has comido",
  // src/nutrition (TASK-489 part J: the door of Nutrition and MuW's estimate; approved by the user on 2026-11-24)
  "Your food diary: what you eat, what you use, and the balance.":
    "Tu diario de comidas: lo que comes, lo que gastas y el balance.",
  Example: "Ejemplo",
  "Write your plan": "Escribe tu plan",
  "Your own diet, or your dietitian's, day by day.":
    "Tu propia dieta, o la de tu dietista, día a día.",
  "Log what you eat": "Apunta lo que comes",
  "Foods and grams: MuW estimates the calories.":
    "Alimentos y gramos: MuW estima las calorías.",
  "See your balance": "Mira tu balance",
  "Eaten less used, with all your activities.":
    "Ingeridas menos gastadas, con todas tus actividades.",
  "Next@@step": "Siguiente",
  "What brings you here?": "¿Qué te trae por aquí?",
  "Keep track of what I eat": "Llevar la cuenta de lo que como",
  "Lose weight": "Perder peso",
  "Gain weight": "Ganar peso",
  "Follow my dietitian's plan": "Seguir el plan de mi dietista",
  "You can skip this: it only changes what the page shows first.":
    "Puedes saltarlo: solo cambia lo que la página muestra primero.",
  "To estimate, MuW needs your weight, height, year of birth and sex. They stay on your phone.":
    "Para estimar, MuW necesita tu peso, altura, año de nacimiento y sexo. Se quedan en tu teléfono.",
  "You use about {kcal} kcal a day (est.)": "Gastas unas {kcal} kcal al día (est.)",
  "Eating less than you use is a deficit; more is a surplus.":
    "Comer menos de lo que gastas es un déficit; más, un superávit.",
  "Best: write your own number, or your dietitian's.":
    "Lo mejor: escribe tu propio número, o el de tu dietista.",
  "See MuW's estimate (demo)": "Ver la estimación de MuW (demo)",
  "MuW's estimate: {kcal} kcal a day": "Estimación de MuW: {kcal} kcal al día",
  "A rough estimate from a public formula, only a demonstration. MuW is not made by health professionals: this is not medical advice.":
    "Una estimación aproximada a partir de una fórmula pública, solo demostrativa. MuW no está hecha por profesionales de la salud: no es un consejo médico.",
  "If you are pregnant or breastfeeding, have an illness, or have or had an eating disorder, this number is not for you: ask your doctor.":
    "Si estás embarazada o das el pecho, tienes una enfermedad, o tienes o has tenido un trastorno alimentario, este número no es para ti: pregunta a tu médico.",
  "Use this number": "Usar este número",
  "I'll write my own": "Escribo el mío",
  "MuW suggests no calorie number to people under 18.":
    "MuW no propone un número de calorías a menores de 18 años.",
  "From your data MuW suggests no number for this. Talk to your doctor or a dietitian.":
    "Con tus datos MuW no propone un número para esto. Habla con tu médico o con un dietista.",
  "Start@@nutrition": "Empezar",
  "MuW's estimate of a daily target (demo)":
    "La estimación de MuW para el objetivo diario (demo)",
  "A usual day is the average of what you used in your last seven days. To lose weight MuW takes 600 kcal a day off it, the amount the NHS gives, only for adults with a body mass index of 25 or more, and never below 1,400 kcal a day for women or 1,900 for men (NHS 12-week weight loss plan). To gain weight MuW suggests no number. Sources read on 24 November 2026. MuW is not made by health professionals: better to write your own number, or your dietitian's.":
    "Un día habitual es la media de lo que gastaste en tus últimos siete días. Para perder peso MuW le quita 600 kcal al día, la cantidad que indica el NHS, solo para adultos con un índice de masa corporal de 25 o más, y nunca por debajo de 1.400 kcal al día para mujeres o 1.900 para hombres (plan de 12 semanas del NHS para perder peso). Para ganar peso MuW no propone ningún número. Fuentes leídas el 24 de noviembre de 2026. MuW no está hecha por profesionales de la salud: mejor escribe tu propio número, o el de tu dietista.",

  // src/nutrition (TASK-563: the groups of the recipes; approved by the user on 2026-12-05)
  "First courses": "Primeros platos",
  "Main courses": "Segundos platos",
  Desserts: "Postres",

  // src/nutrition (TASK-489 part L: the recipes; approved by the user on 2026-11-27)
  Recipes: "Recetas",
  "1 serving": "1 ración",
  "{count} servings": "{count} raciones",
  "Preparation: {minutes} min": "Preparación: {minutes} min",
  "Cooking: {minutes} min": "Cocción: {minutes} min",
  "{kcal} kcal per serving (est.)": "{kcal} kcal por ración (est.)",
  "Per serving (est.)": "Por ración (est.)",
  Ingredients: "Ingredientes",
  "How to make it": "Cómo se hace",
  "Salt, herbs and spices are in the steps: they are not counted.":
    "La sal, las hierbas y las especias están en los pasos: no se cuentan.",
  "Check the ingredients if you have an allergy or an intolerance.":
    "Revisa los ingredientes si tienes una alergia o una intolerancia.",
  Servings: "Raciones",
  "Add to diary": "Añadir al diario",
  "Add to my plan": "Añadir a mi plan",
  "The ingredients for one serving are added to the meal: you can change the grams.":
    "Los ingredientes de una ración se añaden a la comida: puedes cambiar los gramos.",
  "Which meal?": "¿Qué comida?",
  "Which day?": "¿Qué día?",
  Added: "Añadida",
  "Home recipes written by MuW, not by a chef.":
    "Recetas caseras escritas por MuW, no por un chef.",
  "Are you a chef? Write to us to work together.":
    "¿Eres chef? Escríbenos para colaborar.",
  "Do you run a supermarket or an online grocery shop? We're looking for a partner: write to us.":
    "¿Tienes un supermercado o una tienda de alimentación online? Buscamos una colaboración: escríbenos.",
  "Write to MuW": "Escribir a MuW",
  "Working with MuW": "Colaborar con MuW",
  "Tap an ingredient to change its grams: the numbers follow.":
    "Toca un ingrediente para cambiar los gramos: los números se actualizan.",
  "Add an ingredient": "Añadir un ingrediente",
  "Changed by you": "Modificada por ti",
  "Back to MuW's recipe": "Volver a la receta de MuW",
  "Cook step by step": "Cocinar paso a paso",
  "Step {step} of {steps}": "Paso {step} de {steps}",
  // src/nutrition/userRecipes (TASK-564 part B: writing your own recipe; approved by the user on 2026-12-05)
  "Write your recipe": "Escribe tu receta",
  "Your recipe": "Tu receta",
  "Saved on this phone as you write.": "Se guarda en este teléfono mientras escribes.",
  "The dish": "El plato",
  "E.g. Grandma's lasagne": "Ej. La lasaña de la abuela",
  Category: "Categoría",
  "Preparation, in minutes (optional)": "Preparación, en minutos (opcional)",
  "Cooking, in minutes (optional)": "Cocción, en minutos (opcional)",
  "From 1 to 4 photos. The first is the cover.":
    "De 1 a 4 fotos. La primera es la portada.",
  "You need at least one photo to publish the recipe.":
    "Para publicar la receta hace falta al menos una foto.",
  Cover: "Portada",
  "Use as cover": "Usar como portada",
  "Search each ingredient in the list and type its grams, for all the servings.":
    "Busca cada ingrediente en la lista y escribe los gramos, para todas las raciones.",
  "Can't find it? Type it by hand": "¿No lo encuentras? Escríbelo a mano",
  "Ingredient typed by hand": "Ingrediente escrito a mano",
  "E.g. a pinch of salt": "Ej. una pizca de sal",
  "Calories count only the ingredients from the list.":
    "Las calorías solo cuentan los ingredientes de la lista.",
  "One action per step, in the order you do them.":
    "Una acción por paso, en el orden en que las haces.",
  "Step {step}": "Paso {step}",
  "Write what to do": "Escribe qué hacer",
  "Add a step": "Añadir un paso",
  "Before you save:": "Antes de guardar:",
  "Write the name.": "Escribe el nombre.",
  "Choose the category.": "Elige la categoría.",
  "Add at least one ingredient.": "Añade al menos un ingrediente.",
  "Write at least one step.": "Escribe al menos un paso.",
  "This recipe could not be kept on the phone. Try again.":
    "Esta receta no se ha podido guardar en el teléfono. Inténtalo de nuevo.",
  "My recipes": "Mis recetas",
  "No recipes of yours yet. Write the first one.":
    "Todavía no tienes recetas. Escribe la primera.",
  Draft: "Borrador",
  "Untitled recipe": "Receta sin nombre",
  "Delete recipe": "Eliminar receta",
  "Delete this recipe? It is removed from this phone, with its photos.":
    "¿Eliminar esta receta? Se quita de este teléfono, con sus fotos.",
  // src/nutrition/userRecipes (TASK-564 part C1: publishing, «Community recipes», the page of a recipe; approved by the user on 2026-12-05)
  "Community recipes": "Recetas de la comunidad",
  "There's room for your recipe here.": "Aquí hay sitio para tu receta.",
  "Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time.":
    "Comparte el plato que mejor te sale: una foto, los ingredientes y los pasos. Te guiamos paso a paso.",
  "1 · Take a photo of the dish": "1 · Haz una foto del plato",
  "2 · Choose the ingredients": "2 · Elige los ingredientes",
  "3 · Write how to make it": "3 · Escribe cómo se hace",
  "No recipes yet. Be the first to publish one.":
    "Todavía no hay recetas. Publica tú la primera.",
  "Recipe by {name}": "Receta de {name}",
  "Written by a user, not checked by MuW.":
    "Escrita por un usuario, no revisada por MuW.",
  "Your recipe is on MuW.": "Tu receta está en MuW.",
  "Before you publish": "Antes de publicar",
  "Everyone who uses MuW will see your recipe, with your name.":
    "Tu receta la verá cualquiera que use MuW, con tu nombre.",
  "Publish only recipes and photos that are yours.":
    "Publica solo recetas y fotos tuyas.",
  "Nothing copied from websites or books.": "Nada copiado de webs o libros.",
  "Nothing offensive.": "Nada ofensivo.",
  "No health or diet promises.": "Nada de promesas de salud o de dieta.",
  "MuW can hide a recipe that is reported.": "MuW puede ocultar una receta denunciada.",
  "I agree": "Acepto",
  "Log in to publish your recipe.": "Inicia sesión para publicar tu receta.",
  "Publish this recipe? Everyone who uses MuW will see it, with your name.":
    "¿Publicar esta receta? La verá cualquiera que use MuW, con tu nombre.",
  "Foods you added yourself are published as written lines: for others they are not counted in the calories.":
    "Los alimentos que has añadido tú se publican como líneas escritas: para los demás no cuentan en las calorías.",
  "Publishing…": "Publicando…",
  "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.":
    "Esta receta no se puede publicar: en el nombre, en un ingrediente escrito a mano o en un paso hay palabras que no se pueden usar. Cámbialas y vuelve a intentarlo.",
  "The recipe could not be published. Try again.":
    "No se ha podido publicar la receta. Vuelve a intentarlo.",
  "The recipe is on MuW, but a photo could not be sent. Try again.":
    "La receta está en MuW, pero una foto no se ha podido enviar. Vuelve a intentarlo.",
  "On MuW": "En MuW",
  "Changed after publishing.": "Cambiada después de publicarla.",
  "Update on MuW": "Actualizar en MuW",
  "Remove from MuW": "Quitar de MuW",
  "Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones.":
    "¿Quitar esta receta de MuW? Se queda en tu teléfono. Las copias que otros han guardado se quedan en sus teléfonos.",
  "Removed from MuW.": "Quitada de MuW.",
  "Delete this recipe? It is removed from this phone, with its photos, and from MuW.":
    "¿Eliminar esta receta? Se quita de este teléfono, con sus fotos, y de MuW.",
  "Log in to see the community's recipes.":
    "Inicia sesión para ver las recetas de la comunidad.",
  "The recipes could not be loaded.": "No se han podido cargar las recetas.",
  "All@@recipes": "Todas",
  "No recipes in this category yet.": "Todavía no hay recetas en esta categoría.",
  "Saved@@recipe": "Guardada",
  "A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW.":
    "La copia guardada se queda en tu teléfono, con el nombre del autor, aunque la receta se quite de MuW.",
  "Saved recipes": "Recetas guardadas",
  "Remove from saved": "Quitar de las guardadas",
  "This recipe is no longer on MuW. This is the copy saved on your phone.":
    "Esta receta ya no está en MuW. Esta es la copia guardada en tu teléfono.",
  // src/feed, src/social (TASK-564 part C2: the recipe in the Feed, in the «+» and on the profile; approved by the user on 2026-12-05)
  Recipe: "Receta",
  "Share a recipe of yours, with photo and steps":
    "Comparte una receta tuya, con foto y pasos",
  "Choose a recipe": "Elige una receta",
  // end of TASK-564 part C2
  // src/nutrition/userRecipes (TASK-564 part D: a published recipe sent to a friend; approved by the user on 2026-12-05)
  "Send it to a friend": "Envíasela a un amigo",
  // src/nutrition/photo (TASK-489 part M: food from a photo; approved by the user on 2026-12-02, the wait on 2026-12-03)
  "Add from a photo": "Añadir desde una foto",
  "Choose a photo of your meal. It goes to MuW's server, where a model suggests the foods and grams in it; the server deletes it right after. The photo stays on your phone, next to the meal.":
    "Elige una foto de tu comida. Va al servidor de MuW, donde un modelo propone los alimentos y los gramos que ve; el servidor la borra justo después. La foto se queda en tu teléfono, junto a la comida.",
  "10 photos a day.": "10 fotos al día.",
  "Log in to add food from a photo.":
    "Inicia sesión para añadir alimentos desde una foto.",
  "Reading your photo…": "Leyendo tu foto…",
  "This usually takes a minute or two. You can keep using MuW: the list will be here when it's ready.":
    "Suele tardar uno o dos minutos. Puedes seguir usando MuW: la lista te esperará aquí cuando esté lista.",
  "Your photo has been read.": "Tu foto ya está leída.",
  "Check the list": "Revisar la lista",
  "This list expired before you opened it. Try again, or search for the food.":
    "Esta lista caducó antes de que la abrieras. Inténtalo de nuevo o busca el alimento.",
  "From your photo": "De tu foto",
  "An estimate from a photo: foods and grams can be wrong. Check them before you add.":
    "Una estimación a partir de una foto: los alimentos y los gramos pueden estar mal. Revísalos antes de añadir.",
  "Don't rely on it for allergies: a photo can't show every ingredient.":
    "No te fíes para las alergias: una foto no muestra todos los ingredientes.",
  "«{word}» is not in the list.": "«{word}» no está en la lista.",
  "Change food": "Cambiar alimento",
  "Add a food": "Añadir un alimento",
  "Total (est.)": "Total (est.)",
  "No food found in this photo. Search for it instead.":
    "No se ha encontrado ningún alimento en esta foto. Búscalo a mano.",
  "The photo could not be read. Try again, or search for the food.":
    "No se ha podido leer la foto. Inténtalo de nuevo o busca el alimento.",
  "You've used today's 10 photos. Search for the food instead.":
    "Has usado las 10 fotos de hoy. Busca el alimento a mano.",
  "Search for a food": "Buscar un alimento",
  "Photo of this meal": "Foto de esta comida",
  "Foods added from a photo are suggested by an AI model on MuW's server: it proposes foods from the list and grams, and it can be wrong. The calories are worked out by the app from the food list, as for any other food.":
    "Los alimentos añadidos desde una foto los propone un modelo de IA en el servidor de MuW: propone alimentos de la lista y gramos, y puede equivocarse. Las calorías las calcula la app a partir de la lista de alimentos, como con cualquier otro alimento.",
  "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts, and a photo you add food from goes to MuW's server, which deletes it after reading it.":
    "Esta página solo la ves tú. Lo que escribes aquí se queda en tu teléfono; un código de barras que buscas va a Open Food Facts, y una foto desde la que añades alimentos va al servidor de MuW, que la borra después de leerla.",

  // src/nutrition and src/body (TASK-489 part K1: the weight; approved by the user on 2026-11-27)
  "Time to weigh in": "Es hora de pesarte",
  "Last time: {date}, {weight}": "La última vez: {date}, {weight}",
  "Your first weigh-in starts the chart.": "Tu primera pesada inicia el gráfico.",
  "Your weight": "Tu peso",
  "Write a weight between {min} and {max}.": "Escribe un peso entre {min} y {max}.",
  "Saved. Your weight in Settings is now {weight}.":
    "Guardado. Tu peso en Ajustes ahora es {weight}.",
  "Recalculate MuW's estimate": "Recalcular la estimación de MuW",
  "{change} in {count} weeks": "{change} en {count} semanas",
  "Since your first weigh-in, {date}": "Desde tu primera pesada, {date}",
  "Of your starting weight, in {count} weeks": "De tu peso inicial, en {count} semanas",
  Months: "Meses",
  "All@@weight": "Todo",
  "Start@@weight": "Inicio",
  "Highest@@weight": "Más alto",
  Lowest: "Más bajo",
  "Per week": "Por semana",
  "Weigh-ins": "Pesadas",
  "{count} since {date}": "{count} desde el {date}",
  "Same {count} weeks": "Las mismas {count} semanas",
  "Balance {kcal} kcal (est.) · Weight {change}":
    "Balance {kcal} kcal (est.) · Peso {change}",
  "One weigh-in so far: the line starts with the next.":
    "Por ahora una pesada: la línea empieza con la siguiente.",
  "No weigh-ins yet": "Aún no hay pesadas",
  "Add a weigh-in": "Añadir una pesada",
  "All weigh-ins": "Todas las pesadas",
  "Delete this weigh-in?": "¿Eliminar esta pesada?",
  "Your weight in Settings stays {weight}.":
    "Tu peso en Ajustes sigue siendo {weight}.",
  "My goal weight": "Mi peso objetivo",
  "Set my goal weight": "Fijar mi peso objetivo",
  "{done} of {total} so far": "{done} de {total} por ahora",
  "My milestones": "Mis etapas",
  "Add a milestone": "Añadir una etapa",
  Reached: "Alcanzada",
  "A milestone goes between your starting weight and your goal.":
    "Una etapa va entre tu peso inicial y tu objetivo.",
  "To set a goal weight, add your height and year of birth in Settings.":
    "Para fijar un peso objetivo, añade tu altura y año de nacimiento en Ajustes.",
  "MuW has no weight goals for people under 18.":
    "MuW no tiene objetivos de peso para menores de 18 años.",
  "Lowest goal for your height: {weight}": "Objetivo más bajo para tu altura: {weight}",
  "Below {weight} your weight would be low for your height (body mass index under 18.5). MuW doesn't set goals there.":
    "Por debajo de {weight} tu peso sería bajo para tu altura (índice de masa corporal por debajo de 18,5). MuW no fija objetivos ahí.",
  "Remove goal": "Quitar el objetivo",
  "Ask me to weigh in": "Pídeme que me pese",
  "Every 2 weeks": "Cada 2 semanas",
  "Every 4 weeks": "Cada 4 semanas",
  Never: "Nunca",
  "The card shows in your diary on the day. You can always add a weigh-in yourself.":
    "La tarjeta aparece en tu diario ese día. Siempre puedes añadir una pesada tú mismo.",
  "You reached {weight}": "Has llegado a {weight}",
  "A milestone you set yourself.": "Una etapa que elegiste tú.",
  "You reached your goal": "Has alcanzado tu objetivo",
  "{weight}, the goal you set yourself.": "{weight}, el objetivo que elegiste tú.",
  "{count} weigh-ins": "{count} pesadas",
  "{count} days in your diary": "{count} días en tu diario",
  "You kept at it.": "Has sido constante.",
  "Weight and your goal": "El peso y tu objetivo",
  "The latest weigh-in becomes your weight in Settings: from that day on MuW uses it for your energy at rest and your activities. The percent is the change divided by your starting weight. A goal weight can't be below a body mass index of 18.5, the threshold for underweight in adults used by the World Health Organization and the US CDC (pages read on 27 November 2026), and there are no weight goals under 18. MuW is not made by health professionals: this is not medical advice.":
    "Tu última pesada pasa a ser tu peso en Ajustes: desde ese día MuW lo usa para tu energía en reposo y tus actividades. El porcentaje es el cambio dividido por tu peso inicial. Un peso objetivo no puede estar por debajo de un índice de masa corporal de 18,5, el umbral de bajo peso en adultos que usan la Organización Mundial de la Salud y los CDC de Estados Unidos (páginas leídas el 27 de noviembre de 2026), y no hay objetivos de peso para menores de 18 años. MuW no está hecha por profesionales de la salud: no es un consejo médico.",

  // src/feed/postSections.ts (TASK-410 part E: the weather of a post)
  Weather: "Tiempo",
  "Weather: {temperature}, wind {speed}": "Tiempo: {temperature}, viento {speed}",
  // src/air/ (TASK-479 part H: the wind aloft; approved by the user on 2026-11-26)
  "Wind aloft": "Viento en altura",
  // TASK-534 part A (U8): under «Wind aloft», only «Not available»
  "Not available": "No disponible",
  "{source} · run of {time}": "{source} · pasada de las {time}",
  // src/groups/ExploreGroups.tsx (TASK-495 part D: the groups at the end of Explore)
  "GROUPS NEAR YOU": "GRUPOS CERCA DE TI",
  "See all@@groups": "Ver todos",
  "No groups near you yet.": "Todavía no hay grupos cerca de ti.",
  "No group found.": "No se ha encontrado ningún grupo.",
  "Write at least {count} letters of a group's name.":
    "Escribe al menos {count} letras del nombre de un grupo.",
  "The groups could not load. Check the connection and try again.":
    "No se han podido cargar los grupos. Comprueba la conexión e inténtalo de nuevo.",
  // src/groupRuns/GroupRunForm.tsx (TASK-495 part C2: the outings of a group)
  Group: "Grupo",
  "New outing": "Nueva salida",
  "Members only": "Solo miembros",
  Destination: "Destino",
  "e.g. Cima Tosa, normal route": "p. ej. Cima Tosa, vía normal",
  "Meeting point": "Punto de encuentro",
  "Move the pin": "Mover el marcador",
  // src/groupRuns/MeetingPointMap.tsx
  "Move the map to put the pin on the meeting point.":
    "Mueve el mapa para poner el marcador en el punto de encuentro.",
  // src/groupRuns/GroupRunPage.tsx
  "Finish the activity under way first.": "Termina primero la actividad en curso.",
  // src/groups/GroupOutings.tsx
  "With a route": "Con ruta",
  "Without a route": "Sin ruta",
  "Choose a favorite": "Elige un favorito",
  // src/air/FlightExport.tsx, src/imports/ (TASK-479 part F1: approved by the user on 2026-11-21 and 2026-11-28)
  "Export IGC": "Exportar IGC",
  "Not signed: competitions and online contests may not accept it.":
    "Sin firmar: las competiciones y clasificaciones en línea pueden no aceptarlo.",
  "This IGC file has no track points.": "Este archivo IGC no tiene puntos de traza.",
  // src/air/FlightAnalysisPage.tsx, src/air/FlightCharts.tsx (TASK-479 part F3b: approved by the user on 2026-11-28)
  "Flight analysis": "Análisis del vuelo",
  "Altitude · Vario · Speed": "Altitud · Vario · Velocidad",
  "XC score": "Puntuación XC",
  "{points} pt": "{points} pts",
  "Free distance": "Distancia libre",
  "Flat triangle": "Triángulo plano",
  "FAI triangle": "Triángulo FAI",
  closed: "cerrado",
  "Calculated on your phone · not an official score":
    "Calculada en el teléfono · no es una puntuación oficial",
  Thermals: "Térmicas",
  "{percent} of the time in thermals": "{percent} del tiempo en térmica",
  "Best climb": "Mejor ascenso",
  "Average climb": "Ascenso medio",
  "In · Out": "Entrada · Salida",
  Glides: "Planeos",
  "Same takeoff": "Mismo despegue",
  "This flight · Average · Best": "Este vuelo · Media · Mejor",
  "Full analysis for flights recorded from this version or imported from IGC":
    "Análisis completo para los vuelos grabados desde esta versión o importados de IGC",
  // src/air/AnalysisMap.tsx (TASK-479 part F3c: approved by the user on 2026-11-28)
  Replay: "Reproducir",
  // src/runTiles/ (TASK-528 part A: approved by the user on 2026-12-01)
  "Small tile": "Pequeño",
  "Medium tile": "Mediano",
  "Large tile": "Grande",
  "Edit tiles": "Editar mosaicos",
  "Hold to edit the tiles.": "Mantén pulsado para editar los mosaicos.",
  "{name}: nothing yet": "{name}: aún nada",
  "Heart rate · zone {n}": "Pulso · zona {n}",
  Color: "Color",
  "Drag a tile to move it. Tap it to change its size and color.":
    "Arrastra un mosaico para moverlo. Tócalo para cambiar su tamaño y color.",
  Aurora: "Aurora",
  Sunset: "Atardecer",
  Ocean: "Océano",
  Lime: "Lima",
  Mono: "Mono",
  "Color {n}": "Color {n}",
  "Add {name}": "Añadir {name}",
  // src/runTiles/TileGuide.tsx (TASK-528 part C: approved by the user on 2026-12-01)
  "Your page, your numbers": "Tu página, tus números",
  "Hold any tile to edit the page: add, remove and resize the tiles.":
    "Mantén pulsado un mosaico para editar la página: añade, quita y cambia el tamaño de los mosaicos.",
  "Move and color": "Mover y colorear",
  "While editing, drag a tile to move it. Tap it to change its size and color.":
    "Mientras editas, arrastra un mosaico para moverlo. Tócalo para cambiar su tamaño y color.",
  Themes: "Temas",
  "Pick a theme to color every tile at once. Each sport keeps its own page.":
    "Elige un tema para colorear todos los mosaicos a la vez. Cada deporte guarda su propia página.",
  "{n} of {total}": "{n} de {total}",
  "Next tip": "Siguiente",
  // src/sportmode/ (TASK-526 part A: the «Outings» mode, approved by the user on 2026-11-29 and 2026-12-01)
  Outings: "Salidas",
  "Record your outing": "Registra tu salida",
  "Last outing": "Última salida",
  "Your best": "Tus récords",
  "Most climb": "Más desnivel",
  "Highest top": "Cota más alta",
  "Longest outing": "Salida más larga",
  "Farthest@@outing": "Mayor distancia",
  "All outings": "Todas las salidas",
  "{count} outing": "{count} salida",
  "{count} outings": "{count} salidas",
  "Outings mode": "Modo salidas",
  "Turns MuW into your outings app": "Convierte MuW en tu app de salidas",
  "Top@@outing": "Cota máx.",
  // TASK-526 part C: «Today» of the paragliding mode; approved by the user on 2026-12-04.
  "Last flight": "Último vuelo",
  // TASK-526 part C: the paragliding mode in the sport panel; approved by the user on 2026-12-05.
  "Paragliding mode": "Modo parapente",
  "Turns MuW into your paragliding app": "Convierte MuW en tu app de parapente",
  // TASK-526 part B: the page «Routines» of the Stretching mode; approved by the user on 2026-11-29 (Annex A) and 2026-12-05.
  Routines: "Rutinas",
  // TASK-526 part B: the Stretching mode in the sport panel; approved by the user on 2026-12-05.
  "Stretching mode": "Modo estiramientos",
  "Turns MuW into your stretching app": "Convierte MuW en tu app de estiramientos",

  // src/groups/GroupChat.tsx, GroupMessageSheet.tsx, groupChatApi.ts (TASK-495 E)
  "Opens the group's page": "Abre la página del grupo",
  "No messages yet. Say hi to the group.": "Aún no hay mensajes. Saluda al grupo.",
  "Write to the group…": "Escribe al grupo…",
  "Delete this message for everyone?": "¿Eliminar este mensaje para todos?",
  "This chat is only for the group's members.":
    "Este chat es solo para los miembros del grupo.",

  // src/sports/sailing.ts, windsurfing.ts, kitesurfing.ts, surfing.ts (TASK-533 part B, approved by the user with #1877, #1883 and #1919)
  Sailing: "Vela",
  Windsurf: "Windsurf",
  Kitesurf: "Kitesurf",
  Surf: "Surf",

  // src/water/WaterLive.tsx, WaterEnd.tsx, outNotice.ts (TASK-533 part B, approved by the user with #1877, #1883 and #1919)
  Waves: "Olas",
  "Longest wave": "Ola más larga",
  "Time in the water": "Tiempo en el agua",
  "Before you go out": "Antes de salir",
  "Waves are counted from your GPS track: an estimate. Keep your phone on you, in a waterproof case.":
    "Las olas se cuentan a partir de tu track GPS: es una estimación. Lleva el móvil contigo, en una funda estanca.",
  "MuW records your session and shows the forecast wind: it does not tell you whether to go out. Go with your own gear, skills and judgement, and check the conditions before you set off.":
    "MuW registra tu salida y muestra el viento previsto: no te dice si salir. Ve con tu equipo, tu experiencia y tu criterio, y revisa las condiciones antes de salir.",

  // src/water/WaterToday.tsx (TASK-533 part C, approved by the user on 2026-12-04)
  "Most waves": "Más olas",
  // src/water/WaterToday.tsx, WaterCharts.tsx, WaterLastOuting.tsx, WaterTodayEditor.tsx (TASK-533 part C3, proposed to the user on 2026-12-05)
  Customize: "Personalizar",
  "Hours in the water": "Horas en el agua",
  "Waves caught": "Olas cogidas",
  "Hours in the water by month": "Horas en el agua por mes",
  "Waves per outing": "Olas por salida",
  "Top speed per outing": "Vel. máx. por salida",
  "Last {count}": "Últimas {count}",
  "Choose another number": "Elegir otro número",
  "Long press to choose another number": "Mantén pulsado para elegir otro número",
  "Long press a tile of «Last outing» to choose its number.":
    "Mantén pulsada una casilla de «Última salida» para elegir su número.",
  "Restore defaults": "Restablecer",

  // src/spots/SpotsMap.tsx, SpotSheet.tsx, spotText.ts and the «Spots» tab (TASK-533 part E, approved by the user on 2026-12-05)
  "Zoom in to see the spots.": "Acerca el mapa para ver los spots.",
  "Zoom in to see all the spots.": "Acerca el mapa para verlos todos.",
  "The spots could not be loaded.": "No se pudieron cargar los spots.",
  "Unnamed spot": "Spot sin nombre",
  "Missing a spot? Add it on OpenStreetMap.":
    "¿Falta un spot? Añádelo en OpenStreetMap.",
  "No spots here on OpenStreetMap yet.": "OpenStreetMap aún no tiene spots aquí.",
  Marina: "Puerto deportivo",
  "Sailing club": "Club náutico",
  "Spots map": "Mapa de spots",
  Spots: "Spots",
  "Search spots": "Buscar spots",
  "Your outings here: {count}": "Tus salidas aquí: {count}",

  // src/water/SurfaceWindCard.tsx (TASK-533 part D2, Allegato A approved 2026-12-02)
  "Gusts {speed}": "Rachas {speed}",
  "Wind not available": "Viento no disponible",

  // src/screens/FreeRunScreen.tsx (TASK-533 part B, approved by the user with #1883, in every language)
  "Your outing": "Tu salida",
  "Yellow: the route. White: your track.": "Amarillo: la ruta. Blanco: tu recorrido.",
  "White: your track.": "Blanco: tu recorrido.",

  // src/sports/yoga.ts (TASK-531 part B, the user's «Sì, approvo» to the 28 texts on 2026-12-02)
  Yoga: "Yoga",

  // src/yoga (TASK-531 part B3: the user's «Sì, approvo» of 2026-12-02 to the English texts,
  // of 2026-12-03 to these translations, the levels' lines and the teachers' line)
  Practice: "Práctica",
  Practices: "Prácticas",
  Courses: "Cursos",
  Poses: "Posturas",
  Suggested: "Sugerida",
  "Last session": "Última sesión",
  Goals: "Objetivos",
  "Time of day": "Momento del día",
  Flexibility: "Flexibilidad",
  Strength: "Fuerza",
  Balancing: "Equilibrio",
  Relax: "Relajación",
  Moderate: "Moderado",
  Midday: "Mediodía",
  Evening: "Noche",
  "{count} poses": "{count} posturas",
  "No intense poses": "Sin posturas intensas",
  "Standing and balance": "De pie y en equilibrio",
  "Planks, Crow, Camel": "Planchas, Cuervo, Camello",
  "Are you a yoga teacher? Write to us to hold paid online classes in MuW.":
    "¿Enseñas yoga? Escríbenos para dar clases online de pago en MuW.",

  // src/groupRuns, src/groups (TASK-537 part C: «Nuova uscita» and «Nuovo gruppo», texts proposed
  // to the user with the photos)
  "Still missing: {fields}": "Falta completar: {fields}",
  "e.g. Riverside loop, 10 km": "p. ej. Vuelta junto al río, 10 km",
  "e.g. Lake loop, 60 km": "p. ej. Vuelta al lago, 60 km",
  "e.g. Across the lake to the beach": "p. ej. Cruzar el lago hasta la playa",
  "e.g. Ski area, slopes or trails": "p. ej. Estación de esquí, pistas o circuitos",
  "e.g. A hut, a summit, a lake": "p. ej. Un refugio, una cumbre, un lago",
  // src/skimode/ (TASK-549 part D: «Days», the season's map and every day;
  // texts approved 2026-12-03)
  "Where you skied": "Dónde has esquiado",
  "{count} resort": "{count} estación",
  "{count} resorts": "{count} estaciones",
  "{count} day@@ski": "{count} jornada",
  "{count} days@@ski": "{count} jornadas",
  "Show all resorts": "Mostrar todas las estaciones",
  "No resort yet: choose one at the end of a day to see it here.":
    "Aún no hay estación: elige una al final de una jornada para verla aquí.",
  "Map of the resorts you skied this season":
    "Mapa de las estaciones donde has esquiado esta temporada",
  List: "Lista",
  "No days on the snow this month.": "No hay jornadas en la nieve este mes.",
  "Not published": "No publicada",
  "No resort": "Sin estación",
  "{count} photo": "{count} foto",
  "{count} photos": "{count} fotos",
  "No photos: a day keeps them only with a post others can see.":
    "Sin fotos: una jornada solo las guarda con una publicación que otros pueden ver.",
  "Photo {n} of {count}": "Foto {n} de {count}",
  "Your days could not load.": "Tus jornadas no se han podido cargar.",

  // src/ski/ and src/skimode/ (TASK-549 part E: the rating and the
  // après-ski of a day, on the phone only; texts approved 2026-12-04;
  // the drinks taken away by the user on 2026-12-04, for privacy)
  "Rate the day": "Valora la jornada",
  "{count} star of 5": "{count} estrella de 5",
  "{count} stars of 5": "{count} estrellas de 5",
  "No rating": "Sin valoración",
  "Après-ski": "Après-ski",
  "Après-ski: yes": "Après-ski: sí",
  "Après-ski: no": "Après-ski: no",
  "Rating and après-ski": "Valoración y après-ski",
  "Only on this phone: nobody else sees it.": "Solo en este teléfono: nadie más lo ve.",
  "Average rating": "Valoración media",
  "Best day": "Mejor jornada",
  // src/yoga/classes/ (TASK-548 part B)
  Classes: "Clases",
  "Live classes": "Clases en directo",
  "Live classes are for adults (18+).":
    "Las clases en directo son para mayores de edad (18+).",
  "No classes yet": "Aún no hay clases",
  "Free class": "Clase gratuita",
  Booked: "Reservada",
  "Class full": "Clase completa",
  "{left} of {seats} seats left": "Plazas libres: {left} de {seats}",
  "With {name}": "Con {name}",
  "This class was cancelled": "Esta clase se ha cancelado",
  Book: "Reservar",
  "The link opens 15 minutes before the start":
    "El enlace se abre 15 minutos antes del inicio",
  "Cancel booking": "Cancelar reserva",
  "The teacher runs this class on their own video call. MuW does not record it.":
    "La clase tiene lugar en la videollamada de quien la imparte. MuW no la graba.",
  "Your class": "Tu clase",
  // src/yoga/courses.ts, courseText.ts, CoursesPage.tsx, CoursePage.tsx (TASK-531 part C:
  // the user's «Sì, approvo» of 2026-12-04 to out/yoga-corsi/TESTI-C.md)
  "Yoga for beginners": "Yoga para principiantes",
  "Sun salutation": "Saludo al sol",
  "Front splits": "Split frontal",
  "Open hips": "Caderas abiertas",
  "Healthy back": "Espalda sana",
  "Desk posture": "Postura en el escritorio",
  "Mobility for runners": "Movilidad para corredores",
  "Better sleep": "Dormir mejor",
  "The basic poses, one small step a day. No experience needed.":
    "Las posturas básicas, un pequeño paso al día. No hace falta experiencia.",
  "The classic sequence, learned one piece at a time.":
    "La secuencia clásica, aprendida paso a paso.",
  "Five minutes a day for the back of the legs and the hips.":
    "Cinco minutos al día para la parte trasera de las piernas y las caderas.",
  "The back of the legs first, then the front of the hips. Go only as far as feels good.":
    "Primero la parte trasera de las piernas, luego la parte delantera de las caderas. Llega solo hasta donde te sientas bien.",
  "Three weeks of hip openers, from seated poses to Pigeon.":
    "Tres semanas para abrir las caderas, de las posturas sentadas a la Paloma.",
  "Gentle moves and a little strength for the whole back.":
    "Movimientos suaves y un poco de fuerza para toda la espalda.",
  "Five minutes for neck, shoulders and chest after hours at a desk.":
    "Cinco minutos para cuello, hombros y pecho tras horas en el escritorio.",
  "Hips, legs and calves, on days with a run and days without.":
    "Caderas, piernas y gemelos, los días con carrera y los días sin ella.",
  "Slow poses, mostly lying down, for the evening before bed.":
    "Posturas lentas, casi todas tumbadas, para la noche antes de dormir.",
  "Breath and ground": "Respiración y apoyo",
  "Standing strong": "De pie y firme",
  "Opening up": "Abrirse",
  "All together": "Todo junto",
  "Back of the legs": "Parte trasera de las piernas",
  "Hips and spine": "Caderas y columna",
  "Folding deeper": "Doblarse más",
  Hamstrings: "Isquiotibiales",
  "Front of the hips": "Parte delantera de las caderas",
  "Toward the floor": "Hacia el suelo",
  "Gentle opening": "Apertura suave",
  "Going deeper": "Ir más a fondo",
  "Longer holds": "Mantener más tiempo",
  "Moving the spine": "Mover la columna",
  "A stronger back": "Una espalda más fuerte",
  "Twist and release": "Torsión y liberación",
  "Neck and shoulders": "Cuello y hombros",
  "Chest and upper back": "Pecho y parte alta de la espalda",
  "Hips and calves": "Caderas y gemelos",
  "Legs and back": "Piernas y espalda",
  "Slowing down": "Bajar el ritmo",
  "Long breaths": "Respiraciones largas",
  Course: "Curso",
  "Day {day} of {days}": "Día {day} de {days}",
  "All courses": "Todos los cursos",
  "{days} days": "{days} días",
  "{minutes} min a day": "{minutes} min al día",
  "{done} of {days} days": "{done} de {days} días",
  "A missed day resets nothing": "Un día perdido no reinicia nada",
  "Opens after the day before": "Se abre tras el día anterior",
  "Start day {day}": "Empezar el día {day}",
  "Day {day}": "Día {day}",
  "Course done": "Curso terminado",
  "Start again": "Empezar de nuevo",
  "Your course": "Tu curso",
  // end of TASK-531 part C
  // TASK-531 part D: the stages of «Sun salutation».
  "Piece by piece": "Pieza a pieza",
  "Slow salutation": "Saludo lento",
  "The whole salutation": "El saludo completo",
  // end of TASK-531 part D
  // src/ski/ (TASK-549 part F1: «Near …» in the resorts' search; texts
  // approved 2026-12-04)
  "Near {place}": "Cerca de {place}",
  "No ski resort near {place}.": "No hay estaciones de esquí cerca de {place}.",
  // src/ski/ (TASK-549 part F2: one's own days at a resort, its next
  // 7 days).
  "Your days here": "Tus días aquí",
  "No days here yet: choose this resort at the end of a day.":
    "Aún no hay días aquí: elige esta estación al final de un día.",
  "Pistes skied": "Pistas esquiadas",
  "Lifts taken": "Remontes usados",
  "{done} of {total}": "{done} de {total}",
  "Still to ski": "Por esquiar",
  "Next 7 days": "Próximos 7 días",

  // src/sports/football.ts … padel.ts, src/settings/sport.ts, sportFamilies.ts (TASK-552 part B1, approved by the user on 2026-12-04: «Sì, approvo»)
  "On the field": "En el campo",
  "Five-a-side": "Fútbol sala",
  Basketball: "Baloncesto",
  Tennis: "Tenis",
  Padel: "Pádel",
  "Record your match": "Registra tu partido",
  "Record your round": "Registra tu recorrido",
  // src/match/ (TASK-552 part B4b: the mode's «Today» and «Matches»; texts of Allegato A, approved by the user on 2026-12-05: «Approvo»)
  Matches: "Partidos",
  "Last match": "Último partido",
  "Matches played": "Partidos jugados",
  Wins: "Victorias",
  "Goals scored": "Goles marcados",
  // TASK-552 part B5c: the two taps on the pitch's corners (English in Annex A); approved by the user on 2026-12-05
  "Tap two opposite corners of the pitch": "Toca dos esquinas opuestas del campo",
  // TASK-552 part B5e: the «Match» page of an activity (English in Annex A); approved by the user on 2026-12-05
  Match: "Partido",
  // TASK-552 part B6b: a match indoors (English in Annex A)
  Indoors: "Bajo techo",
  "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.":
    "Bajo techo el GPS no llega: la distancia se estima con tus pasos y no hay mapa del campo.",
  "{distance} (estimate)": "{distance} (estimada)",
  // end of TASK-552 part B1
  // src/ski/ (TASK-549 part F3: the resort's pistes and lifts, the
  // season's leaderboard; texts approved 2026-12-04).
  "Pistes and lifts": "Pistas y remontes",
  "Skied@@pistes": "Ya esquiadas",
  "Not yet": "Todavía no",
  "Map of the resort's pistes and lifts": "Mapa de pistas y remontes de la estación",
  "Season leaderboard": "Clasificación de la temporada",
  "You and whom you follow, on published days.":
    "Tú y quienes sigues, en los días publicados.",
  // TASK-549 part G: the shared rating and après-ski, the evenings.
  "Share rating and après-ski": "Compartir valoración y après-ski",
  "Shared: it counts on the evenings leaderboard once the day is published.":
    "Compartido: cuenta en la clasificación de las tardes cuando la jornada se publica.",
  "Could not share. Try again.": "No se ha podido compartir. Inténtalo de nuevo.",
  "Evenings leaderboard": "Clasificación de las tardes",
  "{count} evening": "{count} tarde",
  "{count} evenings": "{count} tardes",
  "No shared evenings yet.": "Todavía no hay tardes compartidas.",
  "The leaderboard could not load.": "La clasificación no se ha podido cargar.",

  // src/match/ (TASK-552 part B3: the match recorded; approved by the user on 2026-12-04: «Sì, approvo»)
  "11-a-side": "Fútbol 11",
  "7-a-side": "Fútbol 7",
  "Position@@match": "Posición",
  Goalkeeper: "Portero",
  Defender: "Defensa",
  Midfielder: "Centrocampista",
  Forward: "Delantero",
  Winger: "Ala",
  Pivot: "Pívot",
  Universal: "Universal",
  "Your team": "Tu equipo",
  Opponent: "Rival",
  Goal: "Gol",
  Assist: "Asistencia",
  "Yellow card": "Amarilla",
  "Red card": "Roja",
  "1st half": "1.ª parte",
  "Half-time": "Descanso",
  "2nd half": "2.ª parte",
  "Final score": "Resultado final",
  Us: "Nosotros",
  Them: "Ellos",
  Won: "Ganado",
  Lost: "Perdido",
  Tied: "Empate",
  "Where you played": "Dónde jugaste",
  // end of TASK-552 part B3
  // TASK-552 part G3: the badges of a match and how each is earned (names approved by the user on 2026-12-08)
  "First match": "Primer partido",
  "10 matches": "10 partidos",
  "50 matches": "50 partidos",
  "First goal": "Primer gol",
  "Hat-trick": "Hat-trick",
  "{distance} in a match": "{distance} en un partido",
  "Record a match with MuW and publish it.": "Graba un partido con MuW y publícalo.",
  "Publish 10 matches recorded with MuW.": "Publica 10 partidos grabados con MuW.",
  "Publish 50 matches recorded with MuW.": "Publica 50 partidos grabados con MuW.",
  "Publish a match with a goal of yours.": "Publica un partido con un gol tuyo.",
  "Publish a match with 3 goals of yours.": "Publica un partido con 3 goles tuyos.",
  "Publish a match of {distance} or more, recorded outdoors.":
    "Publica un partido de {distance} o más, grabado al aire libre.",
  // end of TASK-552 part G3

  // TASK-347 part E1: the magnet of «Draw on the map»
  Magnet: "Imán",
  "Faithful@@magnet": "Fiel",
  "Normal@@magnet": "Normal",
  "Roads@@magnet": "Calles",
  // end of TASK-347 part E1
  // TASK-347 part E3: «Trace a photo», the guide of «Draw on the map» (texts approved 2026-12-05)
  "Trace a photo": "Calca una foto",
  "The photo stays on your phone.": "La foto se queda en tu teléfono.",
  "That photo could not be opened.": "No se pudo abrir esa foto.",
  "Move the photo": "Mover la foto",
  "Faint@@guide": "Suave",
  "Medium@@guide": "Media",
  "Strong@@guide": "Fuerte",
  "One finger drags the photo, two resize it.":
    "Con un dedo mueves la foto, con dos cambias su tamaño.",
  "Trace the photo with Draw or Line. It stays on your phone.":
    "Calca la foto con Dibuja o Línea. Se queda en tu teléfono.",
  // end of TASK-347 part E3

  // TASK-347 part E4: «Measure», the ruler of «Draw on the map»
  Measure: "Medir",
  "Tap two points to measure the distance as the crow flies. Tap again to start over.":
    "Toca dos puntos para medir la distancia en línea recta. Toca otra vez para empezar de nuevo.",
  // end of TASK-347 part E4

  // TASK-347 part E5: «History» of «Draw on the map», «go back to» a step
  "History@@draw": "Historial",
  "Beginning@@history": "Inicio",
  "Turn@@history": "Girar",
  "Start point@@history": "Salida",
  "Picture@@history": "Imagen",
  "Tap a step to go back to it. Redo takes you forward again.":
    "Toca un paso para volver a él. Con Rehacer vuelves a avanzar.",
  // end of TASK-347 part E5

  // TASK-347 part E2: a corner of a tapped line moved with «Move»
  "Drag the figure or the map. Hold a line or a corner still, then drag it. Two fingers resize and turn it.":
    "Arrastra la figura o el mapa. Mantén el dedo quieto en una línea o en una esquina y arrastra. Con dos dedos cambias el tamaño y la giras.",
  // end of TASK-347 part E2

  // src/yoga/classes/ (TASK-548 part C)
  "New class": "Nueva clase",
  Seats: "Plazas",
  "Link to the video call": "Enlace de la videollamada",
  "Leave it empty to keep the saved link.":
    "Déjalo vacío para mantener el enlace guardado.",
  "{count} booked": "Reservas: {count}",
  // TASK-548 part D: «Classes» signed out
  "Log in to book a live class.": "Inicia sesión para reservar una clase en directo.",
  // TASK-548 part D3: the teachers' line on «Classes»
  "Are you a yoga teacher? Write to us to hold your classes in MuW.":
    "¿Enseñas yoga? Escríbenos para dar tus clases en MuW.",
  "Delete class": "Eliminar clase",

  // src/explore/seasons.ts (TASK-595 part A1: the shapes of the season; the agent's translation of the user's texts of 2026-12-08 (previsione))
  CHRISTMAS: "NAVIDAD",
  "NEW YEAR": "AÑO NUEVO",
  "VALENTINE'S DAY": "SAN VALENTÍN",
  EASTER: "PASCUA",
  "WORLD HEART DAY": "DÍA MUNDIAL DEL CORAZÓN",
  HALLOWEEN: "HALLOWEEN",
  SPRING: "PRIMAVERA",
  "SUMMER SOLSTICE": "SOLSTICIO DE VERANO",
  "SHAPE OF THE WEEK": "FORMA DE LA SEMANA",
  "A shape for the season, ready near you.":
    "Una forma de temporada, lista cerca de ti.",
  "This week's shape, ready near you.": "La forma de esta semana, lista cerca de ti.",
  "until {date}": "hasta el {date}",
  // end of TASK-595 part A1
  // src/imports/AddPastActivity.tsx, HealthWorkoutList.tsx and
  // feed/addToFeedEntries.ts (TASK-598 part A: «From Apple Health»)
  "From Apple Health": "De Apple Salud",
  "Workouts with a route from your watch and other apps":
    "Entrenamientos con ruta de tu reloj y de otras apps",
  "No route in Apple Health": "Sin ruta en Apple Salud",
  "No workouts from other apps in Apple Health.":
    "No hay entrenamientos de otras apps en Apple Salud.",
  "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.":
    "¿Falta un entrenamiento? En la app Salud, permite que MuW lea los entrenamientos y sus rutas.",
  // end of TASK-598 part A
  // TASK-600 part B: plans with shapes (texts approved by the user 2026-12-08)
  "A shape every run": "Una forma en cada carrera",
  "Circles and hearts first, then animals and words. The distances stay the plan's.":
    "Primero círculos y corazones, luego animales y palabras. Las distancias siguen siendo las del plan.",
  "The shape changes the route, not the plan: each run is the plan's distance, within 10%. If something hurts, stop and rest. This plan does not replace a doctor or a coach.":
    "La forma cambia el recorrido, no el plan: cada carrera tiene la distancia del plan, con un margen del 10 %. Si algo te duele, para y descansa. Este plan no sustituye a un médico ni a un entrenador.",
  // end of TASK-600 part B
  // src/imports/NewWorkoutsCard.tsx (TASK-598 part B: «New from your watch»)
  "New from your watch": "Novedades de tu reloj",
  "{count} workout with a route in Apple Health. Add it to MuW?":
    "{count} entrenamiento con ruta en Apple Salud. ¿Lo añades a MuW?",
  "{count} workouts with a route in Apple Health. Add them to MuW?":
    "{count} entrenamientos con ruta en Apple Salud. ¿Los añades a MuW?",
  // end of TASK-598 part B
  // TASK-600 part C: a plan's run to «Draw» (texts approved by the user 2026-12-08)
  "Draw: {shape} · {distance}": "Dibujar: {shape} · {distance}",
  "Draw the word {word} · {distance}": "Dibuja la palabra {word} · {distance}",
  "Intervals: no shape today, just the pace.": "Series: hoy sin forma, solo el ritmo.",
  "This shape does not fit the roads here. The circle almost always does.":
    "Esta forma no cabe en las calles de aquí. El círculo cabe casi siempre.",
  "Try the circle": "Prueba el círculo",
  // end of TASK-600 part C
  // TASK-596 part C: «Public gallery» (texts approved by the user 2026-12-08; the last one new, for the user's look)
  "Public gallery": "Galería pública",
  "Show my drawings on getmuw.app/gallery": "Mostrar mis dibujos en getmuw.app/gallery",
  "Show your drawings in the gallery?": "¿Mostrar tus dibujos en la galería?",
  "Your posts for Everyone that draw a shape, a word or a picture, old and new, can appear on getmuw.app/gallery, a public page that search engines can list. Only the line is shown, without a map and without its start and end, with your username, the sport and the distance.":
    "Tus publicaciones para Todos que dibujan una forma, una palabra o una imagen, antiguas y nuevas, pueden aparecer en getmuw.app/gallery, una página pública que los buscadores pueden mostrar. Solo se ve la línea, sin mapa y sin su inicio ni su final, con tu nombre de usuario, el deporte y la distancia.",
  "I'm 18 or older, turn on": "Tengo 18 años o más, activar",
  "Remove from gallery": "Quitar de la galería",
  "Show in gallery": "Mostrar en la galería",
  "Waiting to be checked for the gallery": "Pendiente de revisión para la galería",
  "This post is not in the gallery.": "Esta publicación no está en la galería.",
  "Shows in the gallery 24 hours after the activity.":
    "Aparece en la galería 24 horas después de la actividad.",
  // end of TASK-596 part C
  // src/watch/SendCourseSheet.tsx (TASK-599 part A3: «Send to watch» for
  // every watch; texts approved by the user 2026-12-08)
  "Other watch (GPX)": "Otro reloj (GPX)",
  "Wear OS watch": "Reloj Wear OS",
  "Open the file in your watch's app: the route reaches your watch at the next sync.":
    "Abre el archivo en la app de tu reloj: la ruta llega al reloj en la próxima sincronización.",
  "Preparing the file…": "Preparando el archivo…",
  "The file didn't come. Try again.": "El archivo no ha llegado. Inténtalo de nuevo.",
  // end of TASK-599 part A3
  // TASK-603 part B: «Ready today?» card and page (texts to approve with the screens)
  "Ready to train": "Listo para entrenar",
  "Go easy today": "Suave hoy",
  "Rest day": "Día de descanso",
  "Short night": "Noche corta",
  "Little sleep this week": "Poco sueño esta semana",
  "Much more training than usual": "Mucho más entrenamiento de lo habitual",
  "Hard days in a row": "Días duros seguidos",
  "You ate much less than you used": "Comiste mucho menos de lo que gastaste",
  "Resting heart rate is up": "Pulso en reposo alto",
  "Heart rate variability is down": "Variabilidad del pulso baja",
  "You feel tired": "Te sientes cansado",
  "MuW is still learning your week: easy sessions only.":
    "MuW aún está conociendo tu semana: solo sesiones suaves.",
  "Back after a break: start easy.": "Vuelves tras una pausa: empieza suave.",
  "Lots of hard work this week: keep today easy.":
    "Mucho trabajo duro esta semana: hoy suave.",
  "Very tired": "Muy cansado",
  Tired: "Cansado",
  "So-so": "Regular",
  Good: "Bien",
  Great: "Genial",
  "Nothing is holding you back.": "Nada te frena.",
  "A suggestion from your data. Listen to your body.":
    "Una sugerencia a partir de tus datos. Escucha a tu cuerpo.",
  "How do you feel?": "¿Cómo te sientes?",
  "Ready today?": "¿Listo hoy?",
  "Good morning. See if you're ready to train today.":
    "Buenos días. Mira si hoy estás listo para entrenar.",
  "Morning reminder": "Recordatorio matutino",
  "Reminder time": "Hora del recordatorio",
  "What counts today": "Lo que cuenta hoy",
  "Today's session": "Sesión de hoy",
  "{reps} × {distance} at {pace}, 2 min easy between":
    "{reps} × {distance} a {pace}, 2 min suave entre series",
  "{reps} × {distance} fast, 2 min easy between":
    "{reps} × {distance} rápido, 2 min suave entre series",
  "{minutes} min easy at {pace}": "{minutes} min suave a {pace}",
  "{minutes} min easy, at a pace you can talk at":
    "{minutes} min suave, a un ritmo en el que puedes hablar",
  "As planned": "Según el plan",
  "One set less per exercise, last time's weight":
    "Una serie menos por ejercicio, el peso de la última vez",
  "Rest today": "Hoy descanso",
  // end of TASK-603 part B
  // src/groupShapes/ (TASK-602 part B: the group shapes; texts approved by the user on 2026-12-08, «Sì, approvati»)
  "Group shape": "Forma de grupo",
  "New group shape": "Nueva forma de grupo",
  "Draw one big shape together: each member runs one piece.":
    "Dibujad juntos una forma grande: cada uno corre un trozo.",
  "Use an activity I did": "Usar una actividad ya hecha",
  "This activity doesn't follow the piece enough: cover at least 80% of it.":
    "Esta actividad no sigue lo bastante el trozo: recorre al menos el 80 %.",
  "Piece done!": "¡Trozo hecho!",
  "Done together": "Hecha juntos",
  "Time is up: {done} of {total} pieces drawn.":
    "Se acabó el tiempo: {done} de {total} trozos dibujados.",
  "Cancel group shape": "Cancelar la forma de grupo",
  "The group has a shape going already: wait for it to end.":
    "El grupo ya tiene una forma en marcha: espera a que termine.",
  // TASK-602 part A2: a former member, and a refused change of a piece
  // (with «Someone holds this piece already.» and «This piece is done
  // already.», the game's, above).
  "Done by a former member": "Hecha por un antiguo miembro",
  "This group shape is over.": "Esta forma de grupo ha terminado.",
  "This activity drew another piece of this shape already.":
    "Esta actividad ya dibujó otro trozo de esta forma.",
  // end of TASK-602 part B
  // src/liveMap/ and src/settings/LiveMapSetting.tsx (TASK-592 part D: the
  // Live map; texts approved by the user on 2026-12-08, «Testi» and «Testi
  // degli schermi»; de, fr, es and «{count}+ live now» on 2026-12-10, «Sì,
  // approvo»)
  "Live map": "Mapa en directo",
  "Who can see me on the Live map": "Quién puede verme en el mapa en directo",
  Nobody: "Nadie",
  "Followers@@live map": "Seguidores",
  "You are not on the map.": "No estás en el mapa.",
  "Followers see where you are while you are active, on the map and in their Feed.":
    "Tus seguidores ven dónde estás mientras haces deporte, en el mapa y en su feed.",
  "Everyone else sees an approximate dot, never your start or finish.":
    "Los demás ven un punto aproximado, nunca tu salida ni tu llegada.",
  "I am 18 or older": "Tengo 18 años o más",
  "Nobody is out right now": "Nadie está fuera ahora mismo",
  "Approximate position": "Posición aproximada",
  "{count} live now": "{count} en directo ahora",
  "{count}+ live now": "{count}+ en directo ahora",
  // end of TASK-592 part D
  // src/settings/AppsDevicesSetting.tsx, AppsDevicesPage.tsx (TASK-607 part A; texts approved by the user on 2026-12-12, «Approvo»)
  "Apps and devices": "Apps y dispositivos",
  "Connect Strava, Apple Health, your watch or a file":
    "Conecta Strava, Apple Salud, tu reloj o un archivo",
  "Apple Health": "Apple Salud",
  "MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep.":
    "MuW puede guardar ahí tus actividades y, cuando se lo pides, leer tus entrenamientos, tu frecuencia cardíaca y tu sueño.",
  "Change what MuW can read in the iPhone's Settings.":
    "Cambia lo que MuW puede leer en los Ajustes del iPhone.",
  "Apple Watch": "Apple Watch",
  "Install MuW from the Watch app on your iPhone.":
    "Instala MuW desde la app Watch de tu iPhone.",
  // end of TASK-607 part A
  // src/settings/AppsDevicesPage.tsx (TASK-607 closing: Strava through Apple Health; texts approved by the user on 2026-12-22, «Sì, approvo»)
  "Bring your Strava activities to MuW": "Trae a MuW tus actividades de Strava",
  "1. In Strava, turn on Apple Health in the settings.":
    "1. En Strava, activa Apple Salud en los ajustes.",
  "2. In MuW, open «Add past activity», then «From Apple Health».":
    "2. En MuW, abre «Añadir una actividad pasada» y luego «De Apple Salud».",
  // end of TASK-607 closing
  // src/settings/ShareMuwRow.tsx and RateMuwRow.tsx (TASK-608: «Share MuW»
  // and «Rate MuW»; the message is the store's short description)
  "Share MuW": "Compartir MuW",
  "Rate MuW": "Valorar MuW",
  "One app for every sport. Or draw a heart or a word as a real route near you.":
    "Una app para cada deporte. O dibuja un corazón o una palabra en tus calles.",
  // end of TASK-608
  // TASK-552 part D2b: the basketball match (Annex A; the user's yes of
  // 2026-12-12 05:22Z).
  "Q{number}": "Cuarto {number}",
  "2 points": "2 puntos",
  "3 points": "3 puntos",
  "Free throw": "Tiro libre",
  Rebound: "Rebote",
  Foul: "Falta",
  "Point guard": "Base",
  "Shooting guard": "Escolta",
  "Small forward": "Alero",
  "Power forward": "Ala-pívot",
  Center: "Pívot",
  "Points scored": "Puntos anotados",
  // end of TASK-552 D2b
  // src/takeoffs/TakeoffWind.tsx (TASK-609: the forecast wind on a takeoff's
  // card; texts approved by the user on 2026-12-16, «Sì, approvo»)
  "Forecast wind aloft": "Viento en altura previsto",
  "A model's forecast, not a measurement: the decision to fly is yours.":
    "Una previsión de un modelo, no una medición: la decisión de volar es tuya.",
  // end of TASK-609
  // TASK-611: water in the diary
  Water: "Agua",
  "+ 1 glass": "+ 1 vaso",
  "{done} of {target} {unit}": "{done} de {target} {unit}",
  "Glass size": "Tamaño del vaso",
  "My daily water": "Mi agua diaria",
  "{unit} a day": "{unit} al día",
  "Optional. MuW doesn't suggest a number.": "Opcional. MuW no sugiere ninguna cifra.",
  "Add a glass of {size}": "Añadir un vaso de {size}",
  "Remove a glass": "Quitar un vaso",
  // end of TASK-611
  // TASK-552 part H2b: the tennis and padel match (Annex A; the user's yes
  // of 2026-12-12 05:45Z; «Left side» and «Right side» are those above).
  Singles: "Individual",
  Doubles: "Dobles",
  Ace: "Ace",
  "Double fault": "Doble falta",
  "Winning shot": "Golpe ganador",
  Error: "Error",
  "Set {number}": "Set {number}",
  // end of TASK-552 H2b
  // TASK-552 J2: the court heat map at the end of a match
  "Both ends in one half": "Las dos mitades en una",
  // end of TASK-552 J2
  // TASK-615 part A: «Send my landing spot» on a flight"s end (the user"s
  // yes of 2026-12-16).
  "Send my landing spot": "Enviar mi punto de aterrizaje",
  "Landed at {time}, I'm here: {link}": "Aterrizaje a las {time}, estoy aquí: {link}",
  // end of TASK-615
  // TASK-552 G4: the badges of basketball, tennis and padel
  "20 points in a match": "20 puntos en un partido",
  "First three-pointer": "Primer triple",
  "First set won": "Primer set ganado",
  "10 aces": "10 aces",
  "Publish a basketball match with 20 points of yours.":
    "Publica un partido de baloncesto con 20 puntos tuyos.",
  "Publish a basketball match with a three-pointer of yours.":
    "Publica un partido de baloncesto con un triple tuyo.",
  "Publish a tennis or padel match with a set won.":
    "Publica un partido de tenis o pádel con un set ganado.",
  "Publish tennis or padel matches with 10 aces of yours in all.":
    "Publica partidos de tenis o pádel con 10 aces tuyos en total.",
  // end of TASK-552 G4
  // TASK-552 C4: the golf round (Annex A and the new texts, the user's
  // yes of 2026-12-17).
  "18 holes": "18 hoyos",
  "9 holes": "9 hoyos",
  "Average to par": "Media sobre el par",
  "Back of the green": "Detrás",
  "Best round": "Mejor recorrido",
  "Birdies or better": "Birdies o mejor",
  Bogeys: "Bogeys",
  "Double bogeys or worse": "Dobles bogeys o peor",
  "Even par": "Al par",
  "Fairway hit": "Calle acertada",
  "Fairway missed": "Calle fallada",
  Front: "Delante",
  "Hole {number}": "Hoyo {number}",
  "Holes played": "Hoyos jugados",
  "Last round": "Último recorrido",
  Middle: "Centro",
  "Next hole": "Hoyo siguiente",
  "No course found nearby": "No hay ningún campo cerca",
  "Par {number}": "Par {number}",
  Pars: "Pares",
  "Previous hole": "Hoyo anterior",
  Putt: "Putt",
  Putts: "Putts",
  Rounds: "Recorridos",
  "Rounds played": "Recorridos jugados",
  Scorecard: "Tarjeta",
  "Set the par": "Fijar el par",
  Stroke: "Golpe",
  Strokes: "Golpes",
  "To the green": "Al green",
  // end of TASK-552 C4
  // TASK-605 A2: the e-bike, «E-bike» in every language (the user's choice 2)
  "E-bike": "E-bike",
  // end of TASK-605 A2
  // TASK-666 H: the first entry of the Profile's selector (the user's yes,
  // 2026-12-23)
  Week: "Semana",
  // end of TASK-666 H
  // TASK-603-C2: the bike on the FTP in «Ready today?» (texts to approve
  // with the screens).
  "{reps} × {minutes} min at {low}–{high} W, {rest} min easy between":
    "{reps} × {minutes} min a {low}–{high} W, {rest} min suave entre series",
  "{reps} × {minutes} min hard but steady, {rest} min easy between":
    "{reps} × {minutes} min duro pero constante, {rest} min suave entre series",
  "{minutes} min easy at {low}–{high} W": "{minutes} min suave a {low}–{high} W",
  "Your FTP": "Tu FTP",
  "My FTP": "Mi FTP",
  "20-minute average": "Media de 20 minutos",
  "MuW takes {percent}% of it as your FTP.": "MuW toma el {percent} % como tu FTP.",
  "Without it, the bike session goes by feel.":
    "Sin él, la sesión en bici va por sensaciones.",
  "Enter an FTP between {min} and {max} W.": "Escribe un FTP entre {min} y {max} W.",
  // end of TASK-603-C2
  // TASK-622 A: the sunset in «Ready to fly» (texts approved 2026-12-18)
  "Sunset {time}": "Puesta de sol {time}",
  "Civil dusk {time}": "Fin del crepúsculo {time}",
  // end of TASK-622 A
  // TASK-659 B: the flight note (texts approved 2026-12-23)
  "Flight note": "Nota del vuelo",
  "Add a note": "Añadir una nota",
  "Conditions, exercises, anything to remember":
    "Condiciones, ejercicios, lo que quieras recordar",
  "Only you see this note. Kept on this phone only.":
    "Solo tú ves esta nota. Guardada solo en este teléfono.",
  "Your flight notes are in the file.": "Las notas de tus vuelos están en el archivo.",
  // end of TASK-659 B
  // TASK-623 A: the plates per side of the barbell (texts approved 2026-12-18)
  "Per side: {plates}": "Por lado: {plates}",
  "Just the bar": "Solo la barra",
  "Bar and plates": "Barra y discos",
  Bar: "Barra",
  "Plates you have": "Tus discos",
  "Change bar and plates": "Cambiar barra y discos",
  // end of TASK-623 A
  // TASK-655 B: the pilot's goal for the year in the logbook (texts approved 2026-12-23)
  "My goal for {year}": "Mi objetivo para {year}",
  "Set my goal for {year}": "Fijar mi objetivo para {year}",
  "{done} h of {goal} h": "{done} h de {goal} h",
  "{done} of {count} flight": "{done} de {count} vuelo",
  "{done} of {count} flights": "{done} de {count} vuelos",
  // end of TASK-655 B
  // TASK-622 B: the «To sunset» widget of the flight screen (approved 2026-12-18)
  "To sunset": "Hasta la puesta",
  // end of TASK-622 B
  // TASK-673 A2: the page of «My cycle» (rows 1–34 and 50–58, approved 2026-12-23)
  "My cycle": "Mi ciclo",
  "Log your period and see it next to your training.":
    "Anota tu regla y mírala junto a tus entrenamientos.",
  "Before you start@@cycle": "Antes de empezar",
  "MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy.":
    "MuW calcula sus estimaciones a partir de las fechas que anotas. No mide nada, así que pueden fallar por varios días. No las uses para evitar ni para buscar un embarazo.",
  "Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone.":
    "Los datos de tu ciclo se quedan en este teléfono: MuW nunca los envía a sus servidores y no están en la copia de seguridad del teléfono. Si cambias de teléfono o eliminas la app, se pierden.",
  "Period started": "Inicio de la regla",
  "Period ended": "Fin de la regla",
  Flow: "Flujo",
  "Light@@flow": "Ligero",
  "Medium@@flow": "Medio",
  "Heavy@@flow": "Abundante",
  Symptoms: "Síntomas",
  Cramps: "Cólicos",
  Headache: "Dolor de cabeza",
  "Tired@@cycle": "Cansancio",
  Bloating: "Hinchazón",
  "Back pain": "Dolor de espalda",
  "Sore breasts": "Pechos sensibles",
  "Low mood": "Ánimo bajo",
  "Poor sleep": "Dormir mal",
  "Next period": "Próxima regla",
  "Estimated@@cycle": "Estimación",
  "Around {date}": "Hacia el {date}",
  "Between {from} and {to}": "Entre el {from} y el {to}",
  "Period@@phase": "Regla",
  "Follicular phase": "Fase folicular",
  Ovulation: "Ovulación",
  "Luteal phase": "Fase lútea",
  "Estimated ovulation": "Ovulación estimada",
  "Estimated fertile days": "Días fértiles estimados",
  "Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy.":
    "Estimaciones a partir de tus fechas. MuW no mide nada: no las uses para evitar ni para buscar un embarazo.",
  "Log the first day of your period to start.":
    "Anota el primer día de tu regla para empezar.",
  "MuW counts 28 days until you have logged two full cycles.":
    "MuW cuenta 28 días hasta que hayas anotado dos ciclos completos.",
  "Turn off «My cycle»": "Desactivar «Mi ciclo»",
  "It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it.":
    "Desaparece de «Hoy» y de tus entrenamientos. Tus datos se quedan en este teléfono hasta que los elimines.",
  "Delete all my cycle data": "Eliminar todos los datos de mi ciclo",
  "Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone.":
    "¿Eliminar todos los datos de tu ciclo? Los días, los síntomas y las notas se quitan de este teléfono. No se puede deshacer.",
  "General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor.":
    "Información general, no un consejo médico. Si tu regla es muy dolorosa, muy irregular o se interrumpe, habla con tu médico.",
  "Not enough data yet": "Aún no hay suficientes datos",
  "Estimated ovulation and fertile days appear once you have logged two full cycles.":
    "La ovulación y los días fértiles estimados aparecen cuando hayas anotado dos ciclos completos.",
  "Your recent cycles are too different in length for MuW to estimate a date.":
    "Tus últimos ciclos tienen duraciones demasiado distintas para que MuW estime una fecha.",
  "Log your latest period to see the estimates again.":
    "Anota tu última regla para volver a ver las estimaciones.",
  // the phone refuses a change or the deletion (approved 2026-12-25)
  "This could not be kept on the phone. Try again.":
    "No se ha podido guardar en el teléfono. Inténtalo de nuevo.",
  "Your cycle data could not be deleted from this phone. Try again.":
    "No se han podido eliminar de este teléfono los datos de tu ciclo. Inténtalo de nuevo.",
  // end of TASK-673 A2
  // TASK-612 B: «Who was there» on a group outing (texts approved 2026-12-16)
  "Who was there": "Quién estuvo",
  "{count} were there": "Estuvieron {count}",
  "1 was there": "Estuvo 1 persona",
  "Was this the outing?": "¿Era esta la salida?",
  "The members of {group} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace.":
    "Los miembros de {group} verán tu nombre, tu foto y el deporte, la distancia y la línea de esta actividad en la salida. Nunca tus tiempos ni tu ritmo.",
  "I was there": "Yo estuve",
  "Choose your activity": "Elige tu actividad",
  "None of your activities fits this outing's day and place.":
    "Ninguna de tus actividades encaja con el día y el lugar de la salida.",
  "This activity doesn't fit the outing's day and place.":
    "Esta actividad no encaja con el día y el lugar de la salida.",
  "This activity is already on another outing.":
    "Esta actividad ya está en otra salida.",
  "Nobody has added an activity yet.": "Nadie ha añadido aún una actividad.",
  "Remove my activity": "Quitar mi actividad",
  "Remove your activity from {title}? The members won't see it here any more.":
    "¿Quitar tu actividad de {title}? Los miembros ya no la verán aquí.",
  "Remove from the outing": "Quitar de la salida",
  "Remove {name}'s activity from {title}?":
    "¿Quitar la actividad de {name} de {title}?",
  // end of TASK-612 B
  // TASK-626 B: src/groupRuns/rides/RidesSection.tsx, SeatsStepper.tsx, ridesText.ts
  Rides: "Compartir coche",
  "I can drive": "Puedo llevar coche",
  "I need a ride": "Necesito que me lleven",
  Drivers: "Conductores",
  "Looking for a ride": "Buscan plaza",
  "1 seat": "1 plaza",
  "{count} seats": "{count} plazas",
  Full: "Completo",
  "Free seats": "Plazas libres",
  "Change seats": "Cambiar plazas",
  "1 driver": "1 conductor",
  "{count} drivers": "{count} conductores",
  "1 looking for a ride": "1 busca plaza",
  "{count} looking for a ride": "{count} buscan plaza",
  "No rides yet.": "Todavía nadie comparte coche.",
  "Agree on times and where to meet in the group chat.":
    "La hora y el punto de encuentro se acuerdan en el chat del grupo.",
  "Open group chat": "Abrir el chat del grupo",
  "Say «I'm going» first.": "Primero toca «Voy».",
  "Rides are only for the group's members.":
    "Compartir coche es solo para los miembros del grupo.",
  "Rides close when the outing starts.":
    "Compartir coche se cierra cuando empieza la salida.",
  // end of TASK-626 B
  // TASK-617: src/air/LogbookCard.tsx, LogbookSums.tsx, LogbookPage.tsx
  Logbook: "Libro de vuelo",
  "This year": "Este año",
  "In total": "En total",
  "{count} flight": "{count} vuelo",
  "{count} flights": "{count} vuelos",
  "No flights yet": "Aún no hay vuelos",
  "Partial: your first {count} activities only":
    "Parcial: solo tus primeras {count} actividades",
  "By year": "Por año",
  Wings: "Velas",
  "No wing": "Sin vela",
  "Hours of a wing count every flight it is linked to in your gear.":
    "Las horas de una vela cuentan cada vuelo al que está vinculada en tu equipo.",
  "Show all takeoffs": "Ver todos los despegues",
  // The CSV's headings: src/air/logbookExport.ts
  "Export CSV": "Exportar CSV",
  Date: "Fecha",
  "Takeoff time": "Hora de despegue",
  Wing: "Vela",
  // end of TASK-617
  // TASK-552 N: src/match/tennisText.ts, TennisLive.tsx
  Advantage: "Ventaja",
  "Tie-break": "Tie-break",
  // end of TASK-552 N
  // TASK-552 N2: src/match/play/FootballPlay.tsx (approved 2026-12-23)
  "My goal": "Mi gol",
  // end of TASK-552 N2
  // TASK-552 N3: src/match/play/BasketPlay.tsx (approved 2026-12-23)
  Mine: "Mío",
  "End quarter": "Fin del cuarto",
  // end of TASK-552 N3
  // TASK-633: src/gym/WorkoutBar.tsx, WorkoutScreen.tsx (approved 2026-12-21)
  "Minimize workout": "Minimizar entrenamiento",
  "Back to workout": "Volver al entrenamiento",
  // end of TASK-633
  // TASK-592 E1: the cheer from the Live map (texts approved 2026-12-08 and 2026-12-20)
  Cheer: "Animar",
  "Bravo!": "¡Bravo!",
  "Go!": "¡Vamos!",
  "Cheer sent": "Ánimo enviado",
  "You can cheer again in {minutes} min": "Podrás volver a animar en {minutes} min",
  // end of TASK-592 E1
  // TASK-610 B2: the outings of a group that repeat
  Repeats: "Se repite",
  "Every {weekday} · {time}": "Cada {weekday} · {time}",
  "Every other {weekday} · {time}": "Un {weekday} sí y otro no · {time}",
  "Only this date": "Solo esta fecha",
  "This and the next dates": "Esta y las siguientes",
  "Which dates?": "¿Qué fechas?",
  "Stop repeating": "Dejar de repetir",
  "Stop repeating {title}? The next dates are cancelled and whoever is going is told.":
    "¿Dejar de repetir {title}? Las próximas fechas se cancelan y se avisa a quien va.",
  "You can have 3 repeating outings at most.":
    "Puedes tener como máximo 3 salidas que se repiten.",
  "A group can have 5 repeating outings at most.":
    "Un grupo puede tener como máximo 5 salidas que se repiten.",
  // end of TASK-610 B2
  // TASK-628: src/air/preflight.ts, PreflightRow.tsx, PreflightSheet.tsx
  "Pre-flight check": "Revisión prevuelo",
  "Your own list. MuW does not check your gear.":
    "Tu propia lista. MuW no revisa tu equipo.",
  "Leg and chest straps closed": "Perneras y ventral cerradas",
  "Carabiners locked": "Mosquetones cerrados",
  "Reserve handle and pin in place": "Asa y pasador del reserva en su sitio",
  "Helmet strapped": "Casco abrochado",
  "Lines clear, risers untwisted": "Líneas libres, bandas sin cruzar",
  "Radio on": "Radio encendida",
  // Part B: src/air/PreflightSheet.tsx
  "Add an item": "Añadir un punto",
  "New item": "Nuevo punto",
  // end of TASK-628
  // TASK-616 B: src/groupRuns/weather/OutingWeather.tsx (texts approved 2026-12-17)
  "Weather at the meeting point": "Tiempo en el punto de encuentro",
  "Forecast for {time}": "Previsión para las {time}",
  "Rain {amount}": "Lluvia {amount}",
  "No rain": "Sin lluvia",
  "MET Norway · updated {time}": "MET Norway · actualizada a las {time}",
  "The forecast shows from 48 hours before.": "La previsión aparece 48 horas antes.",
  "Weather at the meeting point at {time}: {temperature}, wind {speed}, rain {amount}":
    "Tiempo en el punto de encuentro a las {time}: {temperature}, viento {speed}, lluvia {amount}",
  // end of TASK-616 B
  // TASK-645: the flights before MuW in the logbook (texts approved 2026-12-22)
  "Before MuW": "Antes de MuW",
  "Add flights before MuW": "Añadir vuelos antes de MuW",
  Flights: "Vuelos",
  Hours: "Horas",
  "incl. {count} flight · {hours} before MuW":
    "incl. {count} vuelo · {hours} antes de MuW",
  "incl. {count} flights · {hours} before MuW":
    "incl. {count} vuelos · {hours} antes de MuW",
  "Written by you. Kept on this phone only.":
    "Escrito por ti. Guardado solo en este teléfono.",
  // end of TASK-645
  // TASK-693 A2: src/fishing/, approved by the user on 2026-12-25: «Sì, approvo»
  Catch: "Captura",
  "Before your first catch": "Antes de tu primera captura",
  "MuW is your fishing diary. It does not replace your official catch record or the rules of the lake: check those yourself.":
    "MuW es tu diario de pesca. No sustituye el registro oficial de capturas ni las normas del lago: compruébalas tú.",
  "Your spots, catches and photos stay on this phone. If you delete the app or change phone without a backup, you lose them.":
    "Tus sitios, capturas y fotos se quedan en este teléfono. Si eliminas la app o cambias de teléfono sin una copia, los pierdes.",
  "Catch saved": "Captura guardada",
  "No position yet: the catch is saved without a spot.":
    "Aún no hay posición: la captura se ha guardado sin el sitio.",
  "You already have 1000 catches: delete one to add this.":
    "Ya tienes 1000 capturas: elimina una para añadir esta.",
  // end of TASK-693 A2
  // TASK-665: the records a flight just beat, src/air/FlightRecordLines.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "Your highest flight": "Tu vuelo más alto",
  "Your longest flight": "Tu vuelo más largo",
  "Your farthest flight": "Tu vuelo más lejano",
  "Your fastest flight": "Tu vuelo más rápido",
  // end of TASK-665
  // TASK-630: «My setup», a note per gym exercise (texts approved 2026-12-21)
  "My setup": "Mis ajustes",
  "Change my setup": "Cambiar mis ajustes",
  "e.g. Seat 4 · narrow grip": "p. ej. Asiento 4 · agarre estrecho",
  // end of TASK-630
  // TASK-634 B: «Prevention», src/prevention/texts.ts (texts approved 2026-12-21)
  Prevention: "Prevención",
  "Short routines to help you stay injury-free":
    "Rutinas cortas para ayudarte a evitar lesiones",
  Shoulder: "Hombro",
  Knee: "Rodilla",
  Ankle: "Tobillo",
  Hip: "Cadera",
  "How to avoid injuries": "Cómo evitar lesiones",
  "Warm up first: 5–10 easy minutes before you load.":
    "Calienta primero: 5–10 minutos suaves antes de cargar.",
  "Build up slowly: add no more than about 10% load or distance a week.":
    "Aumenta poco a poco: no más de un 10 % de carga o distancia por semana.",
  "Technique before weight: if your form slips, take weight off.":
    "La técnica antes que el peso: si el gesto se estropea, quita carga.",
  "Rest: leave at least a day between two hard sessions on the same area, and sleep well.":
    "Descansa: al menos un día entre dos sesiones duras de la misma zona, y duerme bien.",
  "Listen to pain: tiredness is fine; sharp pain, or pain that stays, is not. Stop.":
    "Escucha el dolor: el cansancio está bien; un dolor agudo, o que no se va, no. Para.",
  "A little every week: two short routines beat one long one now and then.":
    "Un poco cada semana: dos rutinas cortas valen más que una larga de vez en cuando.",
  "If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice.":
    "Si sientes dolor, consulta a un médico o a un fisioterapeuta. MuW no da consejos médicos.",
  "about {min} min": "unos {min} min",
  "Not done yet": "Aún sin hacer",
  "Done today": "Hecha hoy",
  "Done yesterday": "Hecha ayer",
  "Done {count} day ago": "Hecha hace {count} día",
  "Done {count} days ago": "Hecha hace {count} días",
  // the eighteen exercises, src/prevention/exercisesPrevention.ts (texts
  // approved 2026-12-21 and 2026-12-22)
  "Shoulder internal rotation": "Rotación interna de hombro",
  "Shoulder external rotation": "Rotación externa de hombro",
  "Band pull-apart": "Aperturas con banda",
  "Wall slide": "Deslizamientos en la pared",
  "Prone Y-T-W": "Y-T-W boca abajo",
  "Wall sit": "Sentadilla isométrica en pared",
  "Single-leg step-down": "Descenso de escalón a una pierna",
  "Terminal knee extension": "Extensión terminal de rodilla",
  Clamshell: "Almeja",
  "Single-leg balance": "Equilibrio a una pierna",
  "Bird dog": "Bird dog",
  "Dead bug": "Dead bug",
  "Band ankle dorsiflexion": "Flexión dorsal del tobillo con banda",
  "Heel and toe walk": "Caminar de talones y de puntas",
  "Lateral band walk": "Pasos laterales con banda",
  "Fire hydrant": "Hidrante",
  "Single-leg glute bridge": "Puente de glúteos a una pierna",
  "Elbow at your side, bent 90°. Pull the band in across your belly, then return slowly.":
    "Codo pegado al costado, a 90°. Tira de la banda hacia el abdomen y vuelve despacio.",
  "Elbow at your side, bent 90°. Turn your hand outward against the band, then return slowly.":
    "Codo pegado al costado, a 90°. Gira la mano hacia fuera contra la banda y vuelve despacio.",
  "Hold a band at chest height, arms straight. Pull it apart, squeezing your shoulder blades.":
    "Sujeta una banda a la altura del pecho, brazos rectos. Ábrela juntando los omóplatos.",
  "Back and arms against a wall, elbows bent. Slide your arms up and down, staying in contact.":
    "Espalda y brazos contra la pared, codos doblados. Desliza los brazos arriba y abajo sin despegarlos.",
  "Lie face down. Lift your arms into a Y, then a T, then a W, thumbs up.":
    "Túmbate boca abajo. Levanta los brazos en Y, luego en T, luego en W, pulgares arriba.",
  "Stand on a step on one leg. Lower the other heel to the floor slowly, knee over your toes.":
    "De pie en un escalón, sobre una pierna. Baja despacio el otro talón al suelo, rodilla sobre el pie.",
  "Band behind one knee, slightly bent. Straighten the knee against the band, then release.":
    "Banda detrás de una rodilla, algo doblada. Estira la rodilla contra la banda y suelta.",
  "Lie on your side, knees bent, feet together. Open the top knee without rolling back.":
    "De lado, rodillas dobladas, pies juntos. Abre la rodilla de arriba sin rodar hacia atrás.",
  "Stand on one leg, knee soft. Keep your hips level. Hold on if you need to.":
    "De pie sobre una pierna, rodilla suelta. Mantén la cadera nivelada. Apóyate si hace falta.",
  "On all fours, reach one arm and the opposite leg out. Keep your back still, then switch.":
    "A cuatro patas, estira un brazo y la pierna contraria. Espalda quieta, luego cambia.",
  "On your back, arms and knees up. Lower one arm and the opposite leg, lower back down.":
    "Boca arriba, brazos y rodillas arriba. Baja un brazo y la pierna contraria, lumbares en el suelo.",
  "On your side, elbow under your shoulder. Lift your hips into one straight line.":
    "De lado, codo bajo el hombro. Levanta la cadera hasta formar una línea recta.",
  "Back against a wall, slide down until your knees are bent. Hold, feet flat.":
    "Espalda contra la pared, baja hasta doblar las rodillas. Aguanta, pies planos.",
  "Sit with a band around your foot. Pull your toes toward you against it, then release.":
    "Sentado, con una banda en el pie. Lleva los dedos hacia ti contra la banda y suelta.",
  "Walk a few steps on your heels, then a few on your toes. Stay tall.":
    "Da unos pasos de talones y luego unos de puntas. Mantente erguido.",
  "Band around your legs, knees soft. Step sideways, feet apart, without leaning.":
    "Banda alrededor de las piernas, rodillas sueltas. Da pasos laterales, pies separados, sin inclinarte.",
  "On all fours, lift one bent knee out to the side. Keep your hips square.":
    "A cuatro patas, levanta una rodilla doblada hacia un lado. La cadera no se mueve.",
  "On your back, one knee bent, the other leg straight. Lift your hips, then lower slowly.":
    "Boca arriba, una rodilla doblada y la otra pierna estirada. Sube la cadera y baja despacio.",
  // end of TASK-634 B
  // TASK-634 D: the post of a «Prevention» routine done (block 3, approved 2026-12-21)
  "Routine done": "Rutina terminada",
  "People who see your posts will see the body area and the exercises.":
    "Quien ve tus publicaciones verá la zona del cuerpo y los ejercicios.",
  "Prevention · {zone} · {min} min": "Prevención · {zone} · {min} min",
  // end of TASK-634 D
  // TASK-614: recent foods and same as yesterday in the diary
  Recent: "Recientes",
  "Same as yesterday": "Como ayer",
  "Same as the day before": "Como el día anterior",
  "Add {food}, {grams} g, {kcal}": "Añadir {food}, {grams} g, {kcal}",
  "{meal}: same as yesterday": "{meal}: como ayer",
  "{meal}: same as the day before": "{meal}: como el día anterior",
  // end of TASK-614
  // src/nutrition/DiarySendSheet.tsx (TASK-648 A)
  "Send to my dietitian": "Enviar a mi dietista",
  "Last week": "Semana pasada",
  Meal: "Comida",
  "Food@@csv": "Alimento",
  Amount: "Cantidad",
  "A CSV file with your diary, water and weight, day by day. You choose who gets it: MuW never sees it.":
    "Un archivo CSV con tu diario, el agua y el peso, día a día. Tú eliges a quién enviarlo: MuW nunca lo ve.",
  "Nothing to send: your diary is empty for these days.":
    "Nada que enviar: tu diario está vacío en estos días.",
  // end of TASK-648 A
  // TASK-552 G5: the badges of golf (the user's yes of 2026-12-16)
  "First par": "Primer par",
  "First birdie": "Primer birdie",
  "Under 100": "Menos de 100",
  "Under 90": "Menos de 90",
  "Publish a round of golf with a hole at par or better.":
    "Publica una vuelta de golf con un hoyo al par o mejor.",
  "Publish a round of golf with a hole under par.":
    "Publica una vuelta de golf con un hoyo bajo par.",
  "Publish a full round of 18 holes in fewer than 100 strokes.":
    "Publica una vuelta completa de 18 hoyos en menos de 100 golpes.",
  "Publish a full round of 18 holes in fewer than 90 strokes.":
    "Publica una vuelta completa de 18 hoyos en menos de 90 golpes.",
  // end of TASK-552 G5
  // TASK-638 A: «Save as plan» at the end of a free workout (approved 2026-12-22)
  "Save as plan": "Guardar como plan",
  "Workout {date}": "Entrenamiento del {date}",
  // end of TASK-638 A
  // TASK-664: what a workout beat, and how it went against the last one of
  // the same plan (texts to be confirmed by the user, 2026-12-25)
  "New best": "Nuevo récord",
  "New bests": "Nuevos récords",
  "Most reps at {load}": "Más repeticiones con {load}",
  "vs last {plan}: {changes}": "{plan}, respecto a la última vez: {changes}",
  "{count} min faster": "{count} min menos",
  "{count} min slower": "{count} min más",
  // end of TASK-664
  // TASK-625 B: «My thermals» on the flight map, src/air/FlightMap.tsx,
  // useMyThermals.ts (texts approved 2026-12-21)
  "Show my thermals": "Mostrar mis térmicas",
  "Hide my thermals": "Ocultar mis térmicas",
  "up to {altitude}": "hasta {altitude}",
  "last {date}": "última {date}",
  // end of TASK-625 B
  // TASK-597 C1: «Safety contacts», src/safetyCheckin/ (texts approved
  // 2026-12-25)
  "Safety contacts": "Contactos de seguridad",
  "Add a contact": "Añadir un contacto",
  "From MuW": "De MuW",
  "Email address": "Dirección de correo",
  "Waiting for a yes": "A la espera de un sí",
  "No longer gets MuW emails": "Ya no recibe los correos de MuW",
  "No longer your contact": "Ya no es tu contacto",
  "Send the invite again": "Reenviar la invitación",
  "Invite sent": "Invitación enviada",
  "Remove this contact?": "¿Quitar este contacto?",
  "If {name} isn't back in time, MuW notifies you and shows you their last position.":
    "Si {name} no vuelve a tiempo, MuW te avisa y te muestra su última posición.",
  "You're a safety contact for": "Eres contacto de seguridad de",
  "Stop being a contact": "Dejar de ser contacto",
  "You won't be warned if {name} isn't back in time. {name} will see you're no longer a contact.":
    "No recibirás avisos si {name} no vuelve a tiempo. {name} verá que ya no eres su contacto.",
  // end of TASK-597 C1
  // TASK-597 C2: the safety check-in during an activity, src/safetyCheckin/
  // (texts approved 2026-12-25)
  "Safety check-in": "Control de seguridad",
  "If you're not back in time, or you don't move for 20 minutes, we'll warn your contacts.":
    "Si no vuelves a tiempo, o no te mueves durante 20 minutos, avisaremos a tus contactos.",
  "Back by": "Vuelta antes de las",
  "Up to 3 contacts": "Hasta 3 contactos",
  "MuW is not an emergency service. If you're in danger, call your local emergency number.":
    "MuW no es un servicio de emergencias. Si estás en peligro, llama al número de emergencias.",
  "Check-in on · back by {time}": "Control activo · vuelta antes de las {time}",
  "I'm OK": "Estoy bien",
  "I've arrived": "Ya he llegado",
  "+30 min": "+30 min",
  "Your contacts have been warned. Tap «I'm OK» to tell them you're fine.":
    "Hemos avisado a tus contactos. Toca «Estoy bien» para decirles que todo va bien.",
  "Turn on notifications: we ask «Are you OK?» before we warn your contacts.":
    "Activa las notificaciones: te preguntamos «¿Todo bien?» antes de avisar a tus contactos.",
  "Turn on notifications": "Activar las notificaciones",
  "You can choose a contact once they say yes.":
    "Puedes elegir un contacto cuando haya dicho que sí.",
  "Warning sent": "Aviso enviado",
  "Warning not sent yet: we keep trying":
    "Aviso aún no enviado: lo seguimos intentando",
  "A safety check-in is still open. If you're OK, we close it and share your new activity.":
    "Aún hay un control de seguridad abierto. Si estás bien, lo cerramos y compartimos tu nueva actividad.",
  "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.":
    "Tu enlace en directo ha terminado, así que también se cierra el control. No avisaremos a tus contactos.",
  "Tell your contacts you're OK?": "¿Decir a tus contactos que estás bien?",
  "Couldn't turn on the check-in. Try again.":
    "No se ha podido activar el control. Inténtalo de nuevo.",
  // end of TASK-597 C2
  // TASK-642 A: «Import several flights»
  "Import several flights": "Importar varios vuelos",
  "Up to 100 IGC files at once. They are added as Only me and stay out of the Feed.":
    "Hasta 100 archivos IGC a la vez. Se añaden como Solo yo y quedan fuera del Feed.",
  "Choose up to 100 files at once.": "Elige como máximo 100 archivos a la vez.",
  "Importing {done} of {total}…": "Importando {done} de {total}…",
  "Waiting for a connection…": "Esperando conexión…",
  "Import stopped": "Importación detenida",
  "{count} flight added": "{count} vuelo añadido",
  "{count} flights added": "{count} vuelos añadidos",
  "{count} already in My activities": "{count} ya en Mis actividades",
  "{count} file not read": "{count} archivo no leído",
  "{count} files not read": "{count} archivos no leídos",
  "Files not read": "Archivos no leídos",
  "This is not an IGC file.": "Este no es un archivo IGC.",
  // end of TASK-642 A
  // TASK-637: the shopping list of «My plan» (texts approved 2026-12-21)
  "Shopping list": "Lista de la compra",
  "Whole week": "Toda la semana",
  "From today": "Desde hoy",
  "Nothing to buy: your plan is empty.": "Nada que comprar: tu plan está vacío.",
  "Nothing to buy from today to Sunday.": "Nada que comprar de hoy al domingo.",
  "Added up from your plan as you wrote it. Ticks clear on Monday.":
    "Sumado de tu plan, tal como lo escribiste. Las marcas se borran el lunes.",
  // end of TASK-637
  // TASK-636 A: the guide's figure enlarged (texts approved 2026-12-22)
  "Slow motion": "Cámara lenta",
  Enlarge: "Ampliar",
  // end of TASK-636 A
  // TASK-636 B: the two new sections of the guide (titles approved 2026-12-21)
  Tips: "Consejos",
  "Make it easier": "Más fácil",
  // end of TASK-636 B
  // TASK-653: the exercises done lately, on top of «+ Exercise» (texts to be
  // confirmed by the user, 2026-12-25)
  "Recent@@exercises": "Recientes",
  // end of TASK-653
  // TASK-624 B: the body measurements on the weight page (approved 2026-12-18)
  Measurements: "Medidas",
  "Waist@@measure": "Cintura",
  "Hips@@measure": "Cadera",
  "Chest@@measure": "Pecho",
  "Arm@@measure": "Brazo",
  "Thigh@@measure": "Muslo",
  "Add measurements": "Añadir medidas",
  "No measurements yet": "Aún no hay medidas",
  "Write only the ones you want.": "Escribe solo las que quieras.",
  "Write a measurement between {min} and {max}.":
    "Escribe una medida entre {min} y {max}.",
  "Since your first measurement, {date}": "Desde tu primera medida, {date}",
  "One measurement so far: the line starts with the next.":
    "Por ahora una sola medida: la línea empieza con la siguiente.",
  "All measurements": "Todas las medidas",
  "Delete this measurement?": "¿Eliminar esta medida?",
  "{value}, {change} since the first": "{value}, {change} desde la primera",
  // end of TASK-624 B
  // TASK-674 A: the monthly reminder of the body measurements and its card
  // in the diary (texts approved 2026-12-23)
  "Remind me every month": "Recuérdamelo cada mes",
  "A notification on the 1st of each month.": "Una notificación el día 1 de cada mes.",
  "Your monthly check-in": "Tu cita del mes",
  "Open MuW when you have a minute.": "Abre MuW cuando tengas un minuto.",
  "Time for your measurements": "Es hora de tus medidas",
  "Last time: {date}": "La última vez: {date}",
  // end of TASK-674 A
  // TASK-694 A2: the new «Add food» page (texts approved 2026-12-25)
  "Added@@food": "Añadido",
  "My foods": "Mis alimentos",
  "1 food": "1 alimento",
  "{count} foods": "{count} alimentos",
  "Foods you add to your diary show up here.":
    "Aquí encuentras los alimentos de tu diario.",
  "No foods of yours yet. Add the first one.":
    "Todavía no tienes alimentos tuyos. Añade el primero.",
  "Remove {name}@@food": "Quitar {name}",
  // end of TASK-694 A2
  // TASK-674 B: weight and height in «Add measurements» (texts approved 2026-12-23)
  "Saved as today's weigh-in.": "Se guarda como pesada de hoy.",
  "Your height in Settings changes too.": "También cambia tu altura en Ajustes.",
  // end of TASK-674 B
  // TASK-674 C: the «Monthly table» and its summary (texts approved 2026-12-23)
  "Monthly table": "Tabla mensual",
  "The table starts with your first measurements.":
    "La tabla empieza con tus primeras medidas.",
  "{name}, {month}: {value}, {change} from the month before":
    "{name}, {month}: {value}, {change} respecto al mes anterior",
  "{count} months": "{count} meses",
  "From {from} to {to}": "De {from} a {to}",
  "Per month": "Por mes",
  "The summary starts with your second month.":
    "El resumen empieza con tu segundo mes.",
  // end of TASK-674 C
  // src/pilates/texts.ts (TASK-676 C1, approved 2026-12-23)
  Pilates: "Pilates",
  Mat: "Esterilla",
  Ring: "Aro",
  "Small ball": "Pelota pequeña",
  Band: "Banda elástica",
  Reformer: "Reformer",
  "You need": "Necesitas",
  "How many": "Cuántas",
  "{count} slow reps": "{count} repeticiones lentas",
  "Start when ready": "Empieza cuando quieras",
  "Skip this exercise": "Omitir este ejercicio",
  Previous: "Anterior",
  "Session done": "Sesión terminada",
  "Reps follow the figure. Pause if you need more time.":
    "Las repeticiones siguen a la figura. Pausa si necesitas más tiempo.",
  "First steps": "Primeros pasos",
  Core: "Core",
  "Strong core": "Core intenso",
  "Legs and glutes": "Piernas y glúteos",
  "Reformer basics": "Reformer: lo básico",
  "Full reformer": "Reformer completo",
  "On your back": "Boca arriba",
  "On your side": "De lado",
  "On your front": "Boca abajo",
  Sitting: "En posición sentada",
  Kneeling: "De rodillas",
  "In a plank": "En plancha",
  Hundred: "Cien",
  "Roll-up": "Enrollamiento",
  "Single leg circles": "Círculos con una pierna",
  "Rolling like a ball": "Rodar como una pelota",
  "Single leg stretch": "Estiramiento de una pierna",
  "Double leg stretch": "Estiramiento de dos piernas",
  "Spine stretch forward": "Estiramiento de espalda adelante",
  "Shoulder bridge": "Puente sobre hombros",
  "Side kick": "Patada lateral",
  Swimmer: "Nadador",
  Teaser: "Teaser",
  "Bridge with ring": "Puente con aro",
  "Hundred with ring": "Cien con aro",
  "Side-lying ring press": "Presión del aro de lado",
  "Supported curl": "Elevación con apoyo",
  "Bridge with ball": "Puente con pelota",
  "Leg lowers on the ball": "Bajada de piernas sobre la pelota",
  "Roll-down with band": "Descenso con banda",
  "Seated row": "Remo sentado",
  "Leg press with band": "Prensa de piernas con banda",
  Footwork: "Trabajo de pies",
  "Leg circles in straps": "Círculos con correas",
  "Knee stretch": "Empuje de rodillas",
  "Long stretch": "Plancha en el carro",
  "Running in place": "Correr en el sitio",
  "Pump your arms, five small beats": "Mueve los brazos, cinco golpes cortos",
  "Five more beats, belly in": "Otros cinco golpes, abdomen adentro",
  "Reach long through your arms": "Alarga bien los brazos",
  "Roll slowly, one vertebra at a time": "Rueda despacio, vértebra a vértebra",
  "Start the circle across your body": "Empieza el círculo hacia la otra pierna",
  "Close the circle, hips still": "Cierra el círculo, cadera quieta",
  "Roll back to your shoulders": "Rueda atrás hasta los hombros",
  "Roll up and balance": "Sube y mantén el equilibrio",
  "Switch legs": "Cambia de pierna",
  "Switch again, shoulders lifted": "Cambia otra vez, hombros elevados",
  "Reach arms and legs away": "Estira brazos y piernas",
  "Circle your arms, hug your knees":
    "Haz un círculo con los brazos, abraza las rodillas",
  "Sit tall": "Siéntate con la espalda larga",
  "Round forward, one vertebra at a time":
    "Curva la espalda adelante, vértebra a vértebra",
  "Stay where you are": "Quédate donde estás",
  "Lift, then lower, one vertebra at a time": "Sube y luego baja, vértebra a vértebra",
  "Swing the leg forward": "Lleva la pierna adelante",
  "Swing it back, trunk still": "Llévala atrás, tronco quieto",
  "Small kicks, arms and legs": "Golpes cortos, brazos y piernas",
  "Keep kicking, eyes on the mat": "Sigue, mirada en la esterilla",
  "Roll up into a V, then down slowly": "Sube hasta formar una V y baja despacio",
  "Breathe wide into your ribs": "Abre las costillas al respirar",
  "Press the mat away, hips high": "Empuja la esterilla, cadera alta",
  "Hips high, let the ring open": "Cadera alta, deja que el aro se abra",
  "Squeeze the ring with your knees": "Aprieta el aro con las rodillas",
  "Five more beats, squeeze the ring": "Otros cinco golpes, aprieta el aro",
  "Release the ring slowly": "Suelta el aro despacio",
  "Press down with the top leg": "Empuja hacia abajo con la pierna de arriba",
  "Lean back over the ball": "Inclínate atrás sobre la pelota",
  "Curl up, ribs down": "Sube, costillas abajo",
  "Hips high, let the ball open": "Cadera alta, afloja la pelota",
  "Squeeze the ball with your knees": "Aprieta la pelota con las rodillas",
  "Lower your legs, back still": "Baja las piernas, espalda quieta",
  "Bring your legs back up": "Vuelve a subir las piernas",
  "Sit tall, keep the band firm": "Espalda larga, banda tensa",
  "Roll down, then up, with the band's help":
    "Baja y luego sube con la ayuda de la banda",
  "Let your arms go forward": "Deja ir los brazos adelante",
  "Pull your elbows back": "Lleva los codos atrás",
  "Bend your knees": "Dobla las rodillas",
  "Press your feet away": "Empuja los pies lejos",
  "Come back with control": "Vuelve con control",
  "Push the carriage away": "Empuja el carro",
  "Open your legs, start the circle": "Abre las piernas, empieza el círculo",
  "Push the carriage back with your legs": "Empuja el carro atrás con las piernas",
  "Pull it in, belly working": "Tráelo con el abdomen",
  "Push your knees back": "Empuja las rodillas atrás",
  "Pull your knees in, back still": "Trae las rodillas, espalda quieta",
  "Let the carriage slide back": "Deja que el carro se deslice atrás",
  "Come forward, body in one line": "Vuelve adelante, cuerpo en línea",
  "Press one heel down": "Baja un talón",
  "Switch heels, hips still": "Cambia de talón, cadera quieta",
  // end of TASK-676 C1
  // src/pilates/PilatesSessions.tsx (TASK-676 D2, approved 2026-12-25)
  Sessions: "Sesiones",
  // end of TASK-676 D2
  // TASK-652 A: the weight «Trend» (approved 2026-12-22)
  "Trend {weight}": "Tendencia {weight}",
  "The trend smooths out day-to-day changes in water and food.":
    "La tendencia suaviza los cambios de un día a otro por el agua y la comida.",
  // end of TASK-652 A
  // TASK-592 E2: the cheers for who is active (push texts approved 2026-12-08, the rest 2026-12-20)
  "{name} cheers you on: {cheer}": "{name} te anima: {cheer}",
  "{name} and 1 other cheer you on": "{name} y 1 persona más te animan",
  "{name} and {n} others cheer you on": "{name} y {n} más te animan",
  "Mute cheers": "Silenciar ánimos",
  "Unmute cheers": "Reactivar ánimos",
  "1 person cheered you on": "1 persona te ha animado",
  "{count} people cheered you on": "{count} personas te han animado",
  "Say thanks": "Dar las gracias",
  "Thanks sent": "Agradecimiento enviado",
  "No alerts while you are active. At the end you see how many cheered you on.":
    "Sin avisos mientras haces deporte. Al final ves cuántas personas te han animado.",
  // end of TASK-592 E2
  // TASK-592 E3: the «started» bell on a followed profile (approved 2026-12-20)
  "Notify me when they go live": "Avisarme cuando empiece en directo",
  // end of TASK-592 E3
  // TASK-647
  "On training days": "Los días de entrenamiento",
  "Optional. Your own number for days with a workout or another activity; walks don't count. MuW never suggests one.":
    "Opcional. Tu propio número para los días con un entrenamiento u otra actividad; las caminatas no cuentan. MuW nunca propone uno.",
  "Training day": "Día de entrenamiento",
  "Mark as training day": "Marcar como día de entrenamiento",
  "Mark as rest day": "Marcar como día de descanso",
  // end of TASK-647
  // TASK-640: «For reps» in the history of an exercise, src/gym/RepTableCard.tsx
  // (texts to be confirmed by the user, 2026-12-25)
  "For reps": "Por repeticiones",
  "Estimated from your sets. Not a test.": "Estimado con tus series. No es una prueba.",
  // end of TASK-640
  // TASK-669 A1: the formats of the gym share card (texts approved 2026-12-22)
  "Post@@format": "Publicación",
  Story: "Historia",
  // end of TASK-669 A1
  // TASK-699 A2: the ready looks of «Share» (texts approved 2026-12-25)
  "Night map": "Mapa de noche",
  Print: "Lámina",
  // end of TASK-699 A2
  // TASK-629: «Quick add», calories without a food in the diary (texts approved 2026-12-21)
  "Quick add": "Adición rápida",
  "Just the calories, no food or grams": "Solo las calorías, sin alimento ni gramos",
  "Name (optional)": "Nombre (opcional)",
  "Calories (kcal)": "Calorías (kcal)",
  "Protein (g)": "Proteínas (g)",
  "Carbs (g)": "Carbohidratos (g)",
  "Fat (g)": "Grasas (g)",
  "Optional. They count in protein, carbs and fat only if you write all three.":
    "Opcionales. Cuentan en proteínas, carbohidratos y grasas solo si escribes los tres.",
  "Add {name}, {kcal}": "Añadir {name}, {kcal}",
  // end of TASK-629
  // TASK-639 B: «My takeoffs», the row over the map of takeoffs,
  // src/takeoffs/MyTakeoffsRow.tsx (text approved 2026-12-22)
  "My takeoffs": "Mis despegues",
  // end of TASK-639 B
  // TASK-639 A: «My takeoffs», the star on a takeoff's card,
  // src/takeoffs/MyTakeoffStar.tsx, TakeoffSheet.tsx (texts approved 2026-12-22)
  "Add to my takeoffs": "Añadir a mis despegues",
  "Remove from my takeoffs": "Quitar de mis despegues",
  "You can keep up to 10 takeoffs.": "Puedes guardar hasta 10 despegues.",
  "This takeoff is no longer on OpenStreetMap.":
    "Este despegue ya no está en OpenStreetMap.",
  // end of TASK-639 A
  // src/match/lineup/ (TASK-579 part A1), approved by the user on 2026-12-23: «Sì, approvo»
  Lineup: "Alineación",
  Formation: "Sistema",
  Squad: "Plantilla",
  "On the pitch": "En el campo",
  Bench: "Banquillo",
  Nickname: "Apodo",
  "No. {number}": "N.º {number}",
  "Bring on": "Entra",
  "Reset positions": "Recolocar",
  "Drag a player, or tap one and then tap a spot.":
    "Arrastra a un jugador, o tócalo y luego toca un punto.",
  "First tap who goes off.": "Toca primero a quien sale.",
  "Your lineup stays on this phone.": "Tu alineación se queda en este teléfono.",
  "Swap with {name}": "Intercambiar con {name}",
  "{a} and {b} swapped": "{a} y {b} intercambiados",
  "{a} on, {b} off": "Entra {a}, sale {b}",
  // end of TASK-579 A1
  // src/routesOnly (TASK-726)
  "The Feed shows runs and drawings only. Other activities stay in My activities.":
    "El Feed solo muestra carreras y dibujos. Las demás actividades se quedan en Mis actividades.",
  "This file is not GPX, TCX or FIT.": "Este archivo no es GPX, TCX ni FIT.",
  "GPX, TCX or FIT from Strava, Garmin, Komoot…":
    "GPX, TCX o FIT de Strava, Garmin, Komoot…",
  "Other posts": "Otras publicaciones",
  "Only the phone that published this post can delete it.":
    "Solo el teléfono que hizo esta publicación puede eliminarla.",
  "No walk, run, ride or paddle from other apps in Apple Health.":
    "No hay caminatas, carreras ni salidas en bici o en canoa de otras apps en Apple Salud.",
  "MuW can save your activities there and, when you ask it to, read your workouts and heart rate.":
    "MuW puede guardar ahí tus actividades y, cuando se lo pides, leer tus entrenamientos y tu frecuencia cardíaca.",
  "Add your shoes, your bike and everything you use. Each activity you take them on adds to their kilometres and hours.":
    "Añade tus zapatillas, tu bici y todo lo que usas. Cada actividad en la que los llevas suma a sus kilómetros y sus horas.",
  "Draw a heart or a word as a real route near you.":
    "Dibuja un corazón o una palabra en tus calles.",
  "Posts the Feed no longer shows here. People with an older MuW can still see them: open one to delete it or make it private.":
    "Publicaciones que el Feed ya no muestra aquí. Quien tiene una versión antigua de MuW todavía las ve: abre una para eliminarla o hacerla privada.",
};
