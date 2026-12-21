import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { HealthRunEnd } from "./HealthRunEnd";
import type { HealthState } from "./useHealth";

// Apple Health at the end of an activity with the heart in its square
// (TASK-523 part G1): filled with the sport's colour when given, neutral at
// the gym and at the pool.

const hidden = { includeHiddenElements: true };

function state(line: HealthState["line"]): HealthState {
  return { line, asking: false, turnOn: jest.fn() };
}

test("beside «Save to Apple Health», the heart in a square of the sport's colour", async () => {
  await render(
    <HealthRunEnd store="apple" health={state("ask")} colour={color.section.draw} />,
  );
  expect(
    screen.getByRole("button", { name: "Save to Apple Health" }),
  ).toBeOnTheScreen();
  expect(
    StyleSheet.flatten(screen.getByTestId("health-square", hidden).props.style),
  ).toMatchObject({ backgroundColor: color.section.draw });
  // A picture: the button says what it is.
  expect(screen.queryByTestId("health-square")).toBeNull();
});

test("without a colour the square is neutral", async () => {
  await render(<HealthRunEnd store="healthConnect" health={state("ask")} />);
  expect(screen.getByText("Save to Health Connect")).toBeOnTheScreen();
  expect(
    StyleSheet.flatten(screen.getByTestId("health-square", hidden).props.style),
  ).toMatchObject({ backgroundColor: color.surfaceRaised });
});

test("once on, the line alone, as before", async () => {
  await render(
    <HealthRunEnd store="apple" health={state("on")} colour={color.section.draw} />,
  );
  expect(screen.getByText("Also to Apple Health, with Save.")).toBeOnTheScreen();
  expect(screen.queryByTestId("health-square", hidden)).toBeNull();
});
