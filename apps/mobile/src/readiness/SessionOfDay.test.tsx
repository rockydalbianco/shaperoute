/**
 * «Today's session» on the page «Ready today?» (TASK-603 parts C1, C2): each
 * row's words; the stretching and the yoga ask for their page, which the
 * card opens over «Today» (`sessionOpen.test.tsx`); nothing else opens.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { SessionOfDay, SessionTargetPage } from "./SessionOfDay";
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
    const { toJSON } = await render(
      <SessionOfDay rows={[]} hue={HUE} onOpen={jest.fn()} />,
    );
    expect(toJSON()).toBeNull();
  });

  it("writes the run with its paces and the gym", async () => {
    const rows: SessionRow[] = [
      { kind: "run", plan: "repeats", reps: 6, repM: 400, paceS: 275 },
      { kind: "gym", plan: "asPlanned" },
    ];
    await render(<SessionOfDay rows={rows} hue={HUE} onOpen={jest.fn()} />);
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
        onOpen={jest.fn()}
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
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByText("40 min easy, at a pace you can talk at")).toBeTruthy();
    expect(screen.getByText("6 × 400 m fast, 2 min easy between")).toBeTruthy();
    expect(screen.getByText("Rest today")).toBeTruthy();
  });

  it("writes the bike in watts on the FTP, and by feel without it", async () => {
    await render(
      <SessionOfDay
        rows={[
          {
            kind: "ride",
            plan: "sweetSpot",
            reps: 2,
            minutes: 20,
            restMin: 5,
            watts: { low: 220, high: 235 },
          },
          { kind: "ride", plan: "easy", minutes: 45, watts: { low: 140, high: 188 } },
        ]}
        hue={HUE}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getAllByText("Bike")).toHaveLength(2);
    expect(
      screen.getByText("2 × 20 min at 220–235 W, 5 min easy between"),
    ).toBeTruthy();
    expect(screen.getByText("45 min easy at 140–188 W")).toBeTruthy();
    await render(
      <SessionOfDay
        rows={[
          {
            kind: "ride",
            plan: "sweetSpot",
            reps: 2,
            minutes: 20,
            restMin: 5,
            watts: null,
          },
          { kind: "ride", plan: "easy", minutes: 60, watts: null },
        ]}
        hue={HUE}
        onOpen={jest.fn()}
      />,
    );
    expect(
      screen.getByText("2 × 20 min hard but steady, 5 min easy between"),
    ).toBeTruthy();
    expect(screen.getByText("60 min easy, at a pace you can talk at")).toBeTruthy();
  });

  it("asks for the stretching and the yoga pages, and opens nothing itself", async () => {
    const onOpen = jest.fn();
    await render(
      <SessionOfDay
        rows={[
          { kind: "stretch", category: "running_after" },
          { kind: "yoga", practice: "yoga_relax" },
        ]}
        hue={HUE}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText("Running · After")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("readiness-session-stretch"));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: "stretch", key: "running_after" });
    await fireEvent.press(screen.getByTestId("readiness-session-yoga"));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: "yoga", key: "yoga_relax" });
    expect(mockOpened).toEqual([]);
  });

  it("opens the page asked for: the category or the practice, which closes", async () => {
    const onClose = jest.fn();
    await render(
      <SessionTargetPage
        target={{ kind: "stretch", key: "running_after" }}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("stretch page running_after")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("stretch-page-close"));
    await render(
      <SessionTargetPage
        target={{ kind: "yoga", key: "yoga_relax" }}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("yoga page yoga_relax")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("yoga-page-close"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("opens nothing from the run and the gym rows", async () => {
    await render(
      <SessionOfDay
        rows={[
          { kind: "run", plan: "easy", minutes: 30, paceS: null },
          { kind: "gym", plan: "lighter" },
        ]}
        hue={HUE}
        onOpen={jest.fn()}
      />,
    );
    expect(
      screen.getByTestId("readiness-session-run").props.accessibilityRole,
    ).toBeUndefined();
    expect(mockOpened).toEqual([]);
  });
});
