import type { GymFile, FileWorkout } from "./gymCsv";
import {
  EARLIEST_MS,
  importChoice,
  importedKey,
  importPlan,
  type ImportedWorkout,
  MAX_SETS,
  ownKind,
  readGymCsv,
} from "./importedWorkouts";

const NOW = new Date(2024, 5, 1, 12, 0).getTime();

function bytesOf(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, "utf8"));
}

function workout(
  day: number,
  sets: FileWorkout["sets"],
  durationS: number | null = 3600,
): FileWorkout {
  return {
    title: `Day ${day}`,
    startMs: new Date(2023, 0, day, 18, 0).getTime(),
    durationS,
    sets,
  };
}

function fileOf(
  workouts: FileWorkout[],
  weightUnit: GymFile["weightUnit"] = "kg",
): GymFile {
  return { app: "strong", weightUnit, workouts };
}

describe("readGymCsv", () => {
  it("reads Strong's file and Hevy's by their columns", () => {
    const strong =
      "Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n2023-01-15 18:30:00,A,Squat (Barbell),1,100,5\n";
    const hevy =
      'title,start_time,end_time,exercise_title,set_type,weight_kg,reps\nB,"15 Jan 2023, 18:30","15 Jan 2023, 19:30",Squat (Barbell),normal,100,5\n';
    expect(readGymCsv(bytesOf(strong))?.app).toBe("strong");
    expect(readGymCsv(bytesOf(hevy))?.app).toBe("hevy");
  });

  it("is null for another file", () => {
    expect(readGymCsv(bytesOf("<gpx></gpx>"))).toBeNull();
    expect(readGymCsv(new Uint8Array())).toBeNull();
  });
});

describe("importedKey", () => {
  it("is the same for the same workout, as the API wants it", () => {
    const start = new Date(2023, 0, 15, 18, 30).getTime();
    const key = importedKey("strong", "Push day", start);
    expect(key).toMatch(/^[a-z0-9]{8,40}$/);
    expect(key.startsWith(start.toString(36))).toBe(true);
    expect(importedKey("strong", "Push day", start)).toBe(key);
  });

  it("differs by app, title and start", () => {
    const start = new Date(2023, 0, 15, 18, 30).getTime();
    const key = importedKey("strong", "Push day", start);
    expect(importedKey("hevy", "Push day", start)).not.toBe(key);
    expect(importedKey("strong", "Pull day", start)).not.toBe(key);
    expect(importedKey("strong", "Push day", start + 60_000)).not.toBe(key);
  });
});

describe("ownKind", () => {
  it("reads the kind from the sets", () => {
    expect(
      ownKind([
        { exercise: "x", reps: 5 },
        { exercise: "x", reps: 5, weight: 10 },
      ]),
    ).toBe("load");
    expect(ownKind([{ exercise: "x", reps: 12 }])).toBe("bodyweight");
    expect(ownKind([{ exercise: "x", seconds: 600, meters: 2000 }])).toBe("cardio");
    expect(ownKind([{ exercise: "x", seconds: 600, distance: 2 }])).toBe("cardio");
    expect(ownKind([{ exercise: "x", seconds: 45 }])).toBe("timed");
  });
});

