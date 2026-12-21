import list from "@shaperoute/shared-types/fixtures/yoga-classes.json";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Linking } from "react-native";

import { answers } from "../account/testing";
import { Doors } from "../sportmode/testing";
import { resetChoicesForTests } from "../stretch/stretchChoices";
import { YogaPractice } from "./YogaPractice";

// «Practice» of the Yoga mode (TASK-531 part B3, ADR-0426, the sketch the
// user approved on 2026-12-02): Practices · Courses · Poses. «Courses» lists
// the courses since part C.

// The stretching pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

// The live classes (TASK-548 part B): off, unless a test switches them on.
let mockClassesOn = false;
jest.mock("./classes/classesOn", () => ({
  get YOGA_CLASSES_ON() {
    return mockClassesOn;
  },
}));

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);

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
  mockClassesOn = false;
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

  it("lists the courses, whose page starts a day as yoga (TASK-531 part C)", async () => {
    await render(<YogaPractice />);
    await press("yoga-part-courses");
    expect(radio("yoga-part-courses").checked).toBe(true);
    expect(screen.getByTestId("yoga-courses")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^yoga-course-course_[a-z]+$/)).toHaveLength(17);
    expect(screen.queryByTestId("yoga-group-goals")).toBeNull();
    await press("yoga-course-course_toes");
    expect(screen.getByRole("header", { name: "Touch your toes" })).toBeOnTheScreen();
    await press("yoga-course-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("course_toes_d01");
    expect(startCategorySession.mock.calls[0][3]).toBe("yoga");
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

  it("lists the 104 poses and opens one's page", async () => {
    await render(<YogaPractice first="poses" />);
    expect(screen.getByText("104 poses")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^yoga-pose-/)).toHaveLength(104);
    expect(screen.getByRole("button", { name: "Warrior II" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Downward dog" })).toBeOnTheScreen();
    await press("yoga-pose-crow");
    expect(screen.getByText("Bakasana")).toBeOnTheScreen();
  });
});

describe("«Practice» with the live classes on", () => {
  beforeEach(() => {
    mockClassesOn = true;
  });

  it("has «Classes» between «Courses» and «Poses», with the classes to come", async () => {
    const fetchFn = answers({ status: 200, body: list });
    await render(
      <Doors signedIn>
        <YogaPractice fetchFn={fetchFn as unknown as typeof fetch} />
      </Doors>,
    );
    expect(
      screen.getAllByRole("radio").map((part) => part.props.accessibilityLabel),
    ).toEqual(["Practices", "Courses", "Classes", "Poses"]);
    expect(fetchFn).not.toHaveBeenCalled();
    await press("yoga-part-classes");
    expect(radio("yoga-part-classes").checked).toBe(true);
    expect(screen.getByRole("header", { name: "Live classes" })).toBeOnTheScreen();
    expect(screen.getByText("Morning flow")).toBeOnTheScreen();
    // The line for the teachers comes first, without «paid», and not at the
    // foot too (TASK-548 part D3).
    expect(screen.getByTestId("yoga-teachers-top")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Are you a yoga teacher? Write to us to hold your classes in MuW.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-teachers")).toBeNull();
    expect(screen.getAllByTestId("yoga-write")).toHaveLength(1);
  });

  it("writes to MuW from the teachers' line on «Classes»", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(
      <Doors signedIn={false}>
        <YogaPractice first="classes" />
      </Doors>,
    );
    await press("yoga-write");
    expect(openURL).toHaveBeenCalledWith(
      "mailto:hello@getmuw.app?subject=Working%20with%20MuW",
    );
    await press("yoga-part-practices");
    expect(screen.queryByTestId("yoga-teachers-top")).toBeNull();
    expect(screen.getByTestId("yoga-teachers")).toBeOnTheScreen();
    openURL.mockRestore();
  });

  it("opens on «Classes» when asked", async () => {
    await render(
      <Doors signedIn={false}>
        <YogaPractice first="classes" />
      </Doors>,
    );
    expect(radio("yoga-part-classes").checked).toBe(true);
    expect(screen.getByTestId("yoga-classes")).toBeOnTheScreen();
  });
});

describe("«Practice» with the live classes off", () => {
  it("has no «Classes», and opens on the practices if asked for them", async () => {
    await render(<YogaPractice first="classes" />);
    expect(screen.queryByTestId("yoga-part-classes")).toBeNull();
    expect(radio("yoga-part-practices").checked).toBe(true);
    expect(screen.queryByTestId("yoga-classes")).toBeNull();
  });
});
