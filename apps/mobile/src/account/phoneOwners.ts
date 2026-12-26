import type { User } from "@shaperoute/shared-types";

import { forgetOutboxOf } from "../activities/outbox";
import { LOGBOOK_BEFORE_FILE } from "../air/logbookBefore";
import { FLIGHT_NOTES_FILE } from "../air/flightNotes";
import { LOGBOOK_FILE } from "../air/logbookData";
import { LOGBOOK_GOAL_FILE } from "../air/logbookGoal";
import { forgetAllSleepOf } from "../activities/sleepOut";
import { BODY_FILE } from "../body/bodyProfile";
import { HEART_FILE } from "../body/heartZones";
import { BODY_MEASUREMENTS_FILE } from "../body/measurements";
import { MEASURE_MONTH_FILE } from "../body/measureReminder";
import { WEIGH_INS_FILE } from "../body/weighIns";
import { forgetCycleOf } from "../cycle/cycleData";
import { forgetMapPictures } from "../feed/mapPictureFiles";
import { forgetSavedFeedOf } from "../feed/savedFeed";
import { CATCHES_FILE } from "../fishing/catchStore";
import { EXERCISE_SETUP_FILE } from "../gym/exerciseSetup";
import { forgetGymOf } from "../gym/gymOutbox";
import { forgetHistoriesOf } from "../gym/gymHistoryCache";
import { forgetPlansOf } from "../gym/plans";
import { forgetWorkoutOf } from "../gym/workoutStore";
import { forgetGolfRoundsOf } from "../golf/golfOut";
import { forgetGolfRoundOf } from "../golf/golfStore";
import { forgetParsOf } from "../golf/parMemory";
import { forgetLiveEndsOf } from "../liveShare/liveEnds";
import { forgetCourtMatchesOf } from "../match/courtOut";
import { forgetCourtMatchOf } from "../match/courtStore";
import { INDOOR_MATCH_FILE } from "../match/indoorMatchStore";
import { COURT_INDOOR_OUTBOX_FILE } from "../match/courtIndoorOut";
import { COURT_INDOOR_FILE } from "../match/courtIndoorStore";
import { INDOOR_OUTBOX_FILE } from "../match/indoorOutbox";
import { LINEUP_FILE } from "../match/lineup/lineupStore";
import { forgetMatchesOf } from "../match/matchOut";
import { forgetNamesOf } from "../match/matchNames";
import { forgetMatchOf } from "../match/matchStore";
import { forgetTennisChoicesOf } from "../match/tennisChoices";
import { forgetTennisMatchOf } from "../match/tennisStore";
import { forgetRunsOf } from "../navigation/trackStore";
import { SHOPPING_TICKS_FILE } from "../nutrition/shoppingTicks";
import { forgetRecipesOf } from "../nutrition/userRecipes/forgetRecipesOf";
import { PILATES_EQUIPMENT_FILE } from "../pilates/equipment";
import { forgetPoolOf } from "../pool/poolOutbox";
import { forgetPoolSwimOf } from "../pool/poolStore";
import { PREVENTION_DONE_FILE } from "../prevention/lastDone";
import { DAY_NOTES_FILE } from "../ski/dayNotesStore";
import { SKI_DAY_FILE } from "../ski/skiDayStore";
import { forgetDrawingsOf } from "../social/drawingOutbox";
import { forgetAllPhotosOf } from "../social/drawingPhotos";
import { FEELING_FILE } from "../readiness/feelingStore";
import { FTP_FILE } from "../readiness/ftpStore";
import { READY_REMINDER_FILE } from "../readiness/morningReady";
import { forgetPhotoPostsOf } from "../social/photoPostOutbox";
import { forgetVisibilityOf } from "../social/visibilityChoice";
import { COPY_SUFFIX, keptList } from "../storage/keptList";
import { forgetStravaOf } from "../strava/stravaOutbox";
import { forgetRoutinesOf } from "../stretch/routineStore";
import { forgetStretchOf } from "../stretchSport/stretchOutbox";
import { MY_TAKEOFFS_FILE } from "../takeoffs/myTakeoffs";
import { forgetWatchRunsOf } from "../watch/watchRuns";
import { MARKS_FILE } from "../watermarks/marksStore";
import { PROGRESS_FILE } from "../yoga/courseProgress";
import { forgetOwnedFile } from "./currentOwner";

