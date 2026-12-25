import { act, renderHook } from "@testing-library/react-native";
import { useState } from "react";

import { type GolfUnderWay, newGolfRound } from "../golf/golfState";
import { basketPointsOf, newBasket, withBasketSetup } from "../match/basketState";
import { countOf, type MatchUnderWay, newMatch, whistle } from "../match/matchState";
import { newTennis, type TennisUnderWay, withTennisSetup } from "../match/tennisState";
import type { WatchLink } from "./watchLink";
import type { WatchMessage } from "./watchMessages";
import {
  useWatchBasket,
  useWatchFootball,
  useWatchGolf,
  useWatchTennis,
} from "./useWatchLiveMatch";

// The match being recorded with the wrist's buttons (TASK-552 part F1c): a
// fake link stands for WatchConnectivity, a state for the screen's match.

const T0 = Date.UTC(2026, 11, 17, 9, 0, 0);
const MIN = 60_000;

type FakeLink = WatchLink & { sent: WatchMessage[]; hear(message: WatchMessage): void };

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
    ready: () => Promise.resolve(true),
  };
  return link;
}

const tapOf = (id: string, key: string, atMs: number): WatchMessage => ({
  type: "matchTap",
  id,
  key,
  atMs,
  at: atMs,
});

/** The screen's match and its `update`, as useMatchUnderWay gives them. */
function useScreen<M>(first: M): [M, (change: (match: M) => M) => void] {
  const [match, setMatch] = useState(first);
  return [match, setMatch];
}

const OPTIONS = { on: true, now: () => T0 + 10 * MIN };

describe("useWatchFootball", () => {
  it("sends the card once per change, and a tap from the wrist counts", async () => {
    const link = fakeLink();
    const first: MatchUnderWay = whistle(newMatch("football", T0), T0 + MIN);
    const view = await renderHook(() => {
      const [match, update] = useScreen(first);
      useWatchFootball(match, update, { ...OPTIONS, link });
      return match;
    });
    expect(link.sent).toHaveLength(1);
    await view.rerender({});
    expect(link.sent).toHaveLength(1);
    await act(async () => link.hear(tapOf("a", "goal", T0 + 5 * MIN)));
    expect(countOf(view.result.current, "goal")).toBe(1);
    expect(view.result.current.events[0].atMs).toBe(T0 + 5 * MIN);
    expect(link.sent).toHaveLength(2);
    expect(link.sent[1]).toMatchObject({ type: "match", counts: [1, 0, 0, 0] });
    await view.unmount();
  });

  it("sends nothing while switched off", async () => {
    const link = fakeLink();
    const view = await renderHook(() => {
      const [match, update] = useScreen(newMatch("futsal", T0));
      useWatchFootball(match, update, { ...OPTIONS, on: false, link });
    });
    expect(link.sent).toHaveLength(0);
    await view.unmount();
  });
});

describe("useWatchBasket and useWatchTennis", () => {
  it("count basketball's points", async () => {
    const link = fakeLink();
    const first = withBasketSetup(newBasket(T0), {
      team: null,
      opponent: null,
      position: null,
    });
    const view = await renderHook(() => {
      const [match, update] = useScreen(first);
      useWatchBasket(match, update, { ...OPTIONS, link });
      return match;
    });
    await act(async () => link.hear(tapOf("b", "three", T0 + MIN)));
    expect(basketPointsOf(view.result.current)).toBe(3);
    expect(link.sent[0]).toMatchObject({ type: "match", sport: "basketball" });
    await view.unmount();
  });

  it("play tennis's points", async () => {
    const link = fakeLink();
    const first: TennisUnderWay = withTennisSetup(
      newTennis("tennis", T0),
      { format: "singles", side: null, team: null, opponent: null },
      T0,
    );
    const view = await renderHook(() => {
      const [match, update] = useScreen(first);
      useWatchTennis(match, update, { ...OPTIONS, link });
      return match;
    });
    await act(async () => link.hear(tapOf("c", "us", T0 + MIN)));
    expect(view.result.current.points).toEqual({ us: 1, them: 0 });
    expect(link.sent[1]).toMatchObject({
      games: { us: 0, them: 0 },
      points: { us: 1, them: 0 },
    });
    await view.unmount();
  });
});

describe("useWatchGolf", () => {
  it("sends nothing before the round starts, then counts a stroke", async () => {
    const link = fakeLink();
    const view = await renderHook(
      ({ round }: { round: GolfUnderWay | null }) => {
        const [match, update] = useScreen(round);
        useWatchGolf(
          match,
          (change) => update((before) => (before === null ? before : change(before))),
          {
            ...OPTIONS,
            link,
          },
        );
        return match;
      },
      { initialProps: { round: null as GolfUnderWay | null } },
    );
    expect(link.sent).toHaveLength(0);
    await view.unmount();
    const started = await renderHook(() => {
      const [match, update] = useScreen<GolfUnderWay | null>(newGolfRound(T0, 9));
      useWatchGolf(
        match,
        (change) => update((before) => (before === null ? before : change(before))),
        {
          ...OPTIONS,
          link,
        },
      );
      return match;
    });
    expect(link.sent[0]).toMatchObject({ type: "match", sport: "golf", period: 1 });
    await act(async () => link.hear(tapOf("g", "stroke", T0 + MIN)));
    expect(started.result.current?.holes[0].strokes).toBe(1);
    await started.unmount();
  });
});
