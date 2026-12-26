import { screenForRecord } from "./recordNew";

test("with no end waiting, «Record» opens the recording", () => {
  expect(screenForRecord(null, null)).toBe("run");
});

test("the end of the phone's run not saved yet shows first", () => {
  expect(screenForRecord(null, {})).toBe("runFinish");
  expect(screenForRecord({}, null)).toBe("finish");
});

test("the end of a workout of the watch does not stop a new recording", () => {
  expect(screenForRecord(null, { sport: "running" })).toBe("run");
  expect(screenForRecord({ sport: "cycling" }, null)).toBe("run");
});
