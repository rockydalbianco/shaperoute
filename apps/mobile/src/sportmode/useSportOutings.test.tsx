import outings from "@shaperoute/shared-types/fixtures/sport-outings.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { OutingActivity, Session } from "@shaperoute/shared-types";
import { renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { useSportOutings } from "./useSportOutings";

// The outings of «Today» (TASK-571 part B): switching sport shows none until
// the new sport's come, never the last sport's under the new title; another
// activity saved keeps the list shown while it is read again.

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
        const activity = new URL(url).searchParams.get("activity");
        waiting.push(() =>
          resolve(Response.json({ ...outings, activity }, { status: 200 })),
        );
      }),
  );
  const answer = () => waiting.shift()?.();
  return { fetchFn, answer };
}

beforeEach(() => {
  total = 1;
});

test("switching sport shows no outings until the new sport's come", async () => {
  const { fetchFn, answer } = heldApi();
  let activity: OutingActivity = "ski_touring";
  const { result, rerender } = await renderHook(
    () =>
      useSportOutings(
        activity,
        "2026-07-01",
        "2027-06-30",
        fetchFn as unknown as typeof fetch,
      ),
    { wrapper: Doors },
  );
  answer();
  await waitFor(() =>
    expect(result.current?.outings).toHaveLength(outings.outings.length),
  );

  activity = "xc_skiing";
  await rerender({});
  expect(result.current).toEqual({ outings: null });

  answer();
  await waitFor(() => expect(result.current?.outings).not.toBeNull());
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("another activity saved keeps the outings shown while they are read again", async () => {
  const { fetchFn, answer } = heldApi();
  const { result, rerender } = await renderHook(
    () =>
      useSportOutings(
        "ski_touring",
        "2026-07-01",
        "2027-06-30",
        fetchFn as unknown as typeof fetch,
      ),
    { wrapper: Doors },
  );
  answer();
  await waitFor(() => expect(result.current?.outings).not.toBeNull());

  total = 2;
  await rerender({});

  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(result.current?.outings).toHaveLength(outings.outings.length);
});
