/**
 * On the Live map from the start of an activity (TASK-592 part D): only
 * with the Live map on in the app, only for who chose «Followers» or
 * «Everyone» (this one with «I am 18 or older» said), only at the end of a
 * countdown and with an account; never by default, never after «Nobody»,
 * never when the choice could not be read. A live this made and cannot
 * put on the map is stopped: none is left open unseen; used by the person
 * meanwhile, it leaves the followers' Feed and goes on. Without network it
 * goes on, and the map is asked again when the server is heard. A live
 * already on (a flight's «Share live at start»), or asked for in the place
 * of the app's, goes on the map as it is, and is never stopped from here
 * (the user's choice 14). The map is told which live was made for it, and
 * that one alone (the user's choice 28). With the real store and both
 * starts of an activity: `mapStandIn.test.tsx`.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveMapPref, Session } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import type {
  LiveShareStatus,
  LiveShareUse,
  StartOutcome,
} from "../liveShare/liveShareStore";
import type { RunPhase } from "../navigation/runControl";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import type { LiveMapApi } from "./liveMapApi";
import { LIVE_MAP_ON } from "./liveMapOn";
import {
  type AtStartDeps,
  FEED_TRIES,
  goOnMapAtStart,
  joinMapNow,
  leaveMapNow,
  useLiveMapAtStart,
  WORDS_MOST,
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
jest.mock("../liveShare/liveShareStore", () => {
  const asked = () => {
    throw new Error("the real live share store was asked");
  };
  return {
    liveOutOfFeed: asked,
    liveShareAfter: asked,
    liveShareHeard: asked,
    liveShareMadeForMap: asked,
    liveShareOffs: asked,
    liveShareUse: asked,
    settledLiveShare: asked,
    startLiveShare: asked,
    stopLiveShare: asked,
  };
});

const SHARE = "0b6f6d0e-6c1b-4f0e-9a51-7f3f0c9f2a11";
const LINK = "https://getmuw.app/live/abc";
const API: LiveMapApi = { baseUrl: "http://api", token: (session as Session).token };
const OK: AccountOutcome<null> = { kind: "ok", value: null };
const NO_NETWORK: AccountOutcome<null> = { kind: "unreachable", url: "http://api" };
function says(code: string): AccountOutcome<null> {
  return {
    kind: "api_error",
    code,
    message: "…",
    retryAfterS: null,
  } as unknown as AccountOutcome<null>;
}
const REFUSED = says("invalid_request");

function pref(
  audience: LiveMapPref["audience"],
  adult = false,
): AccountOutcome<LiveMapPref> {
  return { kind: "ok", value: { audience, adult_confirmed: adult } };
}

/** The app's side of a live, as the store keeps it: off, then the share
 * `start` made, until `stop`. The server is heard as soon as somebody waits
 * for a word of it; nobody waits for the live after this one but in vain,
 * until `set` puts it. */
