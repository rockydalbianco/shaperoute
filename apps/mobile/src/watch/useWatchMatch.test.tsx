import { act, renderHook } from "@testing-library/react-native";

import { goToHole, newGolfRound } from "../golf/golfState";
import { newMatch, tap as phoneTap, whistle } from "../match/matchState";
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
  it("is off without a build number, as here and in Expo Go", () => {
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

  it("sends the match back for a tap it does not take: a third yellow card", async () => {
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
      link.hear(tap("a", "yellow", T0 + 5 * MIN));
      link.hear(tap("b", "yellow", T0 + 6 * MIN));
    });
    // The screen of this test does not draw again: only the first card.
    expect(link.sent).toHaveLength(1);
    await act(async () => link.hear(tap("c", "yellow", T0 + 7 * MIN)));
    // The wrist shows three: the card says two.
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(link.sent).toHaveLength(2);
    expect(link.sent[1]).toMatchObject({
      type: "match",
      sport: "football",
      keys: ["goal", "assist", "yellow", "red"],
      counts: [0, 0, 2, 0],
      at: T0 + 30 * MIN,
    });
  });

  it("sends the match back for a tap already counted", async () => {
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
      link.hear(tap("a", "goal", T0 + 5 * MIN));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(link.sent).toHaveLength(2);
    expect(link.sent[1]).toMatchObject({ type: "match", counts: [1, 0, 0, 0] });
  });

  it("sends the match back for an «Undo» after a tap of the phone", async () => {
    const link = fakeLink();
    const onChange = jest.fn();
    const props = { onChange, link, on: true, now: () => T0 + 30 * MIN };
    const { rerender } = await render({ live: football(), ...props });
    await act(async () => link.hear(tap("a", "goal", T0 + 5 * MIN)));
    const tapped = onChange.mock.calls[0][0] as LiveMatch;
    if (tapped.kind !== "football") {
      throw new Error("not football");
    }
    // A goal on the phone, after the wrist's.
    const both: LiveMatch = {
      kind: "football",
      match: phoneTap(tapped.match, "goal", T0 + 8 * MIN),
    };
    await rerender({ live: both, ...props });
    const before = link.sent.length;
    await act(async () => link.hear({ type: "matchUndo", id: "a", at: T0 + 9 * MIN }));
    // The wrist took one away: the phone did not, and says so.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(link.sent).toHaveLength(before + 1);
    expect(link.sent[before]).toMatchObject({ type: "match", counts: [2, 0, 0, 0] });
  });

  it("puts the wrist right on the hole after the last one", async () => {
    const link = fakeLink();
    const onChange = jest.fn();
    const props = { onChange, link, on: true, now: () => T0 + 30 * MIN };
    const last: LiveMatch = { kind: "golf", match: goToHole(newGolfRound(T0, 9), 9) };
    const { rerender } = await render({ live: last, ...props });
    await act(async () => link.hear(tap("a", "next_hole", T0 + 20 * MIN)));
    // The round stays on its last hole, and the screen keeps it as a move:
    // its next drawing sends the card, the wrist is back on hole 9.
    expect(onChange).toHaveBeenCalledTimes(1);
    const kept = onChange.mock.calls[0][0] as LiveMatch;
    expect(kept.kind === "golf" && kept.match.current).toBe(9);
    const before = link.sent.length;
    await rerender({ live: kept, ...props });
    expect(link.sent).toHaveLength(before + 1);
    expect(link.sent[before]).toMatchObject({
      type: "match",
      sport: "golf",
      period: 9,
    });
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
