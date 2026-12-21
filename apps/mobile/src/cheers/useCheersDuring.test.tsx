import type { LiveCheer, LiveCheers, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import cheers from "@shaperoute/shared-types/fixtures/live-cheers.json";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Vibration } from "react-native";

import { answers } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { CheersLine } from "./CheersLine";
import {
  CHEER_LINE_MS,
  CHEERS_EVERY_MS,
  cheersLine,
  forgetRememberedLive,
  rememberedLive,
  useCheersDuring,
} from "./useCheersDuring";

// The cheers that reach who is active (TASK-592 part E2, ADR-0456; the
// user's choice 7): a line and a short vibration, at most every 30 s;
// «Mute cheers» for this activity; the live kept for the thanks at the end.

type Status = { kind: "off" } | { kind: "sharing"; id: string; url: string | null };
let mockStatus: Status = { kind: "off" };
const mockListeners = new Set<() => void>();
jest.mock("../liveShare/liveShareStore", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  const subscribe = (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  };
  return {
    liveShareStatus: () => mockStatus,
    subscribeLiveShare: subscribe,
    useLiveShare: () => useSyncExternalStore(subscribe, () => mockStatus),
  };
});

const SHARE = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const TOKEN = (session as Session).token;
const ADA = cheers.cheers[0] as LiveCheer;
const GRACE = cheers.cheers[1] as LiveCheer;

/** The phone's vibration, counted from this test on. */
function quietVibration() {
  const vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
  vibrate.mockClear();
  return vibrate;
}

function setStatus(next: Status) {
  mockStatus = next;
  mockListeners.forEach((listener) => listener());
}

function read(list: LiveCheer[], muted = false): { status: number; body: LiveCheers } {
  return {
    status: 200,
    body: { cheers: list, people: list.length, muted, thanked: false },
  };
}

function Card({ running, fetchFn }: { running: boolean; fetchFn: jest.Mock }) {
  const cheersNow = useCheersDuring(running, {
    enabled: true,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  });
  return <CheersLine cheers={cheersNow} />;
}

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

beforeEach(() => {
  jest.useFakeTimers();
  mockStatus = { kind: "off" };
  forgetRememberedLive();
});

afterEach(async () => {
  await act(async () => {
    await cleanup();
  });
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("the line says who cheered, as the notification does", () => {
  expect(cheersLine([])).toBeNull();
  expect(cheersLine([ADA])).toBe("Ada_runs cheers you on: Bravo!");
  expect(cheersLine([ADA, ADA])).toBe("Ada_runs cheers you on: Bravo!");
  expect(cheersLine([ADA, GRACE])).toBe("grace_h and 1 other cheer you on");
  const third = { ...ADA, person: { ...ADA.person, public_id: "x" } };
  expect(cheersLine([ADA, third, GRACE])).toBe("grace_h and 2 others cheer you on");
});

test("new cheers make a line and a vibration, then the line goes", async () => {
  const vibrate = quietVibration();
  setStatus({ kind: "sharing", id: SHARE, url: null });
  const fetchFn = answers(read([]), read([ADA]), read([]));
  await render(
    <Door>
      <Card running fetchFn={fetchFn} />
    </Door>,
  );
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("cheers-line")).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(CHEERS_EVERY_MS);
  });
  expect(await screen.findByText("Ada_runs cheers you on: Bravo!")).toBeTruthy();
  expect(screen.getByText("Mute cheers")).toBeTruthy();
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(fetchFn.mock.calls[1][0]).toBe(`http://api/me/live-shares/${SHARE}/cheers`);
  expect(fetchFn.mock.calls[1][1]).toMatchObject({
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  await act(async () => {
    jest.advanceTimersByTime(CHEER_LINE_MS);
  });
  expect(screen.queryByTestId("cheers-line")).toBeNull();
  // The next read starts after the last cheer.
  await act(async () => {
    jest.advanceTimersByTime(CHEERS_EVERY_MS);
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(3));
  expect(fetchFn.mock.calls[2][0]).toBe(
    `http://api/me/live-shares/${SHARE}/cheers?after=${ADA.id}`,
  );
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(rememberedLive()).toBe(SHARE);
});

test("cheers already there when the card opens, or muted, say nothing", async () => {
  const vibrate = quietVibration();
  setStatus({ kind: "sharing", id: SHARE, url: null });
  const fetchFn = answers(read([ADA]), read([GRACE], true));
  await render(
    <Door>
      <Card running fetchFn={fetchFn} />
    </Door>,
  );
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await act(async () => {
    jest.advanceTimersByTime(CHEERS_EVERY_MS);
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(screen.queryByTestId("cheers-line")).toBeNull();
  expect(vibrate).not.toHaveBeenCalled();
});

test("«Mute cheers» silences this activity and can be undone", async () => {
  quietVibration();
  setStatus({ kind: "sharing", id: SHARE, url: null });
  const fetchFn = answers(read([]), read([GRACE]), { status: 204 }, { status: 204 });
  await render(
    <Door>
      <Card running fetchFn={fetchFn} />
    </Door>,
  );
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await act(async () => {
    jest.advanceTimersByTime(CHEERS_EVERY_MS);
  });
  await act(async () => {
    fireEvent.press(await screen.findByText("Mute cheers"));
  });
  expect(await screen.findByText("Unmute cheers")).toBeTruthy();
  expect(screen.queryByTestId("cheers-text")).toBeNull();
  expect(fetchFn.mock.calls[2][1]?.method).toBe("PUT");
  await act(async () => {
    fireEvent.press(screen.getByText("Unmute cheers"));
  });
  await waitFor(() => expect(screen.queryByTestId("cheers-line")).toBeNull());
  expect(fetchFn.mock.calls[3][1]?.method).toBe("DELETE");
  expect(fetchFn.mock.calls[3][0]).toBe(
    `http://api/me/live-shares/${SHARE}/cheers/mute`,
  );
});

test("nothing is asked without a live, after the end, or while the map is off", async () => {
  const fetchFn = answers();
  const shown = async (node: ReactNode) => {
    const view = await render(<Door>{node}</Door>);
    await act(async () => {
      jest.advanceTimersByTime(CHEERS_EVERY_MS * 2);
    });
    await act(async () => {
      view.unmount();
    });
  };
  // No live.
  await shown(<Card running fetchFn={fetchFn} />);
  setStatus({ kind: "sharing", id: SHARE, url: null });
  // The activity ended.
  await shown(<Card running={false} fetchFn={fetchFn} />);
  // The Live map off (LIVE_MAP_ON).
  function Off() {
    const now = useCheersDuring(true, {
      fetchFn: fetchFn as unknown as typeof fetch,
      key: null,
    });
    return <CheersLine cheers={now} />;
  }
  await shown(<Off />);
  expect(fetchFn).not.toHaveBeenCalled();
});
