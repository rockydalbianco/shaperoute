/**
 * The Sgrava look, in one place (`docs/UI.md`).
 *
 * Nothing here knows about React Native or MapLibre: both the app's styles and
 * the map style (`../map/mapStyle`) read these values, so a colour is decided
 * once and the map never drifts from the panel above it.
 *
 * Adding a token is cheap; hard-coding a colour somewhere else is not.
 */

import { BLACK_YELLOW_ON } from "./blackYellow";
import {
  BRIGHTNESS_STEPS,
  loadToneChoice,
  stepOf,
  type Tone,
  type ToneChoice,
} from "./tone";

/** The colours that stay the same in every tone (TASK-263, ADR-0231). */
const FIXED = {
  /**
   * The brand yellow. In the app it means one thing only: the route, and the
   * control that produces it. Anything else that needs attention uses
   * `warning` — a second meaning would make the colour say nothing. Two
   * exceptions, each the user's choice: «Run without a route» (ADR-0183),
   * and one's own bubbles in a conversation (TASK-458, ADR-0403).
   */
  accent: "#FFD02B",
  /**
   * Text and icons ON `accent`. White fails the contrast minimum on yellow and
   * becomes unreadable in sunlight, which is where this app is used.
   */
  onAccent: "#0B0A08",

  /**
   * Someone waits for the user's answer: the number on the way to «Profile»
   * and on «Requests» (TASK-239). Red by the user's choice; so are the
   * calories (`energy`, TASK-424 part C3), and nothing else is.
   */
  badge: "#E02D2D",
  /** The number on `badge`: 4.6:1. */
  onBadge: "#FFFFFF",
  /**
   * The calories on the yellow (TASK-424 part C3): a gym workout's tile and
   * its picture to share. 6.3:1 on `accent`.
   */
  energyOnAccent: "#8F1216",
  /** The calories over a photo, on `scrim` like `onScrim`: 6.8:1. */
  energyOnScrim: "#FF6363",

  /**
   * The dark laid over the app around the part the tour shows (TASK-266),
   * with an opacity: dark in both tones, so the part in the light stands
   * out on a light screen too.
   */
  scrim: "#0B0A08",
  /** The edge of the light on `scrim`. */
  onScrim: "#FFFFFF",

  /**
   * Strava's orange, for «Connect with Strava» only (TASK-187): Strava's
   * brand rules ask for it, and the user chose it. Nothing else of the app
   * is orange-filled.
   */
  strava: "#FC5200",
  /** Text on `strava`: white, as Strava's own button; semibold, 3:1. */
  onStrava: "#FFFFFF",

  /**
   * A day of skiing on its map, in the ski mode only (TASK-429, ADR-0357,
   * the user's choice): the descents in the brand yellow, solid, and the
   * lifts in a red lighter than `badge`, dashed. There the app draws no
   * route, so the yellow keeps one meaning; numbers on the lines and a
   * legend in words say it without the colours.
   */
  ski: {
    descent: "#FFD02B",
    lift: "#FF5A4E",
    /** The numbers on the lines: dark, as `onAccent`. */
    onLine: "#0B0A08",
  },
} as const;

/**
 * The colours a tone gives, and its brightness moves. The contrasts written
 * here are the dark tone's at its darkest; every tone at every step keeps
 * the minimums `palettes.test.ts` checks.
 */
