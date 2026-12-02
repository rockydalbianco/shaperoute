import { act, renderHook } from "@testing-library/react-native";

import {
  liveRun,
  NO_LIVE_RUN,
  publishLiveRun,
  subscribeLiveRun,
  useLiveRun,
} from "./liveRun";
import { emptyTrack } from "./trackRecorder";
import type { FreeRunState } from "./useFreeRun";

/* TASK-504: the run outside the app's root, read only by what shows it. */

const running = (n: number): FreeRunState => ({
  status: "running",
  track: { ...emptyTrack(), distanceM: n },
  position: [46, 11],
});

afterEach(() => {
  publishLiveRun(NO_LIVE_RUN);
});

describe("publishLiveRun", () => {
  it("tells its readers of a change, and only of a change", () => {
    const told = jest.fn();
    const stop = subscribeLiveRun(told);
    const free = running(1);
    publishLiveRun({ free });
    expect(liveRun().free).toBe(free);
    expect(told).toHaveBeenCalledTimes(1);
    // The same value again: nobody is told.
    publishLiveRun({ free });
    publishLiveRun({ navigation: liveRun().navigation });
    expect(told).toHaveBeenCalledTimes(1);
    stop();
    publishLiveRun({ free: running(2) });
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("keeps what it is not told of", () => {
    const mapTurn = { ...NO_LIVE_RUN.mapTurn, bearing: 30 };
    publishLiveRun({ mapTurn });
    publishLiveRun({ free: running(1) });
    expect(liveRun().mapTurn).toBe(mapTurn);
    expect(liveRun().navigation).toBe(NO_LIVE_RUN.navigation);
  });
});

describe("useLiveRun", () => {
  it("draws again only when what it takes changes", async () => {
    let draws = 0;
    const { result } = await renderHook(() => {
      draws += 1;
      return useLiveRun((run) => run.free.status);
    });
    expect(result.current).toBe("starting");
    const first = draws;
    // Each fix is a new state, the status the same: no new draw.
    await act(async () => {
      publishLiveRun({ free: running(1) });
    });
    expect(result.current).toBe("running");
    const afterStart = draws;
    expect(afterStart).toBe(first + 1);
    await act(async () => {
      publishLiveRun({ free: running(2) });
      publishLiveRun({ free: running(3) });
      publishLiveRun({ mapTurn: { ...NO_LIVE_RUN.mapTurn, bearing: 90 } });
    });
    expect(draws).toBe(afterStart);
  });

  it("draws with each fix what reads the fixes", async () => {
    const { result } = await renderHook(() =>
      useLiveRun((run) => (run.free.status === "running" ? run.free.track : null)),
    );
    expect(result.current).toBeNull();
    const free = running(5);
    await act(async () => {
      publishLiveRun({ free });
    });
    expect(result.current).toBe(free.status === "running" ? free.track : undefined);
  });
});
