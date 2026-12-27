import { File, Paths } from "expo-file-system";

/**
 * The sport chosen on this phone when the app became for routes only and
 * stopped offering it, and when that was. A recording of the phone does not
 * say its sport: the setting did. So the setting can go to «Run» at once,
 * for every run to come, while a recording of before, begun with that sport
 * and not saved yet, still ends as itself, whoever signs out or in and
 * whatever the watch saves in between.
 */
export const GONE_SPORT_FILE = "gone-sport.json";

type Gone = { sport: string; untilMs: number };

/** Something recorded: when it began, and the route it followed, if any. */
type Recorded = {
  readonly route?: readonly unknown[];
  readonly track: { readonly fixes: readonly { readonly timeMs: number }[] };
};

/** Keeps `sport` for the recordings begun before `nowMs`. True once written:
 * a phone that refuses keeps the setting as it was, to try again. */
export function keepGoneSport(sport: string, nowMs: number = Date.now()): boolean {
  try {
    const file = new File(Paths.document, GONE_SPORT_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify({ sport, untilMs: nowMs } satisfies Gone));
    return true;
  } catch {
    return false;
  }
}

function loadGone(): Gone | null {
  try {
    const file = new File(Paths.document, GONE_SPORT_FILE);
    if (!file.exists) {
      return null;
    }
    const data = JSON.parse(file.textSync()) as Partial<Gone> | null;
    return typeof data?.sport === "string" && typeof data.untilMs === "number"
      ? { sport: data.sport, untilMs: data.untilMs }
      : null;
  } catch {
    return null;
  }
}

/** The sport gone `run` was begun with; null for a run begun since. */
export function goneSportOf(run: Recorded | null): string | null {
  const began = run?.track.fixes[0]?.timeMs;
  if (began === undefined) {
    return null;
  }
  const gone = loadGone();
  return gone !== null && began < gone.untilMs ? gone.sport : null;
}
