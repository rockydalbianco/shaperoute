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

test("a flight's card has its numbers under the title, the XC score with its line", async () => {
  await card();
  expect(screen.getByTestId("feed-flight-xc")).toHaveTextContent(
    "XC score · FAI triangle · 38.42 pt",
  );
  expect(screen.getByTestId("feed-flight-heights")).toHaveTextContent(
    "Max altitude 2741 m · Best climb +3.4 m/s",
  );
  expect(screen.getByTestId("feed-flight-xc-note")).toHaveTextContent(
    "Calculated on your phone · not an official score",
  );
});

test("its line takes the vario's colours, climbing and sinking", async () => {
  await card();
  const shown = colours("feed-vario-segment");
  expect(shown.length).toBeGreaterThan(0);
  // The example climbs past 2 m/s and sinks past −0.5 m/s.
  expect(shown).toContain(vario.climbStrong);
  expect(shown.some((c) => c === vario.sink || c === vario.sinkStrong)).toBe(true);
});

test("in feet and feet a minute when the app counts in miles", async () => {
  saveUnitsChoice("mi");
  await card();
  expect(screen.getByTestId("feed-flight-heights")).toHaveTextContent(
    "Max altitude 8993 ft · Best climb +670 ft/min",
  );
});

test("in Italian, with the texts already approved", async () => {
  saveLanguageChoice("it");
  await card();
  expect(screen.getByTestId("feed-flight-xc")).toHaveTextContent(
    "Punteggio XC · Triangolo FAI · 38.42 pt",
  );
  expect(screen.getByTestId("feed-flight-xc-note")).toHaveTextContent(
    "Calcolato sul telefono · non è un punteggio ufficiale",
  );
});

test("a flight without an XC score has no XC line and no note", async () => {
  await card({
    ...DRAWING,
    flight_numbers: { ...flight.flight_numbers, xc: null },
  } as unknown as ApiFeedPost);
  expect(screen.queryByTestId("feed-flight-xc")).toBeNull();
  expect(screen.queryByTestId("feed-flight-xc-note")).toBeNull();
  expect(screen.getByTestId("feed-flight-heights")).toBeOnTheScreen();
});

test("a post without numbers is the card as before: a yellow line, no lines", async () => {
  await card({ ...DRAWING, flight_numbers: null } as ApiFeedPost);
  expect(screen.queryByTestId("feed-flight-xc")).toBeNull();
  expect(screen.queryByTestId("feed-flight-heights")).toBeNull();
  expect(screen.queryByTestId("feed-flight-xc-note")).toBeNull();
  expect(screen.queryAllByTestId("feed-vario-segment")).toHaveLength(0);
});

test("numbers the phone cannot read are not shown", async () => {
  await card({
    ...DRAWING,
    flight_numbers: { ...flight.flight_numbers, vario: [99] },
  } as unknown as ApiFeedPost);
  expect(screen.queryByTestId("feed-flight-xc")).toBeNull();
  expect(screen.queryAllByTestId("feed-vario-segment")).toHaveLength(0);
});
