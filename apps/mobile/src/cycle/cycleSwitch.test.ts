import { CYCLE_ON, FERTILE_DAYS_ON } from "./cycleSwitch";

// «My cycle» is off for everyone, and the band of the fertile days has a
// switch of its own (TASK-673 part A, ADR-0491). Each goes on in a pull
// request of its own, with the user's yes: the section on the native build
// that keeps its files out of the backup, the band after the adviser's
// answer on the rule of medical devices.

test("the section is off", () => {
  expect(CYCLE_ON).toBe(false);
});

test("the band of the fertile days is off, apart from the section", () => {
  expect(FERTILE_DAYS_ON).toBe(false);
});