describe("importPlan", () => {
  it("makes workouts written by hand, the catalog's exercises and the file's own", () => {
    const file = fileOf([
      workout(15, [
        { exercise: "Bench Press (Barbell)", reps: 8, weight: 60 },
        { exercise: "Bench Press (Barbell)", reps: 6, weight: 62.5 },
        { exercise: "Zercher Squat (Barbell)", reps: 5, weight: 80 },
        { exercise: "Plank", seconds: 60 },
      ]),
    ]);
    const plan = importPlan(file, "kg", NOW);
    expect(plan.found).toBe(2);
    expect(plan.own).toBe(1);
    expect(plan.before2020).toBe(0);
    expect(plan.unread).toBe(0);
    const [only] = plan.workouts;
    expect(only?.key).toBe(
      importedKey("strong", "Day 15", new Date(2023, 0, 15, 18).getTime()),
    );
    expect(only?.request).toEqual({
      started_at: new Date(2023, 0, 15, 18, 0).toISOString(),
      ended_at: new Date(2023, 0, 15, 19, 0).toISOString(),
      show_exercises: true,
      source: "manual",
      sets: [
        {
          exercise: "bench_press",
          kind: "load",
          reps: 8,
          load_kg: 60,
          at_s: 720,
          live: false,
        },
        {
          exercise: "bench_press",
          kind: "load",
          reps: 6,
          load_kg: 62.5,
          at_s: 1440,
          live: false,
        },
        {
          name: "Zercher Squat (Barbell)",
          kind: "load",
          reps: 5,
          load_kg: 80,
          at_s: 2160,
          live: false,
        },
        { exercise: "plank", kind: "timed", duration_s: 60, at_s: 2880, live: false },
      ],
    });
  });

  it("sends nothing of the file but times, exercises and numbers", () => {
    const file = fileOf([
      {
        ...workout(15, [{ exercise: "Squat (Barbell)", reps: 5, weight: 100 }]),
        title: "Secret title",
      },
    ]);
    const plan = importPlan(file, "kg", NOW);
    expect(JSON.stringify(plan.workouts.map((item) => item.request))).not.toMatch(
      /Secret/,
    );
    expect(Object.keys(plan.workouts[0]?.request ?? {}).sort()).toEqual([
      "ended_at",
      "sets",
      "show_exercises",
      "source",
      "started_at",
    ]);
  });

  it("turns pounds into kilograms, the file's or the chosen unit", () => {
    const sets = [{ exercise: "Squat (Barbell)", reps: 5, weight: 225 }];
    const inPounds = importPlan(fileOf([workout(15, sets)], "lb"), "kg", NOW);
    expect(inPounds.workouts[0]?.request.sets?.[0]?.load_kg).toBe(102.06);
    const unsaid = importPlan(fileOf([workout(15, sets)], null), "lb", NOW);
    expect(unsaid.workouts[0]?.request.sets?.[0]?.load_kg).toBe(102.06);
    const unsaidKg = importPlan(fileOf([workout(15, sets)], null), "kg", NOW);
    expect(unsaidKg.workouts[0]?.request.sets?.[0]?.load_kg).toBe(225);
  });

  it("reads a distance without its unit in km or miles by the same choice", () => {
    const sets = [{ exercise: "Rowing (Machine)", seconds: 600, distance: 2 }];
    const km = importPlan(fileOf([workout(15, sets)], null), "kg", NOW);
    expect(km.workouts[0]?.request.sets?.[0]?.distance_m).toBe(2000);
    const miles = importPlan(fileOf([workout(15, sets)], null), "lb", NOW);
    expect(miles.workouts[0]?.request.sets?.[0]?.distance_m).toBe(3219);
  });

  it("weighs a load without a weight at 0 kg, and a body without one at none", () => {
    const plan = importPlan(
      fileOf([
        workout(15, [
          { exercise: "Bench Press (Barbell)", reps: 10 },
          { exercise: "Pull Up", reps: 8 },
        ]),
      ]),
      "kg",
      NOW,
    );
    expect(plan.workouts[0]?.request.sets?.map((set) => set.load_kg)).toEqual([
      0,
      undefined,
    ]);
  });

  it("leaves out a set its exercise cannot keep, and a workout left empty", () => {
    const plan = importPlan(
      fileOf([
        workout(15, [
          { exercise: "Plank", reps: 10 },
          { exercise: "Squat (Barbell)", reps: 5, weight: 100 },
        ]),
        workout(16, [{ exercise: "Plank", reps: 10 }]),
      ]),
      "kg",
      NOW,
    );
    expect(plan.workouts).toHaveLength(1);
    expect(plan.workouts[0]?.request.sets).toHaveLength(1);
    expect(plan.unread).toBe(1);
  });

  it("counts the workouts before 2020 and those ending after now apart", () => {
    const old: FileWorkout = {
      title: "Old",
      startMs: EARLIEST_MS - 3_600_000,
      durationS: 600,
      sets: [{ exercise: "Squat (Barbell)", reps: 5, weight: 100 }],
    };
    const later: FileWorkout = { ...old, title: "Later", startMs: NOW - 60_000 };
    const plan = importPlan(fileOf([old, later]), "kg", NOW);
    expect(plan.workouts).toEqual([]);
    expect(plan.before2020).toBe(1);
    expect(plan.unread).toBe(1);
  });

  it("gives a minute a set when the file does not say how long, within a day", () => {
    const sets = Array.from({ length: 3 }, () => ({
      exercise: "Squat (Barbell)",
      reps: 5,
      weight: 100,
    }));
    const none = importPlan(fileOf([workout(15, sets, null)]), "kg", NOW).workouts[0];
    expect((none?.endMs ?? 0) - (none?.startMs ?? 0)).toBe(180_000);
    const long = importPlan(fileOf([workout(15, sets, 200_000)]), "kg", NOW)
      .workouts[0];
    expect((long?.endMs ?? 0) - (long?.startMs ?? 0)).toBe(86_400_000);
  });

  it("keeps at most MAX_SETS sets, each inside the workout", () => {
    const sets = Array.from({ length: MAX_SETS + 20 }, () => ({
      exercise: "Squat (Barbell)",
      reps: 5,
      weight: 100,
    }));
    const request = importPlan(fileOf([workout(15, sets, 7200)]), "kg", NOW).workouts[0]
      ?.request;
    expect(request?.sets).toHaveLength(MAX_SETS);
    expect(
      request?.sets?.every((set) => set.at_s > 0 && set.at_s < 7200 && !set.live),
    ).toBe(true);
  });

  it("lists the newest first", () => {
    const sets = [{ exercise: "Squat (Barbell)", reps: 5, weight: 100 }];
    const plan = importPlan(
      fileOf([workout(10, sets), workout(20, sets), workout(15, sets)]),
      "kg",
      NOW,
    );
    expect(plan.workouts.map((item) => new Date(item.startMs).getDate())).toEqual([
      20, 15, 10,
    ]);
  });

  it("cuts an own name to 40 characters", () => {
    const name = "A very long exercise name that goes on and on (Machine)";
    const plan = importPlan(
      fileOf([workout(15, [{ exercise: name, reps: 5, weight: 10 }])]),
      "kg",
      NOW,
    );
    expect(plan.workouts[0]?.request.sets?.[0]?.name).toBe(name.slice(0, 40).trim());
  });
});

