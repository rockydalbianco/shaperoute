import type { GymPlanItem } from "@shaperoute/shared-types";

import { setsLabel } from "./SessionEditor";

// The sets of an exercise as the session editor lists them (TASK-575 D1).

function item(fields: Partial<GymPlanItem>): GymPlanItem {
  return { exercise: "bench_press", kind: "reps", sets: 4, ...fields } as GymPlanItem;
}

describe("setsLabel", () => {
  it("writes sets × reps", () => {
    expect(setsLabel(item({ reps: 10 }))).toBe("4 × 10");
  });

  it("writes sets × minutes:seconds for timed sets", () => {
    expect(setsLabel(item({ sets: 3, duration_s: 45 }))).toBe("3 × 0:45");
    expect(setsLabel(item({ sets: 2, duration_s: 125 }))).toBe("2 × 2:05");
  });

  it("prefers the reps when both are there", () => {
    expect(setsLabel(item({ reps: 8, duration_s: 30 }))).toBe("4 × 8");
  });

  it("writes the sets alone when neither is there", () => {
    expect(setsLabel(item({}))).toBe("4 ×");
  });
});
