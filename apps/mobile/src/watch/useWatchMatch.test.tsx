import { act, renderHook } from "@testing-library/react-native";

import { newMatch, whistle } from "../match/matchState";
import type { WatchLink } from "./watchLink";
import type { LiveMatch } from "./watchMatch";
import { WATCH_MATCH_ON } from "./watchMatchOn";
import type { WatchMessage } from "./watchMessages";
import { useWatchMatch, type WatchMatchProps } from "./useWatchMatch";

// The match on the phone with the wrist's buttons (TASK-552 part F): a fake
// link stands for WatchConnectivity.

const T0 = Date.UTC(2026, 11, 16, 9, 0, 0);
const MIN = 60_000;

type FakeLink = WatchLink & {
  sent: WatchMessage[];
  hear(message: WatchMessage): void;
  listening: () => number;
};

function fakeLink(): FakeLink {
  const listeners = new Set<(message: WatchMessage) => void>();
  const link: FakeLink = {
    sent: [],
    send: (message) => link.sent.push(message),
    transfer: () => {},
    listen(onMessage) {
      listeners.add(onMessage);
      return () => listeners.delete(onMessage);
    },
    hear: (message) => listeners.forEach((listener) => listener(message)),
    listening: () => listeners.size,
    ready: () => Promise.resolve(true),
  };
  return link;
}

function football(startedMs = T0): LiveMatch {
  return {
    kind: "football",
    match: whistle(newMatch("football", startedMs), startedMs + MIN),
  };
}

const tap = (id: string, key: string, atMs: number): WatchMessage => ({
  type: "matchTap",
  id,
  key,
  atMs,
  at: atMs,
});

/** The taps of a match with them (golf keeps strokes, not taps). */
function eventsOf(live: LiveMatch): readonly unknown[] {
  return live.kind === "golf" ? [] : live.match.events;
}

async function render(props: WatchMatchProps) {
  return await renderHook((next: WatchMatchProps) => useWatchMatch(next), {
    initialProps: props,
  });
}

describe("useWatchMatch", () => {
  it("is off in this build", () => {
    expect(WATCH_MATCH_ON).toBe(false);
  });

  it("off, sends nothing and takes nothing", async () => {
    const link = fakeLink();
    const onChange = jest.fn();
    await render({ live: football(), onChange, link, on: false, now: () => T0 });
    expect(link.sent).toEqual([]);
    expect(link.listening()).toBe(0);
  });

  it("sends the match, and again at each change", async () => {
    const link = fakeLink();
    const first = football();
    const { rerender } = await render({
      live: first,
      onChange: jest.fn(),
      link,
      on: true,
      now: () => T0,
    });
    expect(link.sent).toHaveLength(1);
    expect(link.sent[0]).toMatchObject({ type: "match", sport: "football", at: T0 });
    await rerender({ live: first, onChange: jest.fn(), link, on: true, now: () => T0 });
    expect(link.sent).toHaveLength(1);
    await rerender({
      live: football(T0 + 1),
      onChange: jest.fn(),
      link,
      on: true,
      now: () => T0,
    });
    expect(link.sent).toHaveLength(2);
  });

  it("without a match sends nothing", async () => {
    const link = fakeLink();
    await render({ live: null, onChange: jest.fn(), link, on: true });
    await act(async () => link.hear(tap("a", "goal", T0)));
    expect(link.sent).toEqual([]);
  });

  it("gives a tap from the wrist to the screen, once", async () => {
    const link = fakeLink();
    const onChange = jest.fn();
    await render({
      live: football(),
      onChange,
      link,
      on: true,
      now: () => T0 + 30 * MIN,
    });
    await act(async () => {
      link.hear(tap("a", "goal", T0 + 23 * MIN));
      link.hear(tap("a", "goal", T0 + 23 * MIN));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    const changed = onChange.mock.calls[0][0] as LiveMatch;
    expect(eventsOf(changed)).toEqual([{ kind: "goal", atMs: T0 + 23 * MIN }]);
  });

  it("applies a second tap to the match the first one made", async () => {
    const link = fakeLink();
    const onChange = jest.fn();
    await render({
      live: football(),
      onChange,
      link,
      on: true,
      now: () => T0 + 30 * MIN,
    });
    await act(async () => {
      link.hear(tap("a", "goal", T0 + 5 * MIN));
      link.hear(tap("b", "assist", T0 + 6 * MIN));
    });
    const last = onChange.mock.calls[1][0] as LiveMatch;
    expect(eventsOf(last)).toHaveLength(2);
  });

  it("sends the match again when the watch's workout changes phase", async () => {
    const link = fakeLink();
    await render({
      live: football(),
      onChange: jest.fn(),
      link,
      on: true,
      now: () => T0,
    });
    const state = (phase: "running" | "paused"): WatchMessage => ({
      type: "state",
      phase,
      activity: "football",
      from: "watch",
      at: T0,
      movingMs: 0,
      distanceM: 0,
    });
    await act(async () => {
      link.hear(state("running"));
      link.hear(state("running"));
      link.hear(state("paused"));
    });
    expect(link.sent.filter((message) => message.type === "match")).toHaveLength(3);
  });

  it("stops listening when the screen goes", async () => {
    const link = fakeLink();
    const { unmount } = await render({
      live: football(),
      onChange: jest.fn(),
      link,
      on: true,
    });
    expect(link.listening()).toBe(1);
    await unmount();
    expect(link.listening()).toBe(0);
  });
});
