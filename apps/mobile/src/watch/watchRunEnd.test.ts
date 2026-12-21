import { clearsPhoneRun } from "./watchRunEnd";

test("the end of a run of the phone lets its file go", () => {
  expect(clearsPhoneRun({})).toBe(true);
  expect(clearsPhoneRun(null)).toBe(true);
});

test("the end of a workout of the watch leaves the phone's run where it is", () => {
  expect(clearsPhoneRun({ sport: "surfing" })).toBe(false);
  expect(clearsPhoneRun({ sport: "running" })).toBe(false);
});
