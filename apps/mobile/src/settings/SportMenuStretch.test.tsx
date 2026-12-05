import { render, screen } from "@testing-library/react-native";

import { translate } from "../i18n/translate";
import type { SportOption } from "./sport";
import { SportMenu } from "./SportMenu";

// The Stretching mode in the sport panel (TASK-526 part B): off, the tile
// is like the others; on, the screen reader hears that it changes the app,
// and in the mode the panel says how to go back.

const SOME: SportOption[] = [
  { id: "run", emoji: "🏃‍♂️", name: "Run", ready: true },
  { id: "stretch", emoji: "🧘", name: "Stretching", ready: true, recordOnly: true },
];

// The switch as each test sets it: read when the panel asks.
let mockStretchOn = false;
jest.mock("../sportmode/stretchModeOn", () => ({
  get STRETCH_MODE_ON() {
    return mockStretchOn;
  },
}));

async function shown() {
  await render(
    <SportMenu
      open
      sports={SOME}
      chosen="stretch"
      onChoose={jest.fn()}
      onClose={jest.fn()}
    />,
  );
}

test("off, stretching changes nothing", async () => {
  mockStretchOn = false;
  await shown();
  expect(screen.queryByTestId("sport-stretch-mode")).toBeNull();
  expect(
    screen.getByRole("radio", { name: "Stretching" }).props.accessibilityHint,
  ).toBeUndefined();
});

test("on, the screen reader hears the mode, and in it how to go back", async () => {
  mockStretchOn = true;
  await shown();
  expect(screen.getByTestId("sport-stretch-mode")).toHaveTextContent(
    /Stretching mode.*Choose another sport to go back to MuW as always\./,
  );
  expect(screen.getByRole("radio", { name: "Stretching" })).toHaveProp(
    "accessibilityHint",
    "Turns MuW into your stretching app",
  );
  expect(
    screen.getByRole("radio", { name: "Run" }).props.accessibilityHint,
  ).toBeUndefined();
});

test("the two lines, in each language", () => {
  const words = ["Stretching mode", "Turns MuW into your stretching app"];
  expect(
    (["it", "de", "fr", "es"] as const).map((language) =>
      words.map((word) => translate(language, word)),
    ),
  ).toEqual([
    ["Modalità stretching", "Trasforma MuW nella tua app per lo stretching"],
    ["Dehn-Modus", "Macht MuW zu deiner Dehn-App"],
    ["Mode étirements", "Fait de MuW ton appli d'étirements"],
    ["Modo estiramientos", "Convierte MuW en tu app de estiramientos"],
  ]);
});
