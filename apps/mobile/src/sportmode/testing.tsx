import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session, SportOuting } from "@shaperoute/shared-types";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";

/** For the tests of the «Outings» pages (TASK-526 part A): an outing that
 * began at `hour` of a day of the phone's calendar. */
export function outingOn(
  id: string,
  day: Date,
  fields: Partial<SportOuting> = {},
  hour = 8,
): SportOuting {
  const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
  return {
    id,
    started_at: at.toISOString(),
    distance_m: 10_000,
    duration_s: 3_600,
    climb_m: 800,
    top_m: 2_400,
    title: null,
    place: null,
    ...fields,
  };
}

/** An API that answers GET /me/sport-outings with `outings`. */
export function outingsApi(
  outings: SportOuting[],
  activity = "ski_touring",
): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/sport-outings")) {
      return Response.json(
        { activity, from: "2026-07-01", to: "2027-06-30", outings },
        { status: 200 },
      );
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

/** The doors the pages read: the account, and the activities to open. */
export function Doors({
  signedIn,
  open = jest.fn(),
  children,
}: {
  signedIn: boolean;
  open?: jest.Mock;
  children: ReactNode;
}) {
  const follows = {
    apiUrl: "http://api",
    account: {
      state: signedIn
        ? { status: "signedIn", session: session as Session }
        : { status: "signedOut" },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
  return (
    <FollowsContext.Provider value={follows}>
      <ActivitiesContext.Provider
        value={{ open, total: 1 } as unknown as ActivitiesDoor}
      >
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}
