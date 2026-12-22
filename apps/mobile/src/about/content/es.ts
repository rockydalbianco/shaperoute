import type { AboutContent, AboutDocument } from "../documents";

/**
 * «Help», «Terms» and «Privacy» in Spanish (TASK-210 F): the same sections
 * as `en.ts`, in the same order (a test compares them). The names of
 * buttons are the ones the app shows in Spanish; the pages as
 * TASK-210 G names them: «Feed», «Dibuja», «Explora». «Terms» and «Privacy» are
 * drafts, as in English, with the same places to fill (the user's choice
 * of 2026-10-07).
 */

/** «Terms» redated for the recipes users publish: your own, nothing copied, not checked by MuW (TASK-564 B0). */
const UPDATED = "5 de diciembre de 2026";
/** «Privacy» is final since the user approved it (TASK-237 D; without ads, TASK-267 B); dated the day Apple Health and Health Connect entered (TASK-321 B); redated for the whole drawing (TASK-390). Redated for the MuW app on Apple Watch (TASK-370). Redated for the prizes of the game shown on the profile (TASK-423 E2b). Redated for the posts of photos only (TASK-312 C2). Redated for following at once with «Approve followers» off (TASK-459 C). The photo of a meal read on our server for «Add from a photo» (TASK-489 M4). A stretching routine posted in the Feed (TASK-466 E). A recipe you publish: what goes to our server, who sees it, the day of the accepted rules (TASK-564 B0). The distance of a match indoors from Apple Health (TASK-552 B6b). The workouts read with «From Apple Health» (TASK-598 A). A group shape drawn together, a piece each (TASK-602). Redated for «Ready today?», which reads workouts, sleep, the food diary and how one feels on the phone only (TASK-603). A shape stays with the group when who started it deletes the account (TASK-602). Redated for the golf courses, holes and greens asked of OpenStreetMap at the start of a round (TASK-552 C2). */
const PRIVACY_UPDATED = "24 de diciembre de 2026";

const help: AboutDocument = {
  title: "Cómo funciona MuW",
  draft: false,
  updated: null,
  sections: [
    {
      heading: "Qué es MuW",
      blocks: [
        "MuW dibuja rutas reales que trazan una forma en el mapa. Tú eliges la forma, la distancia y dónde empezar; obtienes una ruta por calles reales, con su archivo GPX.",
        "Abajo hay cinco pestañas: «Feed», «Dibuja», «Mensajes», «Explora» y tu perfil, el círculo con tu foto. Toca una pestaña para ir allí, tócala otra vez para volver arriba. Los «Ajustes» están bajo el engranaje arriba a la derecha de tu perfil.",
      ],
    },
    {
      heading: "Dibujar una ruta",
      blocks: [
        {
          bullets: [
            "Elige una forma: un corazón, una estrella, un gato y más, una palabra de la A a la Z, o el contorno de una foto tuya.",
            "Fija la distancia: hasta 21 km a pie, desde donde estás o desde cualquier lugar que busques.",
            "Toca «Dibujar la ruta». MuW dibuja hasta tres rutas por calles reales, A, B y C: quédate con la que te guste.",
            "«Exportar GPX» te da el archivo para tu reloj o para otra app.",
          ],
        },
        "Una ruta suele tardar unos segundos; las más largas pueden tardar hasta un minuto.",
      ],
    },
    {
      heading: "Explora",
      blocks: [
        "Rutas ya dibujadas en tu ciudad, listas para empezar: sin esperas, solo tienes que elegir una.",
        "Elige «Cerca de mí», un pueblo cercano o busca una ciudad, y toca una ruta para verla en el mapa.",
      ],
    },
    {
      heading: "Correr una ruta",
      blocks: [
        {
          bullets: [
            "«Empezar» inicia la carrera tras una breve cuenta atrás.",
            "Una voz te anuncia cada giro con antelación. El mapa muestra el tramo que ya has corrido y el que te queda por delante.",
            "«Pausa» detiene el reloj y «Reanudar» lo vuelve a poner en marcha.",
            "Para terminar la carrera, mantén pulsado el botón de stop: un toque corto no la termina.",
          ],
        },
        "«Correr sin ruta» registra tu carrera igualmente, sin ninguna forma que seguir.",
        "En «Datos», deslizando a la izquierda desde el mapa, cada número de la carrera es un mosaico de color:",
        {
          bullets: [
            "Mantén pulsado un mosaico, o toca «Editar mosaicos», para cambiar la página.",
            "Arrastra un mosaico para moverlo. Tócalo para hacerlo pequeño, mediano o grande y cambiar su color; «−» lo quita.",
            "«Añadir» recupera un mosaico quitado; «Restablecer» deja la página como estaba.",
            "Un tema colorea todos los mosaicos a la vez: Aurora, Atardecer, Océano, Lima o Mono. Cada deporte guarda su propia página, en tu teléfono.",
          ],
        },
        "Una ruta es una sugerencia hecha con datos del mapa: mantén la vista en la calle y respeta las normas de tráfico.",
      ],
    },
    {
      heading: "Guardar carreras y rutas",
      blocks: [
        "Con una cuenta, «Guardar» al final de una carrera la guarda en «Mis actividades», en «Perfil»; «Descartar» la tira. Sin conexión, la carrera espera en el teléfono y se envía más tarde.",
        "El corazón en una ruta del mapa la guarda en «Favoritos».",
      ],
    },
    {
      heading: "Publicar y compartir",
      blocks: [
        "Una carrera guardada es privada: solo la ves tú. Los demás miembros ven en tu perfil los totales de todas tus carreras guardadas, distancia y desnivel, y tus mejores marcas (los 5K, los 10K y tus otras distancias más rápidas, a pie y en bici) con el tiempo y la fecha. Una carrera privada sigue cerrada aunque tenga una mejor marca. Elige «Todos» o «Seguidores» en «Quién puede verla», al final de la carrera o en una carrera de «Mis actividades», y la ven como un dibujo en tu perfil, entera. La próxima carrera que termines empieza con tu última elección guardada: la ves antes de «Guardar» y puedes cambiarla. Una actividad añadida desde un archivo en «Mis actividades» empieza en «Solo yo»; una añadida desde un archivo, o un entrenamiento de gimnasio escrito a mano, con el «+» del Feed empieza en «Todos», y puedes cambiarlo antes de «Guardar».",
        "Una carrera que publiques puede tener hasta 9 fotos y el dibujo. Mantén pulsada una y arrástrala para cambiar el orden: la primera es la que se ve en el Feed. Elige un diseño para poner el dibujo sobre una foto.",
        "En una foto que publiques puedes etiquetar lo que llevas: qué es, la marca y, si quieres, el modelo y un enlace a la tienda. Los demás tocan la foto para ver las prendas y abrir la tienda. Debajo de tu publicación solo tú ves cuántas veces se han abierto.",
        "«Compartir» crea una imagen de tu carrera para enviarla donde quieras.",
      ],
    },
    {
      heading: "Feed y amigos",
      blocks: [
        "«Feed» muestra dibujos de los que sacar ideas: toca uno para abrir su ruta y empezarla.",
        "La búsqueda de arriba en «Explora» encuentra a otros miembros por su nombre. En un perfil puedes tocar «Seguir»; tus solicitudes, tus seguidores y a quién sigues están en «Perfil».",
        "En el dibujo público de un miembro puedes reaccionar con un emoji, enviar un súper like y escribir un comentario. No se aceptan comentarios negativos.",
      ],
    },
    {
      heading: "Mensajes",
      blocks: [
        "«Mensaje» en el perfil de un miembro le escribe. Si te sigue, tu mensaje llega a sus «Mensajes»; si no, llega como solicitud, y puedes enviar un solo mensaje hasta que la acepte.",
        "Tus conversaciones están en «Mensajes», la pestaña del avión de papel, con «Solicitudes de mensaje» arriba. Acepta una solicitud para escribiros, bórrala (quien escribió no se entera) o bloquea a quien escribió.",
        "Mantén pulsado un mensaje para borrar el tuyo, para los dos, o para denunciar uno que has recibido. Nadie ve si has leído un mensaje. Con las push encendidas, MuW te avisa de cada mensaje y de cada solicitud.",
        "En una conversación, toca + para enviar una foto, un vídeo de hasta 60 segundos o un dibujo, o toca Enviar a amigos en una ruta o un dibujo. Puedes enviarlos cuando la otra persona haya aceptado tu mensaje. Los vídeos se guardan 30 días, o menos cuando nuestro espacio para vídeos se llena: los más antiguos se van primero. Toca un dibujo para abrirlo en el mapa, empezarlo, exportar su GPX o guardarlo en tus favoritos.",
      ],
    },
    {
      heading: "Correr, bici, remo",
      blocks: [
        "Elige tu deporte con el botón de arriba a la derecha, o en «Ajustes».",
        {
          bullets: [
            "Correr: hasta 21 km por calles reales, con la voz giro a giro.",
            "Bici: de 10 a 30 km, por carriles bici y calles abiertas a las bicis. Los giros se anuncian con antelación y la pantalla muestra tu velocidad.",
            "Remo: de 1 a 5 km en lagos y en el mar, cerca de la orilla, para tu canoa, kayak o tabla. Sigues la línea del mapa.",
          ],
        },
        "En el agua, lee el aviso de seguridad antes de salir: ponte el chaleco salvavidas, consulta el tiempo y el viento, respeta las normas del lugar. La ruta no se aleja más de 1 km de la orilla: eso no la hace segura ni permitida.",
      ],
    },
    {
      heading: "Ajustes",
      blocks: [
        {
          bullets: [
            "Foto de perfil, correo electrónico y número de teléfono. El número es opcional y solo lo ves tú.",
            "Idioma: English, Deutsch, Italiano, Español o Français. La voz lo sigue.",
            "Mapas sin conexión: el teléfono guarda los mapas de tu alrededor y dibuja las rutas por sí mismo; «Eliminar» libera el espacio.",
            "Unidades: las de tu teléfono, kilómetros o millas. Con millas cambian las distancias, el ritmo y la voz: un aviso en cada milla, los giros en pies.",
            "Notificaciones: tres interruptores. «Notificaciones por correo» y «Notificaciones push» están apagados hasta que los enciendas; «Correo cuando no estoy» está encendido hasta que lo apagues. Con push encendido, y en cuanto tu teléfono lo permita, MuW te avisa al momento de solicitudes para seguirte, solicitudes aceptadas, nuevos seguidores, reacciones, comentarios y etiquetas; al tocar una se abre la publicación o el perfil. Con el correo encendido, las mismas novedades llegan en un correo al día como mucho. «Correo cuando no estoy»: si no abres MuW durante 2 semanas, un correo con las novedades.",
          ],
        },
      ],
    },
    {
      heading: "Tu cuenta",
      blocks: [
        "Te registras con un correo electrónico, un nombre de usuario y una contraseña. Debes tener al menos 16 años.",
        "Todavía no hay forma de recuperar una contraseña olvidada: guarda bien la tuya.",
        "«Cerrar sesión» y «Eliminar cuenta» están al final de «Ajustes». Eliminar la cuenta elimina todo lo que es tuyo, al momento, y no se puede deshacer.",
      ],
    },
    {
      heading: "Preguntas",
      blocks: ["Escribe a [contact email]."],
    },
  ],
};

