/**
 * The card shared of a workout at the gym (TASK-669 part A1, ADR-0487): the
 * Feed's card as a picture, always on the night's palette. The whole file
 * runs with the phone in the light tone: the card must not follow it.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { NIGHT } from "../share/videoStyle";
import { color, font } from "../theme/tokens";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { tintOver } from "../ui/tint";
import { GYM_SHARE_HALO, GYM_SHARE_NUMBER_COLOUR, GymShareCard } from "./GymShareCard";
import { GYM_CARD_WIDTH, gymCardHeight, type GymShareCardModel } from "./gymShareModel";
import { GYM_STORY_PHOTO_HEIGHT, type GymSharePhoto } from "./gymSharePhoto";
import { MuscleMap } from "./MuscleMap";

jest.mock("../theme/tone", () => {
  const actual = jest.requireActual<typeof import("../theme/tone")>("../theme/tone");
  return {
    ...actual,
    loadToneChoice: () => ({ ...actual.DEFAULT_TONE, tone: "light" }),
  };
});

const HIDDEN = { includeHiddenElements: true };

const FULL: GymShareCardModel = {
  exercises: true,
  numbers: [
    { key: "time", label: "Time", value: "58 min" },
    { key: "energy", label: "Energy", value: "412 kcal" },
    { key: "lifted", label: "Lifted", value: "4610 kg" },
    { key: "heart", label: "Avg heart rate", value: "128 bpm" },
  ],
  worked: { primary: ["chest", "triceps"], secondary: ["front_delts", "lats"] },
  rows: [
    {
      exercise: "bench_press",
      name: "Bench press",
      count: "4 sets",
      best: "80 kg × 6",
      marked: true,
    },
    { exercise: "plank", name: "Plank", count: null, best: "1:30", marked: false },
    {
      exercise: undefined,
      name: "My own move",
      count: "2 sets",
      best: "×12",
      marked: true,
    },
  ],
  more: 4,
};

const SHORT: GymShareCardModel = {
  exercises: false,
  numbers: [
    { key: "time", label: "Time", value: "58 min" },
    { key: "heart", label: "Avg heart rate", value: "128 bpm" },
  ],
  worked: null,
  rows: [],
  more: 0,
};

async function show(
  card: GymShareCardModel,
  more: { format?: "post" | "story"; title?: string | null } = {},
) {
  await render(
    <GymShareCard
      format={more.format ?? "post"}
      name="luca"
      day="Tue 22 Dec 2026"
      title={more.title === undefined ? "Push day" : more.title}
      card={card}
    />,
  );
}

type Json = { props?: Record<string, unknown>; children?: unknown[] | null };

/** Every colour written in the styles of a rendered tree. */
function coloursOf(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    node.forEach((one) => coloursOf(one, found));
    return found;
  }
  if (typeof node !== "object" || node === null) {
    return found;
  }
  const { props, children } = node as Json;
  const style = StyleSheet.flatten(props?.style as never) as
    Record<string, unknown> | undefined;
  for (const key of ["backgroundColor", "color", "borderColor", "tintColor"]) {
    const value = style?.[key];
    if (typeof value === "string") {
      found.add(value);
    }
  }
  coloursOf(children ?? [], found);
  return found;
}

/** Every colour of a palette, its groups opened. */
function everyColour(palette: object): string[] {
  return Object.values(palette).flatMap((value) =>
    typeof value === "string" ? [value] : everyColour(value as object),
  );
}

test("the phone is in the light tone here, and the night is not its palette", () => {
  expect(color.background).not.toBe(NIGHT.background);
  expect(color.text).not.toBe(NIGHT.text);
});

test.each([
  ["post", 450],
  ["story", 640],
] as const)(
  "a %s is laid out 360 × %i, on the night's ground",
  async (format, height) => {
    await show(FULL, { format });
    expect(gymCardHeight(format)).toBe(height);
    expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height,
      backgroundColor: NIGHT.background,
    });
  },
);

