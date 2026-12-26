import { motionCsvText, parseMotionCsv } from "./csvSamples";
import { motion } from "./testMotion";

// Reading back a recording of the trial screen (TASK-627).

const HEADER =
  "t,rollDeg,pitchDeg,yawDeg,rotX,rotY,rotZ,accX,accY,accZ,gravX,gravY,gravZ,side";

test("a recording: its samples, as the trial screen wrote them", () => {
  const parsed = parseMotionCsv(
    [
      HEADER,
      "0,12.3457,0,0,0,0,0,0.5,0,0,0,0,-1,left",
      "0.04,-3,1,2,3,4,5,6,7,8,9,10,11,right",
      "",
    ].join("\n"),
  );
  expect(parsed.skipped).toBe(0);
  expect(parsed.samples).toEqual([
    {
      t: 0,
      rollDeg: 12.3457,
      pitchDeg: 0,
      yawDeg: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      accX: 0.5,
      accY: 0,
      accZ: 0,
      gravX: 0,
      gravY: 0,
      gravZ: -1,
      side: "left",
    },
    {
      t: 0.04,
      rollDeg: -3,
      pitchDeg: 1,
      yawDeg: 2,
      rotX: 3,
      rotY: 4,
      rotZ: 5,
      accX: 6,
      accY: 7,
      accZ: 8,
      gravX: 9,
      gravY: 10,
      gravZ: 11,
      side: "right",
    },
  ]);
});

test("broken lines are skipped and counted; an unknown side is «unknown»", () => {
  const parsed = parseMotionCsv(
    [
      HEADER,
      "0,1,0,0,0,0,0,0,0,0,0,0,-1,default",
      "0.04,oops,0,0,0,0,0,0,0,0,0,0,-1,left",
      "0.08,1,0,0",
      "0.12,1,0,0,0,0,0,0,0,0,0,0,-1,left",
    ].join("\r\n"),
  );
  expect(parsed.skipped).toBe(2);
  expect(parsed.samples.map((sample) => sample.t)).toEqual([0, 0.12]);
  expect(parsed.samples[0].side).toBe("unknown");
});

test("the columns are found by name: another order, one more column", () => {
  const parsed = parseMotionCsv(
    [
      "side,extra,gravZ,gravY,gravX,accZ,accY,accX,rotZ,rotY,rotX,yawDeg,pitchDeg,rollDeg,t",
      "right,9,-1,0,0,0,0,0,0,0,0,30,20,10,1.5",
    ].join("\n"),
  );
  expect(parsed.samples).toHaveLength(1);
  expect(parsed.samples[0]).toMatchObject({
    t: 1.5,
    rollDeg: 10,
    pitchDeg: 20,
    yawDeg: 30,
    gravZ: -1,
    side: "right",
  });
});

test("no header, or nothing at all: no samples", () => {
  expect(parseMotionCsv("")).toEqual({ samples: [], skipped: 0 });
  expect(parseMotionCsv("1,2,3\n4,5,6\n")).toEqual({ samples: [], skipped: 2 });
});

test("written and read back: the same recording, to four decimals", () => {
  const samples = motion(2, (t) => ({
    rollDeg: 20 * Math.sin(t),
    headingDeg: 7 * t,
  })).map((sample) => ({ ...sample, t: sample.t + 1234.5 }));
  const text = motionCsvText(samples);
  expect(text.split("\n")[0]).toBe(HEADER);
  // The time starts from zero: when it was recorded is not in the file.
  expect(text.split("\n")[1].startsWith("0,")).toBe(true);
  const parsed = parseMotionCsv(text);
  expect(parsed.skipped).toBe(0);
  expect(parsed.samples).toHaveLength(samples.length);
  parsed.samples.forEach((sample, index) => {
    expect(sample.t).toBeCloseTo(samples[index].t - 1234.5, 4);
    expect(sample.gravX).toBeCloseTo(samples[index].gravX, 4);
    expect(sample.rotZ).toBeCloseTo(samples[index].rotZ, 4);
    expect(sample.side).toBe("left");
  });
  expect(motionCsvText([])).toBe(`${HEADER}\n`);
});
