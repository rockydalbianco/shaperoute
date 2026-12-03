import { fireEvent, render, screen } from "@testing-library/react-native";

import { ApresSki } from "./ApresSki";
import { DRINKS, MAX_DRINK, NO_NOTES } from "./dayNotesStore";

// «Après-ski» (TASK-549 part E): yes or no, then a counter for each drink.

test("yes or no; the same again takes the answer away; no drinks before yes", async () => {
  const onApres = jest.fn();
  await render(<ApresSki notes={NO_NOTES} onApres={onApres} onDrink={jest.fn()} />);
  expect(screen.queryByTestId("drink-beer")).toBeNull();
  await fireEvent.press(screen.getByText("Après-ski: yes"));
  expect(onApres).toHaveBeenLastCalledWith(true);
  await fireEvent.press(screen.getByText("Après-ski: no"));
  expect(onApres).toHaveBeenLastCalledWith(false);
});

test("with yes: every drink with its count, one more and one less", async () => {
  const onApres = jest.fn();
  const onDrink = jest.fn();
  await render(
    <ApresSki
      notes={{ rating: null, apres: true, drinks: { beer: 2, shot: MAX_DRINK } }}
      onApres={onApres}
      onDrink={onDrink}
    />,
  );
  for (const drink of DRINKS) {
    expect(screen.getByTestId(`drink-${drink}`)).toBeOnTheScreen();
  }
  expect(screen.getByText("Hot chocolate")).toBeOnTheScreen();
  expect(screen.getByTestId("drink-beer-count")).toHaveTextContent("2");
  await fireEvent.press(screen.getByLabelText("One more: Beer"));
  expect(onDrink).toHaveBeenLastCalledWith("beer", 1);
  await fireEvent.press(screen.getByLabelText("One less: Beer"));
  expect(onDrink).toHaveBeenLastCalledWith("beer", -1);
  // Nothing under 0, nothing over the most.
  expect(screen.getByTestId("drink-wine-less").props.accessibilityState).toMatchObject({
    disabled: true,
  });
  expect(screen.getByTestId("drink-shot-more").props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await fireEvent.press(screen.getByTestId("apres-yes"));
  expect(onApres).toHaveBeenLastCalledWith(null);
});
