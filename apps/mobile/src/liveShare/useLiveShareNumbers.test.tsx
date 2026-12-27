/**
 * The live link as a screen without a track goes (TASK-424 part B2), and
 * left alone when the activity goes on under another screen (TASK-633).
 */
import { render } from "@testing-library/react-native";

import { finishLiveShare, observeLiveNumbers } from "./liveShareStore";
import { useLiveShareNumbers } from "./useLiveShareNumbers";

jest.mock("./liveShareStore", () => ({
  observeLiveNumbers: jest.fn(),
  finishLiveShare: jest.fn(),
}));

const numbers = () => ({}) as ReturnType<Parameters<typeof useLiveShareNumbers>[1]>;

function Screen({ goesOn }: { goesOn?: () => boolean }) {
  useLiveShareNumbers("gym", numbers, false, goesOn);
  return null;
}

beforeEach(() => {
  jest.mocked(finishLiveShare).mockClear();
});

test("the screen gone, the activity is over", async () => {
  const shown = await render(<Screen />);
  await shown.unmount();
  // Its own, and nobody else's.
  expect(jest.mocked(finishLiveShare).mock.calls).toEqual([["gym"]]);
  expect(observeLiveNumbers).toHaveBeenLastCalledWith(numbers, false, "gym");
});

test("the activity still under way: the link is left as it is", async () => {
  const shown = await render(<Screen goesOn={() => true} />);
  await shown.unmount();
  expect(finishLiveShare).not.toHaveBeenCalled();
});

test("asked as the screen goes, not before", async () => {
  let going = true;
  const shown = await render(<Screen goesOn={() => going} />);
  going = false;
  await shown.unmount();
  expect(finishLiveShare).toHaveBeenCalledTimes(1);
});
