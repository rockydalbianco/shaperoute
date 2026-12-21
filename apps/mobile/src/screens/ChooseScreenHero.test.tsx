import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { color, radius } from "../theme/tokens";
import { contrastOf } from "../ui/tint";
import { ChooseScreen } from "./ChooseScreen";
import { StepTitle } from "./StepTitle";

// «Draw» with the look of the pages (TASK-523 part D): the large card over
// «1 START», the start as a card of the kit, the steps in its colour.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-location", () => ({
  ...jest.requireActual("expo-location"),
  reverseGeocodeAsync: jest.fn(() => Promise.resolve([])),
}));

async function choose(hero?: React.ReactNode) {
  await render(
    <ChooseScreen
      status="From your position"
      denied={false}
      mode="gps"
      onMode={jest.fn()}
      searching={false}
      onPlace={jest.fn()}
      near={null}
      mapError={null}
      footer={<Text>Draw route</Text>}
      onRun={jest.fn()}
      hero={hero}
    >
      <Text>Shapes</Text>
    </ChooseScreen>,
  );
}

/** The words of the page in the order they are laid out. */
const inOrder = () =>
  screen
    .getAllByText(/^(Hero|START|Shapes)$/, { includeHiddenElements: true })
    .map((node) => node.props.children);

test("the large card comes first, over «1 START» and the shapes", async () => {
  await choose(<Text>Hero</Text>);
  expect(inOrder()).toEqual(["Hero", "START", "Shapes"]);
});

test("none given, the page starts with the start, as before", async () => {
  await choose();
  expect(screen.queryByText("Hero")).toBeNull();
  expect(screen.getByText("START")).toBeOnTheScreen();
});

test("the start is a card of the kit, and its step is in the colour of «Draw»", async () => {
  await choose();
  expect(
    StyleSheet.flatten(
      screen.getAllByTestId("step-circle", { includeHiddenElements: true })[0].props
        .style,
    ),
  ).toMatchObject({ backgroundColor: color.section.draw });
  // The card is the start's own view, round «1 START».
  let card = screen.getByText("START").parent;
  while (card && StyleSheet.flatten(card.props.style)?.borderRadius !== radius.card) {
    card = card.parent;
  }
  expect(StyleSheet.flatten(card?.props.style)).toMatchObject({
    borderRadius: radius.card,
    backgroundColor: color.surface,
  });
});

test("a step without a colour stays grey, as the pool's", async () => {
  await render(<StepTitle number={1} label="Pool length" />);
  const circle = StyleSheet.flatten(
    screen.getByTestId("step-circle", { includeHiddenElements: true }).props.style,
  );
  expect(circle).toMatchObject({ backgroundColor: color.surfaceRaised });
});

test("a step in a colour: its number stands out on it", async () => {
  await render(
    <StepTitle number={2} label="WHAT YOU DRAW" colour={color.section.draw} />,
  );
  const number = StyleSheet.flatten(
    screen.getByText("2", { includeHiddenElements: true }).props.style,
  );
  expect(contrastOf(number.color as string, color.section.draw)).toBeGreaterThanOrEqual(
    4.5,
  );
  // Read as before: a header with its number.
  expect(screen.getByRole("header", { name: "2. WHAT YOU DRAW" })).toBeOnTheScreen();
});
