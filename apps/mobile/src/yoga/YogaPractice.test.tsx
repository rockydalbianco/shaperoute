import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Linking } from "react-native";

import { resetChoicesForTests } from "../stretch/stretchChoices";
import { YogaPractice } from "./YogaPractice";

// «Practice» of the Yoga mode (TASK-531 part B3, ADR-0426, the sketch the
// user approved on 2026-12-02): Practices · Courses · Poses. «Courses» says
// «Soon» until part C (the user's choice of 2026-12-03).

// The stretching pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

const radio = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("«Practice»", () => {
  it("opens on the practices: goals, times of the day, levels", async () => {
    await render(<YogaPractice />);
    expect(screen.getByRole("header", { name: "Practice" })).toBeOnTheScreen();
    expect(
      screen.getAllByRole("radio").map((part) => part.props.accessibilityLabel),
    ).toEqual(["Practices", "Courses", "Poses"]);
    expect(radio("yoga-part-practices").checked).toBe(true);
    for (const title of ["Goals", "Time of day", "Level"]) {
      expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    }
    const goals = within(screen.getByTestId("yoga-group-goals"));
    expect(goals.getByText("6")).toBeOnTheScreen();
    for (const name of ["Flexibility", "Strength", "Balancing", "Relax", "Energy"]) {
      expect(goals.getByText(name)).toBeOnTheScreen();
    }
    expect(goals.getByText("Back care")).toBeOnTheScreen();
    const moments = within(screen.getByTestId("yoga-group-timeOfDay"));
    expect(moments.getByText("3")).toBeOnTheScreen();
    expect(moments.getByRole("button", { name: "Morning, 10 min" })).toBeOnTheScreen();
    expect(moments.getByRole("button", { name: "Midday, 5 min" })).toBeOnTheScreen();
    expect(moments.getByRole("button", { name: "Evening, 8 min" })).toBeOnTheScreen();
    const levels = within(screen.getByTestId("yoga-group-level"));
    expect(levels.getByText("5 · 10 · 20 min")).toBeOnTheScreen();
    expect(
      levels.getByRole("button", { name: "Gentle, No intense poses" }),
    ).toBeOnTheScreen();
    expect(
      levels.getByRole("button", { name: "Moderate, Standing and balance" }),
    ).toBeOnTheScreen();
    expect(
      levels.getByRole("button", { name: "Intense, Planks, Crow, Camel" }),
    ).toBeOnTheScreen();
  });

  it("opens a practice's page from its tile", async () => {
    await render(<YogaPractice />);
    await press("yoga-tile-yoga_relax");
    expect(screen.getByTestId("yoga-practice-page")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Relax" })).toBeOnTheScreen();
    await press("yoga-practice-close");
    expect(screen.queryByTestId("yoga-practice-page")).toBeNull();
  });

  it("says «Soon» for the courses", async () => {
    await render(<YogaPractice />);
    await press("yoga-part-courses");
    expect(radio("yoga-part-courses").checked).toBe(true);
    expect(
      within(screen.getByTestId("yoga-courses-soon")).getByText("Soon"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-group-goals")).toBeNull();
  });

  it("asks yoga teachers to write, under the practices and the courses", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(<YogaPractice />);
    expect(
      screen.getByText(
        "Are you a yoga teacher? Write to us to hold paid online classes in MuW.",
      ),
    ).toBeOnTheScreen();
    await press("yoga-write");
    expect(openURL).toHaveBeenCalledWith(
      "mailto:hello@getmuw.app?subject=Working%20with%20MuW",
    );
    await press("yoga-part-courses");
    expect(screen.getByTestId("yoga-teachers")).toBeOnTheScreen();
    await press("yoga-part-poses");
    expect(screen.queryByTestId("yoga-teachers")).toBeNull();
    openURL.mockRestore();
  });

  it("lists the 55 poses and opens one's page", async () => {
    await render(<YogaPractice first="poses" />);
    expect(screen.getByText("55 poses")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^yoga-pose-/)).toHaveLength(55);
    expect(screen.getByRole("button", { name: "Warrior II" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Downward dog" })).toBeOnTheScreen();
    await press("yoga-pose-crow");
    expect(screen.getByText("Bakasana")).toBeOnTheScreen();
  });
});
