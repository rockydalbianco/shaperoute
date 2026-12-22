import {
  type NativeLiveActivity,
  nativeLiveActivity,
} from "../../modules/live-activity";
import { t } from "../i18n";
import { type LiveTile, liveTilesNow, subscribeLiveTiles } from "../runTiles/liveTiles";
import { appLanguage } from "../i18n/language";
import type { Language } from "../i18n/languages";
import { color, type Palette } from "../theme/tokens";
import { nearDistanceLabel } from "../units/format";
import { appUnits, type Units } from "../units/units";
import { wordsOf } from "../voice/words";
import { type Navigation, remainingM, upcoming } from "./navigator";
import { ARROWS, distanceLabel } from "./phrases";
import { compassPoint, share } from "./runStats";
import { upcomingOnWay } from "./wayBackShown";

/**
 * The run's directions as an iOS Live Activity (TASK-401 part B, ADR-0335):
 * on the lock screen and in the Dynamic Island, with the turn's arrow, the
 * way to it and the banner's words, and a bar with the drawing done and the
 * way left (the user's «Solo la guida»). At the end it says so and goes
 * after five minutes; stopped before, it goes at once («Riepilogo per
 * qualche minuto»). Every word and colour is the app's: the widget only lays
 * them out.
 *
 * Since TASK-528 part B (ADR-0424, the user's «Sempre, anche corsa libera»
 * and «I primi riquadri di Dati»), on a build whose widget draws them, it
 * also shows the first tiles of «Data» in their colours, and a run without
 * a route has one too, with the tiles alone. An older build (an update over
 * the 1.2.0) keeps the directions alone, along a route only.
 */

/** How long the end stays on the lock screen after arriving. */
export const ARRIVED_STAYS_S = 5 * 60;

/** At most one update a second: each one wakes the widget. */
export const UPDATE_EVERY_MS = 1000;

/** What the widget shows, as MuWRunAttributes.ContentState reads it. */
export type LiveState = {
  sign: string;
  distance: string;
  instruction: string;
  done: number;
  drawn: string;
  left: string;
  arrived: boolean;
  off: boolean;
  /** The first tiles of «Data» (TASK-528 B), on a build that draws them. */
  tiles?: LiveTile[];
  /** False on a run without a route, whose activity has the tiles alone. */
  route?: boolean;
};

/** The app's colours the widget uses, from the tokens. */
export type LiveColors = {
  accent: string;
  onAccent: string;
  surface: string;
  text: string;
  textMuted: string;
  warning: string;
};

const OFF_SIGN = "⚠";
const ARRIVED_SIGN = "✓";

export function liveColorsOf(palette: Palette = color): LiveColors {
  return {
    accent: palette.accent,
    onAccent: palette.onAccent,
    surface: palette.surface,
    text: palette.text,
    textMuted: palette.textMuted,
    warning: palette.warning,
  };
}

/** What the widget shows for `navigation`, written as the banner writes it. */
export function liveStateOf(
  navigation: Navigation,
  language: Language = appLanguage(),
  units: Units = appUnits(),
): LiveState {
  const total = navigation.along[navigation.along.length - 1] ?? 0;
  // In whole percents, as written under the bar: a few metres more is not
  // a new state to send.
  const percent = navigation.arrived
    ? 100
    : Math.round(share(navigation.alongM, total) * 100);
  const base = {
    done: percent / 100,
    drawn: t("{percent}% drawn", { percent }),
    left: t("{distance} left", {
      distance: nearDistanceLabel(
        navigation.arrived ? 0 : remainingM(navigation),
        units,
      ),
    }),
    arrived: navigation.arrived,
    off: false,
  };
  if (navigation.arrived) {
    return {
      ...base,
      sign: ARRIVED_SIGN,
      distance: "",
      instruction: t("You have arrived."),
    };
  }
  if (navigation.offRoute) {
    // The next turn of the way back on the streets, as the banner, the
    // voice and the notification say it (TASK-314 B, ADR-0274); without one,
    // how far the route is and which way.
    const turn = navigation.wayBack ? upcomingOnWay(navigation.wayBack) : null;
    if (turn !== null) {
      return {
        ...base,
        off: true,
        sign: ARROWS[turn.direction.turn],
        distance: distanceLabel(turn.inM, units),
        instruction: wordsOf(language, units).direction(turn.direction),
      };
    }
    const rejoin = navigation.rejoin ?? null;
    return {
      ...base,
      off: true,
      sign: OFF_SIGN,
      distance:
        rejoin === null
          ? ""
          : `${distanceLabel(rejoin.distanceM, units)} ${t(compassPoint(rejoin.bearingDeg))}`,
      instruction: t("Off the route"),
    };
  }
  const next = upcoming(navigation);
  if (next === null) {
    return {
      ...base,
      sign: ARROWS.straight,
      distance: "",
      instruction: t("Follow the route to the end."),
    };
  }
  return {
    ...base,
    sign: ARROWS[next.direction.turn],
    distance: distanceLabel(next.inM, units),
    instruction: wordsOf(language, units).direction(next.direction),
  };
}