test.each([
  ["with its exercises", FULL],
  ["without them", SHORT],
])("%s, every colour is the night's: none follows the phone", async (_name, card) => {
  await show(card, { format: "story" });
  const allowed = new Set([...everyColour(NIGHT), GYM_SHARE_HALO]);
  const used = [...coloursOf(screen.toJSON())];
  expect(used.length).toBeGreaterThan(4);
  expect(used.filter((one) => !allowed.has(one))).toEqual([]);
});

test("the halo is the yellow over the ground, as the app's large cards", async () => {
  await show(FULL);
  expect(GYM_SHARE_HALO).toBe(
    tintOver(NIGHT.accent, NIGHT.background, HERO_HALO_SHARE),
  );
  expect(screen.getByTestId("gym-share-halo", HIDDEN)).toHaveStyle({
    backgroundColor: GYM_SHARE_HALO,
  });
});

test("it says who, what and when, then the title", async () => {
  await show(FULL);
  expect(screen.getByTestId("gym-share-name", HIDDEN)).toHaveTextContent("luca");
  expect(screen.getByTestId("gym-share-day", HIDDEN)).toHaveTextContent(
    "Gym · Tue 22 Dec 2026",
  );
  const title = screen.getByTestId("gym-share-title", HIDDEN);
  expect(title).toHaveTextContent("Push day");
  // The fonts are the theme's, weight and all: nothing written over them.
  expect(title).toHaveStyle({ ...font.title, color: NIGHT.text });
});

test("without a title the card says «Gym», and the day alone under the name", async () => {
  await show(FULL, { title: null });
  expect(screen.getByTestId("gym-share-title", HIDDEN)).toHaveTextContent("Gym");
  expect(screen.getByTestId("gym-share-day", HIDDEN)).toHaveTextContent(
    "Tue 22 Dec 2026",
  );
});

test("the numbers are the Feed's, each in its colour", async () => {
  await show(FULL);
  for (const number of FULL.numbers) {
    const cell = screen.getByTestId(`gym-share-${number.key}`, HIDDEN);
    expect(cell).toHaveTextContent(`${number.label}${number.value}`);
  }
  expect(GYM_SHARE_NUMBER_COLOUR).toEqual({
    time: NIGHT.readiness.easy,
    energy: NIGHT.energy,
    lifted: NIGHT.readiness.train,
    heart: NIGHT.readiness.heart,
  });
  expect(screen.getByText("412 kcal", HIDDEN)).toHaveStyle({
    ...font.heading,
    color: NIGHT.energy,
  });
  expect(screen.getByText("128 bpm", HIDDEN)).toHaveStyle({
    color: NIGHT.readiness.heart,
  });
});

test("the body shows both sides: the main muscles filled, those that help outlined", async () => {
  await show(FULL);
  expect(screen.getByTestId("gym-share-body-front", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-body-back", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-main-chest", HIDDEN)).toHaveStyle({
    backgroundColor: NIGHT.muscle,
  });
  expect(screen.getByTestId("gym-share-main-triceps", HIDDEN)).toHaveStyle({
    backgroundColor: NIGHT.muscle,
  });
  const helps = screen.getByTestId("gym-share-also-front_delts", HIDDEN);
  expect(helps).toHaveStyle({ borderColor: NIGHT.muscle });
  expect(StyleSheet.flatten(helps.props.style).backgroundColor).toBeUndefined();
  expect(screen.getByTestId("gym-share-also-lats", HIDDEN)).toBeTruthy();
  expect(screen.queryByTestId("gym-share-dumbbell", HIDDEN)).toBeNull();
});

