/**
 * On the Live map from the start of an activity (TASK-592 part D): only
 * with the Live map on in the app, only for who chose «Followers» or
 * «Everyone» (this one with «I am 18 or older» said), only at the end of a
 * countdown and with an account; never by default, never after «Nobody»,
 * never when the choice could not be read. A live this made and cannot
 * put on the map is stopped: none is left open unseen; with its link taken
 * meanwhile it leaves the followers' Feed, and goes on. A live already on
 * (a flight's «Share live at start») goes on the map as it is, and is
 * never stopped from here (the user's choice 14). The map is told which
 * live was made for it, and that one alone (the user's choice 28).
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveMapPref, Session } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import {
  liveInFeed,
  type LiveShareStatus,
  type StartOutcome,
} from "../liveShare/liveShareStore";
import type { RunPhase } from "../navigation/runControl";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import type { LiveMapApi } from "./liveMapApi";
import { LIVE_MAP_ON } from "./liveMapOn";
import {
  type AtStartDeps,
  goOnMapAtStart,
  MAP_TRIES,
  useLiveMapAtStart,
} from "./useLiveMapAtStart";

// The run's phase, moved by the test.
let mockPhase: RunPhase = "idle";
const mockListeners = new Set<() => void>();
jest.mock("../navigation/runControl", () => ({
  runControl: () => ({ phase: mockPhase }),
  subscribeRunControl: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
}));
jest.mock("../settings/useSport", () => ({ useSport: () => "bike" }));
// The real store is never reached: every test gives its own.
jest.mock("../liveShare/liveShareStore", () => ({
  liveShareStatus: jest.fn(() => {
    throw new Error("the real live share store was asked");
  }),
  subscribeLiveShare: jest.fn(() => {
    throw new Error("the real live share store was asked");
  }),
  startLiveShare: jest.fn(() => {
    throw new Error("the real live share store was asked");
  }),
  stopLiveShare: jest.fn(() => {
    throw new Error("the real live share store was asked");
  }),
  // Who sees a live in the Feed is not chosen from here: only one made for
  // the map, that the map did not get, leaves it.
  liveInFeed: jest.fn(() => {
    throw new Error("the real live share store was asked");
  }),
}));

const SHARE = "0b6f6d0e-6c1b-4f0e-9a51-7f3f0c9f2a11";
const LINK = "https://getmuw.app/live/abc";
const API: LiveMapApi = { baseUrl: "http://api", token: (session as Session).token };
const OK: AccountOutcome<null> = { kind: "ok", value: null };
const NO_NETWORK: AccountOutcome<null> = { kind: "unreachable", url: "http://api" };
const REFUSED = {
  kind: "api_error",
  code: "invalid_request",
  message: "…",
  retryAfterS: null,
} as unknown as AccountOutcome<null>;

function pref(
  audience: LiveMapPref["audience"],
  adult = false,
): AccountOutcome<LiveMapPref> {
  return { kind: "ok", value: { audience, adult_confirmed: adult } };
}

/** The app's side of a live, as the store keeps it: off, then the share
 * `start` made, until `stop`. */
function deps(
  given: {
    on?: boolean;
    pref?: AccountOutcome<LiveMapPref>;
    started?: StartOutcome;
    map?: AccountOutcome<null>[];
  } = {},
) {
  let status: LiveShareStatus = { kind: "off" };
  const map = [...(given.map ?? [OK])];
  const all = {
    on: given.on ?? true,
    readPref: jest.fn(async () => given.pref ?? pref("followers")),
    start: jest.fn(async (): Promise<StartOutcome> => {
      const outcome = given.started ?? { kind: "started_without_link" };
      if (outcome.kind === "started_without_link") {
        status = { kind: "sharing", id: SHARE, url: null };
      }
      return outcome;
    }),
    settled: jest.fn(async () => status),
    shared: jest.fn(() => status),
    putOnMap: jest.fn(async () => map.shift() ?? NO_NETWORK),
    outOfFeed: jest.fn(async (): Promise<boolean> => true),
    stop: jest.fn(async () => {
      status = { kind: "off" };
    }),
  };
  return {
    ...all,
    asDeps: all as unknown as AtStartDeps,
    set: (next: LiveShareStatus) => {
      status = next;
    },
    status: () => status,
  };
}

/** «Share link» pressed while the map, that will not have the live, is
 * asked. */
function linkedMeanwhile(answers: AccountOutcome<null>[] = [REFUSED]) {
  const one = deps();
  const left = [...answers];
  one.putOnMap.mockImplementation(async () => {
    one.set({ kind: "sharing", id: SHARE, url: LINK });
    return left.shift() ?? NO_NETWORK;
  });
  return one;
}

