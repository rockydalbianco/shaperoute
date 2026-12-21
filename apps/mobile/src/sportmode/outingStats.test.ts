import type { SportOuting } from "@shaperoute/shared-types";

import { bestsOf, monthOf, totalsOf, valueOf, weekOf } from "./outingStats";
import { measureOf, outingActivityOf, outingSeasonOf } from "./sportMode";

/** An outing at local `day` of November 2026, 09:00 on the phone's clock. */
function outing(day: number, over: Partial<SportOuting> = {}): SportOuting {
  return {
    id: `run-${day}`,
    started_at: new Date(2026, 10, day, 9, 0).toISOString(),
    distance_m: 8000,
    duration_s: 3 * 3600,
    climb_m: 1000,
    top_m: 2500,
    title: null,
    place: null,
    ...over,
  };
}

// Saturday 28 November 2026; its week starts on Monday 23.
const TODAY = new Date(2026, 10, 28, 18, 0);

describe("the sports with «SportOutings» (TASK-526 part A)", () => {
  it("are cross-country skiing, ski touring and mountaineering", () => {
    expect(outingActivityOf("xc_ski")).toBe("xc_skiing");
    expect(outingActivityOf("skimo")).toBe("ski_touring");
    expect(outingActivityOf("alpinism")).toBe("alpinism");
    expect(outingActivityOf("stretch")).toBeNull();
    expect(outingActivityOf("paragliding")).toBeNull();
    expect(outingActivityOf("ski")).toBeNull();
  });

  it("count km on cross-country skis and the climb up a mountain", () => {
    expect(measureOf("xc_skiing")).toBe("distance");
    expect(measureOf("ski_touring")).toBe("climb");
    expect(measureOf("alpinism")).toBe("climb");
  });

  it("have a winter season on snow and a calendar year for mountaineering", () => {
    expect(outingSeasonOf("ski_touring", TODAY)).toEqual({
      from: "2026-07-01",
      to: "2027-06-30",
      years: "2026/27",
    });
    expect(outingSeasonOf("xc_skiing", new Date(2027, 1, 3))).toEqual({
      from: "2026-07-01",
      to: "2027-06-30",
      years: "2026/27",
    });
    expect(outingSeasonOf("alpinism", TODAY)).toEqual({
      from: "2026-01-01",
      to: "2026-12-31",
      years: "2026",
    });
  });
});

describe("the numbers of the season", () => {
  it("sums what is known and keeps the highest top", () => {
    const totals = totalsOf([
      outing(28),
      outing(24, { climb_m: null, top_m: null, distance_m: 4000 }),
      outing(10, { top_m: 3100 }),
    ]);
    expect(totals).toEqual({
      count: 3,
      distance_m: 20000,
      duration_s: 9 * 3600,
      climb_m: 2000,
      top_m: 3100,
    });
    expect(totalsOf([]).top_m).toBeNull();
  });

  it("reads an outing in the sport's measure", () => {
    expect(valueOf(outing(1), "climb")).toBe(1000);
    expect(valueOf(outing(1, { climb_m: null }), "climb")).toBe(0);
    expect(valueOf(outing(1), "distance")).toBe(8000);
  });

  it("puts this week's outings on their days from Monday", () => {
    const week = weekOf(
      [
        outing(28, { climb_m: 1240 }),
        outing(28, { climb_m: 100 }),
        outing(24),
        outing(20),
      ],
      TODAY,
      "climb",
    );
    expect(week.map((day) => day.count)).toEqual([0, 1, 0, 0, 0, 2, 0]);
    expect(week[5].value).toBe(1340);
    expect(week[1].value).toBe(1000);
  });

  it("marks the days of this month with an outing", () => {
    const month = monthOf(
      [
        outing(28),
        outing(28),
        outing(2),
        outing(30, {
          started_at: new Date(2026, 9, 30, 9).toISOString(),
        }),
      ],
      TODAY,
    );
    expect(month.length).toBe(30);
    expect([...month.days].sort((a, b) => a - b)).toEqual([2, 28]);
    expect(month.count).toBe(3);
  });

  it("finds the records up a mountain, the earlier keeping a tie", () => {
    const list = [
      outing(28, { climb_m: 1600, duration_s: 4 * 3600 }),
      outing(20, { top_m: 3170, duration_s: 4 * 3600 }),
      outing(10, { climb_m: null, top_m: null, duration_s: 2 * 3600 }),
    ];
    const bests = bestsOf(list, "climb");
    expect(bests.map((best) => [best.kind, best.value, best.outing.id])).toEqual([
      ["climb", 1600, "run-28"],
      ["top", 3170, "run-20"],
      ["longest", 4 * 3600, "run-20"],
    ]);
  });

  it("finds the farthest and the longest on cross-country skis", () => {
    const bests = bestsOf([outing(28, { distance_m: 21000 }), outing(2)], "distance");
    expect(bests.map((best) => best.kind)).toEqual(["farthest", "longest"]);
    expect(bests[0].value).toBe(21000);
  });

  it("leaves out a record nobody holds", () => {
    const bests = bestsOf([outing(28, { climb_m: null, top_m: null })], "climb");
    expect(bests.map((best) => best.kind)).toEqual(["longest"]);
    expect(bestsOf([], "climb")).toEqual([]);
  });
});