export type Shade = {
  /** The app background: neutral, not blue. */
  readonly background: string;
  /** Cards, fields, the sheet over the map. */
  readonly surface: string;
  /** A surface that must sit above another one: the fill of a control. */
  readonly surfaceRaised: string;

  readonly border: string;
  /**
   * Borders that carry a control, not just a division: 4.3:1 on
   * `background`, so a button is seen as one in sunlight (TASK-086).
   */
  readonly borderStrong: string;

  readonly text: string;
  /** Labels and secondary lines; 7:1 on `background`. */
  readonly textMuted: string;
  /** The faintest readable text; 5.6:1 on `background`. Not for body copy. */
  readonly textFaint: string;

  /**
   * Something the user should know about the route that was produced — a
   * stretch without a pavement, a distance off target. Deliberately not
   * yellow, which already means "route".
   */
  readonly warning: string;
  /** A request that failed. */
  readonly error: string;
  /**
   * The calories, wherever they are shown (TASK-424 part C3, the user's
   * choice of 2026-11-10: «segnate con colore rosso in tutte»): 4.5:1 at
   * least on `background`, `surface` and `surfaceRaised`, at every step.
   */
  readonly energy: string;

  /** Where a moved route begins (ADR-0040). Cyan, so it never reads as route. */
  readonly startHere: string;

  /**
   * The runner on the map while running (TASK-431, ADR-0359): the ring
   * around the arrow and the cone of where the phone points. Blue, so it
   * reads neither as the route (yellow) nor as «Start here» (cyan).
   */
  readonly you: string;
  /** The tip of the north arrow (TASK-431): north at a glance. */
  readonly north: string;
  /**
   * A run day of a plan of the gym (TASK-433 C): the «RUN» mark beside the
   * yellow letters of the gym's days. The cyan of `startHere`, the user's
   * choice, kept as its own token so that each keeps one meaning.
   */
  readonly runDay: string;
  /**
   * The muscles an exercise of the gym works, lit on the body drawn beside
   * its figure (TASK-465, ADR-0376). A pink, so it reads neither as the
   * load (yellow) nor as the calories (red); 3:1 at least on `background`,
   * `surface` and `surfaceRaised`, and never the only sign: a main muscle
   * is filled, one that helps has an outline.
   */
  readonly muscle: string;
  /**
   * What was eaten, in «Nutrition» (TASK-489 part H, the user's choice of
   * 2026-11-26: «rosso e verde»): its ring, its columns of the week and the
   * dot beside its number, next to the red of what the body used
   * (`energy`). A green; 4.5:1 at least on `background`, `surface` and
   * `surfaceRaised`, and never the only sign: each has its label and its
   * number.
   */
  readonly food: string;

  /**
   * Protein, carbohydrates and fat, in «Nutrition» (TASK-489 part L,
   * ADR-0397): the three rings of a recipe and the three bars of the diary
   * (the user's choice of 2026-11-27, «Sì, stessi colori»). A blue, a violet
   * and a pink, so none reads as the route (yellow), the calories (red) or
   * what was eaten (green); 4.5:1 at least on `background`, `surface` and
   * `surfaceRaised`, 3:1 on `border` (a ring's track), and never the only
   * sign: each has its label and its number (`macroContrast.test.ts`).
   */
  readonly protein: string;
  readonly carbs: string;
  readonly fat: string;
  /**
   * The covers of the recipes' cards (TASK-489 part L): each recipe has one
   * of these tints, behind its dish and its calories. The text keeps 4.5:1
   * on every one, in every tone at every step.
   */
  readonly dish: {
    readonly amber: string;
    readonly tomato: string;
    readonly leaf: string;
    readonly sea: string;
    readonly plum: string;
    readonly sand: string;
  };
  /**
   * The groups of the stretching home (TASK-520, ADR-0415; the user's sketch
   * of 2026-11-27): a coral for the body, a violet for the moments of the
   * day, a light blue for the sports, a pink for intimacy and a green for
   * the rest. They are the same hues as `warning`, `carbs`, `runDay`,
   * `muscle` and `food`, kept as tokens of their own so that each of those
   * keeps its one meaning. A group's name, its icon and the halo behind its
   * figure: 4.5:1 at least on `background`, `surface` and `surfaceRaised`,
   * and never the only sign, each group has its name. The yellow stays on
   * «Start» alone.
   */
  readonly stretch: {
    readonly body: string;
    readonly moments: string;
    readonly sports: string;
    readonly intimacy: string;
    readonly more: string;
  };
  /**
   * The sections of the app (TASK-523, ADR-0417; the user's sketch of
   * 2026-11-27, «uno per sezione»): an apricot for «Draw», a violet for the
   * profile, a light blue for «Explore» and the account, a sand for the Feed
   * and the notifications, a green for the messages and the feedback. In
   * the dark tone, where a hue is one the app has already
   * (`stretch.moments`, `runDay`, `food`) the value is the same, kept as a
   * token of its own so that each keeps its one meaning. On a page's hero,
   * its rings and the icons of its cards, never on a long list: 3:1 at
   * least on `background`, `surface`, `surfaceRaised` and `border` (a
   * ring's track) in every tone, as a shape needs, and never the only sign.
   * In the dark tone they keep the 4.5:1 of words too. The light tone at its
   * brightest has them livelier (the user's choice of 2026-11-27, «Sì, più
   * vivi»), which words do not stand: there a group's name is written in
   * the text's colour (`../ui/tint`, `inkOn`; `sectionContrast.test.ts`).
   * The yellow stays the route's.
   */
  readonly section: {
    readonly draw: string;
    readonly profile: string;
    readonly explore: string;
    readonly feed: string;
    readonly messages: string;
  };
  /**
   * Three more hues, as the icons of the iPhone's «Settings» (TASK-523 part
   * E, ADR-0417; the user's «Sì, rosso arancio blu», 2026-12-01): a red for
   * the heart of «Favorites», an orange for the follow requests, a blue for
   * the followers. Where a section's colour would go (a filled square, a
   * veiled counter), with the same rules: 3:1 at least on `background`,
   * `surface`, `surfaceRaised`, `border` and on their own veil in every tone,
   * the 4.5:1 of words in the dark tone (`hueContrast.test.ts`). None is the
   * route's yellow, a warning, an error or the calories' red.
   */
  readonly hue: {
    readonly red: string;
    readonly orange: string;
    readonly blue: string;
  };
  /**
   * One colour per sport (TASK-523 part G, ADR-0417; the user's «Un colore
   * per sport» and «Sì, vanno bene», 2026-12-02): an ice blue for the snow
   * (ski, cross-country, snowshoes, ski touring and the ski mode), a teal for
   * the pool, an indigo for flying. Road, walking, cycling and open water
   * keep `section.draw`. On the hero, the rings, the squares, the veils and
   * the chosen item of an activity's end and of a sport's pages, never the
   * only sign. The rules of a section: 3:1 at least on `background`,
   * `surface`, `surfaceRaised`, `border` and on their own veil in every tone,
   * the 4.5:1 of words in the dark tone (`sportContrast.test.ts`). None is
   * a section, a hue, a warning, an error or the calories' red; the yellow
   * stays the route's.
   */
  readonly sport: {
    readonly snow: string;
    readonly pool: string;
    readonly air: string;
  };
  /**
   * «Ready today?» (TASK-603 part B2, ADR-0470; the user's «più colori stile
   * Apple e più premium», 2026-12-10): a green for «Train», an orange for
   * «Go easy», a violet for «Rest», on the ring of the score and the card's
   * veil; and one colour per signal on the page's rows: an indigo for sleep,
   * a pink for the heart, a cyan for the load, a mint for food, a magenta
   * for how one feels. Never the only sign: the word and each signal's name
   * are written beside it. 3:1 at least on `background`, `surface`,
   * `surfaceRaised`, `border` and on their own veils in every tone, the
   * 4.5:1 of words in the dark tone (`readinessContrast.test.ts`); where
   * they are written as words in the light tone, the text's colour stands
   * in (`../readiness/readinessColours`). The yellow stays the route's.
   */
  readonly readiness: {
    readonly train: string;
    readonly easy: string;
    readonly rest: string;
    readonly sleep: string;
    readonly heart: string;
    readonly load: string;
    readonly food: string;
    readonly feeling: string;
  };
  /**
   * The weather's line signs (TASK-510 part C, the user's «Un colore per
   * tipo», 2026-12-01): an amber for the sun (not the route's yellow), a
   * light grey for the clouds and the moon, a light blue for rain and
   * drizzle, an ice white for snow and sleet (a steel blue in the light
   * tone, where white would not show), a violet for thunder, a grey for fog.
   * Never the only sign: each sky has its own shape. 3:1 at least on
   * `surface` and `surfaceRaised` in every tone (`palettes.test.ts`).
   */
  readonly weather: {
    readonly sun: string;
    readonly cloud: string;
    readonly rain: string;
    readonly snow: string;
    readonly thunder: string;
    readonly fog: string;
  };

  readonly map: {
    readonly background: string;
    readonly water: string;
    readonly waterLine: string;
    /** Parks, wood, grass: present but quiet. */
    readonly green: string;
    /** Built-up land, a shade off the background. */
    readonly builtUp: string;
    readonly building: string;
    /** Service roads and paths. */
    readonly roadFaint: string;
    /** Residential streets: most of what a route runs on. */
    readonly roadMinor: string;
    /** Secondary and tertiary. */
    readonly roadMedium: string;
    /** Trunk, primary, motorway. */
    readonly roadMajor: string;
    readonly label: string;
    readonly labelHalo: string;
  };
  /**
   * One colour per kind of sport on the Live map (TASK-592 part D, ADR-0456;
   * the user's «Sì, questa», 2026-12-08): a dot, its zone and its sign in
   * the card take the colour of what the person is doing. The kinds are
   * those of `liveMap/sportColour.ts`. The same hues the app has already
   * (`section.draw` on foot, `food` on wheels, `runDay` on the water,
   * `sport.pool` on the field, `sport.snow`, `sport.air`, `carbs` for the
   * rest), kept as tokens of their own so that each of those can change
   * without moving the map. Never the only sign: the card names the
   * sport. 3:1 at least on the map's background, `background`, `surface`
   * and `surfaceRaised` in every tone (`liveMapContrast.test.ts`). The
   * yellow stays the route's, the pink is kept for the cheers.
   */
  readonly liveMap: {
    readonly foot: string;
    readonly wheels: string;
    readonly water: string;
    readonly field: string;
    readonly snow: string;
    readonly air: string;
    readonly other: string;
  };
};

