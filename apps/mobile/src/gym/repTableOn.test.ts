// The switch of «For reps» (TASK-640): on in the testers' preview only, until
// the user's yes.

afterEach(() => {
  jest.dontMock("expo-updates");
});

test.each<[string | null, boolean]>([
  ["preview", true],
  ["production", false],
  [null, false],
])("on the channel %s: %s", (channel, on) => {
  let loaded: boolean | null = null;
  jest.isolateModules(() => {
    jest.doMock("expo-updates", () => ({ channel }));
    loaded =
      jest.requireActual<typeof import("./repTableOn")>("./repTableOn").REP_TABLE_ON;
  });
  expect(loaded).toBe(on);
});