/**
 * Whose the data waiting on this phone is (TASK-507, ADR-0406). The files
 * of the phone keep their owner as the account's number (User.id), and a
 * number says who someone is only on one server and one database: a
 * database started again gives the same numbers to other people. So the
 * phone also remembers, for each number it has seen, the account's
 * public_id (a UUID the API never gives twice) and the server. When a
 * number comes back as somebody else, or from another server, what waited
 * under it is not of the one signing in: it is let go before anything is
 * sent. On one server a number is never given twice, so there this never
 * happens.
 */

export const PHONE_OWNERS_FILE = "phone-owners.json";

/** The accounts this phone has seen: one line a number. */
export type KnownOwner = { id: number; publicId: string; server: string };

function isKnownOwner(value: unknown): value is KnownOwner {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "number" &&
    typeof item.publicId === "string" &&
    typeof item.server === "string"
  );
}

const kept = keptList(PHONE_OWNERS_FILE, isKnownOwner);

/** The server as one string: the same address written two ways is one. */
export function serverOf(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "").toLowerCase();
}

/**
 * Lets go of everything waiting on the phone for the account `owner`: its
 * runs, nights, workouts, swims and stretching sessions not sent, what was
 * to follow them (Strava, drawings, photos, order, outfits, «Public»), its
 * gym plans and the gym history kept, its body, its heart and its
 * weigh-ins, the recipes it wrote and the ones it saved, and what it
 * left under way (a run, a workout, a swim, the watch's). With them the
 * pictures of the maps under the drawings it saw and the first page of its
 * «Feed» kept on the phone (TASK-502): they show where the people it
 * follows run. For an account deleted, and for a number that
 * now is somebody else's.
 */
