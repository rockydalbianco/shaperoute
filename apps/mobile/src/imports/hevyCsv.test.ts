import { hevyTime, isHevy, readHevy } from "./hevyCsv";

const HEADER_KG =
  '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"';

const KG = [
  HEADER_KG,
  '"Push","15 Jan 2023, 18:30","15 Jan 2023, 19:35","my notes","Bench Press (Barbell)",,"slow down",0,"warmup",40,10,,,',
  '"Push","15 Jan 2023, 18:30","15 Jan 2023, 19:35","my notes","Bench Press (Barbell)",,"",1,"normal",60,8,,,8',
  '"Push","15 Jan 2023, 18:30","15 Jan 2023, 19:35","my notes","Bench Press (Barbell)",,"",2,"dropset",50,10,,,',
  '"Push","15 Jan 2023, 18:30","15 Jan 2023, 19:35","my notes","Pull Up",0,"",0,"failure",,12,,,',
  '"Cardio","16 Jan 2023, 07:00","16 Jan 2023, 06:00","","Treadmill",,"",0,"normal",,,5.5,1800,',
].join("\n");

const LBS = [
  '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_lbs","reps","distance_miles","duration_seconds","rpe"',
  '"Legs","2 March 2021, 19:00","2 March 2021, 20:00","","Squat (Barbell)",,"",0,"normal",225,5,,,',
  '"Legs","2 March 2021, 19:00","2 March 2021, 20:00","","Rowing Machine",,"",1,"normal",,,1,600,',
].join("\n");

describe("hevyTime", () => {
  it("reads Hevy's times on the phone's clock", () => {
    expect(hevyTime("15 Jan 2023, 18:30")).toBe(
      new Date(2023, 0, 15, 18, 30).getTime(),
    );
    expect(hevyTime("2 March 2021, 19:00:05")).toBe(
      new Date(2021, 2, 2, 19, 0, 5).getTime(),
    );
    expect(hevyTime("2023-01-15 18:30:00")).toBe(
      new Date(2023, 0, 15, 18, 30).getTime(),
    );
  });

  it("is null for another text", () => {
    expect(hevyTime("15 Foo 2023, 18:30")).toBeNull();
    expect(hevyTime("31 Feb 2023, 18:30")).toBeNull();
    expect(hevyTime(undefined)).toBeNull();
  });
});

describe("isHevy", () => {
  it("knows Hevy's columns", () => {
    expect(isHevy(["title", "start_time", "exercise_title"])).toBe(true);
    expect(isHevy(["date", "exercise name"])).toBe(false);
  });
});

describe("readHevy", () => {
  it("reads a file in kg: no warm-up, drop sets and failures as sets", () => {
    const file = readHevy(KG);
    expect(file?.app).toBe("hevy");
    expect(file?.weightUnit).toBe("kg");
    expect(file?.workouts).toEqual([
      {
        title: "Push",
        startMs: new Date(2023, 0, 15, 18, 30).getTime(),
        durationS: 3900,
        sets: [
          { exercise: "Bench Press (Barbell)", reps: 8, weight: 60 },
          { exercise: "Bench Press (Barbell)", reps: 10, weight: 50 },
          { exercise: "Pull Up", reps: 12 },
        ],
      },
      {
        title: "Cardio",
        startMs: new Date(2023, 0, 16, 7, 0).getTime(),
        // It ends before it begins: the file does not say how long.
        durationS: null,
        sets: [{ exercise: "Treadmill", seconds: 1800, meters: 5500 }],
      },
    ]);
  });

  it("reads a file in pounds and miles", () => {
    const file = readHevy(LBS);
    expect(file?.weightUnit).toBe("lb");
    expect(file?.workouts[0]?.sets).toEqual([
      { exercise: "Squat (Barbell)", reps: 5, weight: 225 },
      { exercise: "Rowing Machine", seconds: 600, meters: 1609.344 },
    ]);
  });

  it("never reads the notes, the description or the RPE", () => {
    expect(JSON.stringify(readHevy(KG))).not.toMatch(/my notes|slow down/);
  });

  it("is null for a file that is not Hevy's", () => {
    expect(readHevy("Date,Workout Name,Exercise Name\n")).toBeNull();
  });
});