const terms: AboutDocument = {
  title: "Condiciones de uso",
  draft: true,
  updated: UPDATED,
  sections: [
    {
      heading: "Quién ofrece MuW",
      blocks: [
        "MuW la ofrece [name] («nosotros»). Puedes escribirnos a [contact email].",
        "Estas condiciones son el acuerdo entre tú y nosotros para el uso de la app MuW. Al crear una cuenta o usar la app, las aceptas.",
      ],
    },
    {
      heading: "Qué es MuW",
      blocks: [
        "MuW dibuja rutas que trazan una forma en el mapa, para correr, ir en bici o remar; registra tu actividad mientras las sigues; y permite a los miembros publicar sus dibujos, seguirse, reaccionar y comentar.",
      ],
    },
    {
      heading: "Quién puede usarla",
      blocks: [
        "Debes tener al menos 16 años para crear una cuenta. Para dibujar una ruta no hace falta una cuenta.",
      ],
    },
    {
      heading: "Tu cuenta",
      blocks: [
        {
          bullets: [
            "Te registras con una dirección de correo electrónico, un nombre de usuario y una contraseña. La cuenta es solo tuya: no uses la cuenta de otra persona ni te hagas pasar por otra persona.",
            "Mantén tu contraseña en secreto. Eres responsable de lo que se haga con tu cuenta. Todavía no hay forma de recuperar una contraseña olvidada.",
            "Si añades un número de teléfono, añade solo un número que sea tuyo.",
            "Puedes cerrar sesión o eliminar tu cuenta en cualquier momento desde «Ajustes».",
          ],
        },
      ],
    },
    {
      heading: "Cómo usar MuW",
      blocks: [
        "Usa la app dentro de la ley y con respeto hacia los demás miembros. En particular, no:",
        {
          bullets: [
            "publiques contenido ofensivo, de odio, amenazante o acosador, ni en tu nombre de usuario, biografía, foto, títulos o comentarios;",
            "publiques contenido que no te corresponde publicar, ni datos personales de otras personas sin su permiso;",
            "uses las prendas que etiquetas para spam, para enlaces a algo distinto de lo que llevas, para enlaces de afiliado tuyos o para publicidad que no declaras;",
            "intentes romper, sobrecargar o eludir el servicio, ni recopiles datos de sus miembros por medios automáticos.",
          ],
        },
      ],
    },
    {
      heading: "Lo que publicas",
      blocks: [
        "Tus carreras, tus dibujos, sus títulos, tu perfil y tus comentarios siguen siendo tuyos. Las prendas que etiquetas en tus fotos, con sus enlaces, forman parte de lo que publicas.",
        "Al publicarlos nos permites guardarlos y mostrarlos en la app a los demás miembros, solo para hacer funcionar el servicio: un permiso gratuito y no exclusivo que termina cuando eliminas el contenido o tu cuenta.",
        "La app no acepta comentarios con palabras ofensivas: un filtro automático de palabras los rechaza. Podemos retirar contenido que vaya contra estas condiciones. Para avisarnos de un contenido que no debería estar, escribe a [contact email].",
        "Una receta que publicas, con sus fotos, debe ser tuya: nada copiado de webs o libros. Nada de contenido ofensivo ni de promesas de salud o de dieta. Aceptas estas reglas en la app la primera vez que publicas una receta. El filtro de palabras lee también el nombre de la receta, los ingredientes escritos a mano y los pasos. MuW no revisa las recetas de los usuarios antes de que aparezcan, ni sus ingredientes, cantidades o tiempos; las calorías que muestra la app son una estimación, calculada solo con los ingredientes elegidos de la lista de alimentos. Podemos ocultar una receta denunciada. Si tienes una alergia o una intolerancia, comprueba tú los ingredientes.",
      ],
    },
    {
      heading: "Seguridad",
      blocks: [
        "Una ruta es una sugerencia calculada a partir de datos del mapa. Nadie la ha recorrido por ti, y el mapa puede estar incompleto o desactualizado: una calle puede estar cerrada, ser privada, no tener acera o ser peligrosa.",
        {
          bullets: [
            "Eres responsable de por dónde vas. Respeta las normas de tráfico y las señales, aunque la ruta o la voz digan otra cosa.",
            "Comprueba las condiciones antes y durante tu actividad: tráfico, luz, tiempo, el terreno, tu propia salud y forma física.",
            "No mires el teléfono mientras te mueves entre el tráfico.",
            "En el agua, ten aún más cuidado: ponte el chaleco salvavidas, consulta el tiempo y el viento, respeta las normas del lugar (zonas de baño, canales de embarcaciones, puertos). MuW no las conoce. Una ruta cerca de la orilla no es, por eso, segura ni permitida.",
          ],
        },
        "Las distancias, los tiempos y la velocidad vienen del GPS del teléfono y son estimaciones.",
      ],
    },
    {
      heading: "Nutrición",
      blocks: [
        "«Nutrición» es un diario y una calculadora, no un servicio de salud. MuW no está hecha por médicos, dietistas ni otros profesionales de la salud.",
        "Las calorías de los alimentos, la energía que gastas y, si la pides, la estimación de un objetivo del día vienen de tablas y fórmulas públicas. Son estimaciones, solo informativas: no son un consejo médico ni dietético y no sustituyen a un profesional que te conozca. MuW no te deja fijar un peso objetivo por debajo de un índice de masa corporal de 18,5, ni antes de los 18 años: este límite viene de umbrales públicos y no dice si un objetivo es adecuado para ti.",
        "Si tienes menos de 18 años, estás embarazada o das el pecho, tienes una enfermedad, o tienes o has tenido un trastorno alimentario, habla con tu médico antes de contar calorías, de fijarte un objetivo de peso o de cambiar lo que comes.",
        "Los alimentos y gramos propuestos a partir de una foto son estimaciones de un modelo de IA y pueden estar mal: revísalos, y nunca te fíes de ellos para alergias o intolerancias.",
      ],
    },
    {
      heading: "Sin garantía, y los límites de nuestra responsabilidad",
      blocks: [
        "Trabajamos para que MuW funcione y sus rutas sean buenas, pero la app se ofrece tal como es: no prometemos que esté siempre disponible ni libre de errores, que una ruta se pueda completar ni que sus medidas sean exactas.",
        "En la medida en que la ley lo permita, no somos responsables de los daños que se deriven del uso de la app o de sus rutas. Nada en estas condiciones limita una responsabilidad que la ley no permite limitar, ni los derechos que tienes como consumidor.",
      ],
    },
    {
      heading: "Publicidad",
      blocks: [
        "MuW muestra publicaciones propias, marcadas «Publicidad · Enlaces de afiliado», con enlaces a tiendas (MuW Style). Si compras desde uno de estos enlaces, la tienda paga a MuW una comisión; para ti el precio no cambia. La venta es entre tú y la tienda: MuW no vende estos productos y no responde de su precio, disponibilidad, entrega o devoluciones. Las fotos de estas publicaciones están hechas con IA y lo indican: las personas que aparecen no existen, y las prendas son parecidas a los productos, no son los productos. Puedes quitar estas publicaciones del Feed en «Ajustes». MuW no muestra otra publicidad.",
        "Los enlaces que los miembros ponen en las prendas de sus publicaciones son suyos: MuW no gana nada con ellos y no responde de los productos ni de las tiendas. Si una marca te paga o te regala lo que etiquetas, dilo en la descripción de la publicación.",
      ],
    },
    {
      heading: "Servicios de otros",
      blocks: [
        {
          bullets: [
            "Los mapas vienen de OpenFreeMap y de los datos de OpenStreetMap (© colaboradores de OpenStreetMap).",
            "Los animales 3D del vídeo vienen de Quaternius (CC0); el elefante es «Elephant Anim» de Shivoahm y SahuAvdhesh en Sketchfab (CC BY 4.0), animado y adaptado por MuW.",
            "Los lugares se buscan con Geoapify.",
            "El tiempo de las publicaciones y de las estaciones de esquí viene de MET Norway (CC BY 4.0).",
            "Si conectas Strava, las carreras que envíes allí siguen las condiciones y los ajustes de privacidad de Strava.",
            "Una imagen que compartes sale por el menú de compartir del teléfono: la app que la recibe tiene sus propias condiciones.",
            "El enlace de una prenda etiquetada abre la web de la tienda en tu navegador: la tienda tiene sus propias condiciones.",
          ],
        },
      ],
    },
    {
      heading: "Cambios",
      blocks: [
        "Podemos cambiar la app y añadir o quitar lo que hace. Cuando cambiemos estas condiciones cambiaremos la fecha de arriba; si un cambio es importante, lo daremos a conocer antes de que se aplique.",
      ],
    },
    {
      heading: "Cerrar la cuenta",
      blocks: [
        "Puedes dejar de usar MuW y eliminar tu cuenta en cualquier momento: «Privacidad» dice qué se elimina y cuándo. Podemos suspender o cerrar una cuenta que vaya contra estas condiciones.",
      ],
    },
    {
      heading: "Ley aplicable",
      blocks: [
        "Estas condiciones se rigen por [governing law]. Si eres consumidor, conservas las protecciones que la ley del país donde vives no permite dejar de lado.",
      ],
    },
    {
      heading: "Contacto",
      blocks: ["[name] · [contact email]"],
    },
  ],
};

