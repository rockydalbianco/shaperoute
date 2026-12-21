/**
 * «Ready today?» on «Today» (TASK-603 part B2): the card shows the word,
 * the score and the two reasons, the faces keep a feeling, the page opens
 * with every signal that took points, and nothing shows while it is off.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { FeelingFaces } from "./FeelingFaces";
import { ReadinessCard, ReadinessCardView } from "./ReadinessCard";
import { ReadinessPage } from "./ReadinessPage";
import type { Readiness } from "./readinessScore";
import { reasonsLine } from "./readinessTexts";
import type { SessionRow } from "./sessionRules";
import type { ReadinessData } from "./useReadiness";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

let mockData: ReadinessData = {
  state: { kind: "off" },
  session: [],
  feeling: null,
  setFeeling: jest.fn(),
};
jest.mock("./useReadiness", () => ({ useReadiness: () => mockData }));

const EASY: Readiness = {
  score: 58,
  word: "easy",
  reasons: ["sleep", "hardDays"],
  losses: [
    { key: "sleep", points: 22 },
    { key: "hardDays", points: 20 },
  ],
  easyOnly: null,
};

describe("ReadinessCardView", () => {
  it("shows the word, the score, the two reasons and the fixed sentence", async () => {
    await render(
      <ReadinessCardView
        readiness={EASY}
        feeling={null}
        onFeeling={jest.fn()}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByText("58")).toBeTruthy();
    expect(screen.getByText("Go easy today")).toBeTruthy();
    expect(screen.getByText("Short night")).toBeTruthy();
    expect(screen.getByText("Hard days in a row")).toBeTruthy();
    expect(screen.getByTestId("readiness-chip-sleep")).toBeTruthy();
    expect(
      screen.getByText("A suggestion from your data. Listen to your body."),
    ).toBeTruthy();
  });

  it("says why the session must be easy", async () => {
    await render(
      <ReadinessCardView
        readiness={{ ...EASY, easyOnly: "learning" }}
        feeling={null}
        onFeeling={jest.fn()}
        onOpen={jest.fn()}
      />,
    );
    expect(
      screen.getByText("MuW is still learning your week: easy sessions only."),
    ).toBeTruthy();
  });

  it("opens the page", async () => {
    const onOpen = jest.fn();
    await render(
      <ReadinessCardView
        readiness={EASY}
        feeling={null}
        onFeeling={jest.fn()}
        onOpen={onOpen}
      />,
    );
    await fireEvent.press(screen.getByTestId("readiness-open"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("reasonsLine", () => {
  it("says nothing holds back without reasons", async () => {
    expect(reasonsLine([])).toBe("Nothing is holding you back.");
  });
});

describe("FeelingFaces", () => {
  it("keeps a face, and takes it back on a second tap", async () => {
    const onFeeling = jest.fn();
    const { rerender } = await render(
      <FeelingFaces feeling={null} onFeeling={onFeeling} />,
    );
    await fireEvent.press(screen.getByTestId("readiness-feeling-2"));
    expect(onFeeling).toHaveBeenLastCalledWith(2);
    await rerender(<FeelingFaces feeling={2} onFeeling={onFeeling} />);
    expect(screen.getByTestId("readiness-feeling-2").props.accessibilityState).toEqual({
      checked: true,
    });
    await fireEvent.press(screen.getByTestId("readiness-feeling-2"));
    expect(onFeeling).toHaveBeenLastCalledWith(null);
  });
});

describe("ReadinessPage", () => {
  it("lists every signal with its points and comes back", async () => {
    const onBack = jest.fn();
    await render(
      <ReadinessPage
        readiness={EASY}
        feeling={null}
        onFeeling={jest.fn()}
        onBack={onBack}
      />,
    );
    expect(screen.getByText("Ready today?")).toBeTruthy();
    expect(screen.getByTestId("readiness-loss-sleep")).toBeTruthy();
    expect(screen.getByText("−22")).toBeTruthy();
    expect(screen.getByText("Morning reminder")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("readiness-back"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("says nothing holds back with no losses", async () => {
    await render(
      <ReadinessPage
        readiness={{ ...EASY, score: 100, word: "train", reasons: [], losses: [] }}
        feeling={null}
        onFeeling={jest.fn()}
        onBack={jest.fn()}
      />,
    );
    expect(screen.getByText("Ready to train")).toBeTruthy();
    expect(screen.getByText("Nothing is holding you back.")).toBeTruthy();
  });

  it("shows the rider's FTP only under a session with the bike", async () => {
    const { Text } = jest.requireActual("react-native");
    const page = (session: SessionRow[]) => (
      <ReadinessPage
        readiness={EASY}
        feeling={null}
        onFeeling={jest.fn()}
        onBack={jest.fn()}
        session={session}
        ftp={<Text>the FTP</Text>}
      />
    );
    await render(page([{ kind: "run", plan: "easy", minutes: 30, paceS: null }]));
    expect(screen.queryByText("the FTP")).toBeNull();
    await render(page([{ kind: "ride", plan: "easy", minutes: 45, watts: null }]));
    expect(screen.getByText("the FTP")).toBeTruthy();
  });
});

describe("ReadinessCard", () => {
  it("shows nothing while «Ready today?» is off or loading", async () => {
    mockData = {
      state: { kind: "off" },
      session: [],
      feeling: null,
      setFeeling: jest.fn(),
    };
    const { toJSON, rerender } = await render(<ReadinessCard />);
    expect(toJSON()).toBeNull();
    mockData = {
      state: { kind: "loading" },
      session: [],
      feeling: null,
      setFeeling: jest.fn(),
    };
    await rerender(<ReadinessCard />);
    expect(toJSON()).toBeNull();
  });

  it("asks for the morning notification when the card first shows, not before", async () => {
    const firstShown = jest.fn(async () => {});
    mockData = {
      state: { kind: "loading" },
      session: [],
      feeling: null,
      setFeeling: jest.fn(),
    };
    const { rerender } = await render(<ReadinessCard firstShown={firstShown} />);
    expect(firstShown).not.toHaveBeenCalled();
    mockData = {
      state: { kind: "ready", readiness: EASY },
      session: [],
      feeling: null,
      setFeeling: jest.fn(),
    };
    await rerender(<ReadinessCard firstShown={firstShown} />);
    expect(firstShown).toHaveBeenCalledTimes(1);
  });

  it("shows the card, keeps a face and opens the page", async () => {
    const setFeeling = jest.fn();
    mockData = {
      state: { kind: "ready", readiness: EASY },
      session: [],
      feeling: null,
      setFeeling,
    };
    await render(<ReadinessCard />);
    await fireEvent.press(screen.getByTestId("readiness-feeling-4"));
    expect(setFeeling).toHaveBeenCalledWith(4);
    await fireEvent.press(screen.getByTestId("readiness-open"));
    expect(screen.getByTestId("readiness-page")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("readiness-back"));
  });

  it("keeps the session off the card on «Today» and shows it on the page", async () => {
    mockData = {
      state: { kind: "ready", readiness: EASY },
      session: [
        { kind: "run", plan: "easy", minutes: 30, paceS: null },
        { kind: "stretch", category: "running_after" },
      ],
      feeling: null,
      setFeeling: jest.fn(),
    };
    await render(<ReadinessCard />);
    expect(screen.queryByTestId("readiness-session")).toBeNull();
    expect(screen.queryByText("Today's session")).toBeNull();
    await fireEvent.press(screen.getByTestId("readiness-open"));
    expect(screen.getByTestId("readiness-session")).toBeTruthy();
    expect(screen.getByText("30 min easy, at a pace you can talk at")).toBeTruthy();
  });
});
