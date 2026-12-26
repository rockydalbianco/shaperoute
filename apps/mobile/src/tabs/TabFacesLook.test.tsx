/**
 * The icons the modes draw for their own tabs, in the black-and-yellow
 * look (TASK-666 part F2, ADR-0485): on the bar's yellow capsule each is
 * the dark sign that reads there, as the bar's own icons are; off the
 * screen, and out of the look's bar, each is as it was. That none is left
 * out is `tabIconsUseSign.test.ts`.
 */
import { render, screen } from "@testing-library/react-native";
import { type ReactNode } from "react";
import { type ImageStyle, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { GolfTabIcon } from "../golf/GolfTabIcon";
import { MatchesTabIcon } from "../match/MatchesTabIcon";
import { PilatesTabIcon } from "../pilates/PilatesTabIcon";
import { SkiTabIcon } from "../skimode/SkiTabIcon";
import { FlightTabIcon } from "../sportmode/FlightTabIcon";
import { SportTabIcon } from "../sportmode/SportTabIcon";
import { SpotsTabIcon } from "../spots/SpotsTabIcon";
import { StretchTabIcon } from "../stretch/StretchTabIcon";
import { color } from "../theme/tokens";
import { TrainingTabIcon } from "../trainingmode/TrainingTabIcon";
import { useGlassMode } from "../ui/useGlassMode";
import { YogaTabIcon } from "../yoga/YogaTabIcon";
import { type BarTab, TabBar } from "./TabBar";
import { TAB_LOOK } from "./tabLook";

// The look on when the file is read, so the tokens are the look's; a test
// turns it off for what asks the switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});
jest.mock("../haptics/haptics", () => ({ selectionFeel: jest.fn() }));
jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

type Face = (selected: boolean) => ReactNode;

/** Each mode's icon, and the start of the name its picture has in a test. */
const FACES: readonly (readonly [string, Face])[] = [
  ["ski-tab-today", (selected) => <SkiTabIcon name="today" selected={selected} />],
  [
    "training-tab-today",
    (selected) => <TrainingTabIcon name="today" selected={selected} />,
  ],
  [
    "sport-tab-today",
    (selected) => (
      <SportTabIcon activity="ski_touring" name="today" selected={selected} />
    ),
  ],
  [
    "flight-tab-today",
    (selected) => <FlightTabIcon name="today" selected={selected} />,
  ],
  ["spots-tab-icon", (selected) => <SpotsTabIcon selected={selected} />],
  ["yoga-tab-today", (selected) => <YogaTabIcon name="today" selected={selected} />],
  [
    "stretch-tab-today",
    (selected) => <StretchTabIcon name="today" selected={selected} />,
  ],
  [
    "pilates-tab-today",
    (selected) => <PilatesTabIcon name="today" selected={selected} />,
  ],
  ["golf-tab-rounds", (selected) => <GolfTabIcon name="rounds" selected={selected} />],
  [
    "matches-tab-today",
    (selected) => (
      <MatchesTabIcon sport="basketball" name="today" selected={selected} />
    ),
  ],
];

function tint(testID: string): ImageStyle["tintColor"] {
  return (StyleSheet.flatten(screen.getByTestId(testID).props.style) as ImageStyle)
    .tintColor;
}

/** A bar of two tabs, the mode's own on screen. */
async function barWith(face: Face) {
  const tabs: BarTab[] = [
    { title: "Feed", label: "Feed", icon: "house" },
    { title: "Mode", label: "Mode", face },
  ];
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <TabBar tabs={tabs} page={1} onTab={() => {}} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  turnLook(true);
  jest.mocked(useGlassMode).mockReturnValue("solid");
});

test.each(FACES)(
  "%s: on the yellow capsule its sign is the dark one, and off it is as it was",
  async (name, face) => {
    await barWith(face);
    expect(tint(`${name}-on`)).toBe(TAB_LOOK.sign);
    expect(tint(`${name}-off`)).toBe(color.textFaint);
    // The one on is the one shown, on its tab.
    expect(screen.getByTestId("tab-face-Mode-on")).toHaveStyle({ opacity: 1 });
    expect(screen.getByTestId("tab-face-Mode-off")).toHaveStyle({ opacity: 0 });
  },
);

test.each(FACES)("%s: out of the look's bar it is as it was", async (name, face) => {
  await render(
    <>
      {face(true)}
      {face(false)}
    </>,
  );
  expect(tint(`${name}-on`)).toBe(color.text);
  expect(tint(`${name}-off`)).toBe(color.textFaint);
});

test.each(FACES)(
  "%s: with the look off, in the bar, it is as it was",
  async (name, face) => {
    turnLook(false);
    await barWith(face);
    expect(tint(`${name}-on`)).toBe(color.text);
    // Drawn once, as its tab is.
    expect(screen.queryByTestId(`${name}-off`)).toBeNull();
    expect(screen.queryByTestId("tab-face-Mode-on")).toBeNull();
  },
);
