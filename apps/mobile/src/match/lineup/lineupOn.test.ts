import { LINEUP_ON, lineupOn } from "./lineupOn";

// The lineup is on in the testers' preview only (TASK-579 part A1): on the
// stores' build it waits for the user's yes.

let mockChannel: string | null = null;
jest.mock("expo-updates", () => ({
  get channel() {
    return mockChannel;
  },
}));

test("off for everyone: the stores' build, a development build, Expo Go", () => {
  expect(LINEUP_ON).toBe(false);
  for (const channel of ["production", null]) {
    mockChannel = channel;
    expect(lineupOn()).toBe(false);
  }
});

test("on in the testers' preview", () => {
  mockChannel = "preview";
  expect(lineupOn()).toBe(true);
});
