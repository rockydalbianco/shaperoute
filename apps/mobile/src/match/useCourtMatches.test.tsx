import matchList from "@shaperoute/shared-types/fixtures/court-match-list.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { CourtSport, Session } from "@shaperoute/shared-types";
import { renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { useCourtMatches } from "./useCourtMatches";

// The court matches of «Today» and «Matches» (TASK-552 part D2b), as
// football's (useMatches.test.tsx): switching sport shows none until the
// new sport's come, never the last sport's; another activity saved keeps
// the list shown while it is read again.

const follows = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedIn", session: session as Session },
    sessionEnded: () => {},
  },
} as unknown as FollowsDoor;

let total = 1;

function Doors({ children }: { children: ReactNode }) {
  return (
    <FollowsContext.Provider value={follows}>
      <ActivitiesContext.Provider value={{ total } as unknown as ActivitiesDoor}>
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

/** An API whose answers wait until `answer()`, one per request. */
function heldApi() {
  const waiting: (() => void)[] = [];
  const fetchFn = jest.fn(
    (url: string) =>
      new Promise<Response>((resolve) => {
        const activity = new URL(url).searchParams.get("sport");
        waiting.push(() =>
          resolve(Response.json({ ...matchList, activity }, { status: 200 })),
        );
      }),
  );
  const answer = () => waiting.shift()?.();
  return { fetchFn, answer };
}

beforeEach(() => {
  total = 1;
});

test("switching sport shows no matches until the new sport's come", async () => {
  const { fetchFn, answer } = heldApi();
  let sport: CourtSport = "basketball";
  const { result, rerender } = await renderHook(
    () =>
      useCourtMatches(
        sport,
        "2026-08-01",
        "2027-07-31",
        fetchFn as unknown as typeof fetch,
      ),
    { wrapper: Doors },
  );
  answer();
  await waitFor(() => expect(result.current?.list?.activity).toBe("basketball"));

  sport = "tennis";
  await rerender({});
  expect(result.current).toEqual({ list: null });

  answer();
  await waitFor(() => expect(result.current?.list?.activity).toBe("tennis"));
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("another activity saved keeps the matches shown while they are read again", async () => {
  const { fetchFn, answer } = heldApi();
  const { result, rerender } = await renderHook(
    () =>
      useCourtMatches(
        "basketball",
        "2026-08-01",
        "2027-07-31",
        fetchFn as unknown as typeof fetch,
      ),
    { wrapper: Doors },
  );
  answer();
  await waitFor(() => expect(result.current?.list).not.toBeNull());

  total = 2;
  await rerender({});

  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(result.current?.list?.matches).toHaveLength(matchList.matches.length);
});