const privacy: AboutDocument = {
  title: "Política de privacidad",
  draft: false,
  updated: PRIVACY_UPDATED,
  sections: [
    {
      heading: "Quién es responsable de tus datos",
      blocks: [
        "El responsable del tratamiento de tus datos personales es Luca Pallaoro. Para cualquier cosa sobre tus datos, escribe a muw2610@gmail.com.",
        "Este texto dice qué datos trata MuW, para qué, dónde se guardan y durante cuánto tiempo, y qué puedes hacer al respecto.",
      ],
    },
    {
      heading: "Sin cuenta",
      blocks: [
        "Puedes dibujar rutas, explorar y correr sin cuenta. La carrera en sí no sale entonces del teléfono. Lo que sí sale del teléfono está en «Rutas que pides», «Tu posición» y «Otros que reciben datos».",
      ],
    },
    {
      heading: "Tu cuenta",
      blocks: [
        {
          bullets: [
            "Tu dirección de correo electrónico y tu nombre de usuario, para dejarte entrar y distinguir las cuentas.",
            "Tu contraseña, guardada solo como hash (Argon2id): nunca guardamos ni vemos la contraseña en sí.",
            "El día en que te registraste y cuándo confirmaste que tienes al menos 16 años.",
            "La sesión de cada teléfono desde el que entraste: el teléfono guarda un token en su almacenamiento seguro, el servidor solo un hash de él. Una sesión termina 90 días después de su último uso, o cuando cierras sesión.",
            "Tus tres elecciones de notificaciones en «Ajustes»: «Notificaciones por correo» y «Notificaciones push», apagadas hasta que las enciendas, y «Correo cuando no estoy», encendida hasta que la apagues. Con push encendido, el token push de tu teléfono, si es un iPhone o un Android y el idioma de la app, para enviarte notificaciones a través del servicio push de Expo, que las pasa a Apple o a Google. Una notificación dice quién hizo qué, con el principio de un comentario. El token se borra cuando apagas push, cierras sesión o borras tu cuenta.",
            "La lista de la campana: quién hizo qué, en qué publicación, reto o carrera en grupo, y si ya la has leído, como te lo dicen las notificaciones push, también con las push apagadas. Solo la ves tú. Cada línea se guarda 90 días; lo que ya no es cierto, como una reacción quitada o una publicación que ya no ves, no aparece.",
            "El idioma de la app cuando te registraste, para escribirte nuestros correos en él.",
          ],
        },
        "Tu dirección de correo electrónico nunca se muestra a los demás miembros.",
      ],
    },
    {
      heading: "Los correos de MuW",
      blocks: [
        {
          bullets: [
            "Con «Notificaciones por correo» encendidas, como mucho un correo al día, solo los días con novedades: las solicitudes para seguirte, las solicitudes aceptadas, los nuevos seguidores, las reacciones, los comentarios y las etiquetas del día, como las dicen las notificaciones push. Hasta que se envía, nuestro servidor guarda quién hizo qué y en qué publicación, como mucho 7 días; lo que ya no es verdad cuando se escribe queda fuera.",
            "«Correo cuando no estoy»: si no abres MuW durante 2 semanas, un correo con cuántos dibujos nuevos hay de las personas que sigues, con hasta tres de sus nombres de usuario, o si no en el Feed. Uno por ausencia: el siguiente solo después de que vuelvas y te vayas otra vez. Está encendido para cada miembro, también para quienes se registraron antes de este texto; puedes decir que no al registrarte, en «Ajustes» o con el enlace del correo.",
            "Cada correo tiene el enlace «No me envíes más estos correos», que apaga ese correo. Los enviamos a través de Resend, desde una dirección de getmuw.app.",
            "Los correos que tu cuenta necesita, que ningún interruptor apaga: uno para confirmar tu dirección cuando te registras o la cambias, un aviso a tu dirección antigua cuando la cambias, y un enlace para una contraseña nueva cuando lo pides.",
          ],
        },
      ],
    },
    {
      heading: "Tu número de teléfono (opcional)",
      blocks: [
        "Puedes añadir un número de teléfono en «Ajustes». Es opcional: la app funciona igual sin él.",
        "Es privado: solo lo ves tú. Nunca está en tu perfil, en la búsqueda ni en ninguna lista. Está para que los amigos que tienen tu número en los contactos de su teléfono puedan encontrar tu cuenta (ver «Amigos de tus contactos»).",
        "No comprobamos el número ni le enviamos mensajes. Puedes quitarlo en cualquier momento desde «Ajustes»; se elimina con la cuenta.",
      ],
    },
    {
      heading: "Amigos de tus contactos",
      blocks: [
        "En «Feed», «Buscar personas a las que seguir» lleva a «Buscar amigos en tus contactos», que busca a los miembros cuyo número está en los contactos de tu teléfono. La app pide los contactos al teléfono solo cuando lo tocas, y lee solo sus números de teléfono: nunca nombres, correos ni fotos.",
        "Cada número sale del teléfono cifrado: escrito con el prefijo del país y convertido en un hash (SHA-256). Nuestro servidor compara los códigos con los de los números que añadieron los miembros, responde con los miembros encontrados y no conserva nada de lo recibido: ni en la base de datos ni en un registro.",
        "El hash de un número de teléfono no es un secreto: quien tuviera los códigos podría volver a encontrar los números probando todos los números posibles. Por eso la verdadera protección es que nuestro servidor no conserva ninguno; solo viajan por la conexión cifrada.",
        "Los números de tus contactos son datos de otras personas: se comparan una vez, para encontrar cuentas, y se olvidan. Para impedir que alguien pruebe números uno a uno, el servidor cuenta las búsquedas de cada cuenta en una hora, solo en memoria. Solo se puede encontrar a quien añadió su número, y nunca a alguien que bloqueaste o que te bloqueó.",
      ],
    },
    {
      heading: "Tu perfil",
      blocks: [
        "Tu nombre de usuario, tu biografía y tu foto de perfil son lo que los demás miembros ven de ti. La foto se guarda como una pequeña imagen cuadrada, sin los datos que le añade la cámara. Cualquiera con una cuenta puede buscar a los miembros por nombre de usuario.",
      ],
    },
    {
      heading: "Tus carreras y sus recorridos GPS",
      blocks: [
        "Con una cuenta, cuando tocas «Guardar» al final de una carrera, la carrera entera va a nuestro servidor: cada posición con su hora y su altura, las pausas, la ruta que seguiste, distancia, duración, una puntuación de cuánto sigue la traza a la ruta (calculada por nuestro servidor y no mostrada en la app) y el nombre del lugar. Con «Descartar» no se envía nada.",
        "Una carrera guardada es privada, salvo que elijas otra cosa: solo la ve tu cuenta. Una actividad que añades desde un archivo, o un entrenamiento de gimnasio que escribes a mano, con el «+» del Feed es la excepción: empieza en «Todos», lo ves antes de «Guardar» y puedes cambiarlo. Los demás miembros ven en tu perfil los totales de todas tus carreras guardadas, distancia y desnivel, y tus mejores marcas, a pie y en bici, con el tiempo y la fecha en que las hiciste: también las de una carrera privada, que sin embargo no se abre. Se queda hasta que la eliminas de «Mis actividades» o eliminas tu cuenta.",
        "Si eliges «Mostrarlo», los demás miembros también ven tu VO₂ máx en tu perfil. Hasta que Apple Salud llegue con una próxima actualización, es nuestra estimación a partir de tus mejores marcas de carrera de los últimos 12 meses, calculada por nuestro servidor. Desactívalo en Ajustes y desaparece de tu perfil.",
        "Un entrenamiento en el gimnasio se guarda con sus ejercicios, series y pesos. En tu perfil, los demás miembros ven tus niveles en el gimnasio (la figura, el ejercicio y tu mejor serie), contados de los entrenamientos que registras con MuW, también los privados, pero nunca el entrenamiento. Si la publicación de un entrenamiento es para todos y muestra sus ejercicios, tu mejor serie del mes en cada ejercicio puede aparecer, con tu nombre de usuario, en la clasificación mensual de ese ejercicio, que ven los demás miembros. Oculta los ejercicios de la publicación, o hazla privada, y sale de la clasificación.",
        "Tus rutinas de gimnasio (nombre, días, ejercicios y valores objetivo) se quedan en tu teléfono y en tu cuenta, y se borran con tu cuenta. Solo tú las ves, salvo que compartas una en el Feed: la publicación es una copia de la rutina tal como era cuando la publicaste, con su nombre, objetivo, días, semanas, ejercicios y pesos. Quien ve la publicación puede copiar la rutina entre sus propias rutinas. Cambiar o borrar tu rutina no cambia la publicación; borrar la publicación la quita del Feed, pero las copias ya hechas se quedan con quien las hizo. El calendario de tus entrenamientos lo ves solo tú.",
        "Tus rutinas de estiramientos (nombre, ejercicios y segundos) se quedan en tu teléfono y en tu cuenta, y se borran con tu cuenta. Solo tú las ves, salvo que publiques una en el Feed: la publicación es una copia de la rutina tal como era cuando la publicaste. Quien ve la publicación puede hacerla o guardar una copia entre sus propias rutinas. Cambiar o borrar tu rutina no cambia la publicación; borrar la publicación la quita del Feed, pero las copias ya hechas se quedan con quien las hizo.",
        "Una rutina de Prevención se publica en el Feed cuando la terminas, salvo que apagues «Publicar en el Feed». La publicación muestra la zona del cuerpo, los ejercicios y la duración a quienes pueden ver tus publicaciones. Con el interruptor apagado, la rutina se queda solo en tu teléfono.",
        "Si añades una actividad pasada desde un archivo, guardamos su recorrido y sus horas como los de una carrera registrada con MuW. No guardamos el archivo.",
        "Si añades un entrenamiento de gimnasio escrito a mano, guardamos su día, hora, duración, ejercicios, series y pesos como los de un entrenamiento registrado con MuW.",
        "Una sesión de estiramientos se guarda con su rutina, su duración y cuántos ejercicios hiciste, sola o dentro del entrenamiento en el gimnasio al que siguió.",
        "Una publicación «Solo fotos» no tiene recorrido, lugar ni horas. Sus fotos llegan a nuestro servidor reducidas, sin los datos que tu teléfono les añade, como dónde y cuándo se hicieron. Las ven, con el título, la descripción y las personas que etiquetas, «Todos» o tus «Seguidores»: no hay «Solo yo». La elección empieza con tu última publicación, o en «Todos», y la ves antes de «Publicar». La publicación se queda hasta que la borres tú, o borres tu cuenta.",
        "Una carrera a menudo empieza y termina en tu puerta. Por eso una carrera solo es visible para los demás miembros si, al guardarla, está elegido «Todos» o «Seguidores» en «Quién puede verla», y entonces ven el recorrido entero, con la salida y la llegada, con el título que le diste, y sin tiempos, pausas ni la ruta prevista, salvo en un vídeo «Juntos» (abajo). Tu elección se queda en este teléfono para la siguiente carrera: empieza con la última guardada, la ves antes de «Guardar» y puedes cambiarla. Una actividad añadida desde un archivo en «Mis actividades» empieza en «Solo yo»; una añadida desde un archivo, o un entrenamiento de gimnasio escrito a mano, con el «+» del Feed empieza en «Todos», y puedes cambiarlo antes de «Guardar».",
        "Si alguien te etiqueta en la publicación de una carrera y tú grabaste esa misma carrera a la misma hora, y tu carrera es visible para esa persona, puede poner tu recorrido en un vídeo «Juntos». Tu línea avanza a tu ritmo real, con tus pausas, desde la primera salida hasta la última llegada: quien vea el vídeo verá lo rápido que ibas, pero no la hora ni la fecha. Pon tu carrera en «Solo yo» y ya no se podrá usar; un vídeo ya hecho se queda como está.",
        "Quien puede ver una de tus carreras también puede seguirla con «Empezar» y guardar ese mismo recorrido como archivo GPX, sin tiempos.",
        "Una publicación para «Todos» también se puede abrir con un enlace. Tú, o cualquier miembro que vea la publicación, podéis compartir su enlace, y quien tiene el enlace ve en una página web el dibujo en el mapa, tu nombre de usuario, el título, el deporte y la distancia, incluso sin MuW: nunca tus fotos, los comentarios ni tus tiempos. A los buscadores se les pide que no listen estas páginas. Desactiva «Enlaces a mis publicaciones» en Ajustes y ningún enlace a tus publicaciones funciona ya. Una publicación para «Seguidores» o «Solo yo» nunca tiene enlace.",
        "Si activas «Galería pública» en Ajustes y confirmas que tienes 18 años o más, tus publicaciones para «Todos» que dibujan una forma, una palabra o una imagen pueden aparecer en la galería de MuW en getmuw.app/gallery, una página web pública que los buscadores pueden mostrar. La galería muestra solo la línea dibujada, sin mapa, sin sus primeros y últimos 300 metros y sin ninguna coordenada, con tu nombre de usuario, lo que dibuja, el deporte y la distancia: nunca tu título, tus fotos, la descripción, los comentarios, el lugar, la fecha ni los tiempos. La línea conserva su forma real, así que alguien que conozca la zona puede reconocer las calles, y alguien que siga la galería puede ver cuándo aparece un dibujo por primera vez. Las palabras, las fotos y los dibujos a mano aparecen solo después de que la persona que gestiona MuW los haya mirado. Lo hacemos con tu consentimiento: quita una publicación con «Quitar de la galería» en su menú «…», o desactiva el ajuste, y sale de la galería en menos de 10 minutos. Una publicación para «Seguidores» o «Solo yo», una publicación oculta o eliminada nunca aparece allí. A los buscadores se les pide que no guarden copias, pero pueden mostrar aún un resultado antiguo durante un tiempo.",
        "Cualquier miembro que pueda ver una de tus publicaciones, para «Todos» o para «Seguidores», puede hacer con ella una foto suya con tu dibujo encima, tu nombre de usuario, la distancia y el tiempo, y compartirla fuera de MuW. La foto se hace en su teléfono y nunca nos llega; una vez compartida, sigue las reglas de la app que la recibe. Desactiva «Fotos de mis actividades» en Ajustes y nadie más podrá hacer una a partir de tus publicaciones; las fotos ya compartidas se quedan donde se enviaron.",
        "Una foto que publiques puede llevar dentro de la imagen el dibujo de tu carrera. Es el mismo dibujo que muestra el Feed.",
        "En una jornada de esquí, nuestro servidor compara la traza guardada con los remontes y pistas de OpenStreetMap, que guarda él mismo, para anotar cuáles tomaste y cuántas veces. Los nombres aparecen en la publicación, para quien pueda verla. Nada va a otro servicio.",
        "En las fotos que publiques puedes etiquetar las prendas que llevas: qué es cada una, su marca y, si quieres, su modelo y un enlace a una tienda. Las ve quien ve la foto. Si la carrera vuelve a «Solo yo», salen de nuestro servidor con sus fotos y se quedan en este teléfono.",
        "Puedes añadir tu equipo: zapatillas, una bici, esquís, un casco, cualquier cosa que uses. De cada artículo guardamos su tipo, su marca, su modelo, el nombre que le das, el mes en que lo compraste, tu nota y su foto. La foto se guarda reducida, sin los datos que tu teléfono le añade, como dónde y cuándo se hizo. Las actividades que eliges para un artículo suman su distancia y su tiempo a sus totales, que nuestro servidor cuenta a partir de tus actividades guardadas. Los demás miembros ven tu equipo en tu perfil, con sus totales, notas y fotos, salvo que actives «Ocultar del perfil» en un artículo. Los deportes que eliges para un artículo y su límite solo los ves tú. Tu equipo se borra con tu cuenta.",
        "Un vuelo en parapente que guardas cuenta, sin tu nombre, en el historial del despegue desde el que saliste, en el mapa de despegues: cuántos vuelos y cuántos pilotos distintos, mes a mes y hoy. Nuestro servidor lo deduce del punto de despegue del vuelo guardado, aunque el vuelo sea privado, y solo muestra estas cifras cuando hay al menos tres pilotos distintos. Tu nombre y tu vuelo aparecen en los récords del despegue (el vuelo más largo, el más alto, el más lejano) solo si la publicación del vuelo es visible para todos. Mientras compartes un vuelo en directo, el despegue muestra que hay alguien en el aire, sin tu nombre; tu enlace aparece allí solo si ya compartes con todos en el Feed. Los despegues y los aterrizajes vienen de OpenStreetMap.",
        "El mapa de spots de vela, windsurf, kitesurf y surf muestra lugares de OpenStreetMap. Cuando abres un spot, nuestro servidor cuenta cuántas de tus propias salidas empezaron cerca; solo tú ves ese número, y no se guarda.",
        "Cuando compartes un vuelo en parapente en el Feed, la publicación lleva también números calculados en tu teléfono: la puntuación XC, la altitud máxima, el mejor ascenso, y el ascenso y el descenso a lo largo del vuelo, que colorean su línea. Quien puede ver la publicación los ve, como ve su distancia y su tiempo.",
        "En una jornada de esquí, la app envía a nuestro servidor tu posición redondeada a cerca de 1 km para encontrar la estación más cercana; el tiempo lo pide el servidor a MET Norway con la posición de la estación, nunca con la tuya. La estación, la nieve y el equipo que añades se ven en la publicación, para quien pueda verla, y la nieve también cuenta, sin tu nombre, en la nieve del día de la estación.",
        "La valoración y el après-ski que das a una jornada de esquí se quedan en este teléfono. Activa «Compartir valoración y après-ski» en esa jornada y van a nuestro servidor, para contar en la clasificación de las tardes: te ves a ti y a las personas que sigues, solo en las jornadas cuya publicación puedes ver. Quien te sigue y puede ver la publicación de esa jornada ve, con tu nombre de usuario, tus tardes de après-ski y tu valoración media, como totales, nunca jornada por jornada. Desactívalo, borra la jornada o tu cuenta, y el servidor las olvida.",
        "Cuando guardas una actividad al aire libre en las 3 horas siguientes a su final, nuestro servidor envía a MET Norway su punto de salida, redondeado a cerca de 1 km, para pedir el tiempo de esa hora; MET Norway no recibe tu nombre. El tiempo (temperatura, cielo y viento) se ve en la publicación, para quien pueda verla.",
        "Cuando empiezas una vuelta de golf, nuestro servidor pide a OpenStreetMap (Overpass) los campos de golf a un kilómetro aproximadamente de donde estás, con sus hoyos, pares y greens, para mostrarte el par y la distancia al green. A OpenStreetMap solo le llega el recuadro de la zona, nunca quién eres ni tu punto exacto; la respuesta se queda en nuestro servidor 30 días y es la misma para cualquiera que juegue allí. La distancia al green la calcula tu teléfono, no nuestro servidor. La vuelta (hoyos, golpes, putts, el nombre del campo) se guarda con la actividad en tu cuenta y se borra cuando la eliminas.",
        "Cuando registras un partido de baloncesto o de tenis al aire libre, al final nuestro servidor pide a OpenStreetMap (Overpass) las pistas de baloncesto, tenis y pádel a un kilómetro aproximadamente de donde jugaste, para dibujar dónde estuviste en la pista. A OpenStreetMap solo le llega el recuadro de la zona, nunca quién eres ni tu punto exacto; la respuesta se queda en nuestro servidor 30 días y es la misma para cualquiera que juegue allí. Si OpenStreetMap no tiene tu pista, puedes tocar dos de sus esquinas en el mapa. La pista (sus cuatro esquinas) y el tiempo en cada zona se guardan con el partido en tu cuenta, los ve quien pueda ver la publicación, como el recorrido, y se borran cuando lo eliminas.",
      ],
    },
    {
      heading: "Favoritos, comentarios, reacciones y seguimientos",
      blocks: [
        {
          bullets: [
            "Una ruta que guardas en «Favoritos» se almacena entera, con su línea, que a menudo empieza cerca de tu casa. Solo la ve tu cuenta, hasta que la quitas o eliminas la cuenta.",
            "Tus comentarios, respuestas y reacciones bajo un dibujo los ven los miembros que ven ese dibujo. Una reacción a un comentario se les muestra solo como un número; el miembro que escribió ese comentario lee, en la campana, que fuiste tú. Puedes eliminar tus propios comentarios y respuestas, y quitar una reacción.",
            "A quién sigues, quién te sigue y las solicitudes para seguir se guardan con tu cuenta.",
            "Con «Aprobar seguidores» apagado, cualquier miembro puede seguirte al momento, sin solicitud, y desde entonces ve tus publicaciones para «Seguidores». Enciéndelo en «Ajustes» y cada nueva solicitud espera tu sí.",
          ],
        },
      ],
    },
    {
      heading: "Mensajes privados",
      blocks: [
        "Tus mensajes privados se guardan en nuestro servidor: quién escribió, a quién, el texto y cuándo, y para cada uno de los dos si aceptó la conversación, cuándo la leyó por última vez y hasta cuándo la quitó de su vista. No están cifrados de extremo a extremo. En la app una conversación solo la ven sus dos miembros, y nadie recibe aviso de si un mensaje se ha leído. Los guardamos para darte el servicio que pides (contrato).",
        "Un mensaje puede llevar una foto, un vídeo o un dibujo. Una foto se guarda reducida, sin los datos que tu teléfono le añade, como dónde y cuándo se hizo. Un vídeo se guarda como lo envía tu teléfono, sin el lugar donde se grabó, y se borra 30 días después de enviarlo, o antes, los más antiguos primero, cuando nuestro espacio para vídeos se llena. Un dibujo es una copia de la ruta y llega entero, con su salida: tanto una carrera que envías, como en el Feed, como una ruta que planeas. Las fotos y los vídeos no están cifrados de extremo a extremo, no están en nuestras copias de seguridad y se borran con su mensaje, la conversación o tu cuenta. Cuando denuncias un mensaje, la persona que gestiona MuW ve también su foto, su vídeo o su dibujo.",
        "Un mensaje a alguien que no te sigue llega como solicitud; el primer mensaje de una solicitud pasa por el mismo filtro de palabras que los comentarios.",
        "Puedes borrar tus propios mensajes, para los dos. Borrar una conversación la quita de tu vista; un mensaje que ya no ve ninguno de los dos se borra. Un bloqueo borra la conversación; borrar tu cuenta borra todas tus conversaciones, con los mensajes de los dos.",
        "Cuando denuncias un mensaje, el correo a la persona que gestiona MuW contiene solo ese mensaje, nunca el resto de la conversación. Con las push encendidas, la notificación de un mensaje lleva su comienzo, a través del servicio push de Expo y de Apple o Google, como con los comentarios.",
      ],
    },
    {
      heading: "Denuncias",
      blocks: [
        "Cuando denuncias un dibujo, una prenda etiquetada, un artículo de equipo, un comentario, un perfil, una carrera en grupo o un grupo, guardamos quién denunció qué, el motivo y cuándo. Quien gestiona MuW la recibe por correo y puede ocultar lo denunciado a los demás miembros. No se borra nada, y su autor lo sigue viendo. Tu denuncia nunca se muestra al autor.",
      ],
    },
    {
      heading: "Carreras en grupo",
      blocks: [
        "Si creas una carrera en grupo o dices que vas, los miembros que pueden verla ven tu nombre, tu foto y que vas. Cuando eliminas tu cuenta, eliminamos tus carreras en grupo y tus respuestas.",
      ],
    },
    {
      heading: "Grupos",
      blocks: [
        "Si creas un grupo o te unes a uno, sus miembros ven tu nombre, tu foto, tu papel en el grupo y tus publicaciones de sus deportes que ya pueden ver. Quien no es miembro solo ve cuántos miembros tiene. Los administradores del grupo ven quién pidió unirse y a quién se invitó. Tus grupos en tu perfil solo los ves tú. Cuando eliminas tu cuenta, eliminamos tus grupos, tus membresías, tus solicitudes y tus invitaciones; un grupo que administras pasa antes a otro miembro.",
        "Si organizas una salida de un grupo sin ruta, sus miembros ven el punto de encuentro exactamente donde lo pones en el mapa y el «Destino» que escribes; en un grupo público, si eliges «Todos», los ve cualquiera en MuW.",
        "El chat de un grupo se guarda en nuestro servidor: quién escribió, en qué grupo, el texto, la foto si la hay, y cuándo, y para cada miembro hasta dónde lo ha leído. No está cifrado de extremo a extremo. Solo lo ven los miembros del grupo, y solo los mensajes escritos desde que se unieron; nadie recibe aviso de si un mensaje se ha leído. Dos miembros separados por un bloqueo no ven los mensajes del otro. Cada texto pasa por el mismo filtro de palabras que los comentarios. Una foto se guarda como en los mensajes privados: reducida, sin los datos que tu teléfono le añade, y fuera de nuestras copias de seguridad. Quien sale del grupo, o es retirado de él, ya no lee el chat; sus mensajes se quedan con su nombre.",
        "Puedes borrar tus propios mensajes, y los administradores y coadmins del grupo pueden borrar los de todos, para todos. Cuando denuncias un mensaje, el correo a la persona que gestiona MuW contiene solo ese mensaje, con su foto. Con las push encendidas, la notificación de un mensaje lleva quién lo escribió, el grupo y el comienzo del texto, a través del servicio push de Expo y de Apple o Google, como con los comentarios. Borramos tus mensajes y sus fotos cuando eliminas tu cuenta, y todo el chat cuando se elimina el grupo.",
        "Si participas en una forma de grupo, los miembros del grupo ven su ruta y qué trozo tienes o has hecho, con tu nombre y tu foto. Nunca ven tu recorrido grabado, tus tiempos ni tu ritmo. Si un miembro publica la forma terminada en el Feed, quien está fuera del grupo ve la forma y cuántos miembros la dibujaron, no tu nombre. Cuando eliminas tu cuenta, quitamos tu nombre y tu foto de tus trozos: una forma que iniciaste y un trozo que dibujaste se quedan en el grupo, sin tu nombre. Eliminamos toda la forma cuando se elimina el grupo.",
        "Si añades una de tus actividades a una salida de grupo («Quién estuvo»), los miembros de ese grupo ven tu nombre, tu foto y el deporte, la distancia y la línea de la actividad en el mapa de la salida, aunque la actividad sea privada; nunca tus tiempos, tu ritmo ni tu frecuencia cardiaca. Puedes quitarla cuando quieras. La quitamos cuando dejas el grupo, cuando borras la actividad y cuando borras tu cuenta.",
      ],
    },
    {
      heading: "Clases de yoga en directo",
      blocks: [
        "Las clases de yoga en directo son para adultos (18+). Un profesor que quiere darlas envía a la persona que gestiona MuW, por correo electrónico, un documento de identidad, un certificado de profesor y un justificante del seguro. Los comprobamos y no los guardamos: nuestro servidor guarda solo el día de la comprobación y las dos líneas que el profesor escribe sobre sí mismo. Quien ha iniciado sesión en MuW ve las clases de un profesor con su nombre, su foto y esas dos líneas.",
        "Si reservas una clase, el profesor ve tu nombre y tu foto, nunca tu correo electrónico ni tu número de teléfono. El enlace de la videollamada del profesor llega solo a quienes reservaron, desde 15 minutos antes del inicio. La clase se da en la videollamada del propio profesor, no dentro de MuW: ni MuW ni el profesor la graban, y se aplica la política de privacidad de ese servicio de videollamadas. Cuando eliminas tu cuenta, eliminamos tus clases y tus reservas.",
      ],
    },
    {
      heading: "Comentarios",
      blocks: [
        "Cuando nos escribes desde «Envíanos tus comentarios» en «Ajustes», guardamos tu mensaje, la versión de la app, el sistema de tu teléfono (iOS o Android) y cuándo lo enviaste. Quien gestiona MuW lo recibe por correo con tu nombre de usuario y tu dirección de correo, para leerlo y, si hace falta, responderte por correo. Nunca se muestra a los demás miembros. Cuando eliminas tu cuenta, tus mensajes se eliminan con ella de nuestro servidor.",
      ],
    },
    {
      heading: "El juego de las formas",
      blocks: [
        "Con una cuenta, nuestro servidor calcula a partir de tus carreras a pie guardadas cuántos kilómetros cuentan para el juego, tus mejores tiempos en distancias de 400 m a 50 km y las formas que has coleccionado. Solo tú ves tu colección y tus mejores tiempos. Los premios del juego (ediciones, marcos, títulos e insignias) solo los ves tú, hasta que eliges mostrar en tu perfil un marco, un título o hasta 3 insignias: desde entonces los ve quien puede ver tu perfil. Sin tu elección no se muestra nada, y puedes quitarlos cuando quieras. Para los retos personales, la app también envía con cada carrera la diferencia entre el reloj del teléfono y la hora UTC (la zona horaria, por ejemplo +1 hora), nunca el lugar: sirve para contar las carreras hechas antes de las 8, por la tarde o el fin de semana, y las semanas según tu hora. Tus retos personales y tu racha solo los ves tú. Si te unes a un equipo, sus miembros ven tu nombre de usuario, tu foto, las piezas de un reto que tomaste y los kilómetros que diste a cada una, nunca tus trazados, los tiempos de tus carreras ni dónde corriste. A un equipo solo se llega con su código: nunca está en una búsqueda. Borrar una carrera quita sus kilómetros del recuento, y las formas que ya coleccionaste se quedan. Cuando eliminas tu cuenta, tus datos del juego se eliminan con ella; en los retos de un equipo, las piezas que corriste se quedan para los demás, sin tu nombre.",
      ],
    },
    {
      heading: "Rutas que pides",
      blocks: [
        "Para dibujar una ruta, la app envía a nuestro servidor el inicio, la forma o la palabra y la distancia. Cuando el teléfono tiene el mapa sin conexión de la zona, dibuja la ruta por sí mismo.",
        "Las rutas que dibuja nuestro motor se quedan en nuestro servidor sin quién las pidió, para responder al momento a quien pida el mismo dibujo cerca y para recomendarlas; contamos cuántas carreras y favoritos sigue cada una. Una ruta empieza donde se pidió, a menudo cerca de la casa de alguien, pero nunca dice quién la pidió ni quién la corrió.",
        "Los mapas sin conexión vienen de nuestro servidor: el de tu alrededor y, con antelación, los de los pueblos cercanos. Para limitar estas descargas, el servidor las cuenta por día, según un número anónimo que la app crea para el teléfono; la cuenta se guarda solo en memoria.",
        "Las palabras que describen una forma se leen en nuestro servidor y no se envían a ningún servicio de IA externo.",
        "Una foto que eliges para un dibujo va una vez a nuestro servidor, para encontrar su contorno: el servidor no la guarda ni la registra.",
        "Una figura dibujada con el dedo, o el contorno de tu foto, va a nuestro servidor una vez, como la ruta que pides: el servidor no la guarda.",
        "Para mejorar la búsqueda guardamos un evento por cada búsqueda y por algunos usos de la app (una ruta elegida, un archivo GPX exportado, una carrera puntuada): el texto en minúsculas, como máximo 200 caracteres, con los correos y los números largos ocultos; las posiciones solo como cuadrados de alrededor de 1 km; nada que diga quién eres ni qué teléfono era. Estos eventos se guardan sin límite de tiempo.",
      ],
    },
    {
      heading: "Tu posición",
      blocks: [
        "La posición del teléfono se usa en el teléfono, para empezar una ruta donde estás y para seguir tu carrera. Va a nuestro servidor exacta como inicio de una ruta que pides, como inicio de las formas que la app te prepara cerca cuando el teléfono no puede dibujarlas por sí mismo, y dentro de una carrera que guardas. Fuera de la ruta de una carrera, cuando el teléfono no encuentra por sí mismo el camino para volver a ella, va exacta a nuestro servidor con el tramo de la ruta que tienes delante, para encontrar ese camino por las calles: el servidor no los guarda. Va redondeada a cerca de 1 km para encontrar el mapa sin conexión a tu alrededor, los aterrizajes de parapente cercanos, el viento en altura para un vuelo y el viento en el agua, las rutas recomendadas, los pueblos, los dibujos, las carreras en grupo y los grupos cercanos, y para poner primero los lugares cercanos en una búsqueda; así redondeada no queda ligada a tu cuenta. Nuestro servidor descarga el viento de DWD y ECMWF para zonas enteras, nunca con tu ubicación. Cuando compartes una actividad en directo, tu posición exacta va a nuestro servidor y a quien tenga el enlace, como se explica en «Compartir en directo».",
        "En iPhone, durante una carrera que has empezado, la app sigue tu posición también con el teléfono bloqueado o con otra app abierta, hasta que detienes la carrera; el iPhone lo muestra con una marca azul en la parte de arriba de la pantalla. MuW pide la posición solo mientras usas la app, nunca «Siempre».",
        "Como cualquier servicio de internet, nuestro servidor ve la dirección de internet (IP) de la que viene una petición mientras la responde. El registro del servidor no escribe posiciones, y la base de datos no guarda direcciones IP.",
        "Existe un registro de las peticiones de rutas, con su inicio, para reproducir un fallo. Está apagado en nuestro servidor; encendido, guarda como máximo 10 MB, y después se pierden las líneas más antiguas.",
      ],
    },
    {
      heading: "Compartir en directo",
      blocks: [
        "Durante una actividad puedes tocar «Compartir en directo» para crear un enlace. Mientras compartes, nuestro servidor recibe cada 15 segundos tu posición exacta con la hora, los datos de la actividad (distancia, tiempo, ritmo o velocidad, desnivel, calorías) y tu pulso cuando un reloj lo envía. Cualquiera que tenga el enlace los ve en una página de getmuw.app, sin cuenta: tú eliges a quién se lo mandas, y quien lo tenga puede reenviarlo. El enlace es aleatorio y no se puede adivinar; nuestro servidor guarda solo un hash. Deja de funcionar una hora después de que termine la actividad, como mucho 24 horas después de empezar, o en cuanto dejas de compartir; entonces se borran las posiciones y el pulso. El pulso es un dato de salud: solo se comparte después de que lo hayas leído en la pantalla que aparece antes del enlace. El mapa de esa página viene de OpenFreeMap, que ve la dirección de internet (IP) de quien la abre, pero no el enlace ni tu posición. Para compartir hace falta una cuenta; al borrar la cuenta se borran sus enlaces compartidos.",
      ],
    },
    {
      heading: "Este sitio web",
      blocks: [
        "getmuw.app no usa cookies y no tiene estadísticas ni publicidad. Como cualquier sitio web, nuestro servidor ve la dirección de internet (IP) de quien abre una página, para enviársela, y no guarda un registro de las visitas: solo las líneas técnicas de error pueden contener una dirección, guardadas en el registro del sistema del servidor hasta que se borra. Las páginas de un enlace en directo y de una publicación cargan su mapa desde OpenFreeMap, que también ve esa dirección, pero no quién eres.",
      ],
    },
    {
      heading: "Publicidad",
      blocks: [
        "MuW muestra sus propias publicaciones Style con enlaces a tiendas, marcadas «Publicidad · Enlaces de afiliado». MuW no usa redes publicitarias, y la app nunca pide rastrearte a través de otras apps. Cuando abres un producto o tocas «Comprar», nuestro servidor solo suma uno al recuento de ese día para ese producto: no sabe quién eres ni qué teléfono era. «Comprar» abre la web de la tienda en tu navegador a través del enlace de nuestra red de afiliación, Awin: desde ahí Awin y la tienda registran el clic y la posible compra, con sus cookies y según sus propias políticas de privacidad, para que MuW reciba su comisión. De ellos MuW solo recibe totales de clics, ventas y comisiones, nunca quién eres.",
        "El mismo recuento, por día y sin saber quién eres, vale para las prendas que los miembros etiquetan en sus publicaciones: quien etiquetó una prenda ve cuántas veces se abrió y cuántas veces alguien fue a la tienda, nunca quién. El enlace de un miembro va directo a la tienda, sin Awin: desde ahí la tienda registra la visita con sus cookies, según su propia política de privacidad.",
      ],
    },
    {
      heading: "Strava",
      blocks: [
        "Una carrera va a Strava solo cuando lo pides, y solo después de que hayas conectado tu perfil de Strava. Mientras está conectado, nuestro servidor guarda tu nombre de Strava y las claves que Strava nos dio para tu perfil. Luego enviamos a Strava el recorrido con sus tiempos, el nombre y una línea de descripción. A Strava solo le pedimos permiso para añadir actividades, nunca para leer las tuyas. En Strava la actividad sigue tus ajustes de privacidad de Strava, no los de MuW.",
      ],
    },
    {
      heading: "La app de MuW en el Apple Watch",
      blocks: [
        "Con la app de MuW en el Apple Watch, durante un entrenamiento que inicias el reloj registra tu ubicación, tu frecuencia cardiaca y tus calorías activas, y guarda el entrenamiento en Apple Salud en el reloj.",
        "El teléfono envía al reloj las rutas que eliges («Enviar al reloj» y tus favoritos). Al final de un entrenamiento el reloj envía al teléfono el recorrido, que se queda allí hasta que lo guardes o lo descartes: una carrera guardada va a nuestro servidor como se describe en «Tus carreras y sus recorridos GPS».",
        "Durante una carrera el reloj envía al teléfono tu frecuencia cardiaca, para mostrarla en la pantalla de la carrera: no llega a nuestro servidor. El reloj pide tu ubicación solo durante un entrenamiento.",
      ],
    },
    {
      heading: "Nutrición",
      blocks: [
        "«Nutrición» es un diario que llevas para ti. Los alimentos que añades, tu plan de la semana, lo que escribes que comiste cada día, el agua que anotas, tu objetivo diario, el motivo por el que has dicho que la usas, las calorías que corriges a mano, tus pesadas, tus medidas corporales, tu peso objetivo y tus etapas se guardan solo en tu teléfono: no llegan a nuestro servidor y nadie más los ve, salvo que los envíes tú con «Enviar a mi dietista». El «Balance de calorías» de tu perfil se calcula en tu teléfono y solo lo ves tú.",
        "Para estimar la energía que gastas, MuW cuenta en tu teléfono las actividades de tu cuenta y los datos del cuerpo que introdujiste en «Ajustes». Si lo pides, MuW calcula también en tu teléfono, con los mismos datos y una fórmula pública, una estimación de un objetivo de calorías al día: solo demostrativa, y nunca mostrada a menores de 18 años. Cada número es una estimación: MuW no está hecha por profesionales de la salud y no ofrece dietas ni consejos médicos. Tu última pesada pasa a ser también tu peso en «Ajustes». Tus pesadas, tus medidas corporales, tu peso objetivo y tus etapas son de la cuenta con la que has entrado en el teléfono: otra cuenta en el mismo teléfono no los ve, y se borran de este teléfono cuando eliminas la cuenta en la app. Los objetivos de peso nunca se ofrecen a menores de 18 años.",
        "Estos datos nunca estuvieron en nuestro servidor, así que cerrar sesión o eliminar tu cuenta no los borra, salvo tus pesadas, tus medidas corporales, tu peso objetivo y tus etapas, que se borran cuando eliminas la cuenta: el resto se queda en tu teléfono hasta que lo quites allí o desinstales la app.",
        "Si añades alimentos desde una foto, la foto se envía a nuestro servidor junto con tu cuenta, para que un modelo de IA que funciona allí proponga los alimentos y los gramos que ve. El servidor conserva la foto solo mientras la lee: no se guarda, no entra en las copias de seguridad y no se usa para entrenar modelos, y ninguna otra empresa la recibe. La lista de alimentos encontrados espera en la memoria del servidor a que tu teléfono la recoja, 30 minutos como máximo, y luego se borra. Para aplicar el límite diario contamos las fotos que envías cada día, una cuenta que vuelve a empezar cada día; nuestro registro guarda cuánto duró cada lectura y cuántos alimentos encontró, sin tu cuenta: nunca la foto ni los alimentos. Con las push encendidas, una notificación te avisa de que la lista está lista, a través del servicio push de Expo y de Apple o Google: nunca nombra los alimentos. La foto y los alimentos que confirmas se quedan en tu teléfono, en tu diario, hasta que los quites.",
        "Una receta que escribes en «Nutrición» se queda en tu teléfono, con sus fotos, hasta que la publicas. Cuando la publicas llega a nuestro servidor: el nombre, la categoría, las raciones, los tiempos, el idioma en que está escrita, los ingredientes, los pasos y las fotos. Las fotos se guardan reducidas, sin los datos que tu teléfono les añade, como dónde y cuándo se hicieron. La ven todos los miembros, con tu nombre de usuario y tu foto de perfil: en el Feed, en «Recetas de la comunidad», en tu perfil y en los chats donde alguien la envía. No hay «Seguidores» ni «Solo yo». La primera vez que publicas una receta aceptas las reglas de las recetas: guardamos en tu cuenta el día en que lo hiciste. Si borras la receta o eliminas tu cuenta, la receta y sus fotos se borran de nuestro servidor. Quien ve tu receta puede guardar una copia entre las suyas: la copia se queda en su teléfono, con tu nombre de usuario, incluso después de que borres la receta.",
      ],
    },
    {
      heading: "Apple Salud y Health Connect",
      blocks: [
        "Cuando activas «Guardar en Apple Salud» (iPhone) o «Guardar en Health Connect» (Android), cada actividad que guardas se escribe también allí, en tu teléfono: el deporte, cuándo empezó y terminó, la distancia, la ruta y, en una carrera, las calorías activas estimadas. Si al final de una sesión de natación en piscina o de un entrenamiento en el gimnasio tocas «Añadir la frecuencia cardiaca desde Salud», MuW lee la frecuencia cardiaca que tu reloj registró durante esa actividad, y nada más; después de ese primer toque la lee al final de cada sesión de natación y de cada entrenamiento. La media y el máximo se quedan con la actividad en nuestro servidor y se ven en su publicación, salvo que desactives «Mostrar la frecuencia cardiaca»; el tiempo en cada zona se queda en tu teléfono. Durante un partido bajo techo (fútbol, fútbol sala, baloncesto, tenis o pádel con «Bajo techo» activado), al final MuW lee de Apple Salud la distancia andando y corriendo que tu teléfono o tu reloj registraron en ese tiempo, solo el total, y la frecuencia cardiaca que tu reloj registró en ese tiempo, cuya media y máximo se quedan como arriba. Se guarda con el partido en nuestro servidor como distancia estimada y se ve en su publicación. Sin el permiso, el partido solo tiene su tiempo. Ninguno de tus datos de salud llega a ninguna publicidad. Puedes detenerlo en la app Salud o en Health Connect. Lo que ya está allí se queda hasta que lo borres allí, también cuando borras la carrera o tu cuenta.",
        "Cuando tocas «Mostrar mi sueño de Apple Salud», MuW lee tu sueño de Apple Salud (el tiempo dormido y las fases del sueño) en tu teléfono y calcula allí una puntuación del sueño. Nada de ello llega a nuestro servidor hasta que lo publicas: con «Compartir» en tu perfil, con «Publicar» como publicación propia, o con «Sueño de anoche» en la publicación de una actividad. Entonces la puntuación, las horas dormidas, las fases y el día se guardan en nuestro servidor y los ve quien pueda ver tu perfil o esa publicación, hasta que dejes de compartir, quites la publicación o elimines tu cuenta. Nunca la hora a la que te acostaste o te despertaste.",
        "Si añades una actividad pasada «De Apple Salud», MuW lee en tu teléfono los entrenamientos que otras apps guardaron allí, con sus recorridos. Solo el entrenamiento que eliges llega a nuestro servidor: cuando lo tocas, un código hecho con su hora y su lugar de inicio, para saber si ya está entre tus actividades; cuando lo guardas, su recorrido y sus horas, que guardamos como los de una carrera registrada con MuW. Nada de esto llega a ninguna publicidad.",
        "Cuando abres el Feed, MuW también busca en tu teléfono los entrenamientos nuevos con ruta que otras apps guardaron en Apple Salud, para proponértelos. Nada de ellos sale de tu teléfono hasta que añades uno.",
      ],
    },
    {
      heading: "El calendario de tu teléfono",
      blocks: [
        "Cuando activas «Añadir al calendario», MuW crea en tu teléfono un calendario llamado «MuW» y escribe ahí los días de tus planes y las actividades que has guardado: el deporte, el nombre del entrenamiento, cuándo empezó y terminó, y la distancia. A nuestro servidor no va nada nuevo. MuW solo usa ese calendario: no lee ni cambia tus otros eventos. Si tu teléfono guarda sus calendarios en iCloud, Google u otra cuenta, el calendario «MuW» también va allí y sigue las reglas de esa cuenta. «Quitar todo del calendario» borra el calendario y todos sus eventos.",
      ],
    },
    {
      heading: "¿Listo hoy?",
      blocks: [
        "«¿Listo hoy?» lee en tu teléfono tus entrenamientos, tu sueño, lo que anotas en el diario de «Nutrición», cómo te sientes por la mañana y el FTP que escribes para la bici, para darte una sugerencia cada día. Todo se queda en el teléfono: MuW no lo envía a su servidor.",
      ],
    },
    {
      heading: "Otros que reciben datos",
      blocks: [
        {
          bullets: [
            "Hetzner aloja nuestro servidor y sus copias de seguridad, en Alemania.",
            "Geoapify recibe las búsquedas de lugares, de pueblos cercanos y de los lugares de una ruta temática, con la posición redondeada a cerca de 1 km, y, para nombrar el lugar de una carrera guardada, su inicio redondeado igual: nunca tu puerta, la carrera ni quién eres. Si nuestro servidor no responde, la búsqueda de un lugar va entonces a Photon (komoot).",
            "OpenFreeMap sirve el mapa: como cualquier servicio de mapas, ve qué zona miras.",
            "Las colinas del mapa 3D, y de un vídeo en el estilo «3D», vienen de las Terrain Tiles alojadas en Amazon Web Services: como cualquier servicio de mapas, ve qué zona miras.",
            "Apple en el iPhone, o Google en Android, a través del servicio de direcciones del teléfono, recibe la posición desde la que empieza «Dibuja», para escribir el nombre de la calle. MuW no le envía nada más y no guarda el nombre.",
            "Wikimedia da a nuestro servidor las fotos de los pueblos: ve qué pueblo, no quién pregunta.",
            "Con el mapa «Satélite» Esri da las imágenes, y con el mapa «3D» Amazon Web Services da las alturas: como cualquier servicio de mapas, ven qué zona miras.",
            "Nuestro servidor pide a los servicios Overpass de datos de OpenStreetMap (overpass-api.de y, cuando no responde, overpass.private.coffee) el mapa de una zona que aún no tiene: ven qué zona, no quién la pidió.",
            "Para una ruta con raquetas, nuestro servidor pide a Amazon Web Services las alturas de una zona que aún no tiene: ve qué zona, no quién la pidió.",
            "unpkg sirve la biblioteca de los animales 3D del vídeo, cuando creas uno.",
            "Expo sirve las actualizaciones de la app.",
            "Google Ireland Limited (Firebase Cloud Messaging), para entregar las notificaciones push a los teléfonos Android. Cuando enciendes push, la app pide a Firebase un token de registro para tu teléfono; el servicio push de Expo pasa cada notificación (quién hizo qué, y el principio de un comentario) a Google, que la entrega a tu teléfono. Google ve el token y el contenido de cada notificación, no tu cuenta ni tu posición. El token se quita de nuestro servidor cuando apagas push, cierras sesión o borras tu cuenta; el del teléfono se va cuando desinstalas la app.",
            "Resend, en Estados Unidos, envía los correos de MuW: tu dirección de correo con el correo mismo. En una denuncia lleva a quien gestiona MuW lo denunciado, su texto, el motivo y los nombres de usuario de quien lo denunció y de quien lo escribió. En «Envíanos tus comentarios» lleva tu mensaje, tu nombre de usuario y tu dirección de correo.",
            "Google, con su servicio Web Risk, recibe de nuestro servidor partes de la huella (hash) de algunos enlaces que los miembros ponen en sus prendas, para comprobar que no llevan a sitios peligrosos: nunca el enlace entero, ni quién lo puso o quién lo abre.",
            "Open Food Facts recibe el código de barras que escaneas o escribes en «Nutrición», para encontrar el producto: ve el código y, como cualquier sitio, tu dirección IP, nunca tu cuenta ni tu diario. El producto que devuelve se guarda en tu teléfono.",
            "Strava, como se ha dicho arriba.",
          ],
        },
        "Una imagen o un vídeo de tu carrera hechos con «Compartir» se crean en el teléfono y solo salen de él por el menú de compartir, hacia donde los envíes. La única excepción es «Publicar en el Feed» en una imagen: pasa a ser una foto de tu publicación, llega a nuestro servidor como las demás fotos de la publicación, y la ve quien puede ver la publicación. El vídeo muestra el mapa alrededor de tu carrera, con la salida y la llegada.",
      ],
    },
    {
      heading: "Dónde están tus datos y durante cuánto tiempo",
      blocks: [
        {
          bullets: [
            "En nuestro servidor en Alemania, mientras tengas la cuenta.",
            "Cuando eliminas tu cuenta, todo lo que es tuyo se elimina al momento: perfil, foto, número de teléfono, carreras, dibujos, favoritos, comentarios, reacciones, seguimientos, datos del juego y las novedades que esperan tu correo. Las rutas que dibujó nuestro motor se quedan: no dicen nada de quién las pidió.",
            "Cada noche se hace una copia de seguridad de la base de datos y se guarda 13 días: una cuenta eliminada sale de todas las copias en 14 días como máximo.",
            "En tu teléfono: la sesión, tus elecciones (idioma, deporte, lagos o mar), los mapas sin conexión, las carreras que aún esperan para enviarse y, con una cuenta, la zona desde la que suelen empezar tus actividades, para sugerirte lagos y mar cerca; se borra al cerrar sesión.",
            "Solo en tu teléfono, también después de cerrar sesión: lo que escribes en «Nutrición» (salvo una receta que publicas) y las fotos de tus comidas.",
          ],
        },
        "La conexión entre la app y nuestro servidor está cifrada (HTTPS).",
      ],
    },
    {
      heading: "Por qué podemos usar tus datos",
      blocks: [
        {
          bullets: [
            "Para darte el servicio que pides (contrato): tu cuenta, tu perfil, las rutas que pides, y las carreras, favoritos, comentarios, reacciones y seguimientos que guardas, los correos de las notificaciones que encendiste, y el juego de las formas.",
            "Nuestro interés legítimo en que MuW funcione, sea segura y mejore: los registros breves del servidor, los recuentos que limitan las descargas de mapas y los eventos de búsqueda, que no dicen nada de quién eres; la comparación de los números de tus contactos, que no conserva ninguno; el correo cuando no estás, que puedes rechazar al registrarte, en «Ajustes» o en cada correo; los correos de las denuncias, para que MuW sea segura; el archivo de las rutas dibujadas, que no dice nada de quién eres; los mensajes de «Envíanos tus comentarios», para leerlos y responderte.",
            "Tu consentimiento: el número de teléfono que decides añadir, la conexión con Strava, el guardado de tus actividades en Apple Salud o Health Connect y la lectura de tu frecuencia cardiaca, tu distancia y, con «De Apple Salud», tus entrenamientos y sus recorridos desde Apple Salud. Puedes retirar un consentimiento en cualquier momento; lo que se hizo antes sigue siendo lícito.",
            "Una obligación legal, cuando una ley nos pide conservar o entregar datos.",
          ],
        },
      ],
    },
    {
      heading: "Tus derechos",
      blocks: [
        "Puedes, en cualquier momento:",
        {
          bullets: [
            "ver y corregir tus datos: nombre de usuario, biografía y foto en «Perfil», correo y número de teléfono en «Ajustes»;",
            "eliminar una carrera de «Mis actividades», un favorito, un comentario o la cuenta entera desde «Ajustes», «Eliminar cuenta»;",
            "descargar una copia de tus datos desde «Ajustes», «Descargar mis datos», o pedirnos que dejemos de usarlos o limitemos un uso;",
            "retirar un consentimiento que hayas dado;",
            "apagar cualquier correo en «Ajustes» o con su enlace;",
            "presentar una reclamación ante la autoridad de protección de datos de tu país (en Italia, el Garante per la protezione dei dati personali).",
          ],
        },
        "Para lo que no puedas hacer desde la app, escribe a muw2610@gmail.com.",
      ],
    },
    {
      heading: "Menores",
      blocks: [
        "Las cuentas de MuW son para personas de al menos 16 años. Si crees que alguien más joven tiene una cuenta, escríbenos y la eliminaremos.",
      ],
    },
    {
      heading: "Cambios en este texto",
      blocks: [
        "Cuando este texto cambie, cambiaremos la fecha de arriba; si un cambio es importante, lo daremos a conocer antes de que se aplique.",
      ],
    },
    {
      heading: "Contacto",
      blocks: ["Luca Pallaoro · muw2610@gmail.com"],
    },
  ],
};

export const ES: AboutContent = { help, terms, privacy };
