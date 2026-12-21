import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { FOOD_TABLE } from "./foodTable";
import type { Food } from "./foods";
import { NO_MEALS, NO_PLAN, type WeekPlan } from "./plan";
import { ShoppingSheet } from "./ShoppingSheet";
import { loadTicks } from "./shoppingTicks";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

afterEach(() => {
  disk.files.clear();
});

function table(key: string): Food {
  const food = FOOD_TABLE.find((one) => one.key === key);
  if (food === undefined) {
    throw new Error(key);
  }
  return food;
}

const CHICKEN = table("usda-171077");
const OATS = table("usda-173904");

const PLAN: WeekPlan = {
  ...NO_PLAN,
  mon: { ...NO_MEALS, breakfast: [{ food: OATS, grams: 50 }] },
  thu: { ...NO_MEALS, lunch: [{ food: CHICKEN, grams: 600 }] },
  sat: { ...NO_MEALS, dinner: [{ food: CHICKEN, grams: 600 }] },
};

/** A Wednesday. */
const TODAY = "2026-12-23";

function names(): string[] {
  return screen
    .getAllByRole("checkbox")
    .map((box) => box.props.accessibilityLabel as string);
}

test("the whole week first: a line a food, added up, alphabetical", async () => {
  await render(
    <ShoppingSheet
      visible
      plan={PLAN}
      today={TODAY}
      language="en"
      units="km"
      onClose={jest.fn()}
    />,
  );
  expect(screen.getByRole("header", { name: "Shopping list" })).toBeOnTheScreen();
  expect(screen.getByRole("radio", { name: "Whole week" })).toBeChecked();
  expect(names()).toEqual(["Chicken breast, raw, 1.2 kg", "Rolled oats, 50 g"]);
  expect(
    screen.getByText("Added up from your plan as you wrote it. Ticks clear on Monday."),
  ).toBeOnTheScreen();
});

test("«From today» adds up today to Sunday only", async () => {
  await render(
    <ShoppingSheet
      visible
      plan={PLAN}
      today={TODAY}
      language="en"
      units="mi"
      onClose={jest.fn()}
    />,
  );
  await fireEvent.press(screen.getByRole("radio", { name: "From today" }));
  expect(names()).toEqual(["Chicken breast, raw, 2.6 lb"]);
});

test("a tick goes to the bottom, stays on the phone, and is left out of «Share»", async () => {
  const share = jest.fn(() => Promise.resolve());
  await render(
    <ShoppingSheet
      visible
      plan={PLAN}
      today={TODAY}
      language="en"
      units="km"
      onClose={jest.fn()}
      share={share}
    />,
  );
  await fireEvent.press(screen.getByTestId("shopping-item-usda-171077"));
  expect(screen.getByTestId("shopping-item-usda-171077")).toBeChecked();
  expect(names()).toEqual(["Rolled oats, 50 g", "Chicken breast, raw, 1.2 kg"]);
  expect([...loadTicks(TODAY)]).toEqual(["usda-171077"]);

  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  expect(share).toHaveBeenCalledWith({
    message: "Shopping list\n– Rolled oats · 50 g",
  });
});

test("ticks of last week are gone; everything ticked turns «Share» off", async () => {
  const share = jest.fn(() => Promise.resolve());
  await render(
    <ShoppingSheet
      visible
      plan={PLAN}
      today={TODAY}
      language="en"
      units="km"
      onClose={jest.fn()}
      share={share}
    />,
  );
  for (const box of screen.getAllByRole("checkbox")) {
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
  }
  const button = screen.getByTestId("shopping-share");
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(share).not.toHaveBeenCalled();
  // Next Monday the list starts again.
  expect(loadTicks("2026-12-28").size).toBe(0);
});

test("an empty plan has nothing to buy", async () => {
  const onClose = jest.fn();
  await render(
    <ShoppingSheet
      visible
      plan={NO_PLAN}
      today={TODAY}
      language="en"
      units="km"
      onClose={onClose}
    />,
  );
  expect(screen.getByTestId("shopping-empty")).toHaveTextContent(
    "Nothing to buy: your plan is empty.",
  );
  await fireEvent.press(screen.getByRole("radio", { name: "From today" }));
  expect(screen.getByTestId("shopping-empty")).toHaveTextContent(
    "Nothing to buy from today to Sunday.",
  );
  expect(screen.getByTestId("shopping-share")).toBeDisabled();
  await fireEvent.press(
    within(screen.getByTestId("shopping-sheet")).getByRole("button", { name: "Done" }),
  );
  expect(onClose).toHaveBeenCalledTimes(1);
});
