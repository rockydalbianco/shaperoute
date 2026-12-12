/**
 * «Today's session» on the page «Ready today?» (TASK-603 part C1): each
 * row's words, and the stretching and yoga opening their own page over
 * this one, which comes back when it closes; nothing else is opened.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { SessionOfDay } from "./SessionOfDay";
import type { SessionRow } from "./sessionRules";

const mockOpened: string[] = [];
jest.mock("../stretch/CategoryPage", () => ({
  CategoryPage: ({
    categoryKey,
    onClose,
  }: {
    categoryKey: string;
    onClose: () => void;
  }) => {
    mockOpened.push(`stretch:${categoryKey}`);
    const { Pressable, Text } = jest.requireActual("react-native");
    return (
      <Pressable testID="stretch-page-close" onPress={onClose}>
        <Text>{`stretch page ${categoryKey}`}</Text>
      </Pressable>
    );
  },
}));
jest.mock("../yoga/PracticePage", () => ({
  PracticePage: ({
    practiceKey,
    onClose,
  }: {
    practiceKey: string;
    onClose: () => void;
  }) => {
    mockOpened.push(`yoga:${practiceKey}`);
    const { Pressable, Text } = jest.requireActual("react-native");
    return (
      <Pressable testID="yoga-page-close" onPress={onClose}>
        <Text>{`yoga page ${practiceKey}`}</Text>
      </Pressable>
    );
  },
}));

const HUE = "#30D158";

beforeEach(() => {
  mockOpened.length = 0;
});

describe("SessionOfDay", () => {
  it("shows nothing without rows", async () => {
    const { toJSON } = await render(<SessionOfDay rows={[]} hue={HUE} />);
    expect(toJSON()).toBeNull();
  });

  it("writes the run with its paces and the gym", async () => {
    const rows: SessionRow[] = [
      { kind: "run", plan: "repeats", reps: 6, repM: 400, paceS: 275 },
      { kind: "gym", plan: "asPlanned" },
    ];
    await render(<SessionOfDay rows={rows} hue={HUE} />);
    expect(screen.getByText("Today's session")).toBeTruthy();
    expect(screen.getByText("6 × 400 m at 4:35/km, 2 min easy between")).toBeTruthy();
    expect(screen.getByText("As planned")).toBeTruthy();
  });

  it("writes the easy run and the lighter gym, with and without a pace", async () => {
    await render(
      <SessionOfDay
        rows={[
          { kind: "run", plan: "easy", minutes: 30, paceS: 365 },
          { kind: "gym", plan: "lighter" },
        ]}
        hue={HUE}
      />,
    );
    expect(screen.getByText("30 min easy at 6:05/km")).toBeTruthy();
    expect(
      screen.getByText("One set less per exercise, last time's weight"),
    ).toBeTruthy();
    await render(
      <SessionOfDay
        rows={[
          { kind: "run", plan: "easy", minutes: 40, paceS: null },
          { kind: "run", plan: "repeats", reps: 6, repM: 400, paceS: null },
          { kind: "gym", plan: "rest" },
        ]}
        hue={HUE}
      />,
    );
    expect(screen.getByText("40 min easy, at a pace you can talk at")).toBeTruthy();
    expect(screen.getByText("6 × 400 m fast, 2 min easy between")).toBeTruthy();
    expect(screen.getByText("Rest today")).toBeTruthy();
  });

  it("opens the stretching page over this one, and comes back when it closes", async () => {
    await render(
      <SessionOfDay
        rows={[{ kind: "stretch", category: "running_after" }]}
        hue={HUE}
      />,
    );
    expect(screen.getByText("Running · After")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("readiness-session-stretch"));
    expect(screen.getByText("stretch page running_after")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("stretch-page-close"));
    expect(screen.queryByText("stretch page running_after")).toBeNull();
    expect(screen.getByTestId("readiness-session")).toBeTruthy();
    expect(new Set(mockOpened)).toEqual(new Set(["stretch:running_after"]));
  });

  it("opens the yoga practice over this one, and comes back when it closes", async () => {
    await render(
      <SessionOfDay rows={[{ kind: "yoga", practice: "yoga_relax" }]} hue={HUE} />,
    );
    await fireEvent.press(screen.getByTestId("readiness-session-yoga"));
    expect(screen.getByText("yoga page yoga_relax")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("yoga-page-close"));
    expect(screen.queryByText("yoga page yoga_relax")).toBeNull();
    expect(screen.getByTestId("readiness-session")).toBeTruthy();
  });

  it("opens nothing from the run and the gym rows", async () => {
    await render(
      <SessionOfDay
        rows={[
          { kind: "run", plan: "easy", minutes: 30, paceS: null },
          { kind: "gym", plan: "lighter" },
        ]}
        hue={HUE}
      />,
    );
    expect(
      screen.getByTestId("readiness-session-run").props.accessibilityRole,
    ).toBeUndefined();
    expect(mockOpened).toEqual([]);
  });
});
