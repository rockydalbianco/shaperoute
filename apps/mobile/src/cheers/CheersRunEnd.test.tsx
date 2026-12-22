import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import cheers from "@shaperoute/shared-types/fixtures/live-cheers.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { answers } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { cheeredText, CheersRunEnd } from "./CheersRunEnd";
import { forgetRememberedLive, rememberedLive, rememberLives } from "./useCheersDuring";

// «Say thanks» at the end (TASK-592 part E2, ADR-0456; the user's choice
// 8): how many cheered, one tap thanks them all, never by itself.

let mockStatus: { kind: "off" } | { kind: "sharing"; id: string; url: null } = {
  kind: "off",
};
jest.mock("../liveShare/liveShareStore", () => ({
  liveShareStatus: () => mockStatus,
  subscribeLiveShare: () => () => {},
  useLiveShare: () => mockStatus,
}));

const SHARE = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function Door({ children }: { children: ReactNode }) {
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: {
          state: { status: "signedIn", session: session as Session },
          sessionEnded: () => {},
        },
        openProfile: () => {},
      }}
    >
      {children}
    </FollowsContext.Provider>
  );
}

/** The activity's live, kept as its screen keeps it. */
function hadLive() {
  mockStatus = { kind: "sharing", id: SHARE, url: null };
  rememberLives();
  mockStatus = { kind: "off" };
}

function show(fetchFn: jest.Mock, enabled = true) {
  return render(
    <Door>
      <CheersRunEnd
        enabled={enabled}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </Door>,
  );
}

beforeEach(() => {
  forgetRememberedLive();
});

test("the words for one and for more", () => {
  expect(cheeredText(1)).toBe("1 person cheered you on");
  expect(cheeredText(5)).toBe("5 people cheered you on");
});

test("«Say thanks» thanks them all once, then says so", async () => {
  hadLive();
  const fetchFn = answers({ status: 200, body: cheers }, { status: 204 });
  await show(fetchFn);
  expect(await screen.findByText("2 people cheered you on")).toBeTruthy();
  expect(fetchFn.mock.calls[0][0]).toBe(`http://api/me/live-shares/${SHARE}/cheers`);
  await act(async () => {
    fireEvent.press(screen.getByText("Say thanks"));
  });
  expect(await screen.findByText("Thanks sent")).toBeTruthy();
  expect(screen.queryByText("Say thanks")).toBeNull();
  expect(fetchFn.mock.calls[1][0]).toBe(
    `http://api/me/live-shares/${SHARE}/cheers/thanks`,
  );
  expect(fetchFn.mock.calls[1][1]?.method).toBe("POST");
});

test("muted cheers count too; already thanked says so", async () => {
  hadLive();
  const fetchFn = answers({
    status: 200,
    body: { cheers: [], people: 1, muted: true, thanked: true },
  });
  await show(fetchFn);
  expect(await screen.findByText("1 person cheered you on")).toBeTruthy();
  expect(screen.getByText("Thanks sent")).toBeTruthy();
});

test("without the network the button stays and says why", async () => {
  hadLive();
  const fetchFn = answers({ status: 200, body: cheers }, new TypeError("offline"));
  await show(fetchFn);
  await act(async () => {
    fireEvent.press(await screen.findByText("Say thanks"));
  });
  expect(await screen.findByTestId("cheers-problem")).toBeTruthy();
  expect(screen.getByText("Say thanks")).toBeTruthy();
});

test("nothing when nobody cheered, without a live or with the map off", async () => {
  hadLive();
  const nobody = answers({
    status: 200,
    body: { cheers: [], people: 0, muted: false, thanked: false },
  });
  await show(nobody);
  await waitFor(() => expect(nobody).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("cheers-run-end")).toBeNull();
  const off = answers();
  await show(off, false);
  forgetRememberedLive();
  await show(off);
  expect(off).not.toHaveBeenCalled();
  expect(screen.queryByTestId("cheers-run-end")).toBeNull();
});

test("the next activity starts without this one's live", async () => {
  hadLive();
  const fetchFn = answers({ status: 200, body: cheers });
  const shown = await show(fetchFn);
  await screen.findByText("2 people cheered you on");
  expect(rememberedLive()).toBe(SHARE);
  await act(async () => {
    shown.unmount();
  });
  expect(rememberedLive()).toBeNull();
});
