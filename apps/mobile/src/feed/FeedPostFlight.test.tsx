/**
 * A member's paragliding flight in «Feed» with its numbers (TASK-479 part
 * F4b, ADR-0388 addition F): the line in the vario's colours, under the
 * title the XC score with its line, the highest point and the best climb.
 * A post without them is the card as before.
 */
import type { FeedPost as ApiFeedPost } from "@shaperoute/shared-types";
import flight from "@shaperoute/shared-types/fixtures/drawing-flight.json";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { saveLanguageChoice } from "../i18n/language";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { vario } from "../theme/tokens";
import { saveUnitsChoice } from "../units/units";
import { FeedPost } from "./FeedPost";
import { shownPost } from "./feedPosts";

const NOW = Date.parse("2026-12-02T10:00:00Z");

const DRAWING = {
  ...flight,
  author: { public_id: "ada", username: "ada_flies" },
} as unknown as ApiFeedPost;

const DOOR = {
  apiUrl: "http://api.test",
  account: {
    state: {
      status: "signedIn",
      session: { token: "t", user: { id: "u", public_id: "me" } },
    },
    sessionEnded: () => {},
  },
} as unknown as FollowsDoor;

async function card(drawing: ApiFeedPost = DRAWING) {
  await render(
    <FollowsContext.Provider value={DOOR}>
      <FeedPost post={shownPost(drawing)} width={358} onOpen={() => {}} />
    </FollowsContext.Provider>,
  );
}

function colours(testID: string): string[] {
  return screen
    .queryAllByTestId(testID)
    .map((node) => StyleSheet.flatten(node.props.style).backgroundColor as string);
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ["nextTick", "setImmediate"] });
});

afterEach(() => {
  jest.useRealTimers();
  saveLanguageChoice("en");
  saveUnitsChoice("phone");
});

test("a flight's card has its numbers in boxes, the XC score with its line", async () => {
  await card();
  const boxes = screen.getByTestId("feed-flight-numbers");
  expect(boxes).toHaveTextContent(
    "38.42 ptXC score2741 mMax altitude+3.4 m/sBest climb",
  );
  expect(screen.getByLabelText("XC score: 38.42 pt")).toBeOnTheScreen();
  expect(screen.getByLabelText("Max altitude: 2741 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Best climb: +3.4 m/s")).toBeOnTheScreen();
  expect(screen.getByTestId("feed-flight-xc-note")).toHaveTextContent(
    "FAI triangle · Calculated on your phone · not an official score",
  );
});

test("its line takes the vario's colours, with a dot for each thermal", async () => {
  await card();
  const shown = colours("feed-vario-segment");
  expect(shown.length).toBeGreaterThan(0);
  // The example climbs past 2 m/s and sinks past −0.5 m/s.
  expect(shown).toContain(vario.climbStrong);
  expect(shown.some((c) => c === vario.sink || c === vario.sinkStrong)).toBe(true);
  // Its vario climbs in two runs: 2.1 3.4 2.8 0.6, then 1.8 2.6 1.1.
  const dots = colours("feed-thermal-dot");
  expect(dots.length).toBeGreaterThan(0);
  expect(dots.every((c) => c === vario.climb || c === vario.climbStrong)).toBe(true);
});

test("in feet and feet a minute when the app counts in miles", async () => {
  saveUnitsChoice("mi");
  await card();
  expect(screen.getByLabelText("Max altitude: 8993 ft")).toBeOnTheScreen();
  expect(screen.getByLabelText("Best climb: +670 ft/min")).toBeOnTheScreen();
});

test("in Italian, with the texts already approved", async () => {
  saveLanguageChoice("it");
  await card();
  expect(screen.getByLabelText("Punteggio XC: 38.42 pt")).toBeOnTheScreen();
  expect(screen.getByTestId("feed-flight-xc-note")).toHaveTextContent(
    "Triangolo FAI · Calcolato sul telefono · non è un punteggio ufficiale",
  );
});

test("a flight without an XC score has no XC box and no note", async () => {
  await card({
    ...DRAWING,
    flight_numbers: { ...flight.flight_numbers, xc: null },
  } as unknown as ApiFeedPost);
  expect(screen.queryByLabelText("XC score: 38.42 pt")).toBeNull();
  expect(screen.queryByTestId("feed-flight-xc-note")).toBeNull();
  expect(screen.getByLabelText("Max altitude: 2741 m")).toBeOnTheScreen();
});

test("a post without numbers is the card as before: a yellow line, no boxes", async () => {
  await card({ ...DRAWING, flight_numbers: null } as ApiFeedPost);
  expect(screen.queryByTestId("feed-flight-numbers")).toBeNull();
  expect(screen.queryByTestId("feed-flight-xc-note")).toBeNull();
  expect(screen.queryAllByTestId("feed-vario-segment")).toHaveLength(0);
  expect(screen.queryAllByTestId("feed-thermal-dot")).toHaveLength(0);
});

test("numbers the phone cannot read are not shown", async () => {
  await card({
    ...DRAWING,
    flight_numbers: { ...flight.flight_numbers, vario: [99] },
  } as unknown as ApiFeedPost);
  expect(screen.queryByTestId("feed-flight-numbers")).toBeNull();
  expect(screen.queryAllByTestId("feed-vario-segment")).toHaveLength(0);
});
