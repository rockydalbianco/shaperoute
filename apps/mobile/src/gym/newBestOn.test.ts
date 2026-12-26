// The switch of «New best» at the end of a workout (TASK-664): on in the
// testers' preview only, until the user's yes.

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
      jest.requireActual<typeof import("./newBestOn")>("./newBestOn").NEW_BEST_ON;
  });
  expect(loaded).toBe(on);
});
