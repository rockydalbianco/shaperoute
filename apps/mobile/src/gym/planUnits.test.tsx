import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import type { GymPlan, GymPlanRunner, GymProgram } from "@shaperoute/shared-types";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { itemValues, nextWorkout, NextWorkout } from "./NextWorkout";
import { RunnerPaces, RunnerQuestions } from "./RunnerStep";
import {
  planDistance,
  planWeight,
  planWeightStep,
  steppedPlanDistance,
} from "./planUnits";
import { metresText } from "./TargetSteps";

// The plans in the units of «Settings» (TASK-539 part C, the user's choice
// of 2026-12-04): kilograms and kilometres, or pounds and miles, as the
// workout already does; the plan itself keeps kilograms and metres.

const [, , MUSCLE] = plans.plans as GymPlan[];
const PROGRAM = MUSCLE.program as GymProgram;
const SATURDAY = new Date(2026, 10, 7, 12);

afterEach(async () => {
  await act(async () => {
    saveUnitsChoice("phone");
    saveLanguageChoice("phone");
  });
});

test("weights in kg or in lb, to a tenth", () => {
  expect(planWeight(65, "km")).toBe("65 kg");
  expect(planWeight(65, "mi")).toBe("143.3 lb");
  expect(planWeightStep(2.5, "km")).toBe("+2.5 kg");
  expect(planWeightStep(2.5, "mi")).toBe("+5.5 lb");
});

test("distances in km or in mi, metres under a kilometre", () => {
  expect(planDistance(10_000, "km")).toBe("10 km");
  expect(planDistance(21_097, "km")).toBe("21.1 km");
  expect(planDistance(10_000, "mi")).toBe("6.2 mi");
  expect(planDistance(42_195, "mi")).toBe("26.2 mi");
  expect(planDistance(800, "km")).toBe("800 m");
  expect(planDistance(800, "mi")).toBe("800 m");
});

test("the comma where the app's language writes one", () => {
  saveLanguageChoice("it");
  expect(planWeight(65, "mi")).toBe("143,3 lb");
  expect(planDistance(21_097, "km")).toBe("21,1 km");
});

test("the stepper moves by metres, or by round miles", () => {
  expect(steppedPlanDistance(10_000, 1000, 1, "km")).toBe(11_000);
  expect(steppedPlanDistance(10_000, 1000, -1, "km")).toBe(9000);
  // 10 km is 6.2 mi: half a mile up is 6.5 mi, down 6 mi.
  expect(planDistance(steppedPlanDistance(10_000, 1000, 1, "mi"), "mi")).toBe("6.5 mi");
  expect(planDistance(steppedPlanDistance(10_000, 1000, -1, "mi"), "mi")).toBe("6 mi");
  // From a round step, a whole step: 6.5 mi → 7 mi.
  const half = steppedPlanDistance(10_000, 1000, 1, "mi");
  expect(planDistance(steppedPlanDistance(half, 1000, 1, "mi"), "mi")).toBe("7 mi");
  // From the miles shown (TASK-560 A): 12 km reads 7.5 mi, «+» is 8 mi.
  expect(planDistance(12_000, "mi")).toBe("7.5 mi");
  expect(planDistance(steppedPlanDistance(12_000, 1000, 1, "mi"), "mi")).toBe("8 mi");
  expect(planDistance(steppedPlanDistance(12_000, 1000, -1, "mi"), "mi")).toBe("7 mi");
  // A run day's half kilometre is half a mile: 3.4 mi, then 3.5 and 4.
  const run = steppedPlanDistance(5500, 500, 1, "mi");
  expect(planDistance(run, "mi")).toBe("3.5 mi");
  expect(planDistance(steppedPlanDistance(run, 500, 1, "mi"), "mi")).toBe("4 mi");
  // A bike's 2 km steps are whole miles.
  expect(planDistance(steppedPlanDistance(60_000, 2000, 1, "mi"), "mi")).toBe("38 mi");
});

test("the target pages follow «Settings»", () => {
  expect(metresText(21_097)).toBe("21.1 km");
  saveUnitsChoice("mi");
  expect(metresText(21_097)).toBe("13.1 mi");
});

test("the next workout of a plan in lb with miles", async () => {
  const next = nextWorkout(PROGRAM, SATURDAY, false)!;
  expect(itemValues(next.session.items[0], "km")).toBe("4 × 10 · 62.5 kg");
  expect(itemValues(next.session.items[0], "mi")).toBe("4 × 10 · 137.8 lb");
  saveUnitsChoice("mi");
  await render(
    <NextWorkout program={PROGRAM} coming={next} now={SATURDAY} language="en" />,
  );
  expect(screen.getByText("4 × 10 · 137.8 lb")).toBeOnTheScreen();
});

/** The runner's questions, keeping what they are given. */
function Runner({ onRunner }: { onRunner: (runner: GymPlanRunner) => void }) {
  const [runner, setRunner] = useState<GymPlanRunner>({
    pace_10k_s: 330,
    long_m: 12_000,
  });
  return (
    <RunnerQuestions
      runner={runner}
      onChange={(next) => {
        setRunner(next);
        onRunner(next);
      }}
    />
  );
}

test("the long run of today in miles, by half a mile (TASK-560 A)", async () => {
  saveUnitsChoice("mi");
  const onRunner = jest.fn();
  await render(<Runner onRunner={onRunner} />);
  expect(screen.getByTestId("runner-long")).toHaveTextContent("7.5");
  expect(screen.getByTestId("runner-unit-km")).toHaveTextContent("mi");
  await fireEvent.press(screen.getByTestId("runner-long-more"));
  expect(screen.getByTestId("runner-long")).toHaveTextContent("8");
  // The plan keeps metres: 8 mi.
  expect(onRunner).toHaveBeenLastCalledWith({ pace_10k_s: 330, long_m: 12_875 });
  await fireEvent.press(screen.getByTestId("runner-long-less"));
  await fireEvent.press(screen.getByTestId("runner-long-less"));
  expect(screen.getByTestId("runner-long")).toHaveTextContent("7");
});

test("the long run of today in km, by a km as before (TASK-560 A)", async () => {
  saveUnitsChoice("km");
  const onRunner = jest.fn();
  await render(<Runner onRunner={onRunner} />);
  expect(screen.getByTestId("runner-long")).toHaveTextContent("12");
  await fireEvent.press(screen.getByTestId("runner-long-more"));
  expect(onRunner).toHaveBeenLastCalledWith({ pace_10k_s: 330, long_m: 13_000 });
});

test("«Your paces» writes each run in mi with miles (TASK-560 A)", async () => {
  saveUnitsChoice("mi");
  const LIFT_AND_RUN = (plans.plans as GymPlan[])[3].program as GymProgram;
  await render(
    <RunnerPaces
      runner={{ pace_10k_s: 330, long_m: 12_000 }}
      sessions={LIFT_AND_RUN.sessions}
    />,
  );
  // The easy run is half the long one: 6 km, 3.7 mi; the long 7.5 mi.
  expect(screen.getByText("3.7 mi")).toBeOnTheScreen();
  expect(screen.getByText("7.5 mi")).toBeOnTheScreen();
});