function deps(
  given: {
    on?: boolean;
    pref?: AccountOutcome<LiveMapPref>;
    started?: StartOutcome;
    map?: AccountOutcome<null>[];
    use?: LiveShareUse;
  } = {},
) {
  let status: LiveShareStatus = { kind: "off" };
  /** The one `start` made, for the map. */
  let made: string | null = null;
  let late: (() => void)[] = [];
  let offs = 0;
  const set = (next: LiveShareStatus) => {
    status = next;
    offs += next.kind === "off" ? 1 : 0;
    const all = late;
    late = [];
    all.forEach((look) => look());
  };
  const map = [...(given.map ?? [OK])];
  const all = {
    on: given.on ?? true,
    readPref: jest.fn(async () => given.pref ?? pref("followers")),
    start: jest.fn(async (): Promise<StartOutcome> => {
      const outcome = given.started ?? { kind: "started_without_link" };
      if (outcome.kind === "started_without_link") {
        made = SHARE;
        set({ kind: "sharing", id: SHARE, url: null });
      }
      return outcome;
    }),
    settled: jest.fn(async () => status),
    madeForMap: jest.fn(() => status.kind === "sharing" && status.id === made),
    putOnMap: jest.fn(async (_api: unknown, _id: string, _made?: boolean) => {
      const answer = map.shift();
      if (answer === undefined) {
        throw new Error("the map was asked once too many");
      }
      return answer;
    }),
    heard: jest.fn(async () => {}),
    after: jest.fn(
      (id: string) =>
        new Promise<LiveShareStatus>((resolve) => {
          const look = () => {
            if (
              status.kind === "off" ||
              (status.kind === "sharing" && status.id !== id)
            ) {
              resolve(status);
            } else {
              late.push(look);
            }
          };
          look();
        }),
    ),
    offs: jest.fn(() => offs),
    use: jest.fn((): LiveShareUse => given.use ?? "none"),
    outOfFeed: jest.fn(async (): Promise<boolean> => true),
    stop: jest.fn(async () => set({ kind: "off" })),
  };
  return { ...all, asDeps: all as unknown as AtStartDeps, set, status: () => status };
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
  return render(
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
    { link: false, audience: "followers", forMap: true },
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

test("the choice made halfway: on the map now, in motion or in a pause, and only then", async () => {
  for (const [phase, starts] of [
    ["running", 1],
    ["paused", 1],
    // Its end sees to it; and with no activity there is nothing to show.
    ["countdown", 0],
    ["idle", 0],
  ] as const) {
    const given = deps();
    const app = await appWith(given);
    await act(async () => {
      mockPhase = phase;
    });
    await act(async () => joinMapNow());
    expect(given.start).toHaveBeenCalledTimes(starts);
    expect(given.putOnMap).toHaveBeenCalledTimes(starts);
    await app.unmount();
    // The app closed, or another account: nobody is left to do it.
    await act(async () => joinMapNow());
    expect(given.start).toHaveBeenCalledTimes(starts);
    mockPhase = "idle";
  }
});

test("the choice made halfway goes by the same rules: read again, and with an account", async () => {
  mockPhase = "running";
  for (const [given, signedIn] of [
    [deps({ on: false }), true],
    [deps({ pref: pref("nobody") }), true],
    [deps({ pref: pref("everyone", false) }), true],
    [deps(), false],
  ] as const) {
    const app = await appWith(given, signedIn);
    await act(async () => joinMapNow());
    expect(given.start).not.toHaveBeenCalled();
    await app.unmount();
  }
  mockPhase = "idle";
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
    forMap: true,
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
  // And the hook has no way to show it to more people, or to take its link
  // away: what it may do to a live is this list.
  expect(Object.keys(flight.asDeps).sort()).toEqual([
    "after",
    "heard",
    "madeForMap",
    "offs",
    "on",
    "outOfFeed",
    "putOnMap",
    "readPref",
    "settled",
    "start",
    "stop",
    "use",
  ]);
});

test("the person's own live is never stopped when the map refuses it", async () => {
  const flight = deps({ map: [REFUSED], use: "theirs" });
  flight.set({ kind: "sharing", id: "the-flight", url: LINK });
  expect(await goOnMapAtStart(API, "paragliding", going, flight.asDeps)).toBe(
    "left_as_it_is",
  );
  expect(flight.putOnMap).toHaveBeenCalledTimes(1);
  expect(flight.stop).not.toHaveBeenCalled();
  expect(flight.outOfFeed).not.toHaveBeenCalled();
  expect(flight.status()).toEqual({ kind: "sharing", id: "the-flight", url: LINK });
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

test("a live of the person's own that came first goes on the map as it is", async () => {
  // Asked for while the app was making its own, or a moment before.
  for (const kind of ["started_without_link", "busy"] as const) {
    const one = deps({ map: [REFUSED] });
    one.start.mockImplementation(async () => {
      one.set({ kind: "sharing", id: "the-planned-one", url: null });
      return { kind };
    });
    expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe(
      "left_as_it_is",
    );
    expect(one.putOnMap.mock.calls).toEqual([[API, "the-planned-one", false]]);
    expect(one.stop).not.toHaveBeenCalled();
    expect(one.outOfFeed).not.toHaveBeenCalled();
  }
});

test("a live that could not be made shares nothing", async () => {
  const one = deps({ started: { kind: "failed" } });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("failed");
  expect(one.putOnMap).not.toHaveBeenCalled();
  expect(one.stop).not.toHaveBeenCalled();
  expect(one.status()).toEqual({ kind: "off" });
});

test("no network for the map: the live goes on, and the map is asked when the server is heard", async () => {
  // Also what the server says when the fault is its own refuses nothing.
  const lost = [
    NO_NETWORK,
    { kind: "bad_answer", status: 502 } as AccountOutcome<null>,
    says("engine_error"),
    says("accounts_unavailable"),
    says("too_many_requests"),
  ];
  for (const own of [false, true]) {
    const one = deps({ map: [...lost, OK] });
    if (own) {
      one.set({ kind: "sharing", id: SHARE, url: LINK });
    }
    expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("on_map");
    // The same words every time: one of them may have been heard.
    expect(one.putOnMap.mock.calls).toEqual(
      [...lost, OK].map(() => [API, SHARE, !own]),
    );
    // At the first word of the server, then at every second, fourth, eighth.
    expect(one.heard).toHaveBeenCalledTimes(1 + 2 + 4 + WORDS_MOST + WORDS_MOST);
    expect(one.stop).not.toHaveBeenCalled();
    expect(one.outOfFeed).not.toHaveBeenCalled();
  }
});

test("over before the map had it, or with another in its place: asked for it no more", async () => {
  for (const next of [
    { kind: "off" },
    { kind: "sharing", id: "the-planned-one", url: null },
  ] as LiveShareStatus[]) {
    const one = deps({ map: [NO_NETWORK, OK] });
    one.heard.mockImplementationOnce(async () => one.set(next));
    expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("gone");
    await act(async () => {});
    expect(one.stop).not.toHaveBeenCalled();
    // The one in its place goes on the map: the person's own.
    expect(one.putOnMap.mock.calls.slice(1)).toEqual(
      next.kind === "sharing" ? [[API, "the-planned-one", false]] : [],
    );
  }
});

test("a live the person asks for in the place of the app's goes on the map as theirs", async () => {
  const one = deps({ map: [OK, NO_NETWORK, OK, OK] });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("on_map");
  await act(async () => one.set({ kind: "sharing", id: "the-planned-one", url: null }));
  await act(async () => one.set({ kind: "sharing", id: "the-last-one", url: LINK }));
  expect(one.putOnMap.mock.calls).toEqual([
    [API, SHARE, true],
    [API, "the-planned-one", false],
    [API, "the-planned-one", false],
    [API, "the-last-one", false],
  ]);
  // «Stop sharing», then one started by hand: that is not in its place.
  await act(async () => one.set({ kind: "off" }));
  await act(async () => one.set({ kind: "sharing", id: "by-hand", url: LINK }));
  expect(one.putOnMap).toHaveBeenCalledTimes(4);
  expect(one.stop).not.toHaveBeenCalled();
});

test("one started by hand after «Stop sharing» is not put on the map by a request still open", async () => {
  // The planned one that took the place of the app's, if there was one.
  for (const between of [[], ["the-planned-one"]]) {
    const one = deps();
    let answer: (is: AccountOutcome<null>) => void = () => {};
    one.putOnMap.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const outcome = goOnMapAtStart(API, "running", going, one.asDeps);
    await act(async () => {});
    expect(one.putOnMap).toHaveBeenCalledTimes(1);
    for (const id of between) {
      one.set({ kind: "sharing", id, url: null });
    }
    one.set({ kind: "off" });
    one.set({ kind: "sharing", id: "for-a-friend", url: LINK });
    await act(async () => answer(NO_NETWORK));
    expect(await outcome).toBe("gone");
    await act(async () => {});
    expect(one.putOnMap).toHaveBeenCalledTimes(1);
    expect(one.stop).not.toHaveBeenCalled();
    expect(one.outOfFeed).not.toHaveBeenCalled();
  }
});

test("«Nobody» saved in the app takes back what was made for the map, and that alone", async () => {
  const own = async (use: LiveShareUse) => {
    const one = deps({ use });
    await one.start();
    await leaveMapNow(one.asDeps);
    return [one.stop.mock.calls.length, one.outOfFeed.mock.calls.length];
  };
  expect(await own("none")).toEqual([1, 0]);
  // Used: it goes on for that alone, and out of the followers' Feed.
  expect(await own("theirs")).toEqual([0, 1]);
  expect(await own("feed_chosen")).toEqual([0, 0]);
  for (const status of [
    { kind: "off" },
    { kind: "sharing", id: "by-hand", url: LINK },
  ] as LiveShareStatus[]) {
    const theirs = deps();
    theirs.set(status);
    await leaveMapNow(theirs.asDeps);
    expect(theirs.stop).not.toHaveBeenCalled();
    expect(theirs.outOfFeed).not.toHaveBeenCalled();
  }
});

test("the map says no (the choice went back to «Nobody»): stopped at once, not asked twice", async () => {
  const one = deps({ map: [REFUSED] });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("taken_back");
  expect(one.putOnMap).toHaveBeenCalledTimes(1);
  expect(one.stop).toHaveBeenCalledTimes(1);
  expect(one.status()).toEqual({ kind: "off" });
});

test("refused only once the network is back: stopped then", async () => {
  const one = deps({ map: [NO_NETWORK, says("http_error")] });
  expect(await goOnMapAtStart(API, "running", going, one.asDeps)).toBe("taken_back");
  expect(one.stop).toHaveBeenCalledTimes(1);
});

test("used by the person while the map was asked: it goes on, out of the Feed", async () => {
  // Its link taken, or sent with «Send in MuW»: the map does not have it.
  const used = deps({ map: [REFUSED], use: "theirs" });
  expect(await goOnMapAtStart(API, "running", going, used.asDeps)).toBe("taken_back");
  // Said to be made for the map all the same: that does not change.
  expect(used.putOnMap.mock.calls).toEqual([[API, SHARE, true]]);
  expect(used.outOfFeed).toHaveBeenCalledTimes(1);
  expect(used.stop).not.toHaveBeenCalled();
  expect(used.status()).toEqual({ kind: "sharing", id: SHARE, url: null });
});

test("who sees it in the Feed chosen by hand meanwhile: that choice stays", async () => {
  const chosen = deps({ map: [REFUSED], use: "feed_chosen" });
  expect(await goOnMapAtStart(API, "running", going, chosen.asDeps)).toBe("taken_back");
  expect(chosen.outOfFeed).not.toHaveBeenCalled();
  expect(chosen.stop).not.toHaveBeenCalled();
});

test("out of the Feed is asked again when it fails, while it is still that live", async () => {
  const used = deps({ map: [REFUSED], use: "theirs" });
  used.outOfFeed.mockImplementation(async () => false);
  expect(await goOnMapAtStart(API, "running", going, used.asDeps)).toBe("taken_back");
  expect(used.outOfFeed).toHaveBeenCalledTimes(FEED_TRIES);
  expect(used.stop).not.toHaveBeenCalled();

  // Over at the second try, or another activity's: no longer this one's.
  for (const next of [
    { kind: "off" },
    { kind: "sharing", id: "the-next-one", url: LINK },
  ] as LiveShareStatus[]) {
    const gone = deps({ map: [REFUSED, OK], use: "theirs" });
    gone.outOfFeed.mockImplementation(async () => {
      gone.set(next);
      return false;
    });
    expect(await goOnMapAtStart(API, "running", going, gone.asDeps)).toBe("taken_back");
    expect(gone.outOfFeed).toHaveBeenCalledTimes(1);
    expect(gone.stop).not.toHaveBeenCalled();
  }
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
