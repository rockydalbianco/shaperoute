import { fireEvent, render, screen } from "@testing-library/react-native";

import { ApresSki } from "./ApresSki";
import { NO_NOTES } from "./dayNotesStore";

// «Après-ski» (TASK-549 part E): yes or no; no drinks (the user, 2026-12-04).

test("yes or no; the same again takes the answer away", async () => {
  const onApres = jest.fn();
  await render(<ApresSki notes={NO_NOTES} onApres={onApres} />);
  await fireEvent.press(screen.getByText("Après-ski: yes"));
  expect(onApres).toHaveBeenLastCalledWith(true);
  await fireEvent.press(screen.getByText("Après-ski: no"));
  expect(onApres).toHaveBeenLastCalledWith(false);
});

test("with yes: the answer chosen, and nothing to count", async () => {
  const onApres = jest.fn();
  await render(<ApresSki notes={{ rating: null, apres: true }} onApres={onApres} />);
  expect(screen.getByTestId("apres-yes").props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(screen.queryByText(/Beer|One more/)).toBeNull();
  await fireEvent.press(screen.getByTestId("apres-yes"));
  expect(onApres).toHaveBeenLastCalledWith(null);
});
