import { fireEvent, render, screen } from "@testing-library/react-native";

import { ExerciseFigure } from "./ExerciseFigure";
import { ExercisePicker } from "./ExercisePicker";
import { moveOf } from "./moves";

// The search draws its rows in a list, each drawn again only when it
// changes, with its figure still (TASK-535 part D).

jest.mock("./ExerciseFigure", () => ({ ExerciseFigure: jest.fn(() => null) }));
const figure = jest.mocked(ExerciseFigure);

beforeEach(() => figure.mockClear());

test("the figures of the search are still, and a row that stays is not drawn again", async () => {
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  figure.mockClear();
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "bench");
  expect(screen.getByTestId("exercise-bench_press")).toBeOnTheScreen();
  const shown = figure.mock.calls.map(([props]) => props);
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.every((props) => props.still === true)).toBe(true);

  // The bench's figure, shared by the presses found (each drawn once).
  const bench = moveOf("bench_press");
  const benchDraws = () =>
    figure.mock.calls.filter(([props]) => props.move === bench).length;
  const drawn = benchDraws();
  expect(drawn).toBeGreaterThan(0);
  // More letters: the bench press is still found, and no row of it is
  // drawn again.
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "bench ");
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "bench p");
  expect(screen.getByTestId("exercise-bench_press")).toBeOnTheScreen();
  expect(benchDraws()).toBe(drawn);
});
