import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { resetChoicesForTests } from "../stretch/stretchChoices";
import { PracticePage } from "./PracticePage";
import { composePractice, practiceByKey } from "./practices";

// A yoga practice's page (TASK-531 part B3, ADR-0426): its length, the
// session that length makes, and «Start», which saves it as yoga.

// The stretching pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);

const close = jest.fn();

async function open(key: string) {
  await render(<PracticePage practiceKey={key} onClose={close} />);
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

const radio = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
  startCategorySession.mockClear();
  close.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("a yoga practice's page", () => {
  it("opens on ten minutes and lists that session", async () => {
    await open("yoga_strength");
    const routine = composePractice(practiceByKey("yoga_strength")!, 10);
    expect(screen.getByRole("header", { name: "Strength" })).toBeOnTheScreen();
    expect(radio("yoga-minutes-10").checked).toBe(true);
    expect(radio("yoga-minutes-5").checked).toBe(false);
    expect(
      screen.getByText(`10 min · Moderate · ${routine.exercises.length} poses`),
    ).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^yoga-row-\d+$/)).toHaveLength(
      routine.exercises.length,
    );
    expect(screen.getByText("Stop if it hurts.")).toBeOnTheScreen();
    expect(screen.queryByText(/not medical advice/)).toBeNull();
  });

  it("«Start» starts that session as yoga, keeps the length and closes", async () => {
    await open("yoga_gentle");
    await press("yoga-minutes-5");
    expect(radio("yoga-minutes-5").checked).toBe(true);
    const routine = composePractice(practiceByKey("yoga_gentle")!, 5);
    await press("yoga-practice-start");
    expect(startCategorySession).toHaveBeenCalledWith(
      "yoga_gentle",
      5,
      routine.exercises,
      "yoga",
    );
    expect(close).toHaveBeenCalled();
    // The next time it opens on five minutes.
    await screen.unmount();
    await open("yoga_gentle");
    expect(radio("yoga-minutes-5").checked).toBe(true);
  });

  it("asks no length of a practice that has one", async () => {
    await open("yoga_evening");
    expect(screen.getByRole("header", { name: "Evening" })).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-minutes")).toBeNull();
    expect(screen.getByText("8 min · Gentle · 11 poses")).toBeOnTheScreen();
  });

  it("says the back's practice is not medical advice", async () => {
    await open("yoga_backCare");
    expect(
      screen.getByText("This is not medical advice. If your back hurts, see a doctor."),
    ).toBeOnTheScreen();
  });

  it("opens a pose's page from its row, with its Sanskrit name", async () => {
    await open("yoga_moderate");
    await press("yoga-row-0");
    expect(screen.getByText("Tadasana")).toBeOnTheScreen();
  });

  it("is nothing for a key that is no practice's", async () => {
    await open("neck");
    expect(screen.queryByTestId("yoga-practice-page")).toBeNull();
  });
});