describe("importChoice", () => {
  function imported(day: number): ImportedWorkout {
    const startMs = new Date(2023, 0, day, 18, 0).getTime();
    return {
      key: `k${day}aaaaaaaa`,
      startMs,
      endMs: startMs + 3_600_000,
      request: { started_at: "", ended_at: "", sets: [], source: "manual" },
    };
  }

  const newestFirst = [imported(20), imported(15), imported(10), imported(5)];

  it("leaves out those imported before and those at the time of a workout in MuW", () => {
    const fifteen = imported(15);
    const choice = importChoice(
      newestFirst,
      {
        keys: new Set(["k20aaaaaaaa"]),
        spans: [
          { startMs: fifteen.startMs + 1_800_000, endMs: fifteen.endMs + 1_800_000 },
        ],
      },
      100,
    );
    expect(choice.send.map((item) => item.key)).toEqual(["k10aaaaaaaa", "k5aaaaaaaa"]);
    expect(choice.already).toBe(1);
    expect(choice.overlapping).toBe(1);
    expect(choice.overCap).toBe(0);
  });

  it("sends the newest the account has room for", () => {
    const choice = importChoice(newestFirst, { keys: new Set(), spans: [] }, 2);
    expect(choice.send.map((item) => item.key)).toEqual(["k20aaaaaaaa", "k15aaaaaaaa"]);
    expect(choice.overCap).toBe(2);
    expect(importChoice(newestFirst, { keys: new Set(), spans: [] }, 0).send).toEqual(
      [],
    );
  });

  it("does not count a workout that only touches another as overlapping", () => {
    const ten = imported(10);
    const choice = importChoice(
      [ten],
      { keys: new Set(), spans: [{ startMs: ten.endMs, endMs: ten.endMs + 60_000 }] },
      10,
    );
    expect(choice.send).toHaveLength(1);
  });
});