/** Every colour of the app, in the tone chosen. */
export type Palette = typeof FIXED &
  Shade & {
    /**
     * A division drawn as thin as the screen allows (`../ui/Hairline`): the
     * text at a fifth of its strength, so it sits on the background and on
     * a card alike. The one translucent colour; the map never uses it.
     */
    readonly hairline: string;
  };

/**
 * Each tone at its darkest step and at its brightest (TASK-263, ADR-0231);
 * the steps between are mixed from the two, colour by colour. The dark
 * tone at its darkest is the app as it always was (ADR-0046), its greys
 * warmed a touch towards the yellow (TASK-339, ADR-0293: a grey with no hue
 * reads cold beside it); at its brightest, anthracite. The light tone goes
 * from a warm light grey to white; its warnings, errors and «Start here»
 * are darker, to read on it.
 */
export const SHADES: Readonly<
  Record<Tone, { readonly darkest: Shade; readonly brightest: Shade }>
> = {
  dark: {
    darkest: {
      background: "#0B0A08",
      surface: "#161411",
      surfaceRaised: "#2C2924",
      border: "#3D3934",
      borderStrong: "#7B746B",
      text: "#F6F3EC",
      textMuted: "#A49D93",
      textFaint: "#908980",
      warning: "#FF7A59",
      error: "#FF6B6B",
      energy: "#FF6363",
      startHere: "#4DD2FF",
      you: "#3D9BFF",
      north: "#FF5B4F",
      runDay: "#4DD2FF",
      muscle: "#FF6FB5",
      food: "#4FD08A",
      protein: "#6FA8FF",
      carbs: "#B892FF",
      fat: "#FF8AC4",
      dish: {
        amber: "#8A5A00",
        tomato: "#A8321F",
        leaf: "#2E6B2A",
        sea: "#1F5F7A",
        plum: "#6A3585",
        sand: "#6B5A3A",
      },
      stretch: {
        body: "#FF8A5C",
        moments: "#A99BFF",
        sports: "#4DD2FF",
        intimacy: "#FF6FB5",
        more: "#4FD08A",
      },
      section: {
        draw: "#F5A066",
        profile: "#A99BFF",
        explore: "#4DD2FF",
        feed: "#E3C596",
        messages: "#4FD08A",
      },
      hue: { red: "#FF6961", orange: "#FFA640", blue: "#5AA9FF" },
      sport: { snow: "#6CB4FF", pool: "#3DD6C3", air: "#8F8CFF" },
      readiness: {
        train: "#30D158",
        easy: "#FF9F0A",
        rest: "#BF8CFF",
        sleep: "#8E9BFF",
        heart: "#FF6B8B",
        load: "#5AC8FA",
        food: "#4FE0B6",
        feeling: "#F07AE8",
      },
      weather: {
        sun: "#FFB547",
        cloud: "#C9C4BB",
        rain: "#5CC8FF",
        snow: "#E3F1FF",
        thunder: "#B892FF",
        fog: "#A39C92",
      },
      map: {
        background: "#100F0C",
        water: "#101F29",
        waterLine: "#1D3C4E",
        green: "#141A12",
        builtUp: "#131210",
        building: "#1A1915",
        roadFaint: "#1F1D19",
        roadMinor: "#292722",
        roadMedium: "#34312B",
        roadMajor: "#3F3B34",
        label: "#908980",
        labelHalo: "#100F0C",
      },
      liveMap: {
        foot: "#F5A066",
        wheels: "#4FD08A",
        water: "#4DD2FF",
        field: "#3DD6C3",
        snow: "#6CB4FF",
        air: "#8F8CFF",
        other: "#B892FF",
      },
    },
    brightest: {
      background: "#2D2B27",
      surface: "#38352F",
      surfaceRaised: "#4D4942",
      border: "#5D5951",
      borderStrong: "#A09A90",
      text: "#F6F3EC",
      textMuted: "#C8C3BA",
      textFaint: "#BAB4AB",
      warning: "#FF9478",
      error: "#FF8A8A",
      energy: "#FFA3A3",
      startHere: "#6EDBFF",
      you: "#5AAEFF",
      north: "#FF7068",
      runDay: "#6EDBFF",
      muscle: "#FF8FC5",
      food: "#7BE3AA",
      protein: "#9CC4FF",
      carbs: "#CDB2FF",
      fat: "#FFB0D6",
      dish: {
        amber: "#915F08",
        tomato: "#B23E2B",
        leaf: "#387535",
        sea: "#2A6A85",
        plum: "#764191",
        sand: "#766545",
      },
      stretch: {
        body: "#FFA382",
        moments: "#C4BAFF",
        sports: "#6EDBFF",
        intimacy: "#FF9CCC",
        more: "#7BE3AA",
      },
      section: {
        draw: "#FFBC8F",
        profile: "#C4BAFF",
        explore: "#6EDBFF",
        feed: "#EED9B5",
        messages: "#7BE3AA",
      },
      hue: { red: "#FFA8A3", orange: "#FFC27A", blue: "#9CCBFF" },
      sport: { snow: "#91C7FF", pool: "#6EE0D2", air: "#BEBCFF" },
      readiness: {
        train: "#33DB6B",
        easy: "#FFAE52",
        rest: "#D9BDFA",
        sleep: "#BBC4FB",
        heart: "#FFB3C3",
        load: "#34CEF4",
        food: "#2FDAA7",
        feeling: "#F4AFEE",
      },
      weather: {
        sun: "#FFC266",
        cloud: "#DAD6CF",
        rain: "#7DD6FF",
        snow: "#EEF7FF",
        thunder: "#CDB3FF",
        fog: "#C2BCB2",
      },
      map: {
        background: "#2B2925",
        water: "#1F3A4B",
        waterLine: "#30586E",
        green: "#28332A",
        builtUp: "#2E2C28",
        building: "#37352F",
        roadFaint: "#3C3A34",
        roadMinor: "#484540",
        roadMedium: "#55524B",
        roadMajor: "#625E56",
        label: "#BAB4AB",
        labelHalo: "#2B2925",
      },
      liveMap: {
        foot: "#FFBC8F",
        wheels: "#7BE3AA",
        water: "#6EDBFF",
        field: "#6EE0D2",
        snow: "#91C7FF",
        air: "#BEBCFF",
        other: "#CDB2FF",
      },
    },
  },
  light: {
    darkest: {
      background: "#DDDAD3",
      surface: "#D1CEC7",
      surfaceRaised: "#C4C0B9",
      border: "#ADA9A2",
      borderStrong: "#6B655D",
      text: "#0B0A08",
      textMuted: "#4A4640",
      textFaint: "#55504A",
      warning: "#9A330A",
      error: "#A1221B",
      energy: "#8F1216",
      startHere: "#006E94",
      you: "#1565C0",
      north: "#C42F24",
      runDay: "#006E94",
      muscle: "#A8185F",
      food: "#095428",
      protein: "#0F3F8F",
      carbs: "#4B2696",
      fat: "#86174F",
      dish: {
        amber: "#F5C453",
        tomato: "#F59A80",
        leaf: "#A3D683",
        sea: "#84C8E6",
        plum: "#CDA3E8",
        sand: "#DDC59A",
      },
      stretch: {
        body: "#8A2E0A",
        moments: "#3F2FA3",
        sports: "#005370",
        intimacy: "#8F1552",
        more: "#095428",
      },
      section: {
        draw: "#7A3A08",
        profile: "#3F2FA3",
        explore: "#005370",
        feed: "#5E4712",
        messages: "#095428",
      },
      hue: { red: "#8E1A14", orange: "#7A3D00", blue: "#0A3F8A" },
      sport: { snow: "#114B8F", pool: "#00564E", air: "#454099" },
      readiness: {
        train: "#105B29",
        easy: "#7A4100",
        rest: "#6F12D9",
        sleep: "#1230F3",
        heart: "#A30023",
        load: "#06566B",
        food: "#0F5741",
        feeling: "#931589",
      },
      weather: {
        sun: "#7A4F00",
        cloud: "#4A4640",
        rain: "#005A7A",
        snow: "#2F5F80",
        thunder: "#5B34A0",
        fog: "#55504A",
      },
      map: {
        background: "#DAD7CF",
        water: "#9CC2D8",
        waterLine: "#6E9FBD",
        green: "#C6D6BC",
        builtUp: "#D2D0C9",
        building: "#C6C3BB",
        roadFaint: "#C9C7C0",
        roadMinor: "#BDBAB2",
        roadMedium: "#AFACA4",
        roadMajor: "#A19E95",
        label: "#5A554E",
        labelHalo: "#DAD7CF",
      },
      liveMap: {
        foot: "#7A3A08",
        wheels: "#095428",
        water: "#006E94",
        field: "#00564E",
        snow: "#114B8F",
        air: "#454099",
        other: "#4B2696",
      },
    },
    brightest: {
      background: "#FFFFFF",
      surface: "#F4F2ED",
      surfaceRaised: "#EAE7E1",
      border: "#D9D5CE",
      borderStrong: "#7B746B",
      text: "#0B0A08",
      textMuted: "#5C564F",
      textFaint: "#68625A",
      warning: "#B23C0B",
      error: "#B3261E",
      energy: "#B71C1C",
      startHere: "#007BA3",
      you: "#1460B8",
      north: "#C8352A",
      runDay: "#007BA3",
      muscle: "#B81D6A",
      food: "#0F6B35",
      protein: "#1A4FA8",
      carbs: "#5A2FB0",
      fat: "#9E1C5E",
      dish: {
        amber: "#FAD57A",
        tomato: "#F8B09B",
        leaf: "#B9E29E",
        sea: "#A0D6EE",
        plum: "#DAB9EF",
        sand: "#E8D5B0",
      },
      stretch: {
        body: "#A8380C",
        moments: "#4B39BF",
        sports: "#006A8F",
        intimacy: "#A51A60",
        more: "#0F6B35",
      },
      section: {
        draw: "#BA5B16",
        profile: "#7563E6",
        explore: "#007DAB",
        feed: "#9A6F21",
        messages: "#168649",
      },
      hue: { red: "#D42A20", orange: "#B85400", blue: "#0062CC" },
      sport: { snow: "#1A70D6", pool: "#00877A", air: "#6A62EC" },
      readiness: {
        train: "#1E8038",
        easy: "#C24E00",
        rest: "#8944AB",
        sleep: "#5856D6",
        heart: "#D30F45",
        load: "#0071A4",
        food: "#0C817B",
        feeling: "#B5179E",
      },
      weather: {
        sun: "#9A5B00",
        cloud: "#5C564F",
        rain: "#00739E",
        snow: "#3E6F96",
        thunder: "#7240C0",
        fog: "#68625A",
      },
      map: {
        background: "#F5F4F0",
        water: "#B5D6E8",
        waterLine: "#86B6D2",
        green: "#DDE9D4",
        builtUp: "#EEEDE8",
        building: "#E2E0D9",
        roadFaint: "#E3E1DB",
        roadMinor: "#D6D4CD",
        roadMedium: "#C9C6BE",
        roadMajor: "#BBB8AF",
        label: "#68625A",
        labelHalo: "#F5F4F0",
      },
      liveMap: {
        foot: "#BA5B16",
        wheels: "#0F6B35",
        water: "#007BA3",
        field: "#00877A",
        snow: "#1A70D6",
        air: "#6A62EC",
        other: "#5A2FB0",
      },
    },
  },
};

