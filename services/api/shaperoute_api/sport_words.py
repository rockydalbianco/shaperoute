"""The sports as the app names them, in its five languages: for the texts
the server writes itself (TASK-592 part C: «{name} started: {sport}»).

Copied from the app, where the user approved them: the English is the
name of each sport's profile (apps/mobile/src/sports/*.ts, the list of
sports/activityName.test.ts), the others its line in
apps/mobile/src/i18n/{it,de,fr,es}.ts («Football» is the app's
«Football@@sport»). A word changed there is changed here by hand: the
server does not read the app's tables. A sport without words here has
none: who writes the text says it without the sport."""

from __future__ import annotations

from collections.abc import Mapping

# By the activity of sports.API_SPORTS, in its order.
SPORT_WORDS: Mapping[str, Mapping[str, str]] = {
    "running": {
        "en": "Run",
        "de": "Lauf",
        "it": "Corsa",
        "es": "Carrera",
        "fr": "Course",
    },
    "cycling": {
        "en": "Bike",
        "de": "Rad",
        "it": "Bici",
        "es": "Bici",
        "fr": "Vélo",
    },
    "paddling": {
        "en": "Paddle",
        "de": "Paddeln",
        "it": "Pagaia",
        "es": "Remo",
        "fr": "Pagaie",
    },
    "swimming": {
        "en": "Swim",
        "de": "Schwimmen",
        "it": "Nuoto",
        "es": "Natación",
        "fr": "Natation",
    },
    "hiking": {
        "en": "Hike",
        "de": "Wandern",
        "it": "Escursione",
        "es": "Senderismo",
        "fr": "Randonnée",
    },
    "mountain_biking": {
        "en": "MTB",
        "de": "MTB",
        "it": "MTB",
        "es": "MTB",
        "fr": "VTT",
    },
    "inline_skating": {
        "en": "Roller",
        "de": "Inline",
        "it": "Roller",
        "es": "Patines",
        "fr": "Roller",
    },
    "snowshoeing": {
        "en": "Snowshoes",
        "de": "Schneeschuhe",
        "it": "Ciaspole",
        "es": "Raquetas",
        "fr": "Raquettes",
    },
    "wheelchair": {
        "en": "Wheelchair & stroller",
        "de": "Rollstuhl & Kinderwagen",
        "it": "Carrozzina e passeggino",
        "es": "Silla y carrito",
        "fr": "Fauteuil et poussette",
    },
    "walking": {
        "en": "Walk",
        "de": "Gehen",
        "it": "Camminata",
        "es": "Caminata",
        "fr": "Marche",
    },
    "gravel_biking": {
        "en": "Gravel",
        "de": "Gravel",
        "it": "Gravel",
        "es": "Gravel",
        "fr": "Gravel",
    },
    "e_biking": {
        "en": "E-bike",
        "de": "E-bike",
        "it": "E-bike",
        "es": "E-bike",
        "fr": "E-bike",
    },
    "skiing": {
        "en": "Ski",
        "de": "Ski",
        "it": "Sci",
        "es": "Esquí",
        "fr": "Ski",
    },
    "xc_skiing": {
        "en": "Cross-country ski",
        "de": "Langlauf",
        "it": "Sci di fondo",
        "es": "Esquí de fondo",
        "fr": "Ski de fond",
    },
    "ski_touring": {
        "en": "Ski touring",
        "de": "Skitour",
        "it": "Scialpinismo",
        "es": "Esquí de travesía",
        "fr": "Ski de randonnée",
    },
    "paragliding": {
        "en": "Paragliding",
        "de": "Gleitschirmfliegen",
        "it": "Parapendio",
        "es": "Parapente",
        "fr": "Parapente",
    },
    "alpinism": {
        "en": "Mountaineering",
        "de": "Bergsteigen",
        "it": "Alpinismo",
        "es": "Alpinismo",
        "fr": "Alpinisme",
    },
    "sailing": {
        "en": "Sailing",
        "de": "Segeln",
        "it": "Vela",
        "es": "Vela",
        "fr": "Voile",
    },
    "windsurfing": {
        "en": "Windsurf",
        "de": "Windsurfen",
        "it": "Windsurf",
        "es": "Windsurf",
        "fr": "Planche à voile",
    },
    "kitesurfing": {
        "en": "Kitesurf",
        "de": "Kitesurfen",
        "it": "Kitesurf",
        "es": "Kitesurf",
        "fr": "Kitesurf",
    },
    "surfing": {
        "en": "Surf",
        "de": "Surfen",
        "it": "Surf",
        "es": "Surf",
        "fr": "Surf",
    },
    "football": {
        "en": "Football",
        "de": "Fußball",
        "it": "Calcio",
        "es": "Fútbol",
        "fr": "Football",
    },
    "futsal": {
        "en": "Five-a-side",
        "de": "Kleinfeldfußball",
        "it": "Calcetto",
        "es": "Fútbol sala",
        "fr": "Foot à 5",
    },
    "basketball": {
        "en": "Basketball",
        "de": "Basketball",
        "it": "Basket",
        "es": "Baloncesto",
        "fr": "Basket",
    },
    "golf": {
        "en": "Golf",
        "de": "Golf",
        "it": "Golf",
        "es": "Golf",
        "fr": "Golf",
    },
    "tennis": {
        "en": "Tennis",
        "de": "Tennis",
        "it": "Tennis",
        "es": "Tenis",
        "fr": "Tennis",
    },
    "padel": {
        "en": "Padel",
        "de": "Padel",
        "it": "Padel",
        "es": "Pádel",
        "fr": "Padel",
    },
    "gym": {
        "en": "Gym",
        "de": "Fitnessstudio",
        "it": "Palestra",
        "es": "Gimnasio",
        "fr": "Salle de sport",
    },
    "stretching": {
        "en": "Stretching",
        "de": "Dehnen",
        "it": "Stretching",
        "es": "Estiramientos",
        "fr": "Étirements",
    },
    "yoga": {
        "en": "Yoga",
        "de": "Yoga",
        "it": "Yoga",
        "es": "Yoga",
        "fr": "Yoga",
    },
    "pilates": {
        "en": "Pilates",
        "de": "Pilates",
        "it": "Pilates",
        "es": "Pilates",
        "fr": "Pilates",
    },
    "ice_hockey": {
        "en": "Ice hockey",
        "de": "Eishockey",
        "it": "Hockey su ghiaccio",
        "es": "Hockey sobre hielo",
        "fr": "Hockey sur glace",
    },
}


def sport_words(activity: str | None) -> Mapping[str, str] | None:
    """The name of `activity` by language; None for one without words."""
    return SPORT_WORDS.get(activity or "")