function follows(signedIn: boolean): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: signedIn
        ? { status: "signedIn", session: session as Session }
        : { status: "signedOut" },
      sessionEnded: () => {},
    },
  } as unknown as FollowsDoor;
}

async function moveTo(next: RunPhase) {
  await act(async () => {
    mockPhase = next;
    for (const listener of mockListeners) {
      listener();
    }
    // What the start sets going answers within the same turn.
    for (let turn = 0; turn < 10; turn += 1) {
      await Promise.resolve();
    }
  });
}

async function appWith(given?: Partial<AtStartDeps>, signedIn = true) {
  function App() {
    useLiveMapAtStart(given);
    return null;
  }
  await render(
    <FollowsContext.Provider value={follows(signedIn)}>
      <App />
    </FollowsContext.Provider>,
  );
}

const going = () => true;

beforeEach(() => {
  mockPhase = "idle";
  mockListeners.clear();
});

test("the Live map is off in the app: a start asks nothing and opens nothing", async () => {
  expect(LIVE_MAP_ON).toBe(false);
  // As the app has it: the switch is the real one, the rest would answer.
  const readers = deps();
  await appWith({
    readPref: readers.readPref,
    start: readers.start,
    settled: readers.settled,
    shared: readers.shared,
    putOnMap: readers.putOnMap,
    stop: readers.stop,
  } as unknown as Partial<AtStartDeps>);
  await moveTo("countdown");
  await moveTo("running");
  await moveTo("paused");
  await moveTo("running");
  await moveTo("idle");
  expect(readers.readPref).not.toHaveBeenCalled();
  expect(readers.settled).not.toHaveBeenCalled();
  expect(readers.start).not.toHaveBeenCalled();
  expect(readers.putOnMap).not.toHaveBeenCalled();
  expect(readers.stop).not.toHaveBeenCalled();

  const off = deps({ on: false });
  expect(await goOnMapAtStart(API, "running", going, off.asDeps)).toBe("off");
  expect(off.readPref).not.toHaveBeenCalled();
  expect(off.start).not.toHaveBeenCalled();
});

test("on, with «Followers»: a live without a link at the end of the countdown, on the map", async () => {
  const on = deps();
  await appWith(on.asDeps);
  await moveTo("countdown");
  expect(on.readPref).not.toHaveBeenCalled();
  await moveTo("running");
  expect(on.readPref).toHaveBeenCalledTimes(1);
  expect(on.readPref).toHaveBeenCalledWith({
    baseUrl: "http://api",
    token: (session as Session).token,
  });
  // The sport of «Settings», without a link, for the followers.
  expect(on.start).toHaveBeenCalledTimes(1);
  expect(on.start).toHaveBeenCalledWith(
    { baseUrl: "http://api", token: (session as Session).token },
    "cycling",
    null,
    { link: false, audience: "followers" },
  );
  expect(on.putOnMap).toHaveBeenCalledTimes(1);
  // Said to be made for the map: «Nobody» takes it back.
  expect(on.putOnMap.mock.calls[0]).toEqual([
    { baseUrl: "http://api", token: (session as Session).token },
    SHARE,
    true,
  ]);
  expect(on.stop).not.toHaveBeenCalled();
  expect(on.status()).toEqual({ kind: "sharing", id: SHARE, url: null });
});

test("only at the end of a countdown: a pause, a resume or an activity taken up again start nothing", async () => {
  const on = deps();
  await appWith(on.asDeps);
  // Taken up again: running with no countdown.
  await moveTo("running");
  await moveTo("paused");
  await moveTo("running");
  await moveTo("idle");
  expect(on.readPref).not.toHaveBeenCalled();
  expect(on.start).not.toHaveBeenCalled();
});

test("nothing without an account", async () => {
  const on = deps();
  await appWith(on.asDeps, false);
  await moveTo("countdown");
  await moveTo("running");
  expect(on.readPref).not.toHaveBeenCalled();
  expect(on.start).not.toHaveBeenCalled();
});

test("never by default: «Nobody», or a choice that could not be read, starts nothing", async () => {
  for (const read of [
    pref("nobody"),
    pref("nobody", true),
    { kind: "unreachable", url: "http://api" } as AccountOutcome<LiveMapPref>,
    { kind: "bad_answer", status: 500 } as AccountOutcome<LiveMapPref>,
    { kind: "bad_answer", status: 404 } as AccountOutcome<LiveMapPref>,
  ]) {
    const one = deps({ pref: read });
    expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("not_chosen");
    expect(one.start).not.toHaveBeenCalled();
    expect(one.putOnMap).not.toHaveBeenCalled();
  }
});

