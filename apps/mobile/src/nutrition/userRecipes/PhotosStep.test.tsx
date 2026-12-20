import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import type { MemoryDisk } from "../photo/memoryDisk";
import type { pickPhotos } from "../../social/composer/pickPhotos";
import { type MyRecipe, newMyRecipe } from "./myRecipes";
import { recipePhotoUri } from "./myRecipesStore";
import { PhotosStep } from "./PhotosStep";
import { withNewPhotos } from "./useMyRecipes";

// The photos of a recipe the user writes (TASK-564 part B): one to four,
// kept on the phone, the first is the cover.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.failing = false;
});

type Pick = typeof pickPhotos;
type Picked = Awaited<ReturnType<Pick>>;

function picking(result: Picked): jest.MockedFunction<Pick> {
  return jest.fn<ReturnType<Pick>, Parameters<Pick>>().mockResolvedValue(result);
}

function photos(...pictures: string[]): Picked {
  return {
    kind: "picked",
    photos: pictures.map((base64) => ({ base64, width: 1080, height: 810 })),
    tooLarge: false,
  };
}

/** The recipe as the step last gave it. */
let now: MyRecipe;

function Harness({ start, pick }: { start: MyRecipe; pick: Pick }) {
  const [recipe, setRecipe] = useState(start);
  return (
    <PhotosStep
      recipe={recipe}
      onChange={(next) => {
        now = next;
        setRecipe(next);
      }}
      pick={pick}
    />
  );
}

async function show(pick: Pick, start: MyRecipe = newMyRecipe("mine-1", "en")) {
  now = start;
  await render(<Harness start={start} pick={pick} />);
}

async function choose(source: "library" | "camera" = "library") {
  await fireEvent.press(screen.getByTestId("wizard-add-photo"));
  await fireEvent.press(screen.getByTestId(`wizard-photo-${source}`));
}

test("the step says how many photos, and that one is needed only to publish", async () => {
  await show(picking({ kind: "cancelled" }));
  expect(
    screen.getByText("From 1 to 4 photos. The first is the cover."),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("You need at least one photo to publish the recipe."),
  ).toBeOnTheScreen();
  expect(screen.getByText("Add photo")).toBeOnTheScreen();
});

test("photos chosen are kept on the phone, and the first is the cover", async () => {
  const pick = picking(photos("QUJD", "REVG"));
  await show(pick);
  await choose();
  expect(pick).toHaveBeenCalledWith("library", 4);
  expect(now.photos).toHaveLength(2);
  expect(recipePhotoUri(now.photos[0])).not.toBeNull();
  expect(recipePhotoUri(now.photos[1])).not.toBeNull();
  expect(screen.getByTestId("wizard-photo-0")).toHaveTextContent("CoverRemove photo");
  expect(screen.getByTestId("wizard-photo-1")).toHaveTextContent(
    "Use as coverRemove photo",
  );
});

test("another photo becomes the cover", async () => {
  const start = withNewPhotos(newMyRecipe("mine-1", "en"), ["QUJD", "REVG"], 10).recipe;
  await show(picking({ kind: "cancelled" }), start);
  const [first, second] = start.photos;
  await fireEvent.press(screen.getByTestId("wizard-photo-1-cover"));
  expect(now.photos).toEqual([second, first]);
});

test("a photo removed leaves the phone", async () => {
  const start = withNewPhotos(newMyRecipe("mine-1", "en"), ["QUJD", "REVG"], 10).recipe;
  await show(picking({ kind: "cancelled" }), start);
  const [first, second] = start.photos;
  await fireEvent.press(screen.getByTestId("wizard-photo-0-remove"));
  expect(now.photos).toEqual([second]);
  expect(recipePhotoUri(first)).toBeNull();
  expect(screen.getByTestId("wizard-photo-0")).toHaveTextContent("CoverRemove photo");
});

test("a photo can be taken, and only as many are asked as there is room for", async () => {
  const start = withNewPhotos(
    newMyRecipe("mine-1", "en"),
    ["QUJD", "REVG", "R0hJ"],
    10,
  ).recipe;
  const pick = picking(photos("SktM"));
  await show(pick, start);
  await choose("camera");
  expect(pick).toHaveBeenCalledWith("camera", 1);
  expect(now.photos).toHaveLength(4);
  // Four: no more are offered.
  expect(screen.queryByTestId("wizard-add-photo")).toBeNull();
});

test("giving up the choice changes nothing", async () => {
  const pick = picking({ kind: "cancelled" });
  await show(pick);
  await fireEvent.press(screen.getByTestId("wizard-add-photo"));
  await fireEvent.press(screen.getByText("Cancel"));
  expect(pick).not.toHaveBeenCalled();
  await choose();
  expect(now.photos).toEqual([]);
  expect(screen.queryByTestId("wizard-photo-problem")).toBeNull();
});

test.each([
  [{ kind: "too_large" } as Picked, "This picture is too large. Choose a smaller one."],
  [{ kind: "pick_failed" } as Picked, "Could not open the picture. Try again."],
  [
    { kind: "denied" } as Picked,
    "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
  ],
])("a photo that cannot be used is said (%#)", async (result, text) => {
  await show(picking(result));
  await choose();
  expect(screen.getByTestId("wizard-photo-problem")).toHaveTextContent(text);
  expect(now.photos).toEqual([]);
});

test("a photo the phone refuses is said and is not among the photos", async () => {
  await show(picking(photos("QUJD")));
  disk.state.failing = true;
  await choose();
  expect(screen.getByTestId("wizard-photo-problem")).toHaveTextContent(
    "This photo could not be kept on the phone. Try again.",
  );
  expect(now.photos).toEqual([]);
});
