/**
 * What the account-deletion page says, in the app's five languages
 * (TASK-294 C, ADR-0253). Google Play asks every app with accounts for a
 * public page that names the app, shows the steps to request the deletion
 * of an account, and says which data is deleted or kept, and for how long.
 * Every sentence matches the privacy policy (`apps/mobile/src/about/content`):
 * change it here when the app changes, then run
 * `node site/tools/make_account_deletion.mjs`.
 */

/** Where to write: the address of the privacy policy, the user's choice. */
export const CONTACT = "muw2610@gmail.com";

/** Within how many days a request by email is carried out. */
export const DAYS = 30;

export const DELETION = {
  en: {
    title: "Delete your MuW account",
    updated: "Last updated: 8 December 2026",
    intro:
      "MuW: All Sports Tracker is the app by Luca Pallaoro to record your sports and draw routes shaped like a heart, a word or a picture. You can delete your account and everything that is yours at any time, from the app or by email.",
    inAppHeading: "From the app",
    inAppSteps: [
      "Open MuW and tap «Profile», your picture in the bar at the bottom.",
      "Tap the gear at the top right to open «Settings».",
      "At the bottom, tap «Delete account» and confirm.",
    ],
    inAppNote: "The account and its data are deleted at once. This cannot be undone.",
    emailHeading: "Without the app",
    emailText:
      "If you no longer have the app or cannot log in, write to us from the email address of your account, with your username:",
    emailNote: `We delete the account within ${DAYS} days and reply when it is done.`,
    deletedHeading: "What is deleted",
    deleted: [
      "your profile: username, bio, picture, email address and phone number;",
      "your activities, the drawings and posts you published, your published recipes, your gym plans and stretching routines, and your gear;",
      "your favorites, comments, reactions, who you follow and who follows you;",
      "your private messages, with their photos and videos, and your messages in group chats;",
      "your groups, memberships, requests and invites (a group you run passes to another member first), your group runs and your answers;",
      "your yoga classes and bookings;",
      "the messages you sent with «Send feedback»;",
      "your live shares, the sleep you shared, and your weigh-ins, goal weight and milestones;",
      "your game data and any notification waiting to be sent;",
      "the push token of your phone and the sessions of your phones.",
    ],
    backupNote:
      "A backup of the database is made every night and kept for 13 days: a deleted account is out of every backup within 14 days.",
    keptHeading: "What stays",
    kept: [
      "the routes our engine drew, which say nothing about who asked for them;",
      "the search events, kept without anything that says who you are;",
      "in a team's challenges, the pieces you ran, without your name;",
      "on your phone only, never on our server: your «Nutrition» diary and the photos of your meals, until you remove them or uninstall the app;",
      "copies of your plans, routines and recipes that other members saved stay with them.",
    ],
    partialHeading: "Deleting only some of your data",
    partialText:
      "Without deleting the account you can, in the app, delete a run from «My activities», take a route out of «Favorites», delete your own comments, and change or remove your picture, bio and phone number in «Profile» and «Settings».",
    privacy: "Privacy policy",
    privacyLine: "What we keep, why and for how long:",
  },
  it: {
    title: "Eliminare il tuo account MuW",
    updated: "Ultimo aggiornamento: 8 dicembre 2026",
    intro:
      "MuW: All Sports Tracker è l'app di Luca Pallaoro per registrare i tuoi sport e disegnare percorsi a forma di cuore, di parola o di immagine. Puoi eliminare il tuo account e tutto ciò che è tuo in qualsiasi momento, dall'app o via email.",
    inAppHeading: "Dall'app",
    inAppSteps: [
      "Apri MuW e tocca «Profilo», la tua foto nella barra in basso.",
      "Tocca l'ingranaggio in alto a destra per aprire «Impostazioni».",
      "In fondo, tocca «Elimina account» e conferma.",
    ],
    inAppNote: "L'account e i suoi dati si cancellano subito. Non si può annullare.",
    emailHeading: "Senza l'app",
    emailText:
      "Se non hai più l'app o non riesci a entrare, scrivici dall'indirizzo email del tuo account, con il tuo nome utente:",
    emailNote: `Eliminiamo l'account entro ${DAYS} giorni e ti rispondiamo quando è fatto.`,
    deletedHeading: "Che cosa viene eliminato",
    deleted: [
      "il tuo profilo: nome utente, bio, foto, indirizzo email e numero di telefono;",
      "le tue attività, i disegni e i post che hai pubblicato, le tue ricette pubblicate, i tuoi piani di palestra e le routine di stretching, e la tua attrezzatura;",
      "i preferiti, i commenti, le reazioni, chi segui e chi ti segue;",
      "i tuoi messaggi privati, con le loro foto e i video, e i tuoi messaggi nelle chat dei gruppi;",
      "i tuoi gruppi, le iscrizioni, le richieste e gli inviti (un gruppo che amministri passa prima a un altro membro), le tue corse di gruppo e le tue risposte;",
      "le tue lezioni di yoga e le prenotazioni;",
      "i messaggi che hai mandato con «Mandaci un feedback»;",
      "le tue condivisioni dal vivo, il sonno che hai condiviso, e le tue pesate, il peso obiettivo e i traguardi;",
      "i dati del gioco e le notifiche in attesa di invio;",
      "il token delle notifiche push e le sessioni dei tuoi telefoni.",
    ],
    backupNote:
      "Una copia di sicurezza del database viene fatta ogni notte e tenuta 13 giorni: un account eliminato esce da ogni copia entro 14 giorni.",
    keptHeading: "Che cosa resta",
    kept: [
      "i percorsi disegnati dal nostro motore, che non dicono nulla su chi li ha chiesti;",
      "gli eventi delle ricerche, tenuti senza nulla che dica chi sei;",
      "nelle sfide di una squadra, i pezzi che hai corso, senza il tuo nome;",
      "solo sul tuo telefono, mai sul nostro server: il tuo diario di «Alimentazione» e le foto dei pasti, finché non li togli o disinstalli l'app;",
      "le copie dei tuoi piani, routine e ricette che altri membri hanno salvato restano a loro.",
    ],
    partialHeading: "Eliminare solo una parte dei dati",
    partialText:
      "Senza eliminare l'account puoi, nell'app, cancellare una corsa da «Le mie attività», togliere un percorso dai «Preferiti», cancellare i tuoi commenti, e cambiare o togliere foto, bio e numero di telefono in «Profilo» e «Impostazioni».",
    privacy: "Informativa sulla privacy",
    privacyLine: "Che cosa teniamo, perché e per quanto tempo:",
  },
  de: {
    title: "Dein MuW-Konto löschen",
    updated: "Zuletzt aktualisiert: 8. Dezember 2026",
    intro:
      "MuW: All Sports Tracker ist die App von Luca Pallaoro, mit der du deine Sportarten aufzeichnest und Routen in Form eines Herzens, eines Wortes oder eines Bildes zeichnest. Du kannst dein Konto und alles, was dir gehört, jederzeit löschen, in der App oder per E-Mail.",
    inAppHeading: "In der App",
    inAppSteps: [
      "Öffne MuW und tippe auf «Profil», dein Bild in der Leiste unten.",
      "Tippe oben rechts auf das Zahnrad, um «Einstellungen» zu öffnen.",
      "Tippe ganz unten auf «Konto löschen» und bestätige.",
    ],
    inAppNote: "Das Konto und seine Daten werden sofort gelöscht. Das lässt sich nicht rückgängig machen.",
    emailHeading: "Ohne die App",
    emailText:
      "Wenn du die App nicht mehr hast oder dich nicht anmelden kannst, schreib uns von der E-Mail-Adresse deines Kontos, mit deinem Benutzernamen:",
    emailNote: `Wir löschen das Konto innerhalb von ${DAYS} Tagen und antworten, sobald es erledigt ist.`,
    deletedHeading: "Was gelöscht wird",
    deleted: [
      "dein Profil: Benutzername, Bio, Bild, E-Mail-Adresse und Telefonnummer;",
      "deine Aktivitäten, die Zeichnungen und Beiträge, die du veröffentlicht hast, deine veröffentlichten Rezepte, deine Trainingspläne und Dehnroutinen sowie deine Ausrüstung;",
      "deine Favoriten, Kommentare, Reaktionen, wem du folgst und wer dir folgt;",
      "deine privaten Nachrichten mit ihren Fotos und Videos und deine Nachrichten in Gruppenchats;",
      "deine Gruppen, Mitgliedschaften, Anfragen und Einladungen (eine Gruppe, die du leitest, geht vorher an ein anderes Mitglied), deine Gruppenläufe und deine Antworten;",
      "deine Yogakurse und Buchungen;",
      "die Nachrichten, die du mit «Feedback senden» geschickt hast;",
      "deine Live-Freigaben, den Schlaf, den du geteilt hast, und deine Wiegungen, dein Zielgewicht und deine Meilensteine;",
      "deine Spieldaten und jede Benachrichtigung, die noch gesendet werden sollte;",
      "das Push-Token deines Telefons und die Sitzungen deiner Telefone.",
    ],
    backupNote:
      "Jede Nacht wird ein Backup der Datenbank angelegt und 13 Tage aufbewahrt: ein gelöschtes Konto ist innerhalb von 14 Tagen aus jedem Backup verschwunden.",
    keptHeading: "Was bleibt",
    kept: [
      "die Routen, die unsere Engine gezeichnet hat; sie sagen nichts darüber, wer sie angefragt hat;",
      "die Suchereignisse, ohne irgendetwas, das sagt, wer du bist;",
      "in den Herausforderungen eines Teams die Stücke, die du gelaufen bist, ohne deinen Namen;",
      "nur auf deinem Telefon, nie auf unserem Server: dein Tagebuch in «Ernährung» und die Fotos deiner Mahlzeiten, bis du sie entfernst oder die App deinstallierst;",
      "Kopien deiner Pläne, Routinen und Rezepte, die andere Mitglieder gespeichert haben, bleiben bei ihnen.",
    ],
    partialHeading: "Nur einen Teil der Daten löschen",
    partialText:
      "Ohne das Konto zu löschen, kannst du in der App einen Lauf aus «Meine Aktivitäten» löschen, eine Route aus den «Favoriten» entfernen, deine eigenen Kommentare löschen und Bild, Bio und Telefonnummer in «Profil» und «Einstellungen» ändern oder entfernen.",
    privacy: "Datenschutzerklärung",
    privacyLine: "Was wir aufbewahren, warum und wie lange:",
  },
  fr: {
    title: "Supprimer ton compte MuW",
    updated: "Dernière mise à jour : 8 décembre 2026",
    intro:
      "MuW: All Sports Tracker est l'app de Luca Pallaoro pour enregistrer tes sports et dessiner des parcours en forme de cœur, de mot ou d'image. Tu peux supprimer ton compte et tout ce qui est à toi à tout moment, depuis l'app ou par e-mail.",
    inAppHeading: "Depuis l'app",
    inAppSteps: [
      "Ouvre MuW et touche «Profil», ta photo dans la barre en bas.",
      "Touche la roue dentée en haut à droite pour ouvrir «Réglages».",
      "Tout en bas, touche «Supprimer le compte» et confirme.",
    ],
    inAppNote: "Le compte et ses données sont supprimés tout de suite. C'est irréversible.",
    emailHeading: "Sans l'app",
    emailText:
      "Si tu n'as plus l'app ou si tu ne peux pas te connecter, écris-nous depuis l'adresse e-mail de ton compte, avec ton nom d'utilisateur :",
    emailNote: `Nous supprimons le compte sous ${DAYS} jours et te répondons quand c'est fait.`,
    deletedHeading: "Ce qui est supprimé",
    deleted: [
      "ton profil : nom d'utilisateur, bio, photo, adresse e-mail et numéro de téléphone ;",
      "tes activités, les dessins et publications que tu as publiés, tes recettes publiées, tes programmes de salle et tes routines d'étirements, et ton équipement ;",
      "tes favoris, commentaires, réactions, qui tu suis et qui te suit ;",
      "tes messages privés, avec leurs photos et vidéos, et tes messages dans les discussions de groupe ;",
      "tes groupes, adhésions, demandes et invitations (un groupe que tu gères passe d'abord à un autre membre), tes courses en groupe et tes réponses ;",
      "tes cours de yoga et tes réservations ;",
      "les messages que tu as envoyés avec «Envoie-nous ton avis» ;",
      "tes partages en direct, le sommeil que tu as partagé, et tes pesées, ton poids cible et tes étapes ;",
      "tes données de jeu et toute notification en attente d'envoi ;",
      "le jeton des notifications push de ton téléphone et les sessions de tes téléphones.",
    ],
    backupNote:
      "Une sauvegarde de la base de données est faite chaque nuit et gardée 13 jours : un compte supprimé disparaît de toutes les sauvegardes sous 14 jours.",
    keptHeading: "Ce qui reste",
    kept: [
      "les parcours dessinés par notre moteur, qui ne disent rien sur qui les a demandés ;",
      "les événements de recherche, gardés sans rien qui dise qui tu es ;",
      "dans les défis d'une équipe, les morceaux que tu as courus, sans ton nom ;",
      "uniquement sur ton téléphone, jamais sur notre serveur : ton journal «Nutrition» et les photos de tes repas, jusqu'à ce que tu les retires ou désinstalles l'app ;",
      "les copies de tes programmes, routines et recettes que d'autres membres ont enregistrées restent chez eux.",
    ],
    partialHeading: "Supprimer seulement une partie de tes données",
    partialText:
      "Sans supprimer le compte, tu peux, dans l'app, supprimer une course dans «Mes activités», retirer un parcours des «Favoris», supprimer tes propres commentaires, et changer ou retirer ta photo, ta bio et ton numéro de téléphone dans «Profil» et «Réglages».",
    privacy: "Politique de confidentialité",
    privacyLine: "Ce que nous gardons, pourquoi et combien de temps :",
  },
  es: {
    title: "Eliminar tu cuenta de MuW",
    updated: "Última actualización: 8 de diciembre de 2026",
    intro:
      "MuW: All Sports Tracker es la app de Luca Pallaoro para registrar tus deportes y dibujar rutas con forma de corazón, de palabra o de imagen. Puedes eliminar tu cuenta y todo lo que es tuyo en cualquier momento, desde la app o por correo.",
    inAppHeading: "Desde la app",
    inAppSteps: [
      "Abre MuW y toca «Perfil», tu foto en la barra de abajo.",
      "Toca el engranaje arriba a la derecha para abrir «Ajustes».",
      "Abajo del todo, toca «Eliminar cuenta» y confirma.",
    ],
    inAppNote: "La cuenta y sus datos se borran al instante. No se puede deshacer.",
    emailHeading: "Sin la app",
    emailText:
      "Si ya no tienes la app o no puedes entrar, escríbenos desde la dirección de correo de tu cuenta, con tu nombre de usuario:",
    emailNote: `Eliminamos la cuenta en un plazo de ${DAYS} días y te respondemos cuando esté hecho.`,
    deletedHeading: "Qué se elimina",
    deleted: [
      "tu perfil: nombre de usuario, bio, foto, dirección de correo y número de teléfono;",
      "tus actividades, los dibujos y publicaciones que has publicado, tus recetas publicadas, tus planes de gimnasio y rutinas de estiramientos, y tu equipo;",
      "tus favoritos, comentarios, reacciones, a quién sigues y quién te sigue;",
      "tus mensajes privados, con sus fotos y vídeos, y tus mensajes en los chats de grupo;",
      "tus grupos, membresías, solicitudes e invitaciones (un grupo que administras pasa antes a otro miembro), tus carreras en grupo y tus respuestas;",
      "tus clases de yoga y tus reservas;",
      "los mensajes que enviaste con «Envíanos tus comentarios»;",
      "lo que compartiste en directo, el sueño que compartiste, y tus pesajes, tu peso objetivo y tus hitos;",
      "tus datos del juego y cualquier notificación pendiente de envío;",
      "el token de notificaciones push de tu teléfono y las sesiones de tus teléfonos.",
    ],
    backupNote:
      "Cada noche se hace una copia de seguridad de la base de datos y se guarda 13 días: una cuenta eliminada sale de todas las copias en 14 días.",
    keptHeading: "Qué se conserva",
    kept: [
      "las rutas dibujadas por nuestro motor, que no dicen nada de quién las pidió;",
      "los eventos de búsqueda, guardados sin nada que diga quién eres;",
      "en los retos de un equipo, los tramos que corriste, sin tu nombre;",
      "solo en tu teléfono, nunca en nuestro servidor: tu diario de «Nutrición» y las fotos de tus comidas, hasta que los quites o desinstales la app;",
      "las copias de tus planes, rutinas y recetas que otros miembros guardaron se quedan con ellos.",
    ],
    partialHeading: "Eliminar solo una parte de tus datos",
    partialText:
      "Sin eliminar la cuenta puedes, en la app, borrar una carrera en «Mis actividades», quitar una ruta de «Favoritos», borrar tus propios comentarios, y cambiar o quitar tu foto, tu bio y tu número de teléfono en «Perfil» y «Ajustes».",
    privacy: "Política de privacidad",
    privacyLine: "Qué guardamos, por qué y durante cuánto tiempo:",
  },
};