test("«Everyone» only with «I am 18 or older» said; «Followers» needs none", async () => {
  const minor = deps({ pref: pref("everyone", false) });
  expect(await goOnMapAtStart(API, "running", going, minor.asDeps)).toBe("not_chosen");
  expect(minor.start).not.toHaveBeenCalled();

  const adult = deps({ pref: pref("everyone", true) });
  expect(await goOnMapAtStart(API, "running", going, adult.asDeps)).toBe("on_map");
  // For the followers all the same: the map decides who else sees it.
  expect(adult.start).toHaveBeenCalledWith(API, "running", null, {
    link: false,
    audience: "followers",
  });

  const followers = deps({ pref: pref("followers", false) });
  expect(await goOnMapAtStart(API, "running", going, followers.asDeps)).toBe("on_map");
});

test("the choice is read again at each start: after «Nobody» nothing starts", async () => {
  let now = pref("followers");
  const one = deps();
  one.readPref.mockImplementation(async () => now);
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("on_map");
  await one.asDeps.stop();
  now = pref("nobody");
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("not_chosen");
  expect(one.readPref).toHaveBeenCalledTimes(2);
  expect(one.start).toHaveBeenCalledTimes(1);
});

test("an activity ended while the choice was read starts nothing", async () => {
  const one = deps();
  expect(await goOnMapAtStart(API, "running", () => false, one.asDeps)).toBe("over");
  expect(one.start).not.toHaveBeenCalled();
});

test("a live already on goes on the map as it is: its link stays, no new live", async () => {
  // A flight's «Share live at start» made its live with the link.
  const flight = deps();
  flight.set({ kind: "sharing", id: "the-flight", url: LINK });
  expect(await goOnMapAtStart(API, "paragliding", going, flight.asDeps)).toBe("on_map");
  expect(flight.start).not.toHaveBeenCalled();
  // The one request about that live is its row on the map: nothing asks to
  // change its link or who sees it in the Feed. It is the person's own, and
  // is not said to be made for the map.
  expect(flight.putOnMap.mock.calls).toEqual([[API, "the-flight", false]]);
  expect(flight.stop).not.toHaveBeenCalled();
  expect(flight.status()).toEqual({ kind: "sharing", id: "the-flight", url: LINK });
  expect(flight.outOfFeed).not.toHaveBeenCalled();
  expect(liveInFeed).not.toHaveBeenCalled();
  // And the hook has no way to show it to more people, or to take its link
  // away: what it may do to a live is this list.
  expect(Object.keys(flight.asDeps).sort()).toEqual([
    "on",
    "outOfFeed",
    "putOnMap",
    "readPref",
    "settled",
    "shared",
    "start",
    "stop",
  ]);
});

test("the person's own live is never stopped when the map does not take it", async () => {
  for (const map of [[NO_NETWORK, NO_NETWORK], [REFUSED]]) {
    const flight = deps({ map });
    flight.set({ kind: "sharing", id: "the-flight", url: LINK });
    expect(await goOnMapAtStart(API, "paragliding", going, flight.asDeps)).toBe(
      "left_as_it_is",
    );
    expect(flight.putOnMap).toHaveBeenCalledTimes(map.length);
    expect(flight.stop).not.toHaveBeenCalled();
    expect(flight.outOfFeed).not.toHaveBeenCalled();
    expect(flight.status()).toEqual({ kind: "sharing", id: "the-flight", url: LINK });
  }
});

test("with «Nobody» a live already on stays off the map", async () => {
  const flight = deps({ pref: pref("nobody") });
  flight.set({ kind: "sharing", id: "the-flight", url: "https://getmuw.app/live/abc" });
  expect(await goOnMapAtStart(API, "paragliding", going, flight.asDeps)).toBe(
    "not_chosen",
  );
  expect(flight.settled).not.toHaveBeenCalled();
  expect(flight.putOnMap).not.toHaveBeenCalled();
});

test("a live made by something else in the same moment is left as it is", async () => {
  const one = deps({ started: { kind: "busy" } });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("busy");
  expect(one.putOnMap).not.toHaveBeenCalled();
  expect(one.stop).not.toHaveBeenCalled();
});

test("a live that could not be made shares nothing", async () => {
  const one = deps({ started: { kind: "failed" } });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("failed");
  expect(one.putOnMap).not.toHaveBeenCalled();
  expect(one.stop).not.toHaveBeenCalled();
  expect(one.status()).toEqual({ kind: "off" });
});

