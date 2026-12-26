/**
 * The list of who is on the Live map (TASK-592 G1-7b): everybody, in an
 * order that tells nothing of who one does not follow; what is said of who
 * one follows and of anybody else, by the card's own rule, to the eye and to
 * a screen reader; and a tap that tells who.
 */
import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import type { LiveMapDot, LiveMapView } from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";

import type { PersonPicture } from "../api/people";
import { color } from "../theme/tokens";
import { LiveMapCard } from "./LiveMapCard";
import { LiveMapList } from "./LiveMapList";

const [ADA, GRACE] = (liveMap as LiveMapView).dots;

async function show(dots: LiveMapDot[], photo: PersonPicture | null = null) {
  const taps = { photoOf: jest.fn(() => photo), pick: jest.fn() };
  await render(<LiveMapList dots={dots} photoOf={taps.photoOf} onPick={taps.pick} />);
  return taps;
}

/** What a screen reader says of each row. */
function spoken(): string[] {
  return screen.getAllByRole("button").map((row) => row.props.accessibilityLabel);
}

test("who one follows with the numbers of now, anybody else approximately", async () => {
  await show([ADA, GRACE]);
  expect(spoken()).toEqual([
    "Ada_runs, Run, 3.2 km, Time 18:00",
    "grace_h, Bike, Approximate position",
  ]);
  const [ada, grace] = screen.getAllByRole("button");
  expect(within(ada).getByText("Ada_runs")).toBeOnTheScreen();
  expect(within(ada).getByText("Run · 3.2 km · 18:00")).toBeOnTheScreen();
  expect(within(ada).queryByText("Approximate position")).toBeNull();
  expect(within(grace).getByText("grace_h")).toBeOnTheScreen();
  expect(within(grace).getByText("Bike")).toBeOnTheScreen();
  expect(within(grace).getByText("Approximate position")).toBeOnTheScreen();
});

test("who one follows first, as they come; the others by name, never by who set out last", async () => {
  const called = (dot: LiveMapDot, username: string): LiveMapDot => ({
    ...dot,
    person: { ...dot.person, username, public_id: username },
  });
  // As the server sends them: in each half the last to set out first.
  await show([
    called(ADA, "zoe"),
    called(ADA, "ada"),
    called(GRACE, "cleo"),
    called(GRACE, "Dario"),
    called(GRACE, "bea"),
  ]);
  expect(spoken().map((said) => said.split(",")[0])).toEqual([
    "zoe",
    "ada",
    "bea",
    "cleo",
    "Dario",
  ]);
});

test("nothing of how who one does not follow is doing, whatever comes: here as in the card", async () => {
  const told: LiveMapDot = {
    ...GRACE,
    state: "paused",
    distance_m: 9100,
    duration_s: 1500,
  };
  await show([told]);
  expect(spoken()).toEqual(["grace_h, Bike, Approximate position"]);
  expect(screen.queryByText(/9\.1|25:00|Paused/)).toBeNull();
  await render(<LiveMapCard dot={told} photo={null} onProfile={() => {}} />);
  expect(screen.getByText("Bike")).toBeOnTheScreen();
  expect(screen.getByText("Approximate position")).toBeOnTheScreen();
  expect(screen.queryByText(/9\.1|25:00|Paused/)).toBeNull();
});

test("a screen reader hears nothing of anybody that the row does not show", async () => {
  await show([ADA, GRACE, { ...ADA, state: "paused" }]);
  for (const row of screen.getAllByRole("button")) {
    const seen = within(row)
      .getAllByText(/./)
      .map((text) => text.children.join(""))
      .join(" ");
    for (const part of String(row.props.accessibilityLabel).split(", ")) {
      // But the word that says what «18:00» is.
      expect(seen).toContain(part.replace(/^Time /, ""));
    }
  }
});

test("«Paused» takes the place of the time", async () => {
  await show([{ ...ADA, state: "paused" }]);
  expect(screen.getByText("Run · Paused · 3.2 km")).toBeOnTheScreen();
  expect(spoken()).toEqual(["Ada_runs, Run, Paused, 3.2 km"]);
});

test("a number that is not there yet is not said", async () => {
  await show([{ ...ADA, distance_m: null, duration_s: undefined }]);
  expect(screen.getByText("Run")).toBeOnTheScreen();
  expect(spoken()).toEqual(["Ada_runs, Run"]);
});

test("each has the colour of its kind of sport, as on the map", async () => {
  await show([ADA, GRACE]);
  const kinds = screen
    .getAllByTestId("live-map-row-kind")
    .map((kind) => StyleSheet.flatten(kind.props.style).backgroundColor);
  expect(kinds).toEqual([color.liveMap.foot, color.liveMap.wheels]);
});

test("a tap on somebody tells who", async () => {
  const { pick } = await show([ADA, GRACE]);
  await fireEvent.press(screen.getByRole("button", { name: /^grace_h/ }));
  expect(pick.mock.calls).toEqual([[GRACE]]);
});

test("each has their own picture", async () => {
  const picture = { uri: "http://api/users/ada/photo", headers: {} };
  const { photoOf } = await show([ADA], picture);
  expect(photoOf).toHaveBeenCalledWith(ADA.person);
  expect(screen.getByTestId("person-photo").props.source).toEqual(picture);
});

test("many people scroll in half the screen: the map stays in sight", async () => {
  await show([ADA, GRACE]);
  const { maxHeight } = StyleSheet.flatten(
    screen.getByTestId("live-map-rows").props.style,
  );
  expect(maxHeight).toBe(Dimensions.get("window").height / 2);
});
