import { Alert } from "react-native";

import { t } from "../i18n";
import type { LiveApiOptions } from "../liveShare/liveShareApi";
import {
  type StartOutcome,
  startLiveShare,
  startPlannedLive,
} from "../liveShare/liveShareStore";
import { runControl } from "../navigation/runControl";
import { CHECKIN_TITLE } from "./checkinAlerts";
import { sayArrived } from "./checkinStore";
import { isGone } from "./checkinApi";

/**
 * A new live while a safety check-in is still open, on this phone or on
 * another (TASK-597 part C2; the user's choice of 2026-12-23): the API makes
 * none (409), so that a check-in never goes silent, and the app asks first.
 * «I'm OK» closes that check-in, which tells contacts already warned, and
 * then starts the new live. «Not now» changes nothing: the old check-in goes
 * on and warns as ever, and nothing new is shared.
 *
 * Every way a live starts comes through here: «Share live», a planned live,
 * a flight's «Share live at start», the Live map at the start.
 */

/** The question on screen: two lives starting together (a flight's own and
 * the map's) ask once. */
let asking: { shareId: string; answer: Promise<boolean> } | null = null;

/** The question; true once the person is OK and the check-in is closed. */
function closeOpenCheckin(api: LiveApiOptions, shareId: string): Promise<boolean> {
  if (asking?.shareId === shareId) {
    return asking.answer;
  }
  const answer = askUntilClosed(api, shareId).finally(() => {
    asking = null;
  });
  asking = { shareId, answer };
  return answer;
}

/** Asked again while the API cannot be told: a person who said «I'm OK» must
 * not believe closed a check-in that will warn their contacts. */
async function askUntilClosed(api: LiveApiOptions, shareId: string): Promise<boolean> {
  while (await saysOk()) {
    const answer = await sayArrived(api, shareId);
    if (answer.kind === "ok" || isGone(answer)) {
      return true;
    }
  }
  return false;
}

function saysOk(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t(CHECKIN_TITLE),
      t(
        "A safety check-in is still open. If you're OK, we close it and share your new activity.",
      ),
      [
        { text: t("Not now"), style: "cancel", onPress: () => resolve(false) },
        { text: t("I'm OK"), onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

/** The activity a live is for is still under way: the question can stay on
 * screen longer than it. */
function recording(): boolean {
  return runControl().phase !== "idle";
}

async function startAsking(
  api: LiveApiOptions,
  start: () => Promise<StartOutcome>,
  going: () => boolean,
): Promise<StartOutcome> {
  const outcome = await start();
  if (outcome.kind !== "checkin_open") {
    return outcome;
  }
  if (!(await closeOpenCheckin(api, outcome.shareId))) {
    return outcome;
  }
  return going() ? start() : { kind: "failed" };
}

/** `startLiveShare`, asking first about a check-in still open; still
 * «checkin_open» when the answer was «Not now». */
export function startLiveAsking(
  api: LiveApiOptions,
  activity: Parameters<typeof startLiveShare>[1],
  poolLengthM: number | null = null,
  choice: Parameters<typeof startLiveShare>[3] = {},
  going: () => boolean = recording,
): Promise<StartOutcome> {
  return startAsking(
    api,
    () => startLiveShare(api, activity, poolLengthM, choice),
    going,
  );
}

/** `startPlannedLive`, as `startLiveAsking`. */
export function startPlannedAsking(
  api: LiveApiOptions,
  plannedLiveId: string,
  poolLengthM: number | null = null,
  planned?: Parameters<typeof startPlannedLive>[3],
  going: () => boolean = recording,
): Promise<StartOutcome> {
  return startAsking(
    api,
    () => startPlannedLive(api, plannedLiveId, poolLengthM, planned),
    going,
  );
}