test("no network for the map: tried again, then the live is stopped, not left open", async () => {
  const again = deps({ map: [NO_NETWORK, OK] });
  expect(await goOnMapAtStart(API, "running", going, again.asDeps)).toBe("on_map");
  // The same words the second time: the first may have been heard.
  expect(again.putOnMap.mock.calls).toEqual([
    [API, SHARE, true],
    [API, SHARE, true],
  ]);
  expect(again.stop).not.toHaveBeenCalled();

  const down = deps({ map: [NO_NETWORK, NO_NETWORK, OK] });
  expect(await goOnMapAtStart(API, "running", going, down.asDeps)).toBe("taken_back");
  expect(down.putOnMap).toHaveBeenCalledTimes(MAP_TRIES);
  expect(down.stop).toHaveBeenCalledTimes(1);
  expect(down.status()).toEqual({ kind: "off" });
});

test("the map says no (the choice went back to «Nobody»): stopped at once, not asked twice", async () => {
  const one = deps({ map: [REFUSED, OK] });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("taken_back");
  expect(one.putOnMap).toHaveBeenCalledTimes(1);
  expect(one.stop).toHaveBeenCalledTimes(1);
  expect(one.status()).toEqual({ kind: "off" });
});

test("«Share link» while the map is asked: still said to be made for the map", async () => {
  const linked = deps();
  linked.putOnMap.mockImplementation(async () => {
    linked.set({ kind: "sharing", id: SHARE, url: LINK });
    return OK;
  });
  expect(await goOnMapAtStart(API, "running", going, linked.asDeps)).toBe("on_map");
  expect(linked.putOnMap.mock.calls).toEqual([[API, SHARE, true]]);
  expect(linked.stop).not.toHaveBeenCalled();
  // On the map it stays in the followers' Feed, as the setting says.
  expect(linked.outOfFeed).not.toHaveBeenCalled();
});

test("its link taken while the map was asked: it goes on for the link, out of the Feed", async () => {
  // «Nobody» came first, or the network failed: the map does not have it.
  for (const answers of [[REFUSED], [NO_NETWORK, NO_NETWORK]]) {
    const linked = linkedMeanwhile(answers);
    expect(await goOnMapAtStart(API, "running", going, linked.asDeps)).toBe(
      "taken_back",
    );
    expect(linked.putOnMap).toHaveBeenCalledTimes(answers.length);
    expect(linked.outOfFeed).toHaveBeenCalledTimes(1);
    expect(linked.stop).not.toHaveBeenCalled();
    expect(linked.status()).toEqual({ kind: "sharing", id: SHARE, url: LINK });
  }
});

test("out of the Feed is asked again when it fails, while it is still that live", async () => {
  const linked = linkedMeanwhile();
  linked.outOfFeed.mockImplementation(async () => false);
  expect(await goOnMapAtStart(API, "running", going, linked.asDeps)).toBe("taken_back");
  expect(linked.outOfFeed).toHaveBeenCalledTimes(MAP_TRIES);
  expect(linked.stop).not.toHaveBeenCalled();

  // Over at the second try, or another activity's: no longer this one's.
  for (const next of [
    { kind: "off" },
    { kind: "sharing", id: "the-next-one", url: LINK },
  ] as LiveShareStatus[]) {
    const gone = linkedMeanwhile();
    gone.outOfFeed.mockImplementation(async () => {
      gone.set(next);
      return false;
    });
    expect(await goOnMapAtStart(API, "running", going, gone.asDeps)).toBe("taken_back");
    expect(gone.outOfFeed).toHaveBeenCalledTimes(1);
    expect(gone.stop).not.toHaveBeenCalled();
  }
});

test("as the app has it, out of the Feed is «nobody sees it there»", async () => {
  jest.mocked(liveInFeed).mockImplementationOnce(async () => true);
  const linked = linkedMeanwhile();
  // All but `outOfFeed`, which is the app's own.
  await appWith({
    on: true,
    readPref: linked.readPref,
    start: linked.start,
    settled: linked.settled,
    shared: linked.shared,
    putOnMap: linked.putOnMap,
    stop: linked.stop,
  } as unknown as Partial<AtStartDeps>);
  await moveTo("countdown");
  await moveTo("running");
  expect(jest.mocked(liveInFeed).mock.calls).toEqual([["none"]]);
  expect(linked.stop).not.toHaveBeenCalled();
});

test("an activity ended while the map was asked: its live is over already", async () => {
  const ended = deps();
  ended.putOnMap.mockImplementation(async () => {
    ended.set({ kind: "off" });
    return REFUSED;
  });
  expect(await goOnMapAtStart(API, "running", going, ended.asDeps)).toBe("taken_back");
  expect(ended.stop).not.toHaveBeenCalled();
  expect(ended.outOfFeed).not.toHaveBeenCalled();
});
