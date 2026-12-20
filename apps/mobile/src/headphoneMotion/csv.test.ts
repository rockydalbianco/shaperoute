import { csvFileName, motionCsv } from "./csv";
import { sampleAt } from "./testSamples";

// The recording of the AirPods trial as a file (TASK-627).

test("a header, then a line a sample with the time from the first", () => {
  const csv = motionCsv([
    sampleAt(500.25, { rollDeg: 12.34567, accX: 0.5 }),
    sampleAt(500.29, { rollDeg: -3, side: "right" }),
  ]);
  expect(csv).toBe(
    [
      "t,rollDeg,pitchDeg,yawDeg,rotX,rotY,rotZ,accX,accY,accZ,gravX,gravY,gravZ,side",
      "0,12.3457,0,0,0,0,0,0.5,0,0,0,0,-1,left",
      "0.04,-3,0,0,0,0,0,0,0,0,0,0,-1,right",
      "",
    ].join("\n"),
  );
});

test("no samples: the header alone", () => {
  expect(motionCsv([])).toBe(
    "t,rollDeg,pitchDeg,yawDeg,rotX,rotY,rotZ,accX,accY,accZ,gravX,gravY,gravZ,side\n",
  );
});

test("the file's name says where the headphone was and when", () => {
  expect(csvFileName("boot", new Date(2026, 11, 21, 9, 5, 7))).toBe(
    "airpods-boot-20261221-090507.csv",
  );
});
