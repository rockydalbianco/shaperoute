/**
 * The card of somebody on the Live map (TASK-592 part D): who one follows
 * with «Watch live», «Message» and «Profile»; anybody else «Approximate
 * position» and «Profile» alone; one's own without buttons; the colour of
 * the kind of sport next to its name.
 */
import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import type { LiveMapDot, LiveMapView } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { activityName } from "../social/PublicParts";
import { color } from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { LiveMapCard } from "./LiveMapCard";

const [ADA, GRACE] = (liveMap as LiveMapView).dots as LiveMapDot[];

async function show(
  dot: LiveMapDot,
  given: { watch?: boolean; message?: boolean; cheer?: boolean } = {},
) {
  const taps = { watch: jest.fn(), message: jest.fn(), profile: jest.fn() };
  await render(
    <LiveMapCard
      dot={dot}
      photo={null}
      onWatch={given.watch === false ? undefined : taps.watch}
      onMessage={given.message === false ? undefined : taps.message}
      onProfile={taps.profile}
      cheer={given.cheer === true ? <Text testID="the-cheer">Cheer</Text> : undefined}
    />,
  );
  return taps;
}

function kind(): string {
  return StyleSheet.flatten(screen.getByTestId("live-map-card-kind").props.style)
    .backgroundColor as string;
}

test("who one follows: the sport in its colour, distance and time, the three buttons", async () => {
  const taps = await show(ADA);
  expect(screen.getByRole("header", { name: "Ada_runs" })).toBeOnTheScreen();
  expect(screen.getByText(activityName("running"))).toBeOnTheScreen();
  expect(kind()).toBe(color.liveMap.foot);
  expect(screen.getByLabelText(`Distance, ${distanceLabel(3200)}`)).toBeOnTheScreen();
  expect(screen.getByLabelText("Time, 18:00")).toBeOnTheScreen();
  expect(screen.queryByText("Approximate position")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Watch live" }));
  await fireEvent.press(screen.getByRole("button", { name: "Message" }));
  await fireEvent.press(screen.getByRole("button", { name: "Profile" }));
  expect(taps.watch).toHaveBeenCalledTimes(1);
  expect(taps.message).toHaveBeenCalledTimes(1);
  expect(taps.profile).toHaveBeenCalledTimes(1);
});

test("anybody else: «Approximate position», no numbers, «Profile» alone", async () => {
  await show(GRACE);
  expect(screen.getByText("Approximate position")).toBeOnTheScreen();
  expect(screen.getByText(activityName("cycling"))).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Distance/)).toBeNull();
  expect(screen.queryByLabelText(/^Time/)).toBeNull();
  expect(kind()).toBe(color.liveMap.wheels);
  expect(screen.getAllByRole("button").map((one) => one.props.testID)).toEqual([
    "live-map-profile",
  ]);
});

test("who one follows, paused: the pause said", async () => {
  await show({ ...ADA, state: "paused" });
  expect(screen.getByText(`${activityName("running")} · Paused`)).toBeOnTheScreen();
});

test("a live that cannot be opened, or an app without messages: no such button", async () => {
  await show(ADA, { watch: false, message: false });
  expect(screen.queryByRole("button", { name: "Watch live" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Message" })).toBeNull();
  expect(screen.getByRole("button", { name: "Profile" })).toBeOnTheScreen();
});

test("one's own card has no buttons", async () => {
  await show({ ...ADA, mine: true });
  expect(screen.queryByRole("button")).toBeNull();
});

test("without numbers yet, no tiles", async () => {
  const { distance_m: _d, duration_s: _t, ...bare } = ADA;
  void _d;
  void _t;
  await show(bare as LiveMapDot);
  expect(screen.queryByLabelText(/^Distance/)).toBeNull();
  expect(screen.queryByLabelText(/^Time/)).toBeNull();
});

test("«Cheer» on the card of who one follows and of anybody else, never on one's own", async () => {
  await show(ADA, { cheer: true });
  expect(screen.getByTestId("the-cheer")).toBeOnTheScreen();
  await show(GRACE, { cheer: true });
  expect(screen.getByTestId("the-cheer")).toBeOnTheScreen();
  await show({ ...ADA, mine: true }, { cheer: true });
  expect(screen.queryByTestId("the-cheer")).toBeNull();
});

test("a word on a button is never cut short: the row wraps instead", async () => {
  await show(ADA);
  const row = screen.getByRole("button", { name: "Watch live" }).parent?.parent;
  for (const name of ["Watch live", "Message", "Profile"]) {
    const label = screen.getByText(name);
    expect(label.props.numberOfLines).toBeUndefined();
    const style = StyleSheet.flatten(
      screen.getByRole("button", { name }).props.style,
    ) as { flex?: number; flexShrink?: number };
    expect(style.flex).toBeUndefined();
    expect(style.flexShrink).toBe(0);
  }
  expect(row).toBeTruthy();
});
