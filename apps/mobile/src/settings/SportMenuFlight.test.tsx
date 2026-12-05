import { render, screen } from "@testing-library/react-native";

import { translate } from "../i18n/translate";
import type { SportOption } from "./sport";
import { SportMenu } from "./SportMenu";

// The paragliding mode in the sport panel (TASK-526 part C): off, the tile
// is like the others; on, the screen reader hears that it changes the app,
// and in the mode the panel says how to go back.

const SOME: SportOption[] = [
  { id: "run", emoji: "🏃‍♂️", name: "Run", ready: true },
  {
    id: "paragliding",
    emoji: "🪂",
    name: "Paragliding",
    ready: true,
    recordOnly: true,
  },
];

// The switch as each test sets it: read when the panel asks.
let mockFlightOn = false;
jest.mock("../sportmode/flightModeOn", () => ({
  get FLIGHT_MODE_ON() {
    return mockFlightOn;
  },
}));

async function shown() {
  await render(
    <SportMenu
      open
      sports={SOME}
      chosen="paragliding"
      onChoose={jest.fn()}
      onClose={jest.fn()}
    />,
  );
}

test("off, paragliding changes nothing", async () => {
  mockFlightOn = false;
  await shown();
  expect(screen.queryByTestId("sport-flight-mode")).toBeNull();
  expect(
    screen.getByRole("radio", { name: "Paragliding" }).props.accessibilityHint,
  ).toBeUndefined();
});

test("on, the screen reader hears the mode, and in it how to go back", async () => {
  mockFlightOn = true;
  await shown();
  expect(screen.getByTestId("sport-flight-mode")).toHaveTextContent(
    /Paragliding mode.*Choose another sport to go back to MuW as always\./,
  );
  expect(screen.getByRole("radio", { name: "Paragliding" })).toHaveProp(
    "accessibilityHint",
    "Turns MuW into your paragliding app",
  );
  expect(
    screen.getByRole("radio", { name: "Run" }).props.accessibilityHint,
  ).toBeUndefined();
});

test("the two lines, in each language", () => {
  const words = ["Paragliding mode", "Turns MuW into your paragliding app"];
  expect(
    (["it", "de", "fr", "es"] as const).map((language) =>
      words.map((word) => translate(language, word)),
    ),
  ).toEqual([
    ["Modalità parapendio", "Trasforma MuW nella tua app per il parapendio"],
    ["Gleitschirm-Modus", "Macht MuW zu deiner Gleitschirm-App"],
    ["Mode parapente", "Fait de MuW ton appli de parapente"],
    ["Modo parapente", "Convierte MuW en tu app de parapente"],
  ]);
});