test("each exercise has its still figure and its best set marked on the yellow", async () => {
  await show(FULL);
  expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(3);
  // The catalog's two have their figure; the runner's own, the dumbbell.
  expect(screen.getAllByTestId("gym-share-figure", HIDDEN)).toHaveLength(2);
  expect(screen.getAllByTestId("gym-share-figure-none", HIDDEN)).toHaveLength(1);
  const best = screen.getAllByTestId("gym-share-best-set", HIDDEN);
  expect(best.map((one) => one.props.children)).toEqual(["80 kg × 6", "×12"]);
  expect(best[0]).toHaveStyle({
    color: NIGHT.onAccent,
    backgroundColor: NIGHT.accent,
    fontWeight: font.detail.fontWeight,
  });
  // One set alone is written, not marked.
  expect(screen.getByTestId("gym-share-set", HIDDEN)).toHaveTextContent("1:30");
  expect(screen.getByTestId("gym-share-set", HIDDEN)).toHaveStyle({
    color: NIGHT.textMuted,
    backgroundColor: NIGHT.surfaceRaised,
  });
  expect(screen.getByText("4 sets", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-more", HIDDEN)).toHaveTextContent("+ 4 more");
});

test("at the bottom getmuw.app with the logo, and no «Made with MuW»", async () => {
  await show(FULL);
  expect(screen.getByTestId("gym-share-site", HIDDEN)).toHaveTextContent("getmuw.app");
  // The logo by the name of the app, and by the site.
  expect(screen.getAllByTestId("heart-badge", HIDDEN)).toHaveLength(2);
  expect(screen.queryByText(/Made with/, HIDDEN)).toBeNull();
  expect(screen.queryByText(/New level/, HIDDEN)).toBeNull();
});

test("with the exercises hidden: the dumbbell, the time and the heart rate alone", async () => {
  await show(SHORT);
  expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-dumbbell", HIDDEN)).toHaveStyle({
    tintColor: NIGHT.accent,
  });
  expect(screen.getByTestId("gym-share-time", HIDDEN)).toHaveTextContent("Time58 min");
  expect(screen.getByTestId("gym-share-heart", HIDDEN)).toHaveTextContent(
    "Avg heart rate128 bpm",
  );
  for (const gone of [
    "gym-share-energy",
    "gym-share-lifted",
    "gym-share-muscles",
    "gym-share-exercise",
    "gym-share-more",
  ]) {
    expect(screen.queryByTestId(gone, HIDDEN)).toBeNull();
  }
  expect(screen.queryByText(/kcal|kg/, HIDDEN)).toBeNull();
});

test("a workout with no known exercise has the dumbbell beside its numbers", async () => {
  await show({ ...FULL, worked: null });
  expect(screen.getByTestId("gym-share-dumbbell", HIDDEN)).toBeTruthy();
  expect(screen.queryByTestId("gym-share-muscles", HIDDEN)).toBeNull();
  expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(3);
});

/** Where the blocks of a drawn body are, the muscles' after the body's. */
function blocksOf(testID: string) {
  return screen.getByTestId(testID, HIDDEN).children.map((block) => {
    const props: Record<string, unknown> = typeof block === "string" ? {} : block.props;
    const style = StyleSheet.flatten(props.style as never) as Record<string, unknown>;
    return ["left", "top", "width", "height", "borderRadius"].map((key) => style[key]);
  });
}

test("its body is the guide's own, block for block", async () => {
  await show({ ...FULL, worked: { primary: [], secondary: [] } }, { format: "story" });
  const mine = {
    front: blocksOf("gym-share-body-front"),
    back: blocksOf("gym-share-body-back"),
  };
  const height = StyleSheet.flatten(
    screen.getByTestId("gym-share-body-front", HIDDEN).props.style as never,
  ) as { height: number };
  await render(
    <MuscleMap
      worked={{ primary: [], secondary: [] }}
      height={height.height}
      language="en"
      detail
    />,
  );
  expect(mine.front.length).toBeGreaterThan(5);
  expect(mine.front).toEqual(blocksOf("muscle-body-front"));
  expect(mine.back).toEqual(blocksOf("muscle-body-back"));
});

