import appJson from "../../app.json";
import de from "../../locales/de.json";
import es from "../../locales/es.json";
import fr from "../../locales/fr.json";
import it from "../../locales/it.json";
import { tLater } from "../i18n";
import { LANGUAGES, type Language } from "../i18n/languages";
import { CONTEXT_MARK, TABLES } from "../i18n/translate";
import { PHRASEBOOKS } from "../voice/words";
import { WATCH_SPORTS } from "./watchSports";

/**
 * The texts of the Apple Watch app (TASK-370 part A2, ADR-0314). In part A
 * the watch says only what the app already says, with the app's own
 * translations: a test checks every one of them is in each table. The watch
 * reads them from targets/watch/<language>.lproj/Localizable.strings, and
 * the two Apple Health sentences, the iPhone's own, from InfoPlist.strings;
 * `apps/mobile/scripts/watch-texts.sh` writes both again from here. Pure:
 * no native code.
 */

/** The texts of the watch's screens, in English as the app writes them. */
export const WATCH_TEXTS: readonly string[] = [
  // src/screens/RunDashboard.tsx, the countdown and the controls
  "Get ready",
  "Pause",
  "Resume",
  "Paused",
  "Finish",
  // src/screens/RunPanel.tsx, the numbers
  "Time",
  "Distance",
  "Pace now",
  "Avg pace",
  "Last km",
  "Last mi",
  "Avg /500 m",
  "Last 500 m",
  "Avg /100 m",
  "Last 100 m",
  "Calories",
  // the summary
  "Done",
  // the routes the phone sent (part B3a); a text only the watch shows is
  // marked with tLater, so that the app's tables keep it
  "Run without a route",
  "Routes",
  tLater("Send a route from MuW on your iPhone"),
  "Favorites",
  // the run with a route (part B3b)
  tLater("Off route"),
  tLater("Arrived"),
  tLater("Reach the route to start"),
  tLater("To the {letter}"),
  tLater("Next part"),
  // the details of a workout (part B5), the run screen's and the post's
  "Elev. gain",
  "Avg heart rate",
  // the water sports (TASK-533 part F): src/water/WaterLive.tsx and
  // WaterEnd.tsx, the user's choice «Velocità, onde live» of 2026-12-05
  "Speed now",
  "Avg speed",
  "Top speed",
  "Waves",
  "Longest wave",
  // VoiceOver on the heart rate (TASK-587 B): its name, and the names of
  // the heart rate zones in the app's settings (WatchSpeech.zones)
  "Heart rate",
  "Zone 1 Recovery",
  "Zone 2 Endurance",
  "Zone 3 Tempo",
  "Zone 4 Threshold",
  "Zone 5 Max",
  // the match from the wrist (TASK-552 part F, the user's choices of
  // 2026-12-16): the phone's buttons and periods, src/match/MatchLive.tsx,
  // basketText.ts and tennisText.ts
  "Goal",
  "Assist",
  "Yellow card",
  "Red card",
  "1st half",
  "Half-time",
  "2nd half",
  "2 points",
  "3 points",
  "Free throw",
  "Rebound",
  "Foul",
  "Q{number}",
  "Us",
  "Them",
  "Ace",
  "Double fault",
  "Winning shot",
  "Error",
  "Set {number}",
  "Undo",
  // tennis and padel by points (part F6): src/match/play/TennisPlay.tsx
  "Advantage",
  "Tie-break",
  // golf from the wrist (TASK-552 part F4c): the phone's words,
  // src/golf/GolfLive.tsx and golfText.ts
  "Stroke",
  "Putt",
  "Fairway hit",
  "Fairway missed",
  "Previous hole",
  "Next hole",
  "Hole {number}",
];

/**
 * The sports' names, which the watch reads in English from sports.json and
 * translates. A name with no translation yet stays English, as in the app
 * (ADR-0172).
 */
export const WATCH_SPORT_NAMES: readonly string[] = WATCH_SPORTS.map(
  (sport) => sport.name,
);

/**
 * The turns as the voice guide says them (src/voice/, `turns`), for
 * VoiceOver on the guide's arrow (TASK-587 B, WatchSpeech.turns): texts the
 * user already approved, translated in the voice's own words. Keyed by the
 * English voice's.
 */
export const WATCH_TURNS = Object.keys(PHRASEBOOKS.en.turns) as readonly Turn[];

type Turn = keyof (typeof PHRASEBOOKS)["en"]["turns"];

/** Where the file of `language` is, from apps/mobile. */
export function watchTextsFile(language: Language): string {
  return `targets/watch/${language}.lproj/Localizable.strings`;
}

/** Where the Info.plist texts of `language` are, from apps/mobile. */
export function watchInfoPlistFile(language: Language): string {
  return `targets/watch/${language}.lproj/InfoPlist.strings`;
}

/** What the watch asks of Apple Health: to write, the same sentence as the
 * iPhone; to read, a sentence of its own since the iPhone's also speaks of
 * the sleep (TASK-467 part C), which the watch never reads; and its
 * location during a workout (part B3b), also its own: the iPhone's speaks
 * of a locked phone and the blue bar. */
export const WATCH_INFO_PLIST_KEYS = [
  "NSHealthShareUsageDescription",
  "NSHealthUpdateUsageDescription",
  "NSLocationWhenInUseUsageDescription",
] as const;