export function forgetPhoneDataOf(owner: number): void {
  forgetOutboxOf(owner);
  forgetAllSleepOf(owner);
  forgetStravaOf(owner);
  forgetDrawingsOf(owner);
  forgetVisibilityOf(owner);
  forgetPhotoPostsOf(owner);
  forgetAllPhotosOf(owner);
  forgetGymOf(owner);
  forgetHistoriesOf(owner);
  forgetPlansOf(owner);
  forgetPoolOf(owner);
  // The end of its live that the server did not hear (TASK-592 G1-8).
  forgetLiveEndsOf(owner);
  forgetStretchOf(owner);
  forgetRoutinesOf(owner);
  // Its matches not sent, and the teams it wrote (TASK-552 part B3).
  forgetMatchesOf(owner);
  forgetNamesOf(owner);
  // Its matches of basketball, tennis and padel not sent (parts D2a, H2a),
  // and the format and side it chose last.
  forgetCourtMatchesOf(owner);
  forgetTennisChoicesOf(owner);
  // Its rounds of golf not sent and the pars it set (part C3).
  forgetGolfRoundsOf(owner);
  forgetParsOf(owner);
  // The recipes it wrote and their photos, the copies it saved, and which
  // of its recipes are on MuW (TASK-564 part C1c): each account has its
  // own, switch on or off.
  forgetRecipesOf(owner);
  // Its body and its heart (part D), and its weigh-ins (TASK-489 K1): each
  // account has its own.
  // Each with the copy it is written through (TASK-566).
  for (const name of [
    BODY_FILE,
    HEART_FILE,
    WEIGH_INS_FILE,
    // Its body measurements (TASK-624).
    BODY_MEASUREMENTS_FILE,
    // Its ski days and ski notes, and its yoga courses (TASK-566, «Sì,
    // per account»).
    SKI_DAY_FILE,
    DAY_NOTES_FILE,
    PROGRESS_FILE,
    // Its match indoors under way and those waiting for the API (TASK-552
    // part B6b).
    INDOOR_MATCH_FILE,
    INDOOR_OUTBOX_FILE,
    // Its match of basketball, tennis or padel indoors under way and those
    // waiting for the API (part D1b-A).
    COURT_INDOOR_FILE,
    COURT_INDOOR_OUTBOX_FILE,
    // This morning's «How do you feel?» (TASK-603 part B2).
    FEELING_FILE,
    // The morning notification's setting of «Ready today?» (part B3).
    READY_REMINDER_FILE,
    // The rider's FTP of «Ready today?» (part C2).
    FTP_FILE,
    // Its flight logbook, the flights' numbers read from the API (TASK-617).
    LOGBOOK_FILE,
    // The flights before MuW it wrote in its logbook (TASK-645).
    LOGBOOK_BEFORE_FILE,
    // The notes it wrote on its flights (TASK-659).
    FLIGHT_NOTES_FILE,
    // Its «My setup» notes of the gym's exercises (TASK-630).
    EXERCISE_SETUP_FILE,
    // The ticks of its shopping list of «My plan» (TASK-637).
    SHOPPING_TICKS_FILE,
    // Its «My takeoffs», the takeoffs kept with the star (TASK-639).
    MY_TAKEOFFS_FILE,
    // When each «Prevention» zone was last done (TASK-634).
    PREVENTION_DONE_FILE,
    // The goal for the year it wrote in its logbook (TASK-655).
    LOGBOOK_GOAL_FILE,
    // Its monthly reminder of the measurements, on or off, and its last
    // «Not now» (TASK-674).
    MEASURE_MONTH_FILE,
    // The lineups it drew, with the nicknames it wrote (TASK-579 part A1).
    LINEUP_FILE,
    // The pilates tools it has (TASK-676).
    PILATES_EQUIPMENT_FILE,
    // Its catches (TASK-693).
    CATCHES_FILE,
    // The places it marked on the map, of every sport (TASK-687): where its
    // catches were, too.
    MARKS_FILE,
  ]) {
    forgetOwnedFile(name, owner);
    forgetOwnedFile(`${name}${COPY_SUFFIX}`, owner);
  }
  // What «My cycle» kept for it (TASK-673 part A1): files in a folder of
  // their own, deleted by their own module, which looks again on the disk.
  forgetCycleOf(owner);
  // What it left under way (part B): its runs, its workout, its swim and
  // the workouts of its watch, set aside or not.
  forgetRunsOf(owner);
  forgetWorkoutOf(owner);
  forgetPoolSwimOf(owner);
  forgetMatchOf(owner);
  forgetCourtMatchOf(owner);
  forgetTennisMatchOf(owner);
  forgetGolfRoundOf(owner);
  forgetWatchRunsOf(owner);
  forgetMapPictures();
  forgetSavedFeedOf(owner);
}

/**
 * Called as an account is signed in on this phone, before any of its
 * outboxes sends: true when the phone had seen its number as another
 * person, or on another server, and what waited under it was let go. An
 * account seen for the first time takes what waits under its number, as
 * before TASK-507. Without a public_id (an API older than TASK-116) or a
 * server, nothing can be told apart and nothing changes.
 */
export function claimPhoneData(
  user: Pick<User, "id" | "public_id">,
  baseUrl: string | null,
  forget: (owner: number) => void = forgetPhoneDataOf,
): boolean {
  const publicId = user.public_id;
  if (publicId === undefined || publicId === "" || baseUrl === null) {
    return false;
  }
  const server = serverOf(baseUrl);
  const list = kept.load();
  const seen = list.find((item) => item.id === user.id);
  if (seen !== undefined && seen.publicId === publicId && seen.server === server) {
    return false;
  }
  const other = seen !== undefined;
  if (other) {
    forget(user.id);
  }
  kept.save([
    ...list.filter((item) => item.id !== user.id),
    { id: user.id, publicId, server },
  ]);
  return other;
}