test("the words do not grow with the phone's text size: it is a picture", async () => {
  await show(FULL);
  const words = screen.getAllByText(/./, HIDDEN);
  expect(words.length).toBeGreaterThan(10);
  expect(words.filter((one) => one.props.allowFontScaling !== false)).toEqual([]);
});

test("a screen reader skips the picture", async () => {
  await show(FULL);
  expect(screen.queryByText("Push day")).toBeNull();
  expect(screen.getByTestId("gym-share-card", HIDDEN).props).toMatchObject({
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  });
});

// ── The photo at the top of a Story (part A2) ────────────────────────────

const PHOTO: GymSharePhoto = { uri: "data:image/jpeg;base64,AAAA" };
const OTHER: GymSharePhoto = {
  uri: "http://api/photos/2.jpg",
  headers: { Authorization: "Bearer token" },
};

const onPhotoLoad = jest.fn<void, [string]>();
const onPhotoError = jest.fn<void, [string]>();

function withPhoto(
  photo: GymSharePhoto | null,
  format: "post" | "story" = "story",
  card: GymShareCardModel = FULL,
) {
  return (
    <GymShareCard
      format={format}
      name="luca"
      day="Tue 22 Dec 2026"
      title="Push day"
      card={card}
      photo={photo}
      onPhotoLoad={onPhotoLoad}
      onPhotoError={onPhotoError}
    />
  );
}

/** A photo of this size has come. */
async function load(width: number, height: number) {
  await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "load", {
    nativeEvent: { source: { width, height } },
  });
}

