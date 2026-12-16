/**
 * The stretching and the yoga of today's session (TASK-603 part C1): iOS
 * shows a sheet from the view that holds it, and the app's root, which
 * shows the stretching session, is already showing «Ready today?». So the
 * card lets the page go first and opens the category or the practice over
 * «Today»: «Start» there starts the session over the app, and «Close»
 * without starting brings the page back and leaves the session host free,
 * so a later stretching from Stretching still starts.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import {
  onStretchSessionStart,
  startCategorySession,
  type StretchSession,
  StretchSessionHost,
} from "../stretchSport/StretchSessionHost";
import { ReadinessCard, SHEET_GONE_MS } from "./ReadinessCard";
import type { Readiness } from "./readinessScore";
import type { ReadinessData } from "./useReadiness";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// What the page's Modal was told to call when it has gone: the test says
// when (as in messages/AttachButton.test.tsx). It is the only Modal here.
const mockGone: { current: (() => void) | undefined } = { current: undefined };
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: ({
    visible,
    onDismiss,
    children,
  }: {
    visible?: boolean;
    onDismiss?: () => void;
    children?: unknown;
  }) => {
    mockGone.current = onDismiss;
    return visible === true ? children : null;
  },
}));
jest.mock("../stretchSport/useStretchOutbox", () => ({
  useStretchOutbox: () => ({ save: () => "nothing" }),
}));
jest.mock("../stretch/StretchScreen", () => ({
  StretchScreen: ({ onLeave }: { onLeave: () => void }) => {
    const { Pressable, Text } = jest.requireActual("react-native");
    return (
      <Pressable testID="stretch-session" onPress={onLeave}>
        <Text>stretching session</Text>
      </Pressable>
    );
  },
}));
// The category's page as the real one: «Start» starts the session over the
// app and closes the page; «Close» only closes it.
jest.mock("../stretch/CategoryPage", () => ({
  CategoryPage: ({
    categoryKey,
    onClose,
  }: {
    categoryKey: string;
    onClose: () => void;
  }) => {
    const { Pressable, Text, View } = jest.requireActual("react-native");
    const host = jest.requireActual("../stretchSport/StretchSessionHost");
    return (
      <View testID="category-page">
        <Text>{`category ${categoryKey}`}</Text>
        <Pressable
          testID="category-start"
          onPress={() => {
            host.startCategorySession(categoryKey, 5, []);
            onClose();
          }}
        />
        <Pressable testID="category-close" onPress={onClose} />
      </View>
    );
  },
}));
jest.mock("../yoga/PracticePage", () => ({
  PracticePage: ({ practiceKey }: { practiceKey: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`practice ${practiceKey}`}</Text>;
  },
}));

const EASY: Readiness = {
  score: 58,
  word: "easy",
  reasons: ["sleep"],
  losses: [{ key: "sleep", points: 22 }],
  easyOnly: null,
};

const mockData: ReadinessData = {
  state: { kind: "ready", readiness: EASY },
  session: [
    { kind: "run", plan: "easy", minutes: 30, paceS: null },
    { kind: "stretch", category: "running_after" },
  ],
  feeling: null,
  setFeeling: () => {},
};
jest.mock("./useReadiness", () => ({ useReadiness: () => mockData }));

/** The page's sheet has gone, as iOS says once it has slid away. */
async function pageGone(): Promise<void> {
  await act(async () => {
    mockGone.current?.();
  });
}

/** The time a sheet takes to slide away goes by. */
async function sheetTime(): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(SHEET_GONE_MS);
  });
}

async function openStretching(): Promise<void> {
  await render(
    <>
      <ReadinessCard firstShown={async () => {}} />
      <StretchSessionHost />
    </>,
  );
  await fireEvent.press(screen.getByTestId("readiness-open"));
  await fireEvent.press(screen.getByTestId("readiness-session-stretch"));
}

describe("onStretchSessionStart", () => {
  it("is told of every session asked for until it stops, and the host still starts it", async () => {
    const heard: StretchSession[] = [];
    const stop = onStretchSessionStart((session) => heard.push(session));
    await render(<StretchSessionHost />);
    await act(async () => {
      startCategorySession("running_after", 5, []);
    });
    expect(heard).toEqual([{ category: "running_after", minutes: 5, exercises: [] }]);
    expect(screen.getByTestId("stretch-session")).toBeTruthy();
    stop();
    await fireEvent.press(screen.getByTestId("stretch-session"));
    await act(async () => {
      startCategorySession("gym_after", 5, []);
    });
    expect(heard).toHaveLength(1);
    expect(screen.getByTestId("stretch-session")).toBeTruthy();
  });
});

describe("today's stretching from «Ready today?»", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("runs on iOS in the tests, where the page goes before the category opens", () => {
    expect(Platform.OS).toBe("ios");
  });

  it("lets the page go first, then opens the category over «Today»", async () => {
    await openStretching();
    expect(screen.queryByTestId("readiness-page")).toBeNull();
    expect(screen.queryByTestId("category-page")).toBeNull();
    await pageGone();
    expect(screen.getByText("category running_after")).toBeTruthy();
  });

  it("starts the session over «Today» on «Start», and the page stays closed", async () => {
    await openStretching();
    await pageGone();
    await fireEvent.press(screen.getByTestId("category-start"));
    expect(screen.queryByTestId("category-page")).toBeNull();
    expect(screen.getByTestId("stretch-session")).toBeTruthy();
    expect(screen.queryByTestId("readiness-page")).toBeNull();
  });

  it("opens the category all the same when iOS never says the page has gone", async () => {
    await openStretching();
    expect(screen.queryByTestId("category-page")).toBeNull();
    await sheetTime();
    expect(screen.getByText("category running_after")).toBeTruthy();
    // Said late, it opens nothing more.
    await pageGone();
    expect(screen.getAllByTestId("category-page")).toHaveLength(1);
  });

  it("brings the page back on «Close» once the category has gone, and a later stretching still starts", async () => {
    await openStretching();
    await pageGone();
    await fireEvent.press(screen.getByTestId("category-close"));
    expect(screen.queryByTestId("category-page")).toBeNull();
    // Not while the category is still sliding away: the page would hang
    // from it.
    expect(screen.queryByTestId("readiness-page")).toBeNull();
    await sheetTime();
    expect(screen.getByTestId("readiness-page")).toBeTruthy();
    expect(screen.queryByTestId("stretch-session")).toBeNull();
    // From Stretching, later: the host was left free.
    await act(async () => {
      startCategorySession("gym_after", 5, []);
    });
    expect(screen.getByTestId("stretch-session")).toBeTruthy();
  });

  it("opens the stretching again from the page brought back, twice", async () => {
    await openStretching();
    for (let round = 0; round < 2; round += 1) {
      await pageGone();
      expect(screen.getByText("category running_after")).toBeTruthy();
      await fireEvent.press(screen.getByTestId("category-close"));
      await sheetTime();
      expect(screen.getByTestId("readiness-page")).toBeTruthy();
      await fireEvent.press(screen.getByTestId("readiness-session-stretch"));
      expect(screen.queryByTestId("readiness-page")).toBeNull();
    }
    await pageGone();
    await fireEvent.press(screen.getByTestId("category-start"));
    expect(screen.getByTestId("stretch-session")).toBeTruthy();
    expect(screen.queryByTestId("readiness-page")).toBeNull();
  });

  it("opens the category at once where no sheet waits to go", async () => {
    const os = Platform.OS;
    Platform.OS = "android";
    try {
      await openStretching();
      expect(screen.getByText("category running_after")).toBeTruthy();
    } finally {
      Platform.OS = os;
    }
  });
});
