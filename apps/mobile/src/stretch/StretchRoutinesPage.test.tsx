import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { Doors } from "../sportmode/testing";
import { resetChoicesForTests } from "./stretchChoices";
import { ENTER_GAP_MS, ENTER_MS } from "./StretchHome";
import { StretchRoutinesPage } from "./StretchRoutinesPage";

// «Routines» of the Stretching mode (TASK-526 part B, ADR-0421; the user's
// choices of 2026-11-29 and 2026-12-05): the shortcuts, every category by
// group, the four courses at the bottom.

// The pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));
jest.mock("./groupJump", () => ({ jumpTo: jest.fn(async () => true) }));

const { jumpTo } = jest.requireMock<{ jumpTo: jest.Mock }>("./groupJump");

async function show({ signedIn = false } = {}) {
  await render(
    <Doors signedIn={signedIn}>
      <StretchRoutinesPage />
    </Doors>,
  );
  await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("«Routines» of the Stretching mode", () => {
  it("has its title and the five groups, each category a tile", async () => {
    await show();
    expect(screen.getByText("Stretching")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Routines" })).toBeOnTheScreen();
    for (const title of ["Body", "Moments", "Sports", "Intimacy", "More"]) {
      expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    }
    expect(screen.getAllByTestId(/^stretch-tile-[A-Za-z_]+$/)).toHaveLength(
      12 + 7 + 14 + 1 + 5,
    );
    expect(screen.getByTestId("stretch-shortcuts")).toBeOnTheScreen();
    expect(screen.getByText("Stop if it hurts.")).toBeOnTheScreen();
  });

  it("ends with the four courses that are stretching too", async () => {
    await show();
    const courses = within(screen.getByTestId("stretch-courses"));
    expect(courses.getAllByTestId(/^yoga-course-course_[a-z]+$/)).toHaveLength(4);
  });

  it("has no routine of the moment, and asks for no week signed in", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockImplementation(jest.fn());
    await show({ signedIn: true });
    expect(screen.queryByTestId("stretch-today")).toBeNull();
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    // No week to read on this page.
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).includes("activity-calendar")),
    ).toEqual([]);
    fetchSpy.mockRestore();
  });

  it("opens a category's page from its tile", async () => {
    await show();
    await press("stretch-tile-hips");
    expect(screen.getByTestId("stretch-category")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Hips & pelvis" })).toBeOnTheScreen();
  });

  it("a shortcut scrolls this page to its group", async () => {
    await show();
    jumpTo.mockClear();
    await press("stretch-shortcut-sports");
    // The scroll of the page and the group's title, as «Draw» gives them.
    expect(jumpTo).toHaveBeenCalledTimes(1);
    const [scroll, title] = jumpTo.mock.calls[0];
    expect(scroll).not.toBeNull();
    expect(title).not.toBeNull();
  });
});