/** The watch's location sentence, approved by the user on 2026-11-08; French
 * with «tu» since the user's choice of 2026-12-07 (TASK-590 B2). */
const WATCH_LOCATION: Readonly<Record<Language, string>> = {
  en: "MuW uses your location during a workout to guide you along your route and to record it.",
  it: "MuW usa la tua posizione durante un allenamento per guidarti lungo il percorso e per registrarlo.",
  de: "MuW nutzt deinen Standort während eines Trainings, um dich entlang deiner Route zu führen und sie aufzuzeichnen.",
  es: "MuW usa tu ubicación durante un entrenamiento para guiarte por la ruta y para registrarla.",
  fr: "MuW utilise ta position pendant une séance pour te guider le long du parcours et pour l'enregistrer.",
};

/** What the watch reads from Apple Health: the heart rate, the distance and
 * the energy (`authorize()` in WorkoutManager.swift). The sentence the user
 * approved on 2026-12-08 in English and Italian (TASK-587 D), in the form of
 * the iPhone's; German, Spanish and French translated by the agent in the
 * same style, French with «tu». */
const WATCH_HEALTH_READ: Readonly<Record<Language, string>> = {
  en: "MuW reads from Apple Health your heart rate, distance and calories during each activity, to show them on your watch, with your activities and in your posts: you can hide your heart rate before you publish.",
  it: "MuW legge da Apple Salute il tuo battito, la distanza e le calorie durante ogni attività, per mostrarli sull'orologio, con le tue attività e nei tuoi post: puoi nascondere il battito prima di pubblicare.",
  de: "MuW liest aus Apple Health deine Herzfrequenz, Distanz und Kalorien während jeder Aktivität, um sie auf deiner Uhr, mit deinen Aktivitäten und in deinen Beiträgen zu zeigen: Du kannst deine Herzfrequenz vor dem Veröffentlichen ausblenden.",
  es: "MuW lee de Apple Salud tu frecuencia cardíaca, la distancia y las calorías durante cada actividad, para mostrarlas en tu reloj, con tus actividades y en tus publicaciones: puedes ocultar tu frecuencia cardíaca antes de publicar.",
  fr: "MuW lit dans Apple Santé ta fréquence cardiaque, la distance et les calories pendant chaque activité, pour les afficher sur ta montre, avec tes activités et dans tes publications : tu peux masquer ta fréquence cardiaque avant de publier.",
};

type HealthKey = Exclude<
  (typeof WATCH_INFO_PLIST_KEYS)[number],
  "NSLocationWhenInUseUsageDescription"
>;

type InfoPlistTexts = Readonly<Record<HealthKey, string>>;

/** The iPhone's sentences in each language: app.json in English, the
 * locales/ files for the others. */
const INFO_PLIST: Readonly<Record<Language, InfoPlistTexts>> = {
  en: appJson.expo.ios.infoPlist,
  de: de.ios,
  it: it.ios,
  es: es.ios,
  fr: fr.ios,
};

/** The sentence of `key` in `language`: the iPhone's for writing to Apple
 * Health, the watch's own for reading it and for its location. */
export function watchInfoPlistText(
  language: Language,
  key: (typeof WATCH_INFO_PLIST_KEYS)[number],
): string {
  if (key === "NSLocationWhenInUseUsageDescription") {
    return WATCH_LOCATION[language];
  }
  return key === "NSHealthShareUsageDescription"
    ? WATCH_HEALTH_READ[language]
    : INFO_PLIST[language][key];
}

/** `text` written between the quotes of a .strings file. */
function quoted(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}

/** The Localizable.strings of `language`: each text by its English one. A
 * text told apart by its context, «Football@@sport» (TASK-552), is written
 * in English without it, as the app writes it (CONTEXT_MARK). */
export function watchStrings(language: Language): string {
  const table = language === "en" ? undefined : TABLES[language];
  const lines = [...WATCH_TEXTS, ...WATCH_SPORT_NAMES].map(
    (text) =>
      `${quoted(text)} = ${quoted(table?.[text] ?? text.split(CONTEXT_MARK)[0])};`,
  );
  const turns = WATCH_TURNS.map(
    (turn) =>
      `${quoted(PHRASEBOOKS.en.turns[turn])} = ${quoted(PHRASEBOOKS[language].turns[turn])};`,
  );
  return stringsFile([...lines, ...turns]);
}

/** The InfoPlist.strings of `language`: the Apple Health sentences. */
export function watchInfoPlistStrings(language: Language): string {
  return stringsFile(
    WATCH_INFO_PLIST_KEYS.map(
      (key) => `${key} = ${quoted(watchInfoPlistText(language, key))};`,
    ),
  );
}

function stringsFile(lines: readonly string[]): string {
  return [
    "/* The watch's texts (TASK-370), written by apps/mobile/scripts/watch-texts.sh",
    "   from src/watch/watchTexts.ts: do not change them here. */",
    "",
    ...lines,
    "",
  ].join("\n");
}

/** Every language of the app, for the files of the watch. */
export const WATCH_LANGUAGES: readonly Language[] = LANGUAGES.map(
  (option) => option.id,
);
