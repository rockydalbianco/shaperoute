import { useEffect, useMemo, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { useKeptPlans } from "../gym/plans";
import type { Workout } from "../gym/workout";
import { useFollowsDoor } from "../social/followsDoor";
import {
  apiFetchers,
  type CoachFetchers,
  type CoachRaw,
  fetchCoachRaw,
} from "./coachData";
import { nextTimeTip } from "./nextTime";
import type { Tip } from "./rules";

/**
 * What the account did at the gym in the last weeks, as the API has it, for
 * the end of a workout: «Next time», and how it went against the last one of
 * its plan (TASK-664). Signed out, nothing is asked and it is null; while
 * the API answers, or when it does not, null too.
 */
export function useGymWeeks(
  fetchersOf: (apiUrl: string, token: string) => CoachFetchers = apiFetchers,
): CoachRaw | null {
  const { apiUrl, account } = useFollowsDoor();
  const owner = useActivitiesDoor().owner ?? null;
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const asked =
    apiUrl !== null && token !== null && owner !== null
      ? `${apiUrl}|${owner}|${token}`
      : null;
  const [answer, setAnswer] = useState<{ asked: string; raw: CoachRaw } | null>(null);

  useEffect(() => {
    if (apiUrl === null || token === null || asked === null) {
      return;
    }
    let live = true;
    const fetchers = fetchersOf(apiUrl, token);
    // Only the gym counts here: the runs are not asked for, and their
    // absence alone does not make an answer.
    const gymOnly: CoachFetchers = {
      ...fetchers,
      activities: async () => ({ kind: "unreachable", url: "" }),
    };
    void fetchCoachRaw(gymOnly, new Date()).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setAnswer({ asked, raw: outcome.raw });
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, asked, fetchersOf]);

  return answer !== null && answer.asked === asked ? answer.raw : null;
}

/**
 * The «Next time» tip of a workout just ended (TASK-491 part C): the
 * account's workouts of `raw` (useGymWeeks) with this one added, and the
 * phone's plans when it has them; none without them.
 */
export function useNextTime(workout: Workout, raw: CoachRaw | null): Tip | null {
  const plans = useKeptPlans();
  return useMemo(
    () =>
      raw === null
        ? null
        : nextTimeTip(plans.length > 0 ? { ...raw, plans } : raw, workout),
    [raw, plans, workout],
  );
}