describe("a Story with a photo", () => {
  beforeEach(() => {
    onPhotoLoad.mockClear();
    onPhotoError.mockClear();
  });

  test("the photo in a band at the top, and under it the card as a post has it", async () => {
    await render(withPhoto(PHOTO));
    const story = screen.getByTestId("gym-share-story", HIDDEN);
    expect(story).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: gymCardHeight("story"),
      backgroundColor: NIGHT.background,
      overflow: "hidden",
    });
    const band = screen.getByTestId("gym-share-photo-band", HIDDEN);
    expect(band).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: GYM_STORY_PHOTO_HEIGHT,
      overflow: "hidden",
      backgroundColor: NIGHT.surface,
    });
    const card = screen.getByTestId("gym-share-card", HIDDEN);
    expect(card).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: gymCardHeight("post"),
    });
    // The photo first, the card under it: together the whole Story.
    expect(story.children.map((one) => (one as typeof story).props.testID)).toEqual([
      "gym-share-photo-band",
      "gym-share-card",
    ]);
    expect(GYM_STORY_PHOTO_HEIGHT + gymCardHeight("post")).toBe(gymCardHeight("story"));
    expect(screen.getByTestId("gym-share-photo", HIDDEN).props.source).toEqual(PHOTO);
    // The card under it is whole: who, the title, the numbers, the site.
    expect(screen.getByTestId("gym-share-name", HIDDEN)).toHaveTextContent("luca");
    expect(screen.getByTestId("gym-share-title", HIDDEN)).toHaveTextContent("Push day");
    expect(screen.getByTestId("gym-share-muscles", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-site", HIDDEN)).toHaveTextContent(
      "getmuw.app",
    );
  });

  test("a photo of the API is read with its headers", async () => {
    await render(withPhoto(OTHER));
    expect(screen.getByTestId("gym-share-photo", HIDDEN).props.source).toEqual(OTHER);
  });

  test("until the photo says its size it fills the band, never stretched", async () => {
    await render(withPhoto(PHOTO));
    const photo = screen.getByTestId("gym-share-photo", HIDDEN);
    expect(photo).toHaveStyle({
      position: "absolute",
      left: 0,
      top: 0,
      width: GYM_CARD_WIDTH,
      height: GYM_STORY_PHOTO_HEIGHT,
    });
    // Cut to its room, in its own shape: «cover», not «stretch».
    expect(photo.props.resizeMode).toBe("cover");
    expect(onPhotoLoad).not.toHaveBeenCalled();
  });

  test.each([
    ["upright", 810, 1080, { left: 0, top: -72.5, width: 360, height: 480 }],
    ["on its side", 1080, 810, { left: 0, top: -20, width: 360, height: 270 }],
    ["very wide", 1080, 360, { left: -105, top: 0, width: 570, height: 190 }],
  ])(
    "a photo %s is drawn in its own shape, the band cut out of it",
    async (_name, width, height, place) => {
      await render(withPhoto(PHOTO));
      await load(width, height);
      const photo = screen.getByTestId("gym-share-photo", HIDDEN);
      expect(photo).toHaveStyle(place);
      // The face is not pulled wide nor tall: the photo's own shape.
      expect(place.width / place.height).toBeCloseTo(width / height);
      expect(photo.props.resizeMode).toBe("cover");
      // The picture can be taken now, of this photo.
      expect(onPhotoLoad).toHaveBeenCalledTimes(1);
      expect(onPhotoLoad).toHaveBeenCalledWith(PHOTO.uri);
    },
  );

  test("a photo that does not say its size stays in the band", async () => {
    await render(withPhoto(PHOTO));
    await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "load", {
      nativeEvent: {},
    });
    expect(screen.getByTestId("gym-share-photo", HIDDEN)).toHaveStyle({
      left: 0,
      top: 0,
      width: GYM_CARD_WIDTH,
      height: GYM_STORY_PHOTO_HEIGHT,
    });
    expect(onPhotoLoad).toHaveBeenCalledWith(PHOTO.uri);
  });

  test("another photo starts in the band again, and says when it is drawn", async () => {
    const { rerender } = await render(withPhoto(PHOTO));
    await load(810, 1080);
    await rerender(withPhoto(OTHER));
    const photo = screen.getByTestId("gym-share-photo", HIDDEN);
    expect(photo.props.source).toEqual(OTHER);
    // Not the first photo's size: its own is not known yet.
    expect(photo).toHaveStyle({ top: 0, height: GYM_STORY_PHOTO_HEIGHT });
    await load(1080, 810);
    expect(photo).toHaveStyle({ top: -20, height: 270 });
    expect(onPhotoLoad.mock.calls).toEqual([[PHOTO.uri], [OTHER.uri]]);
  });

  test("a photo that does not open says which", async () => {
    await render(withPhoto(OTHER));
    await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "error");
    expect(onPhotoError).toHaveBeenCalledWith(OTHER.uri);
    expect(onPhotoLoad).not.toHaveBeenCalled();
  });

  test("with the exercises hidden, the photo over the short card", async () => {
    await render(withPhoto(PHOTO, "story", SHORT));
    expect(screen.getByTestId("gym-share-photo", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId("gym-share-exercise", HIDDEN)).toBeNull();
  });

  test("every colour is still the night's", async () => {
    await render(withPhoto(PHOTO));
    const allowed = new Set([...everyColour(NIGHT), GYM_SHARE_HALO]);
    const used = [...coloursOf(screen.toJSON())];
    expect(used.length).toBeGreaterThan(4);
    expect(used.filter((one) => !allowed.has(one))).toEqual([]);
  });

  test("a screen reader skips it, photo and all", async () => {
    await render(withPhoto(PHOTO));
    expect(screen.queryByText("Push day")).toBeNull();
    expect(screen.getByTestId("gym-share-story", HIDDEN).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
  });
});

test("a Story without a photo is the card alone, as before", async () => {
  await render(withPhoto(null));
  expect(screen.queryByTestId("gym-share-story", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-photo", HIDDEN)).toBeNull();
  expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("story"),
  });
});

test("a post has no photo, whatever it is given", async () => {
  await render(withPhoto(PHOTO, "post"));
  expect(screen.queryByTestId("gym-share-story", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-photo", HIDDEN)).toBeNull();
  expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("post"),
  });
});
