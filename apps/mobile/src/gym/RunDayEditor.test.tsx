import type { GymPlanRun } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { saveUnitsChoice } from "../units/units";
import { growthLine, RunDayEditor } from "./RunDayEditor";

// A run day of the guide with miles in «Settings» (TASK-560 part A): how
// the run grows over the weeks reads in mi, to a tenth; the plan keeps its
// metres and its half kilometre a week.

afterEach(() => {
  saveUnitsChoice("phone");
});

const EASY: GymPlanRun = { kind: "easy", distance_m: 7500 };

test("the weeks of a run in km, as before", () => {
  saveUnitsChoice("km");
  expect(growthLine(EASY, "load", 4)).toBe(
    "7.5 km · 8.5 km · 9 km; week 4: 6 km to recover",
  );
});

test("the weeks of a run in mi, to a tenth", () => {
  saveUnitsChoice("mi");
  expect(growthLine(EASY, "load", 4)).toBe(
    "4.7 mi · 5.3 mi · 5.6 mi; week 4: 3.7 mi to recover",
  );
});

test("intervals stay in metres with miles", () => {
  saveUnitsChoice("mi");
  const reps: GymPlanRun = { kind: "intervals", reps: 6, rep_m: 400 };
  expect(growthLine(reps, "same", 4)).toBe("The same every week.");
  expect(growthLine(reps, "load", 2)).toMatch(/× 400 m/);
});

/** The editor of a run day, keeping what it is given. */
function Editor({
  first,
  onRun,
}: {
  first: GymPlanRun;
  onRun: (run: GymPlanRun) => void;
}) {
  const [run, setRun] = useState(first);
  return (
    <RunDayEditor
      run={run}
      mode="load"
      weeks={4}
      onChange={(next) => {
        setRun(next);
        onRun(next);
      }}
    />
  );
}

test("with miles the run steps by half a mile and keeps its metres", async () => {
  await act(async () => saveUnitsChoice("mi"));
  const onRun = jest.fn();
  await render(<Editor first={{ kind: "easy", distance_m: 5500 }} onRun={onRun} />);
  expect(screen.getByTestId("run-value")).toHaveTextContent("3.4");
  expect(screen.getByTestId("run-unit-km")).toHaveTextContent("mi");
  await fireEvent.press(screen.getByTestId("run-more"));
  expect(screen.getByTestId("run-value")).toHaveTextContent("3.5");
  await fireEvent.press(screen.getByTestId("run-more"));
  expect(screen.getByTestId("run-value")).toHaveTextContent("4");
  // The plan keeps metres: 4 mi.
  expect(onRun).toHaveBeenLastCalledWith({ kind: "easy", distance_m: 6437 });
  await fireEvent.press(screen.getByTestId("run-less"));
  expect(screen.getByTestId("run-value")).toHaveTextContent("3.5");
  expect(screen.getByTestId("run-growth")).toHaveTextContent(
    /mi; week 4: .* mi to recover/,
  );
});

test("with kilometres the run steps by half a km, as before", async () => {
  await act(async () => saveUnitsChoice("km"));
  const onRun = jest.fn();
  await render(<Editor first={{ kind: "easy", distance_m: 5500 }} onRun={onRun} />);
  expect(screen.getByTestId("run-value")).toHaveTextContent("5.5");
  expect(screen.getByTestId("run-unit-km")).toHaveTextContent("km");
  await fireEvent.press(screen.getByTestId("run-more"));
  expect(onRun).toHaveBeenLastCalledWith({ kind: "easy", distance_m: 6000 });
});

test("from minutes to miles, to the half mile", async () => {
  await act(async () => saveUnitsChoice("mi"));
  const onRun = jest.fn();
  await render(<Editor first={{ kind: "long", duration_s: 3600 }} onRun={onRun} />);
  await fireEvent.press(screen.getByTestId("run-unit-km"));
  // An hour at about 6 minutes a km is 10 km: 6.2 mi, to the half mile 6 mi.
  expect(onRun).toHaveBeenLastCalledWith({ kind: "long", distance_m: 9656 });
  expect(screen.getByTestId("run-value")).toHaveTextContent("6");
});

test("with miles the pace is in min/mi and the long run says miles (TASK-560 B)", async () => {
  await act(async () => saveUnitsChoice("mi"));
  await render(
    <RunDayEditor
      run={{ kind: "easy", distance_m: 6000 }}
      mode="load"
      weeks={4}
      runner={{ pace_10k_s: 330, long_m: 12_000 }}
      onChange={jest.fn()}
    />,
  );
  expect(screen.getByTestId("run-pace")).toHaveTextContent("at 10:36/mi");
  expect(screen.getByText("more miles, slowly")).toBeOnTheScreen();
});

test("with kilometres the pace and the line as before (TASK-560 B)", async () => {
  await act(async () => saveUnitsChoice("km"));
  await render(
    <RunDayEditor
      run={{ kind: "easy", distance_m: 6000 }}
      mode="load"
      weeks={4}
      runner={{ pace_10k_s: 330, long_m: 12_000 }}
      onChange={jest.fn()}
    />,
  );
  expect(screen.getByTestId("run-pace")).toHaveTextContent("at 6:35/km");
  expect(screen.getByText("more km, slowly")).toBeOnTheScreen();
});
