import { Alert } from "react-native";

import { t, tLater } from "../i18n";
import type { SavedRun } from "../navigation/trackStore";
import { isGolfRound } from "./golfMode";
import { golfBelongsToRun, holesWithoutPar } from "./golfState";
import { loadGolfRound } from "./golfStore";

/**
 * Strokes on a hole without a par (TASK-552 part C11): a round is saved
 * against the par, so they cannot go with it, and they used to leave in
 * silence at «Save». The end says it over the scorecard, where the par can
 * be set, and «Save» asks before letting them go.
 */
export const GOLF_MISSING_PARS = tLater(
  "Some holes have no par: without it their strokes can't be saved.",
);

/** Asks at «Save» of `run` when its round has such holes: `onSave` only
 * with «Save anyway». False, and nothing asked, when it has none. */
export function askMissingPars(
  run: SavedRun | null,
  onSave: () => void,
  nowMs: number = Date.now(),
): boolean {
  const round = isGolfRound("golf") ? loadGolfRound() : null;
  const fixes = run?.track.fixes ?? [];
  if (
    round === null ||
    fixes.length === 0 ||
    !golfBelongsToRun(round, fixes[0].timeMs, fixes[fixes.length - 1].timeMs, nowMs) ||
    holesWithoutPar(round).length === 0
  ) {
    return false;
  }
  Alert.alert(
    "",
    t(GOLF_MISSING_PARS),
    [
      { text: t("Set the par"), style: "cancel" },
      { text: t("Save anyway"), onPress: onSave },
    ],
    { cancelable: false },
  );
  return true;
}
