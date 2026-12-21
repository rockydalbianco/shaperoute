import { isStrong, readStrong, strongDuration } from "./strongCsv";

/** Strong's newer export: «,», no unit, rows of the rest timer. */
const NEWER = [
  "Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE",
  '2023-01-15 18:30:00,"Push day",1h 5m,"Bench Press (Barbell)",W,40,10,0,0,"easy","felt good",',
  '2023-01-15 18:30:00,"Push day",1h 5m,"Bench Press (Barbell)",1,60,8,0,0,"","felt good",8',
  '2023-01-15 18:30:00,"Push day",1h 5m,"Bench Press (Barbell)",2,62.5,6,0,0,"","felt good",9',
  '2023-01-15 18:30:00,"Push day",1h 5m,"Bench Press (Barbell)",Rest Timer,0,0,0,90,"","",',
  '2023-01-15 18:30:00,"Push day",1h 5m,"Triceps Dip",D,0,12,0,0,"","",',
  '2023-01-15 18:30:00,"Push day",1h 5m,"Plank",F,0,0,0,60,"","",',
  '2023-01-17 07:00:00,"Morning",45m,"Running (Treadmill)",1,0,0,5,1800,"","",',
].join("\n");

/** Strong's older export: «;», quotes, units, decimals with «,». */
const OLDER = [
  '"Date";"Workout Name";"Exercise Name";"Set Order";"Weight";"Weight Unit";"Reps";"RPE";"Distance";"Distance Unit";"Seconds";"Notes";"Workout Notes";"Workout Duration"',
  '"2021-03-02 19:00:00";"Legs";"Squat (Barbell)";"1";"225";"lbs";"5";"";"";"";"0";"";"";"1h"',
  '"2021-03-02 19:00:00";"Legs";"Squat (Barbell)";"2";"232,5";"lbs";"5";"";"";"";"0";"";"";"1h"',
  '"2021-03-02 19:00:00";"Legs";"Rowing (Machine)";"1";"0";"lbs";"0";"";"2";"km";"600";"";"";"1h"',
].join("\n");

describe("strongDuration", () => {
  it.each([
    ["1h 5m", 3900],
    ["45m", 2700],
    ["1h", 3600],
    ["50s", 50],
    ["1h 2m 3s", 3723],
    ["1:05:00", 3900],
    ["65:00", 3900],
    ["", null],
    ["soon", null],
    [undefined, null],
  ])("reads %p as %p seconds", (text, seconds) => {
    expect(strongDuration(text)).toBe(seconds);
  });
});

describe("isStrong", () => {
  it("knows Strong's columns", () => {
    expect(isStrong(["date", "workout name", "exercise name"])).toBe(true);
    expect(isStrong(["title", "start_time", "exercise_title"])).toBe(false);
  });
});

describe("readStrong", () => {
  it("reads the newer export: workouts, sets, no warm-up, no rest timer", () => {
    const file = readStrong(NEWER);
    expect(file?.app).toBe("strong");
    expect(file?.weightUnit).toBeNull();
    expect(file?.workouts).toEqual([
      {
        title: "Push day",
        startMs: new Date(2023, 0, 15, 18, 30).getTime(),
        durationS: 3900,
        sets: [
          { exercise: "Bench Press (Barbell)", reps: 8, weight: 60 },
          { exercise: "Bench Press (Barbell)", reps: 6, weight: 62.5 },
          { exercise: "Triceps Dip", reps: 12 },
          { exercise: "Plank", seconds: 60 },
        ],
      },
      {
        title: "Morning",
        startMs: new Date(2023, 0, 17, 7, 0).getTime(),
        durationS: 2700,
        sets: [{ exercise: "Running (Treadmill)", seconds: 1800, distance: 5 }],
      },
    ]);
  });

  it("reads the older export with «;», its units and decimals with «,»", () => {
    const file = readStrong(OLDER);
    expect(file?.weightUnit).toBe("lb");
    expect(file?.workouts).toHaveLength(1);
    expect(file?.workouts[0]?.durationS).toBe(3600);
    expect(file?.workouts[0]?.sets).toEqual([
      { exercise: "Squat (Barbell)", reps: 5, weight: 225 },
      { exercise: "Squat (Barbell)", reps: 5, weight: 232.5 },
      { exercise: "Rowing (Machine)", seconds: 600, meters: 2000 },
    ]);
  });

  it("never reads the notes or the RPE", () => {
    const file = readStrong(NEWER);
    expect(JSON.stringify(file)).not.toMatch(/easy|felt good/);
  });

  it("leaves out a workout with warm-ups only, and a row without a date", () => {
    const text = [
      "Date,Workout Name,Exercise Name,Set Order,Weight,Reps",
      "2023-01-15 18:30:00,A,Squat (Barbell),W,40,10",
      "yesterday,B,Squat (Barbell),1,100,5",
    ].join("\n");
    expect(readStrong(text)?.workouts).toEqual([]);
  });

  it("is null for a file that is not Strong's", () => {
    expect(readStrong("title,start_time,exercise_title\n")).toBeNull();
    expect(readStrong("")).toBeNull();
  });
});
