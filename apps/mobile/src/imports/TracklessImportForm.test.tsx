import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import type { TracklessPick, TracklessRequest } from "./healthTrackless";
import { TracklessImportForm } from "./TracklessImportForm";

// The form of a workout with no route (TASK-672 part A): no map, the sport
// can be changed, a swim asks its pool only when Health has none.

const START = Date.UTC(2026, 10, 5, 17, 0);
const NOW = START + 24 * 3_600_000;

const GYM: TracklessPick = {
  healthId: "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  activityType: 50,
  startMs: START,
  endMs: START + 45 * 60_000,
  metres: null,
  isMuw: false,
};
const SWIM: TracklessPick = { ...GYM, activityType: 46, metres: 1500 };

type Extra = Partial<Parameters<typeof TracklessImportForm>[0]>;

async function shown(pick: TracklessPick, extra: Extra = {}) {
  const onAdd = jest.fn<void, [TracklessRequest]>();
  await render(
    <TracklessImportForm
      pick={pick}
      sourceName="Apple Watch"
      kcal={310}
      healthPoolLengthM={null}
      heart={null}
      nowMs={NOW}
      onAdd={onAdd}
      {...extra}
    />,
  );
  return onAdd;
}

test("a workout at the gym is added as it is, with the tile and no pool", async () => {
  const onAdd = await shown(GYM);
  expect(screen.getByText("Gym · Apple Watch")).toBeTruthy();
  expect(screen.queryByText("Pool length")).toBeNull();
  expect(screen.queryByText("Show heart rate")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onAdd.mock.calls[0][0]).toMatchObject({
    kind: "gym",
    body: { source: "file", heart_shown: true },
  });
});

test("the sport can be changed, a swim is offered only with metres", async () => {
  const onAdd = await shown(GYM);
  expect(screen.queryByTestId("trackless-sport-swimming")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-sport-yoga"));
  expect(screen.getByText("Yoga · Apple Watch")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd.mock.calls[0][0]).toMatchObject({
    kind: "stretch",
    body: { activity: "yoga", routine: "appleHealth", minutes: 45, exercises: 0 },
  });
});

test("a swim waits for its pool when Health has none", async () => {
  const onAdd = await shown(SWIM);
  expect(screen.getByText("Pool length")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("trackless-pool-25"));
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd.mock.calls[0][0]).toMatchObject({
    kind: "pool",
    body: { pool_length_m: 25, lengths: 60 },
  });
});

test("«Other» takes a pool written by hand", async () => {
  const onAdd = await shown(SWIM);
  await fireEvent.press(screen.getByTestId("trackless-pool-other"));
  await fireEvent.changeText(screen.getByTestId("trackless-pool-metres"), "5");
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByTestId("trackless-pool-metres"), "33,33");
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd.mock.calls[0][0]).toMatchObject({
    kind: "pool",
    body: { pool_length_m: 33.33, lengths: 45 },
  });
});

test("with Health's pool nothing is asked", async () => {
  const onAdd = await shown(SWIM, { healthPoolLengthM: 50 });
  expect(screen.queryByText("Pool length")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd.mock.calls[0][0]).toMatchObject({
    kind: "pool",
    body: { pool_length_m: 50, lengths: 30 },
  });
});

test("«Show heart rate» is there with a heart rate, and its choice is sent", async () => {
  const onAdd = await shown(GYM, { heart: { avgBpm: 118, maxBpm: 164 } });
  await fireEvent.press(screen.getByText("Show heart rate"));
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd.mock.calls[0][0].body).toMatchObject({
    heart_avg_bpm: 118,
    heart_max_bpm: 164,
    heart_shown: false,
  });
});

test("while it is sent nothing can be tapped", async () => {
  const onAdd = await shown(GYM, { busy: true });
  expect(screen.getByText("Saving…")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  expect(onAdd).not.toHaveBeenCalled();
});

test("a failure offers to try again", async () => {
  await shown(GYM, { failed: true });
  expect(screen.getByText("Something went wrong.")).toBeTruthy();
  expect(screen.getByText("Try again")).toBeTruthy();
});

test("a workout that cannot be added shows no form", async () => {
  await shown({ ...GYM, isMuw: true });
  expect(screen.queryByTestId("trackless-form")).toBeNull();
});

test("what is given to it stands in the form, and each sport chosen is told", async () => {
  const onSport = jest.fn();
  await shown(GYM, { onSport, children: <Text>The post</Text> });
  expect(screen.getByText("The post")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("trackless-sport-yoga"));
  expect(onSport).toHaveBeenCalledWith("yoga");
});
