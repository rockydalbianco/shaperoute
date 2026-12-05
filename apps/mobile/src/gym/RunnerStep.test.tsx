import type { GymPlan, GymPlanRunner, GymProgram } from "@shaperoute/shared-types";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { RunnerPaces, RunnerQuestions } from "./RunnerStep";

// The runner's pages with miles in «Settings» (TASK-560 B, the user's
// choices of 2026-12-05): the pace over 6.2 mi in min/mi on five seconds a
// mile, the paces of «Your paces» in min/mi, the way they are worked out in
// miles. The runner keeps whole seconds a km.

const LIFT_AND_RUN = (plans.plans as GymPlan[])[3].program as GymProgram;
const RUNNER: GymPlanRunner = { pace_10k_s: 330, long_m: 12_000 };

afterEach(async () => {
  await act(async () => {
    saveUnitsChoice("phone");
    saveLanguageChoice("phone");
  });
});

/** The runner's questions, keeping what they are given. */
function Runner({ onRunner }: { onRunner: (runner: GymPlanRunner) => void }) {
  const [runner, setRunner] = useState<GymPlanRunner>(RUNNER);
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

test("the pace over 6.2 mi, in min/mi by five seconds", async () => {
  await act(async () => saveUnitsChoice("mi"));
  const onRunner = jest.fn();
  await render(<Runner onRunner={onRunner} />);
  expect(screen.getByText("YOUR PACE OVER 6.2 MI")).toBeOnTheScreen();
  expect(screen.getByTestId("runner-pace")).toHaveTextContent("8:50");
  expect(screen.getByText("/mi")).toBeOnTheScreen();
  expect(screen.getByText("6.2 mi in 55 minutes")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("runner-pace-more"));
  expect(screen.getByTestId("runner-pace")).toHaveTextContent("8:55");
  // Kept as whole seconds a km.
  const [kept] = onRunner.mock.calls.at(-1)!;
  expect(kept.pace_10k_s).toBe(332);
  await fireEvent.press(screen.getByTestId("runner-pace-less"));
  await fireEvent.press(screen.getByTestId("runner-pace-less"));
  expect(screen.getByTestId("runner-pace")).toHaveTextContent("8:45");
});

test("the pace over 10 km as before with kilometres", async () => {
  await act(async () => saveUnitsChoice("km"));
  const onRunner = jest.fn();
  await render(<Runner onRunner={onRunner} />);
  expect(screen.getByText("YOUR PACE OVER 10 KM")).toBeOnTheScreen();
  expect(screen.getByTestId("runner-pace")).toHaveTextContent("5:30");
  expect(screen.getByText("/km")).toBeOnTheScreen();
  expect(screen.getByText("10 km in 55 minutes")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("runner-pace-more"));
  expect(onRunner).toHaveBeenLastCalledWith({ pace_10k_s: 335, long_m: 12_000 });
});

test("in Italian the race reads with its comma", async () => {
  await act(async () => {
    saveUnitsChoice("mi");
    saveLanguageChoice("it");
  });
  await render(<Runner onRunner={jest.fn()} />);
  expect(screen.getByText("IL TUO RITMO SUI 6,2 MI")).toBeOnTheScreen();
});

test("«Your paces» in min/mi, worked out in miles", async () => {
  await act(async () => saveUnitsChoice("mi"));
  await render(<RunnerPaces runner={RUNNER} sessions={LIFT_AND_RUN.sessions} />);
  // Easy 6:35 a km, long 6:45, intervals of 400 m 5:05.
  expect(screen.getByTestId("runner-pace-easy")).toHaveTextContent("10:36");
  expect(screen.getByTestId("runner-pace-long")).toHaveTextContent("10:52");
  expect(screen.getByTestId("runner-pace-intervals")).toHaveTextContent("8:11");
  expect(screen.getByText("minutes per mile")).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Easy: your pace over 6.2 mi + 1:45. Long: + 2:01. Intervals of 400 m: − 0:40. The long run starts from yours and grows 0.6 mi a week; the easy run is about half of it.",
    ),
  ).toBeOnTheScreen();
});

test("«Your paces» with kilometres, word for word as before", async () => {
  await act(async () => saveUnitsChoice("km"));
  await render(<RunnerPaces runner={RUNNER} sessions={LIFT_AND_RUN.sessions} />);
  expect(screen.getByTestId("runner-pace-easy")).toHaveTextContent("6:35");
  expect(screen.getByText("minutes per km")).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Easy: your pace over 10 km + 1:05. Long: + 1:15. Intervals of 400 m: − 0:25. The long run starts from yours and grows 1 km a week; the easy run is about half of it.",
    ),
  ).toBeOnTheScreen();
});
