import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { answers } from "../../account/testing";
import { DiaryView } from "../DiaryView";
import { kcalOf } from "../foods";
import { HowWeCalculate } from "../HowWeCalculate";
import { kcalLabel } from "../MealCard";
import { loadDiaryMonth } from "../nutritionStore";
import { NO_MEALS, portionOf, withPortion } from "../plan";
import { forgetNutrition, writeDay } from "../useNutrition";
import type { FoodPhotoItem } from "./foodPhotoApi";
import { foodsForWord, listOf, portionsOfList } from "./FoodPhotoResult";
import { matchFood, rowsOf } from "./matchFoods";
import { keepMealPhoto, mealPhotoUri } from "./mealPhotos";
import { forgetMealPhotos, showMealPhoto } from "./mealPhotoStore";
import type { MemoryDisk } from "./memoryDisk";
import { askPhotoReading, forgetPhotoReading, photoReading } from "./photoReadingStore";
import {
  newPhotoReading,
  type PhotoReading,
  type PhotoReadingState,
  savePhotoReading,
} from "./photoReadings";

// «Add from a photo» in the diary (TASK-489 part M), as it will be once
// switched on: the link in «Add food», the line of the photo being read in
// the meal's card, the list to correct, the photo beside the meal.

jest.mock("./foodPhotoOn", () => ({ FOOD_PHOTO_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());
jest.mock("expo-secure-store", () =>
  jest.requireActual("../../account/testing").memorySecureStore(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const TODAY = "2026-12-03";
const SENT = 1_764_760_000_000;
const PHOTO = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";
const ITEMS: FoodPhotoItem[] = readingExample.items;
/** «cooked pasta» and «tomato sauce» are foods of the table; «cheese»
 * alone is too wide to choose one. */
const [PASTA, SAUCE, CHEESE] = rowsOf(ITEMS);

afterEach(async () => {
  await act(async () => {
    forgetPhotoReading();
    forgetMealPhotos();
    forgetNutrition();
  });
  disk.files.clear();
});

/** A reading kept on the phone before the page is opened. One that waits
 * was sent just now: the page asks by the phone's own clock. */
function kept(
  state: PhotoReadingState,
  items: FoodPhotoItem[] | null = null,
): PhotoReading {
  const sentAt = state === "waiting" ? Date.now() : SENT;
  const reading: PhotoReading = {
    ...newPhotoReading(readingExample.id, TODAY, "lunch", PHOTO, sentAt),
    state,
    items,
  };
  keepMealPhoto(PHOTO, "QUJD");
  savePhotoReading(reading);
  return reading;
}

test("the example's list: two foods of the table, and a word too wide", () => {
  expect(PASTA.food?.name).toBe("Pasta, cooked");
  expect(SAUCE.food).not.toBeNull();
  expect(CHEESE.food).toBeNull();
});

test("«Add from a photo» is under the search of a new food, while nothing is typed", async () => {
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("meal-lunch-add"));
  expect(screen.getByTestId("add-food-photo")).toHaveTextContent(/Add from a photo$/);
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "pasta");
  expect(screen.queryByTestId("add-food-photo")).toBeNull();
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "");
  await fireEvent.press(screen.getByTestId("add-food-photo"));
  // No account on this phone: the step asks for one, and sends nothing.
  expect(screen.getByText("Log in to add food from a photo.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Cancel"));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
});

test("«Log in» leads where the page says the account is", async () => {
  const onLogIn = jest.fn();
  await render(<DiaryView today={TODAY} onLogIn={onLogIn} />);
  await fireEvent.press(screen.getByTestId("meal-lunch-add"));
  await fireEvent.press(screen.getByTestId("add-food-photo"));
  await fireEvent.press(screen.getByTestId("food-photo-log-in"));
  expect(onLogIn).toHaveBeenCalledTimes(1);
});

test("while a photo is read the meal says so, with no button, and no other photo is taken", async () => {
  kept("waiting");
  await render(<DiaryView today={TODAY} />);
  const line = within(screen.getByTestId("meal-lunch-photo"));
  expect(line.getByTestId("photo-reading-text")).toHaveTextContent(
    "Reading your photo…",
  );
  expect(
    line.getByText(
      "This usually takes a minute or two. You can keep using MuW: the list will be here when it's ready.",
    ),
  ).toBeOnTheScreen();
  expect(line.getByLabelText("Photo of this meal")).toBeOnTheScreen();
  expect(line.queryByRole("button")).toBeNull();
  expect(screen.queryByTestId("meal-dinner-photo")).toBeNull();

  await fireEvent.press(screen.getByTestId("meal-dinner-add"));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
  expect(screen.queryByTestId("add-food-photo")).toBeNull();
});

test("when the list comes the line offers to check it; nothing is in the diary yet", async () => {
  kept("waiting");
  await render(<DiaryView today={TODAY} />);
  const fetchFn: jest.Mock = answers({ status: 200, body: readingExample });
  await act(async () => {
    await askPhotoReading({
      baseUrl: "http://api",
      token: "the-token",
      key: null,
      fetchFn,
    });
  });
  expect(screen.getByTestId("photo-reading-text")).toHaveTextContent(
    "Your photo has been read.",
  );
  expect(screen.getByText("Check the list")).toBeOnTheScreen();
  expect(loadDiaryMonth("2026-12")).toEqual({});
});

test("the list is corrected, then written to the meal with its photo beside it", async () => {
  kept("ready", ITEMS);
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("photo-reading-check"));

  const list = within(screen.getByTestId("photo-list"));
  expect(list.getByRole("header", { name: "From your photo" })).toBeOnTheScreen();
  expect(
    list.getByText(
      "An estimate from a photo: foods and grams can be wrong. Check them before you add.",
    ),
  ).toBeOnTheScreen();
  expect(
    list.getByText(
      "Don't rely on it for allergies: a photo can't show every ingredient.",
    ),
  ).toBeOnTheScreen();
  // A line a food, as in a meal of the diary.
  expect(list.getByLabelText("Pasta, cooked, 180 g, 284 kcal")).toBeOnTheScreen();
  expect(list.getByText("«cheese» is not in the list.")).toBeOnTheScreen();
  const sauce = kcalOf(SAUCE.food!, 90);
  expect(list.getByTestId("photo-list-total")).toHaveTextContent(
    kcalLabel(kcalOf(PASTA.food!, 180) + sauce),
  );

  // A line touched: its grams are rewritten; grams that are no portion are not saved.
  await fireEvent.press(screen.getByTestId("photo-list-food-0"));
  expect(screen.getByRole("header", { name: "Pasta, cooked" })).toBeOnTheScreen();
  expect(screen.getByTestId("photo-list-grams")).toHaveDisplayValue("180");
  await fireEvent.changeText(screen.getByTestId("photo-list-grams"), "");
  expect(screen.getByTestId("photo-list-estimate")).toHaveTextContent("—");
  expect(screen.getByTestId("photo-list-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("photo-list-grams"), "100");
  expect(screen.getByTestId("photo-list-estimate")).toHaveTextContent("158 kcal");
  await fireEvent.press(screen.getByTestId("photo-list-save"));
  expect(screen.getByLabelText("Pasta, cooked, 100 g, 158 kcal")).toBeOnTheScreen();

  // «Back» keeps the line as it was.
  await fireEvent.press(screen.getByTestId("photo-list-food-0"));
  await fireEvent.changeText(screen.getByTestId("photo-list-grams"), "999");
  await fireEvent.press(screen.getByTestId("photo-list-edit-back"));
  expect(screen.getByLabelText("Pasta, cooked, 100 g, 158 kcal")).toBeOnTheScreen();

  // «Search» opens the search on the model's word; the food found takes the line.
  await fireEvent.press(screen.getByTestId("photo-list-search-2"));
  expect(screen.getByTestId("photo-list-search-input")).toHaveDisplayValue("cheese");
  const cheese = foodsForWord("cheese", [], "en")[0];
  await fireEvent.press(screen.getByTestId(`photo-list-result-${cheese.key}`));
  expect(screen.getByTestId("photo-list-food-2")).toBeOnTheScreen();

  // «Change food» gives a line another food and keeps its grams.
  await fireEvent.press(screen.getByTestId("photo-list-food-1"));
  await fireEvent.press(screen.getByTestId("photo-list-change"));
  await fireEvent.changeText(screen.getByTestId("photo-list-search-input"), "banana");
  const banana = foodsForWord("banana", [], "en")[0];
  await fireEvent.press(screen.getByTestId(`photo-list-result-${banana.key}`));
  expect(
    screen.getByLabelText(`${banana.name}, 90 g, ${kcalLabel(kcalOf(banana, 90))}`),
  ).toBeOnTheScreen();
  // The cross takes the line away.
  await fireEvent.press(screen.getByTestId("photo-list-remove-1"));
  expect(screen.queryByTestId("photo-list-row-1")).toBeNull();

  // A food is added: its grams are typed before it becomes a line.
  await fireEvent.press(screen.getByTestId("photo-list-add-food"));
  await fireEvent.changeText(screen.getByTestId("photo-list-search-input"), "apple");
  const apple = foodsForWord("apple", [], "en")[0];
  await fireEvent.press(screen.getByTestId(`photo-list-result-${apple.key}`));
  expect(screen.getByTestId("photo-list-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("photo-list-grams"), "150");
  await fireEvent.press(screen.getByTestId("photo-list-save"));
  expect(screen.getByTestId("photo-list-food-3")).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId("photo-list-add"));
  expect(loadDiaryMonth("2026-12")[TODAY].lunch).toEqual([
    { food: expect.objectContaining({ key: PASTA.food!.key }), grams: 100 },
    { food: expect.objectContaining({ key: cheese.key }), grams: 15 },
    { food: expect.objectContaining({ key: apple.key }), grams: 150 },
  ]);
  expect(photoReading()).toBeNull();
  expect(screen.queryByTestId("photo-reading")).toBeNull();
  // The photo stays, small beside the meal.
  expect(
    within(screen.getByTestId("meal-lunch-photo")).getByLabelText("Photo of this meal"),
  ).toBeOnTheScreen();
  expect(mealPhotoUri(PHOTO)).not.toBeNull();
});

test("a line can be removed from where its grams are, and a food not added leaves no line", async () => {
  kept("ready", ITEMS);
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("photo-reading-check"));
  await fireEvent.press(screen.getByTestId("photo-list-food-0"));
  await fireEvent.press(screen.getByTestId("photo-list-edit-remove"));
  expect(screen.queryByTestId("photo-list-row-0")).toBeNull();

  await fireEvent.press(screen.getByTestId("photo-list-add-food"));
  await fireEvent.changeText(screen.getByTestId("photo-list-search-input"), "apple");
  const apple = foodsForWord("apple", [], "en")[0];
  await fireEvent.press(screen.getByTestId(`photo-list-result-${apple.key}`));
  await fireEvent.press(screen.getByTestId("photo-list-edit-back"));
  expect(screen.queryByTestId("photo-list-row-3")).toBeNull();
  expect(screen.getByTestId("photo-list-row-1")).toBeOnTheScreen();
});

test("«Add from a photo» is one touch from the meal, and not there while a photo is read", async () => {
  await render(<DiaryView today={TODAY} />);
  expect(screen.getByLabelText("Add from a photo, Lunch")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("meal-dinner-photo-add"));
  expect(screen.getByTestId("food-photo-step")).toBeOnTheScreen();
  expect(screen.queryByTestId("add-food-search")).toBeNull();
});

test("no way to a second photo while one is read", async () => {
  kept("waiting");
  await render(<DiaryView today={TODAY} />);
  expect(screen.queryByTestId("meal-lunch-photo-add")).toBeNull();
  expect(screen.queryByTestId("meal-dinner-photo-add")).toBeNull();
});

test("«Cancel» writes nothing and the list waits; what was already eaten stays", async () => {
  const before = withPortion(NO_MEALS, "lunch", portionOf(PASTA.food!, 50)!);
  writeDay(TODAY, before);
  kept("ready", ITEMS);
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("photo-reading-check"));
  await fireEvent.press(screen.getByTestId("photo-list-remove-0"));
  await fireEvent.press(screen.getByTestId("photo-list-cancel"));
  expect(loadDiaryMonth("2026-12")[TODAY].lunch).toHaveLength(1);
  expect(photoReading()).toMatchObject({ state: "ready" });

  // Opened again, the list is the model's; added, it comes after the rest.
  await fireEvent.press(screen.getByTestId("photo-reading-check"));
  expect(screen.getByTestId("photo-list-row-0")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("photo-list-add"));
  expect(
    loadDiaryMonth("2026-12")[TODAY].lunch.map((portion) => portion.grams),
  ).toEqual([50, 180, 90]);
});

test("a list of lines without a food writes nothing", () => {
  const reading = kept("ready", [{ name: "cheese", grams: 15 }]);
  expect(portionsOfList(listOf(reading))).toBeNull();
  expect(matchFood("cheese")).toBeNull();
  expect(foodsForWord("cheese", [], "it").length).toBeGreaterThan(0);
  expect(foodsForWord("", [], "it")).toEqual([]);
});

test("no food in the photo: the search is offered, and the reading goes with its photo", async () => {
  kept("ready", []);
  await render(<DiaryView today={TODAY} />);
  expect(screen.getByTestId("photo-reading-text")).toHaveTextContent(
    "No food found in this photo. Search for it instead.",
  );
  expect(screen.queryByTestId("photo-reading-check")).toBeNull();
  expect(screen.queryByTestId("photo-reading-again")).toBeNull();
  await fireEvent.press(screen.getByTestId("photo-reading-search"));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
  expect(photoReading()).toBeNull();
  expect(mealPhotoUri(PHOTO)).toBeNull();
});

test.each<[PhotoReadingState, string]>([
  ["failed", "The photo could not be read. Try again, or search for the food."],
  [
    "lost",
    "This list expired before you opened it. Try again, or search for the food.",
  ],
])(
  "a reading that ended «%s» says so; «Try again» opens the photo step",
  async (state, text) => {
    kept(state);
    await render(<DiaryView today={TODAY} />);
    expect(screen.getByTestId("photo-reading-text")).toHaveTextContent(text);
    expect(screen.getByTestId("photo-reading-search")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("photo-reading-again"));
    expect(screen.getByTestId("food-photo-step")).toBeOnTheScreen();
    expect(photoReading()).toBeNull();
    expect(mealPhotoUri(PHOTO)).toBeNull();
  },
);

test("the photo beside a meal opens large, and «Remove photo» takes it away for good", async () => {
  keepMealPhoto(PHOTO, "QUJD");
  showMealPhoto(PHOTO);
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId(`meal-photo-${PHOTO}`));
  expect(screen.getByRole("header", { name: "Photo of this meal" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Remove photo"));
  expect(screen.queryByTestId("meal-lunch-photo")).toBeNull();
  expect(mealPhotoUri(PHOTO)).toBeNull();
});

test("the photo of a list not yet added can be removed, and the list goes with it", async () => {
  kept("ready", ITEMS);
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId(`meal-photo-${PHOTO}`));
  await fireEvent.press(screen.getByTestId("meal-photo-remove"));
  expect(photoReading()).toBeNull();
  expect(mealPhotoUri(PHOTO)).toBeNull();
  expect(screen.queryByTestId("meal-lunch-photo")).toBeNull();
});

test("a meal of another day does not show today's photo", async () => {
  kept("waiting");
  await render(<DiaryView today={TODAY} />);
  await fireEvent.press(screen.getByTestId("diary-previous"));
  expect(screen.queryByTestId("photo-reading")).toBeNull();
});

test("«How we calculate» says where a photo goes and who counts the calories", async () => {
  await render(<HowWeCalculate visible onClose={jest.fn()} />);
  expect(screen.getByTestId("how-food-photo")).toHaveTextContent(
    /suggested by an AI model on MuW's server.*The calories are worked out by the app/,
  );
  expect(
    screen.getByText(
      /a photo you add food from goes to MuW's server, which deletes it after reading it\./,
    ),
  ).toBeOnTheScreen();
});
