import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { useGymPlans } from "../gym/plans";
import { intakeOf } from "../nutrition/intake";
import { addDays, localDayOf } from "../nutrition/localDay";
import { useDaysEnergy } from "../nutrition/useDayEnergy";
import { useNutrition } from "../nutrition/useNutrition";
import { weekRows } from "../nutrition/weekBalance";
import { phoneFeeling } from "./feelingStore";
import { phoneFtp } from "./ftpStore";
import { muwForScore, phoneSources, readReadinessDay } from "./readinessData";
import { READINESS_ON } from "./readinessOn";
import { type Feeling, type Readiness, readiness } from "./readinessScore";
import {
  type SessionInput,
  type SessionRow,
  sessionOfDay,
  sportsOf,
} from "./sessionRules";

/**
 * «Ready today?» as data (TASK-603 part B2, ADR-0470): the score of today
 * from the phone's sources (`readinessData.ts`), MuW's activities already
 * on the phone (the activities' door, with an account), the 10 km pace of a
 * plan's runner (TASK-452), the diary's balance of the last days and this
 * morning's face; and the session of the day from the same reading (part
 * C1, `sessionRules.ts`), the bike on the FTP kept on the phone (part C2,
 * `ftpStore.ts`), which it follows as it changes. Nothing is sent. Off, and nothing read, while
 * `READINESS_ON` is.
 */

export type ReadinessState =
  { kind: "off" } | { kind: "loading" } | { kind: "ready"; readiness: Readiness };

export type ReadinessData = {
  state: ReadinessState;
  feeling: Feeling | null;
  /** Today's session under the word (part C1); none while not ready. */
  session: SessionRow[];
  /** Keeps this morning's face (null takes it back) and scores again. */
  setFeeling: (feeling: Feeling | null) => void;
};

/** The FTP kept, while «Ready today?» is on; nothing read while off. */
const readFtp = READINESS_ON ? () => phoneFtp.load() : () => null;

/** The diary's days read: the three the energy rule needs and a few more. */
const FOOD_DAYS = 5;

export function useReadiness(now: Date = new Date()): ReadinessData {
  const dayKey = localDayOf(now);
  const door = useActivitiesDoor();
  const { plans } = useGymPlans();
  const nutrition = useNutrition();
  const days = useMemo(
    () => Array.from({ length: FOOD_DAYS }, (_, back) => addDays(dayKey, -(back + 1))),
    [dayKey],
  );
  // `asks` off: the diary's few days are within the pages asked for below.
  const energies = useDaysEnergy(days, now, false);
  const rows = useMemo(
    () => weekRows(energies, (day) => intakeOf(nutrition.mealsOn(day))?.kcal ?? null),
    [energies, nutrition],
  );
  // The load needs 35 days of MuW's activities: the score waits for the
  // pages that reach that far, and asks for them (TASK-603 B1b). The other
  // readers of «Today» reach less far back, so they never ask twice.
  const forScore = muwForScore(door, now);
  const askOlder = door.loadOlder ?? door.loadMore;
  useEffect(() => {
    if (READINESS_ON && forScore.ask) askOlder();
  }, [forScore.ask, askOlder]);
  const muw = forScore.list;
  const waiting = forScore.wait;
  const pace10kS =
    plans.find((one) => one.program?.runner !== undefined)?.program?.runner
      ?.pace_10k_s ?? null;
  const [feeling, keepFeeling] = useState<Feeling | null>(() =>
    READINESS_ON ? phoneFeeling.load(now) : null,
  );
  const [state, setState] = useState<ReadinessState>(
    READINESS_ON ? { kind: "loading" } : { kind: "off" },
  );
  // The sports of the day, read with the score: the session follows the
  // FTP without reading the day again.
  const [sports, setSports] = useState<Pick<
    SessionInput,
    "sports" | "lastSport"
  > | null>(null);
  const ftpW = useSyncExternalStore(phoneFtp.subscribe, readFtp);

  useEffect(() => {
    if (!READINESS_ON || waiting) return;
    let live = true;
    const today = new Date(`${dayKey}T07:00:00`);
    void readReadinessDay(today, phoneSources(), {
      muw,
      pace10kS,
      balanceRows: rows,
      feeling,
    }).then(({ input, sports }) => {
      if (!live) return;
      const scored = readiness(input);
      setState({ kind: "ready", readiness: scored });
      setSports(sportsOf(sports, today));
    });
    return () => {
      live = false;
    };
  }, [dayKey, muw, waiting, pace10kS, rows, feeling]);

  const session = useMemo<SessionRow[]>(
    () =>
      state.kind === "ready" && sports !== null
        ? sessionOfDay({ readiness: state.readiness, ...sports, pace10kS, ftpW })
        : [],
    [state, sports, pace10kS, ftpW],
  );

  const setFeeling = useCallback(
    (next: Feeling | null) => {
      phoneFeeling.keep(new Date(`${dayKey}T07:00:00`), next);
      keepFeeling(next);
    },
    [dayKey],
  );

  return { state, session, feeling, setFeeling };
}