/** Whether this build's widget draws the tiles (TASK-528 B): a function
 * the module has only from that build. */
export function drawsTiles(native: NativeLiveActivity): boolean {
  return typeof native.supportsTiles === "function" && native.supportsTiles();
}

/** The state of a run without a route: the tiles alone. */
export function freeLiveState(tiles: LiveTile[] = liveTilesNow()): LiveState {
  return {
    sign: "",
    distance: "",
    instruction: "",
    done: 0,
    drawn: "",
    left: "",
    arrived: false,
    off: false,
    route: false,
    tiles,
  };
}

/** Sends the states to the widget, at most one a second unless `urgent`. */
function liveSender(native: NativeLiveActivity, first: LiveState, now: () => number) {
  let sent = JSON.stringify(first);
  let sentMs = now();
  let ended = false;
  return {
    get ended() {
      return ended;
    },
    send(state: LiveState, urgent = false) {
      if (ended) {
        return;
      }
      const json = JSON.stringify(state);
      if (json === sent || (!urgent && now() - sentMs < UPDATE_EVERY_MS)) {
        return;
      }
      sent = json;
      sentMs = now();
      void native.update(json).catch(() => {});
    },
    end(state: LiveState, staysS: number) {
      if (ended) {
        return;
      }
      ended = true;
      void native.end(JSON.stringify(state), staysS).catch(() => {});
    },
    last(): LiveState {
      return JSON.parse(sent) as LiveState;
    },
  };
}

export type LiveActivityRun = {
  /** After each fix. */
  update: (navigation: Navigation) => void;
  /** The run is over: arrived, the end stays a while; stopped, it goes. */
  end: (navigation: Navigation) => void;
};

/**
 * Starts the Live Activity of a run along a route; null where the phone has
 * none (no module in this build, or turned off by the user), and the
 * notification of part A writes the directions instead. With a widget that
 * draws them, the tiles of «Data» go along, again as they change.
 */
export function startLiveActivity(
  navigation: Navigation,
  native: NativeLiveActivity | null = nativeLiveActivity(),
  now: () => number = Date.now,
): LiveActivityRun | null {
  if (native === null || !native.isAvailable()) {
    return null;
  }
  const tiles = drawsTiles(native);
  let latest = navigation;
  const stateOf = (next: Navigation): LiveState =>
    tiles
      ? { ...liveStateOf(next), route: true, tiles: liveTilesNow() }
      : liveStateOf(next);
  const first = stateOf(navigation);
  const sender = liveSender(native, first, now);
  void native
    .start(JSON.stringify(liveColorsOf()), JSON.stringify(first))
    .catch(() => false);
  const stopTiles = tiles
    ? subscribeLiveTiles(() => sender.send(stateOf(latest)))
    : () => {};
  return {
    update(next) {
      latest = next;
      const state = stateOf(next);
      // Leaving the route or arriving shows at once; the metres can wait.
      const before = sender.last();
      sender.send(state, state.off !== before.off || state.arrived !== before.arrived);
    },
    end(last) {
      stopTiles();
      const state = stateOf(last);
      sender.end(state, state.arrived ? ARRIVED_STAYS_S : 0);
    },
  };
}

/**
 * Closes the activity a run before left on the lock screen, where this run
 * starts none of its own: a swim, and a match played on its own screen
 * (TASK-552 part N), where no run's card gives the tiles. Starting one
 * closes the left one by itself.
 */
export function endLeftLiveActivity(
  native: NativeLiveActivity | null = nativeLiveActivity(),
): void {
  if (native === null || !native.isAvailable()) {
    return;
  }
  void native.end(JSON.stringify(freeLiveState([])), 0).catch(() => {});
}

export type FreeLiveActivity = {
  /** The run is over: the activity goes at once. */
  end: () => void;
};

/**
 * The Live Activity of a run without a route (TASK-528 B): the first tiles
 * of «Data», again as they change. Null where the widget does not draw
 * tiles: an older build has no activity without a route.
 */
export function startFreeLiveActivity(
  native: NativeLiveActivity | null = nativeLiveActivity(),
  now: () => number = Date.now,
): FreeLiveActivity | null {
  if (native === null || !native.isAvailable() || !drawsTiles(native)) {
    return null;
  }
  const first = freeLiveState();
  const sender = liveSender(native, first, now);
  void native
    .start(JSON.stringify(liveColorsOf()), JSON.stringify(first))
    .catch(() => false);
  const stopTiles = subscribeLiveTiles(() => sender.send(freeLiveState()));
  return {
    end() {
      stopTiles();
      sender.end(freeLiveState(), 0);
    },
  };
}
