import publicProfile from "@shaperoute/shared-types/fixtures/public-profile.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FollowState, PublicProfile, Session } from "@shaperoute/shared-types";
import { render, screen, waitFor } from "@testing-library/react-native";

import { UserProfilePage } from "../profile/UserProfilePage";

// The bell on another member's profile (TASK-592 part E3): under
// «Following» only, with the Live map on.

jest.mock("../liveMap/liveMapOn", () => ({ LIVE_MAP_ON: true }));
jest.mock("../health/sleepModules", () => ({
  ...jest.requireActual("../health/sleepModules"),
  sleepPostsOn: () => false,
}));
jest.mock("../gear/ProfileGear", () => ({ ProfileGear: () => null }));

const URL = "http://api";
const ID = "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44";

/** The profile with `follow`, the bell off, and a 404 for the rest. */
function api(follow: FollowState) {
  return jest.fn(async (url: string) => {
    const path = String(url).slice(URL.length);
    if (path === `/users/${ID}`) {
      return Response.json({
        ...publicProfile,
        public_id: ID,
        follow,
      } as PublicProfile);
    }
    if (path === `/users/${ID}/live-bell`) {
      return Response.json({ on: false });
    }
    return Response.json(
      {
        error: {
          code: "http_error",
          message: "Not Found",
          suggested_distance_m: null,
          reason: null,
        },
      },
      { status: 404 },
    );
  });
}

async function show(fetchFn: jest.Mock) {
  await render(
    <UserProfilePage
      apiUrl={URL}
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded: () => {},
      }}
      publicId={ID}
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
    />,
  );
}

test("somebody followed has «Notify me when they go live»", async () => {
  const fetchFn = api("following");
  await show(fetchFn);
  expect(
    await screen.findByRole("switch", { name: "Notify me when they go live" }),
  ).toBeOnTheScreen();
});

test.each(["none", "requested"] as FollowState[])(
  "somebody %s has no bell and is not asked",
  async (follow) => {
    const fetchFn = api(follow);
    await show(fetchFn);
    await screen.findByText("Ada_runs");
    await waitFor(() => expect(fetchFn).toHaveBeenCalled());
    expect(screen.queryByTestId("live-bell")).toBeNull();
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes("live-bell"))).toBe(
      false,
    );
  },
);
