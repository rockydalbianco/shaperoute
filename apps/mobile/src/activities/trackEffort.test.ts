import type { Track } from "../navigation/trackRecorder";
import type { SnowDay } from "./snowDay";
import { skiedDay, trackEffort } from "./trackEffort";

// The input of the calories of every recorded track (TASK-575 D1): metres,
// seconds in movement and metres climbed; for alpine skiing the descents
// alone (TASK-424 part C2).

const TRACK: Track = { fixes: [], distanceM: 5230 };

const DAY: SnowDay = {
  descents: 4,
  skiedM: 9800,
  skiedMs: 2_400_000,
  verticalM: 1650,
  topMps: 18.2,
} as SnowDay;

describe("trackEffort", () => {
  it("takes the track's metres, the seconds and the climb as they are", () => {
    expect(trackEffort("running", TRACK, 1500, 42, null)).toEqual({
      activity: "running",
      metres: 5230,
      seconds: 1500,
      climbM: 42,
    });
  });

  it("keeps a climb the phone could not measure as null", () => {
    expect(trackEffort("cycling", TRACK, 900, null, null).climbM).toBeNull();
  });

  it("counts a day on the snow by its descents, without climbing", () => {
    expect(trackEffort("skiing", TRACK, 7200, 300, DAY)).toEqual({
      activity: "skiing",
      metres: 9800,
      seconds: 2400,
      climbM: null,
    });
  });

  it("reads the day itself when the caller has none", () => {
    expect(trackEffort("running", TRACK, 1500, 10)).toEqual(
      trackEffort("running", TRACK, 1500, 10, null),
    );
  });
});

describe("skiedDay", () => {
  it("is null for a sport whose distance is not the one skied", () => {
    expect(skiedDay("running", TRACK)).toBeNull();
    expect(skiedDay("cycling", TRACK)).toBeNull();
  });

  it("is the day on the snow for alpine skiing", () => {
    const day = skiedDay("skiing", TRACK);
    expect(day).not.toBeNull();
    expect(day?.skiedM).toEqual(expect.any(Number));
  });
});