/** `from` and `to` mixed: 0 is `from`, 1 is `to`. */
function mixHex(from: string, to: string, share: number): string {
  const channel = (at: number) =>
    Math.round(
      parseInt(from.slice(at, at + 2), 16) * (1 - share) +
        parseInt(to.slice(at, at + 2), 16) * share,
    )
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

function mixShade(from: Shade, to: Shade, share: number): Shade {
  const mixed = {} as Record<string, unknown>;
  for (const key of Object.keys(from) as (keyof Shade)[]) {
    const [a, b] = [from[key], to[key]];
    mixed[key] =
      typeof a === "string" && typeof b === "string"
        ? mixHex(a, b, share)
        : mixShade(a as unknown as Shade, b as unknown as Shade, share);
  }
  return mixed as Shade;
}

/**
 * The yellow as a section's colour in the black-and-yellow look (TASK-666,
 * ADR-0485), at each tone's darkest step and at its brightest. In the dark
 * tone it is the brand yellow at every step: 4.5:1 at least on `background`,
 * `surface` and `surfaceRaised`, so a group's name is written in it. On the
 * light tone that yellow is 1.5:1 on white, neither a word nor a shape: there
 * the section is an ochre of the same hue, 3:1 at least on `background`,
 * `surface`, `surfaceRaised`, `border` and its own veil at every step, and
 * the words stay in the text's colour (`../ui/tint`, `inkOn`), as the
 * sections of ADR-0417 already do (`blackYellowContrast.test.ts`).
 */
export const sectionYellow: Readonly<
  Record<Tone, { readonly darkest: string; readonly brightest: string }>
> = {
  dark: { darkest: FIXED.accent, brightest: FIXED.accent },
  light: { darkest: "#604600", brightest: "#946C00" },
};

/**
 * `palette` in the black-and-yellow look: the five sections and the two
 * hues that stand where a section's colour would (`hue.orange`,
 * `hue.blue`) are the yellow. `hue.red` stays: it is the heart of «Like».
 * Nothing else changes: the colours of the data and of the sports are the
 * user's earlier choices.
 */
function inBlackAndYellow(palette: Palette, tone: Tone, share: number): Palette {
  const { darkest, brightest } = sectionYellow[tone];
  const yellow = mixHex(darkest, brightest, share);
  return {
    ...palette,
    section: {
      draw: yellow,
      profile: yellow,
      explore: yellow,
      feed: yellow,
      messages: yellow,
    },
    hue: { ...palette.hue, orange: yellow, blue: yellow },
  };
}

/**
 * Every colour of the app in `choice`'s tone, at its step, with the
 * black-and-yellow look on or off (TASK-666, ADR-0485). Off, it is the
 * palette as it was before, value by value (`blackYellow.test.ts`).
 */
export function paletteIn(choice: ToneChoice, blackYellow: boolean): Palette {
  const { darkest, brightest } = SHADES[choice.tone];
  const share = stepOf(choice) / (BRIGHTNESS_STEPS - 1);
  const shade = mixShade(darkest, brightest, share);
  // `#RRGGBBAA`: the text at 20 %.
  const palette: Palette = { ...FIXED, ...shade, hairline: `${shade.text}33` };
  return blackYellow ? inBlackAndYellow(palette, choice.tone, share) : palette;
}

/**
 * Every colour of the app in `choice`'s tone, at its step. One argument
 * only, so it can be handed to `map`: the look comes from the switch
 * (`./blackYellow`).
 */
export function paletteOf(choice: ToneChoice): Palette {
  return paletteIn(choice, BLACK_YELLOW_ON);
}

/**
 * The tone chosen in «Settings», read once as the app loads: the styles
 * take their colours when their files load, so a new choice shows when the
 * app is opened again (`../settings/ToneSetting`).
 */
export const tone: ToneChoice = loadToneChoice();

export const color: Palette = paletteOf(tone);

/**
 * The phone's status bar: light on the dark tone, dark on the light one, so
 * the clock and the battery read.
 */
export const statusBarStyle: "light" | "dark" = tone.tone === "dark" ? "light" : "dark";

/**
 * How much of the glass is the tone's background (TASK-469, ADR-0383).
 * The app has no blur without a native module, so whatever lies under the
 * glass shows through as it is: at 88 % the text and the secondary text on
 * it keep 4.5:1 even over a white photo in the dark tone and a black one in
 * the light tone, at every step (`glass.test.ts`). The glass reads by its
 * rim of light and its shadow more than by what shows through.
 */
export const GLASS_VEIL = 0.88;

/**
 * How much of the tone's background is laid over the phone's real glass
 * (TASK-469 part B, the user's choice of 2026-11-26, «Prova la velatura»).
 * The real glass lightens and darkens with what is behind it, and what the
 * app draws on it keeps its own colour: in the simulator the icons of the
 * tab bar fell to 1.8:1 over a white photo in the dark tone. With this
 * tint, and everything on the glass in the full text colour, they keep
 * 4.5:1 there, and the glass still lets what is behind be seen.
 *
 * The least share: a tone whose background is lighter (the dark tone at
 * its brighter steps) takes a little more, see `realTintShare`.
 */
export const REAL_GLASS_TINT = 0.6;

/**
 * How much more of the tone's background a sheet of real glass takes than
 * the tab bar (TASK-469 B4, the user's choice of 2026-11-27, «Sì,
 * avanti»). A sheet holds running text and its secondary text: with the
 * bar's tint the comments kept 10:1 over a white photo in the dark tone,
 * but «Reply» and the time fell just short, at 4.3–4.4:1.
 */
export const REAL_GLASS_SHEET_EXTRA = 0.1;

/** The colours of the glass in a tone (TASK-469, ADR-0383). */
export type GlassColors = {
  /** The tint: the tone's background. */
  readonly tint: string;
  /** How much of the tint covers what lies under: `GLASS_VEIL`. */
  readonly veil: number;
  /** The tint at `veil`, as `#RRGGBBAA`: the face of the glass. */
  readonly fill: string;
  /** The light caught by the top edge. */
  readonly rimTop: string;
  /** The thin edge all round. */
  readonly rim: string;
  /** The soft shadow the glass casts under it. */
  readonly shadow: string;
  /** What marks the chosen thing on the glass: the text, faint. Never yellow. */
  readonly selected: string;
  /** Over the phone's real glass: the tint at `REAL_GLASS_TINT`, as
   * `#RRGGBBAA`. Never yellow. */
  readonly realTint: string;
  /** Over the real glass of a sheet: the tint `REAL_GLASS_SHEET_EXTRA`
   * stronger, still under the veil. Never yellow. */
  readonly realSheetTint: string;
};

/** `share` (0–1) as the two hex digits of an alpha. */
function alphaHex(share: number): string {
  return Math.round(share * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

/** The relative luminance of `#RRGGBB`, as WCAG counts it. */
function luminanceOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast of `text` on `tint` laid at `alpha` (0–1) over `under`. */
function contrastOnTint(
  text: string,
  tint: string,
  alpha: number,
  under: string,
): number {
  const seen = [1, 3, 5]
    .map((at) =>
      Math.round(
        parseInt(tint.slice(at, at + 2), 16) * alpha +
          parseInt(under.slice(at, at + 2), 16) * (1 - alpha),
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
  const [light, dark] = [luminanceOf(text), luminanceOf(`#${seen}`)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

/**
 * How much of `palette`'s background goes over the phone's real glass:
 * `REAL_GLASS_TINT`, or the least share above it at which the text keeps
 * 4.5:1 on the tint alone over a white photo and over a black one. Never
 * more than the veil of part A, where it always does.
 */
function realTintShare(palette: Palette): number {
  for (let percent = REAL_GLASS_TINT * 100; percent < GLASS_VEIL * 100; percent += 2) {
    const alpha = Math.round((percent / 100) * 255) / 255;
    const holds = ["#FFFFFF", "#000000"].every(
      (under) => contrastOnTint(palette.text, palette.background, alpha, under) >= 4.5,
    );
    if (holds) {
      return percent / 100;
    }
  }
  return GLASS_VEIL;
}

/**
 * The glass of `choice`'s tone. Dark: a white rim, brighter on top, and a
 * deep shadow. Light: a near-white top rim, an edge of the text at 8 % and
 * a light shadow. The shadow is `scrim` in both, as the rest of the dark.
 */
export function glassOf(choice: ToneChoice): GlassColors {
  const palette = paletteOf(choice);
  const dark = choice.tone === "dark";
  return {
    tint: palette.background,
    veil: GLASS_VEIL,
    fill: `${palette.background}${alphaHex(GLASS_VEIL)}`,
    rimTop: dark ? `#FFFFFF${alphaHex(0.22)}` : `#FFFFFF${alphaHex(0.95)}`,
    rim: dark ? `#FFFFFF${alphaHex(0.08)}` : `${palette.text}${alphaHex(0.08)}`,
    shadow: `${FIXED.scrim}${alphaHex(dark ? 0.55 : 0.16)}`,
    selected: `${palette.text}${alphaHex(0.12)}`,
    realTint: `${palette.background}${alphaHex(realTintShare(palette))}`,
    realSheetTint: `${palette.background}${alphaHex(
      Math.min(realTintShare(palette) + REAL_GLASS_SHEET_EXTRA, GLASS_VEIL - 0.02),
    )}`,
  };
}

/** The glass in the tone the app is shown in. */
export const glass: GlassColors = glassOf(tone);

/** Spacing, in the 4 px steps the layouts are built on. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  /** A card whose face is a photo or a drawing (TASK-339). */
  xl: 20,
  /** Sheets that rise from the bottom edge. */
  sheet: 26,
  /** A card of the glass look «Capsula» (TASK-469, ADR-0383). */
  card: 28,
  /** A group of rows of the glass look, as in «Settings» (TASK-469 A6). */
  group: 24,
  pill: 999,
} as const;

export const fontSize = {
  /** Section labels, uppercase and letter-spaced. */
  label: 11,
  detail: 12,
  small: 13,
  body: 15,
  input: 16,
  /** A title over a photo, the first line of an empty state (`font.heading`). */
  heading: 20,
  title: 25,
  /** The distance on the result: the number people look for. */
  display: 40,
  /** The kilometres of a run in progress, read at arm's length while
   * running (TASK-169). */
  hero: 88,
} as const;

export const fontWeight = {
  light: "300",
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

/**
 * Letter-spacing by size (TASK-339, ADR-0293): large text is set a little
 * tighter, as display faces are; the uppercase labels a little wider, so
 * they read as labels and not as shouting. In points.
 */
export const tracking = {
  display: -1,
  title: -0.6,
  heading: -0.3,
  cardTitle: -0.2,
  label: 1.2,
} as const;

/**
 * The text styles of the app (TASK-339, ADR-0293): a size, a weight, its
 * tracking and its line height together, so a screen spreads one and adds
 * the colour. Titles are large and light, not bold: the weight is kept for
 * the yellow controls and for the kilometres of a run, read at arm's length
 * (`fontSize.hero`). Numbers that must line up add `fontVariant:
 * ["tabular-nums"]` where they are drawn.
 */
const FONT = {
  /** The number people look for: the distance on the result. */
  display: {
    fontSize: 44,
    fontWeight: fontWeight.light,
    letterSpacing: tracking.display,
    lineHeight: 50,
  },
  /** The name of a page: the header, the top of a sub-page. */
  title: {
    fontSize: 30,
    fontWeight: fontWeight.regular,
    letterSpacing: tracking.title,
    lineHeight: 36,
  },
  /** A title over a photo, the first line of an empty state. */
  heading: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.medium,
    letterSpacing: tracking.heading,
    lineHeight: 26,
  },
  /** The title of a card. */
  cardTitle: {
    fontSize: 17,
    fontWeight: fontWeight.medium,
    letterSpacing: tracking.cardTitle,
    lineHeight: 22,
  },
  body: { fontSize: fontSize.body, fontWeight: fontWeight.regular, lineHeight: 22 },
  small: { fontSize: fontSize.small, fontWeight: fontWeight.regular, lineHeight: 18 },
  detail: { fontSize: fontSize.detail, fontWeight: fontWeight.regular, lineHeight: 16 },
  /** Section labels; uppercase where they are written, as before. */
  label: {
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: tracking.label,
    lineHeight: 14,
  },
} as const;

/**
 * The same scale in the black-and-yellow look (TASK-666, ADR-0485; the
 * user's choice of 2026-12-22): titles and numbers bold, where ADR-0293 had
 * them large and light. Sizes, tracking and line heights stay, so nothing
 * moves on a page.
 */
const FONT_BOLD = {
  ...FONT,
  display: { ...FONT.display, fontWeight: fontWeight.bold },
  title: { ...FONT.title, fontWeight: fontWeight.bold },
  heading: { ...FONT.heading, fontWeight: fontWeight.bold },
  cardTitle: { ...FONT.cardTitle, fontWeight: fontWeight.semibold },
} as const;

/** The text styles with the black-and-yellow look on or off. */
export function fontOf(blackYellow: boolean): typeof FONT | typeof FONT_BOLD {
  return blackYellow ? FONT_BOLD : FONT;
}

/** The text styles of the app: the look comes from the switch (`./blackYellow`). */
export const font = fontOf(BLACK_YELLOW_ON);

/**
 * How the app moves (TASK-339, ADR-0293; springs TASK-388, ADR-0329): short,
 * and what moves settles on a spring that passes its mark by a hair, as
 * iOS does, never elastic. Durations in milliseconds.
 */
export const motion = {
  /** A control under the finger (`../ui/Tap`): this much smaller and dimmer,
   * in `pressMs`; let go, it comes back on `spring.snappy`. */
  pressScale: 0.97,
  pressOpacity: 0.85,
  pressMs: 120,
  /** The release before the springs: `Tap` no longer uses it; it goes once
   * the pull requests still open that read it are in (TASK-388). */
  releaseMs: 180,
  /**
   * The app's springs, for `Animated.spring` through `../ui/motion` only: no
   * screen makes up its own. Mass 1. In the words of SwiftUI, `response` is
   * 2π/√stiffness and the damping fraction damping/(2√stiffness):
   * - `snappy`, ~0.38 s, passes its mark by ~2.5%: a control let go, the
   *   tab bar's capsule, an icon taking its tab;
   * - `smooth`, ~0.48 s, passes by less than 0.1%: a sheet, a page;
   * - `island`, ~0.5 s, passes by ~1.7%: the island opening and closing.
   */
  spring: {
    snappy: { stiffness: 270, damping: 25, mass: 1 },
    smooth: { stiffness: 170, damping: 24, mass: 1 },
    island: { stiffness: 160, damping: 20, mass: 1 },
    /** ~0.39 s, critically damped, never passes its mark: the tab bar,
     * where a bounce at every change of page read as clunky (TASK-388 A2).
     * It has taken over from `snappy` there. */
    glide: { stiffness: 256, damping: 32, mass: 1 },
  },
  /** Something arriving on screen: a fade, rising this many points. */
  appearMs: 220,
  appearRise: 6,
  /** A sheet rising from the bottom edge. */
  sheetMs: 280,
} as const;

/**
 * The smallest a control may be. Anything the user taps while moving, with wet
 * fingers, is at least this tall.
 */
export const MIN_TAP_SIZE = 44;

/** The run drawn over its route (TASK-113): thin and light, so the yellow
 * of the plan shows on both sides where the run followed it. */
export const track = {
  color: color.text,
  width: 2,
  opacity: 0.9,
} as const;

/** The places a themed route passes by (TASK-129): light dots with their
 * name; those it does not reach, fainter and unnamed. */
export const stop = {
  passed: color.text,
  missed: color.textFaint,
  outline: color.map.background,
  radius: 6,
  label: color.text,
  halo: color.map.background,
} as const;

/** The other routes to choose from (TASK-093): thin and grey, under the
 * chosen one, so yellow still means the route that will be run. */
export const otherRoute = {
  color: color.textFaint,
  width: 2.5,
  opacity: 0.8,
} as const;

/**
 * The shape asked for, as the search placed it (TASK-442): a thin dotted
 * line under the route, so the eye can tell how much the route looks like
 * it; and the same outline over the map while the route is drawn, breathing
 * between two opacities with a dot going round it. Never yellow, which is
 * the route's; thinner and lighter than the other routes to choose from.
 */
export const shapeGhost = {
  color: color.text,
  width: 1.5,
  opacity: 0.55,
  /** Dash and gap, in line widths (MapLibre's `line-dasharray`). */
  dash: [2, 2],
  /** While the route is drawn: the line over the map, in points, and the
   * two opacities it breathes between, one way in `breathMs`. */
  waitWidth: 2,
  waitDim: 0.35,
  waitBright: 0.8,
  breathMs: 1400,
  /** The dot going round the outline, in points across, and one lap. */
  pen: 8,
  lapMs: 5000,
} as const;

/** The route drawn on the map. */
export const route = {
  color: color.accent,
  width: 5,
  opacity: 0.95,
} as const;

/** A dark line under the route's, wider, so it shows as an edge. */
export type RouteCasing = {
  readonly color: string;
  readonly width: number;
  readonly opacity: number;
};

/**
 * The route's edge in a tone (TASK-263, ADR-0231): on the light map the
 * yellow is as light as the streets and does not read alone, so it runs
 * on a dark edge, the dark of text on yellow. The dark map needs none.
 */
export function routeCasingOf(shown: Tone): RouteCasing | null {
  return shown === "light"
    ? { color: color.onAccent, width: route.width + 3, opacity: 0.85 }
    : null;
}

/** The route's edge in the tone the app is shown in. */
export const routeCasing = routeCasingOf(tone.tone);

/** The route still to run while running it (TASK-224): the route's yellow
 * and width, dashed, blinking in steps between bright and dim. Never off,
 * so the way ahead reads in the dim beat too; the part run stays `route`.
 * Yellow and blinking, unlike the grey walks between letters (`walk`) and
 * the dark on-foot dashes (`onFoot`), which keep still. */
export const routeAhead = {
  color: route.color,
  width: route.width,
  opacity: route.opacity,
  /** The opacity of the dim beat. */
  dimOpacity: 0.3,
  /** Dash and gap, in line widths (MapLibre's `line-dasharray`). */
  dash: [2, 1.5],
  /** How long each beat lasts, bright or dim, in milliseconds. */
  beatMs: 700,
} as const;

/** The walks of a word with the pen up (TASK-198): the way from one letter
 * to the next, followed but not drawn. Dashed and grey, under the route, so
 * the letters alone are yellow and the word still reads. */
export const walk = {
  color: color.textMuted,
  width: 3,
  opacity: 0.9,
  /** Dash and gap, in line widths (MapLibre's `line-dasharray`). */
  dash: [2, 1.5],
} as const;

/** The stretches of a bike route walked with the bike on foot (TASK-206,
 * ADR-0167): dark dashes over the yellow route, which stays whole, since
 * they are part of the drawing. Dark as text on yellow (`onAccent`), and
 * not grey, the colour of the walks between letters. */
export const onFoot = {
  color: color.onAccent,
  width: 2,
  opacity: 0.9,
  /** Dash and gap, in line widths (MapLibre's `line-dasharray`). */
  dash: [1.5, 1.5],
} as const;

/**
 * The colours of a shared post (TASK-529, ADR-0425): eight lively ones in
 * the manner of Apple's, for the picture's ground and its line. Each has two
 * shades: `vivid`, the ground itself and the line on a dark ground; `deep`,
 * the line on a light ground, where the vivid one would not stand out. The
 * picture is for whoever sees it, so these are the same in every tone of the
 * app. `shareContrast.test.ts` keeps the words at 4.5:1 on every ground and
 * every line offered at 3:1.
 */
export const shareColour = {
  yellow: { vivid: FIXED.accent, deep: "#6E5300" },
  orange: { vivid: "#FF9F0A", deep: "#A63F00" },
  pink: { vivid: "#FF8FB8", deep: "#B0124F" },
  purple: { vivid: "#B57BFF", deep: "#5E2BB0" },
  blue: { vivid: "#409CFF", deep: "#004FB8" },
  lightBlue: { vivid: "#7CC4FF", deep: "#005F87" },
  green: { vivid: "#8EE08A", deep: "#196B2C" },
  white: { vivid: "#FFFFFF", deep: "#FFFFFF" },
} as const;

export type ShareColour = keyof typeof shareColour;

/** The words of a shared post on a coloured ground: dark on a light one,
 * light on a dark one; and the black its line can take. */
export const shareInk = {
  dark: FIXED.onAccent,
  light: "#FFFFFF",
} as const;

/** The post's «Night» and «Day» grounds and their words: the video's
 * palettes (`share/videoStyle`), the dark tone at its darkest and the light
 * one at its brightest. */
export const shareNight = {
  ground: SHADES.dark.darkest.background,
  ink: SHADES.dark.darkest.text,
} as const;

export const shareDay = {
  ground: SHADES.light.brightest.background,
  ink: SHADES.light.brightest.text,
} as const;

/**
 * The colours a run's video can draw its line in, the runner's choice in
 * «Edit video» (TASK-408, ADR-0339): the route's yellow (`accent`, of the
 * video's own palette), then four light ones that read on the dark map and,
 * on their dark edge, on the light one. They are a post's (`shareColour`).
 */
export const videoLine = {
  lightBlue: shareColour.lightBlue.vivid,
  pink: shareColour.pink.vivid,
  green: shareColour.green.vivid,
  white: shareColour.white.vivid,
} as const;

/**
 * The prizes of the shape game (TASK-423 part E, ADR-0351): the ring of each
 * collection's frame, one colour per collection, light enough to read on the
 * dark surfaces and on a photo; and the silver and gold of the editions.
 * Never alone: a frame always has its collection's name, an edition its word.
 */
export const gamePrize = {
  frame: {
    geometry: "#FFD02B",
    animals: "#F2A65A",
    sea: "#4FB3E8",
    sky: "#9BB8FF",
    nature: "#7DD87A",
    city: "#C9A0FF",
    milestones: "#FF7A7A",
    seasons: "#FF9ED2",
    legends: "#E8C76A",
    greece: "#7FD6C8",
  },
  silver: "#C7CDD6",
  gold: "#E8B23A",
} as const;

/**
 * The climb's colours on a flight's track (TASK-479 part A1, ADR-0388): a
 * fixed scale from −3 to +3 m/s, the same on every flight. Sinking blue,
 * level a warm grey, climbing the brand yellow up to red; each reads on
 * the dark and the light map. The numbers say the climb: the colour only
 * shows where it was.
 */
export const vario = {
  /** −3 m/s and less. */
  sinkStrong: "#3D6BFF",
  /** −1 m/s. */
  sink: "#7DB8FF",
  /** 0 m/s. */
  level: "#A8A196",
  /** +1 m/s. */
  climb: "#FFD02B",
  /** +3 m/s and more. */
  climbStrong: "#FF4D2E",
} as const;

/**
 * A QR code's modules (TASK-479 part D4, ADR-0388): dark on light in either
 * tone of the app, as the readers want, with the most contrast there is.
 */
export const qrCode = {
  dark: "#000000",
  light: "#FFFFFF",
} as const;

/**
 * The tiles of the run's «Data» page (TASK-528, ADR-0424): each a dark
 * glass tinted with its own colour, its number in white and its name in
 * the colour, so the page reads in the sun in either tone. The colours a
 * tile can take, by name; a theme is an order of them, the first tile
 * taking the first. No brand yellow: that is the route's (ADR-0046); the
 * calories keep their red (`energyOnScrim`, TASK-424 part C3).
 */
export const runTileSwatch = {
  violet: "#A78BFA",
  teal: "#2DD4BF",
  pink: "#F472B6",
  sky: "#38BDF8",
  lime: "#A3E635",
  indigo: "#818CF8",
  coral: "#FB7185",
  magenta: "#E879F9",
  peach: "#FDBA74",
  mint: "#6EE7B7",
  blue: "#60A5FA",
  cyan: "#22D3EE",
  green: "#4ADE80",
  red: FIXED.energyOnScrim,
  silver: "#D4D4D8",
  white: "#FFFFFF",
} as const;

export type RunTileSwatch = keyof typeof runTileSwatch;

/** The themes of the tiles, by name: the colours in the order the tiles
 * take them, again from the first after the last. */
export const runTileThemes = {
  aurora: ["violet", "teal", "pink", "sky", "lime", "indigo"],
  sunset: ["coral", "magenta", "peach", "pink", "violet", "red"],
  ocean: ["sky", "teal", "indigo", "mint", "blue", "cyan"],
  lime: ["lime", "green", "mint", "teal", "cyan", "lime"],
  mono: ["white", "silver"],
} as const satisfies Record<string, readonly RunTileSwatch[]>;

export type RunTileTheme = keyof typeof runTileThemes;

/** The dark under every tile's tint: the app's dark, as `scrim`. */
const RUN_TILE_BASE = FIXED.scrim;
/** How much of its colour a tile's face takes over the dark. */
export const RUN_TILE_TINT = 0.3;

/** The colours of one tile. */
export type RunTileFace = {
  /** The face: the colour at `RUN_TILE_TINT` over the dark, opaque. */
  fill: string;
  /** The edge all round: the colour, half seen. */
  rim: string;
  /** The light caught by the top edge, as the glass of TASK-469. */
  rimTop: string;
  /** The tile's name: its colour, lighter where it would not read. */
  label: string;
  /** The number: white. */
  value: string;
};

/** `a` and `b` mixed, `share` of `a`, as `#RRGGBB`. */
function blendHex(a: string, b: string, share: number): string {
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(
        parseInt(a.slice(at, at + 2), 16) * share +
          parseInt(b.slice(at, at + 2), 16) * (1 - share),
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

/** The contrast of two opaque colours, as WCAG counts it. */
export function contrastOf(a: string, b: string): number {
  const [light, dark] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** A tile's colours for `swatch`. Its name keeps 4.5:1 on the face: a
 * colour too dark for it is taken towards white, a tenth at a time. */
export function runTileFaceOf(swatch: RunTileSwatch): RunTileFace {
  const hue = runTileSwatch[swatch];
  const fill = blendHex(hue, RUN_TILE_BASE, RUN_TILE_TINT);
  let label: string = hue;
  for (let lift = 0.1; contrastOf(label, fill) < 4.5 && lift <= 1; lift += 0.1) {
    label = blendHex("#FFFFFF", hue, lift);
  }
  return {
    fill,
    rim: `${hue}${alphaHex(0.5)}`,
    rimTop: `#FFFFFF${alphaHex(0.22)}`,
    label,
    value: "#FFFFFF",
  };
}
