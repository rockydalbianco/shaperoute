import { render, screen } from "@testing-library/react-native";

import type { SportOption } from "./sport";
import { SportMenu } from "./SportMenu";

// The «Outings» mode in the sport panel (TASK-526 part A): the screen
// reader hears that the three sports change the app, and in the mode the
// panel says how to go back.

const SOME: SportOption[] = [
  { id: "run", emoji: "🏃‍♂️", name: "Run", ready: true },
  { id: "skimo", emoji: "🎿", name: "Ski touring", ready: true, recordOnly: true },
  {
    id: "alpinism",
    emoji: "🧗",
    name: "Mountaineering",
    ready: true,
    recordOnly: true,
  },
];

test("the screen reader hears the mode, and in it how to go back", async () => {
  await render(
    <SportMenu
      open
      sports={SOME}
      chosen="skimo"
      onChoose={jest.fn()}
      onClose={jest.fn()}
    />,
  );
  expect(screen.getByTestId("sport-outings-mode")).toHaveTextContent(
    /Outings mode.*Choose another sport to go back to MuW as always\./,
  );
  expect(screen.getByRole("radio", { name: "Mountaineering" })).toHaveProp(
    "accessibilityHint",
    "Turns MuW into your outings app",
  );
  expect(
    screen.getByRole("radio", { name: "Run" }).props.accessibilityHint,
  ).toBeUndefined();
});
