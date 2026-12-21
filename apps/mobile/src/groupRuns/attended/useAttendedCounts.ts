import { useEffect, useState } from "react";

import { fetchAttendedCounts } from "./attendedApi";
import { WHO_WAS_THERE_ON } from "./attendedOn";

type Args = {
  apiUrl: string | null;
  token: string | null;
  groupId: string;
  /** Read again when it changes: the group's page read its outings again. */
  asked?: number;
  /** For the tests: the switch, the fake fetch. */
  on?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

const NONE: ReadonlyMap<string, number> = new Map();

/**
 * How many were there at each outing of the group that started (TASK-612
 * part B, ADR-0476), for «5 were there» on the cards of «Past outings»;
 * also for who is outside the group (the user's choice D3). Empty with the
 * switch off, before the answer, and when the API cannot say (an API of
 * before): the cards are then as before.
 */
export function useAttendedCounts({
  apiUrl,
  token,
  groupId,
  asked = 0,
  on = WHO_WAS_THERE_ON,
  fetchFn,
  apiKey,
}: Args): ReadonlyMap<string, number> {
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(NONE);
  useEffect(() => {
    if (!on || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchAttendedCounts(apiUrl, token, groupId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (live && outcome.kind === "ok") {
          setCounts(
            new Map(outcome.value.outings.map((one) => [one.group_run_id, one.count])),
          );
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, asked, fetchFn, groupId, on, token]);
  return counts;
}
