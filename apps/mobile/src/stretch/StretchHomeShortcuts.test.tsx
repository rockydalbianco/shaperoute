import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { TourScroll, TourScrollContext } from "../tour/tourParts";

import { resetChoicesForTests } from "./stretchChoices";
import { ENTER_GAP_MS, ENTER_MS, StretchHome } from "./StretchHome";

// The pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));
jest.mock("./groupJump", () => ({
  jumpTo: jest.fn(async () => true),
}));

const { jumpTo } = jest.requireMock<{ jumpTo: jest.Mock }>("./groupJump");

const GROUPS = [
  ["body", "Body"],
  ["moments", "Moments"],
  ["sports", "Sports"],
  ["intimacy", "Intimacy"],
  ["more", "More"],
] as const;

/** 2026-11-27 is a Friday. */
const NOW = new Date(2026, 10, 27, 7);

/** The home inside the page of «Draw», as `ChooseScreen` shows it. */
async function show(page: TourScroll | null, wait = ENTER_MS + 6 * ENTER_GAP_MS) {
  await render(
    <TourScrollContext.Provider value={page}>
      <StretchHome now={NOW} />
    </TourScrollContext.Provider>,
  );
  await act(() => jest.advanceTimersByTimeAsync(wait));
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
  jumpTo.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("the shortcuts to the groups on the stretching home", () => {
  it("shows one for each group, by its name, in the groups' order", async () => {
    await show(new TourScroll());
    const row = within(screen.getByTestId("stretch-shortcuts"));
    const names = row
      .getAllByRole("button")
      .map((button) => button.props.accessibilityLabel);
    expect(names).toEqual(GROUPS.map(([, name]) => name));
  });

  it("scrolls the page of «Draw» to the title of the group touched", async () => {
    const page = new TourScroll();
    await show(page);
    const seen = new Set<unknown>();
    for (const [key] of GROUPS) {
      await press(`stretch-shortcut-${key}`);
      const [scroll, title, animated] = jumpTo.mock.calls.at(-1) ?? [];
      expect(scroll).toBe(page);
      expect(title).not.toBeNull();
      expect(animated).toBe(true);
      seen.add(title);
    }
    // Five groups, five titles: no two shortcuts lead to the same place.
    expect(seen.size).toBe(GROUPS.length);
    expect(jumpTo).toHaveBeenCalledTimes(GROUPS.length);
  });

  it("stays quiet outside a page that scrolls", async () => {
    await show(null);
    await press("stretch-shortcut-more");
    expect(jumpTo).toHaveBeenLastCalledWith(null, expect.anything(), true);
  });

  // Last: the answer given here for «Reduce Motion» stays on the phone's
  // mock for the tests that follow.
  it("goes there without the glide with «Reduce Motion» on", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await show(new TourScroll(), 0);
    await press("stretch-shortcut-sports");
    expect(jumpTo).toHaveBeenLastCalledWith(
      expect.any(TourScroll),
      expect.anything(),
      false,
    );
  });
});
