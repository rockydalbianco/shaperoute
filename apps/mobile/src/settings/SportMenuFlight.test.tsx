import { render, screen } from "@testing-library/react-native";

import { translate } from "../i18n/translate";
import type { SportOption } from "./sport";
import { SportMenu } from "./SportMenu";

// The paragliding mode in the sport panel (TASK-526 part C): the screen
// reader hears that the tile changes the app, and in the mode the panel
// says how to go back.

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

test("the screen reader hears the mode, and in it how to go back", async () => {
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
