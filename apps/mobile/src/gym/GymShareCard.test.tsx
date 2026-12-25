/// <reference types="node" />

/**
 * The card shared of a workout at the gym (TASK-669 part A1, ADR-0487): the
 * Feed's card as a picture, always on the night's palette. The whole file
 * runs with the phone in the light tone: the card must not follow it. One
 * test draws it on a dark phone too, and holds the two equal (part A2b).
 */
import { readFileSync } from "fs";
import { join } from "path";
import { inflateSync } from "zlib";

import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { HeartBadge } from "../intro/HeartBadge";
import { NIGHT } from "../share/videoStyle";
import { color, font, space } from "../theme/tokens";
import type { ToneChoice } from "../theme/tone";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { tintOver } from "../ui/tint";
import { GYM_EXERCISES } from "./catalog";
import {
  GYM_SHARE_FADE,
  GYM_SHARE_HALO,
  GYM_SHARE_NUMBER_COLOUR,
  gymPhotoFaceHeight,
  GymShareCard,
} from "./GymShareCard";
import {
  GYM_CARD_WIDTH,
  GYM_SHARE_PHOTO_ROWS,
  gymCardHeight,
  type GymShareCardModel,
  type GymShareRow,
} from "./gymShareModel";
import {
  GYM_PHOTO_FADE_FROM,
  GYM_PHOTO_TOP_FADE,
  GYM_STORY_HEAD_TOP,
  GYM_STORY_PHOTO_HEIGHT,
  GYM_STORY_TITLE_TOP,
  type GymSharePhoto,
} from "./gymSharePhoto";
import { MuscleMap } from "./MuscleMap";

// The phone's tone: light, but for the test that draws the card in both
// (nothing is set yet when the files above load: light then too).
let mockTone: Partial<ToneChoice> | undefined;
jest.mock("../theme/tone", () => {
  const actual = jest.requireActual<typeof import("../theme/tone")>("../theme/tone");
  return {
    ...actual,
    loadToneChoice: () => ({
      ...actual.DEFAULT_TONE,
      ...(mockTone ?? { tone: "light" }),
    }),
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

/** Where every piece of a drawn badge is, its square first: no colours. */
function piecesOf(node: ReturnType<typeof screen.getByTestId>): unknown[][] {
  const style = StyleSheet.flatten(node.props.style as never) as
    Record<string, unknown> | undefined;
  const place = [
    "left",
    "top",
    "width",
    "height",
    "borderRadius",
    "borderWidth",
    "transform",
  ].map((key) => style?.[key]);
  return [
    place,
    ...node.children.flatMap((one) => (typeof one === "string" ? [] : piecesOf(one))),
  ];
}

test("the logo's heart is the app's badge piece for piece, in the night's colours", async () => {
  await show(FULL);
  const [byName, bySite] = screen.getAllByTestId("heart-badge", HIDDEN);
  if (byName === undefined || bySite === undefined) {
    throw new Error("The card has its logo twice.");
  }
  const mine = { large: piecesOf(byName), small: piecesOf(bySite) };
  // The yellow square, the heart's line dark on it, the start dot light:
  // the night's, whatever the phone's own text is (dark, in this file).
  expect(byName).toHaveStyle({ backgroundColor: NIGHT.accent });
  const drawing = byName.children[0] as typeof byName;
  const parts = drawing.children as (typeof byName)[];
  expect(parts[0]).toHaveStyle({ backgroundColor: NIGHT.onAccent });
  expect(parts[parts.length - 1]).toHaveStyle({
    backgroundColor: NIGHT.text,
    borderColor: NIGHT.onAccent,
  });
  expect(color.text).not.toBe(NIGHT.text);
  for (const [size, pieces] of [
    [space.xl, mine.large],
    [space.lg, mine.small],
  ] as const) {
    await render(<HeartBadge size={size} />);
    expect(pieces.length).toBeGreaterThan(50);
    expect(pieces).toEqual(piecesOf(screen.getByTestId("heart-badge", HIDDEN)));
  }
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

// ── The photo at the top of a Story (part A2), as the mock-up (part A2b) ──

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

/** The test names of what is drawn straight inside `testID`, in order. */
function insideOf(testID: string): unknown[] {
  const node = screen.getByTestId(testID, HIDDEN);
  return node.children.map((one) => (one as typeof node).props.testID);
}

/** A card with `rows` exercises, and `more` left out. */
function cardOf(rows: GymShareRow[], more = 0): GymShareCardModel {
  return { ...FULL, rows, more };
}

/** The four exercises a Story has room for under its photo. */
const FOUR: GymShareRow[] = [
  ...FULL.rows,
  {
    exercise: "back_squat",
    name: "Back squat",
    count: "3 sets",
    best: "100 kg × 5",
    marked: true,
  },
];

describe("a Story with a photo", () => {
  beforeEach(() => {
    onPhotoLoad.mockClear();
    onPhotoError.mockClear();
  });

  test("the photo in the top 290 points, and the card laid over it", async () => {
    await render(withPhoto(PHOTO, "story", cardOf(FOUR, 3)));
    const story = screen.getByTestId("gym-share-story", HIDDEN);
    expect(story).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: gymCardHeight("story"),
      backgroundColor: NIGHT.background,
      overflow: "hidden",
    });
    const room = screen.getByTestId("gym-share-photo-room", HIDDEN);
    expect(room).toHaveStyle({
      position: "absolute",
      left: 0,
      top: 0,
      width: GYM_CARD_WIDTH,
      height: GYM_STORY_PHOTO_HEIGHT,
      overflow: "hidden",
      backgroundColor: NIGHT.surface,
    });
    expect(GYM_STORY_PHOTO_HEIGHT).toBe(290);
    // The photo first, the card over it: the whole Story, no band and a
    // post under it as part A2 had.
    expect(insideOf("gym-share-story")).toEqual([
      "gym-share-photo-room",
      "gym-share-card",
    ]);
    const card = screen.getByTestId("gym-share-card", HIDDEN);
    expect(card).toHaveStyle({
      position: "absolute",
      left: 0,
      top: 0,
      width: GYM_CARD_WIDTH,
      height: gymCardHeight("story"),
    });
    // No ground of its own: the photo shows through it.
    expect(StyleSheet.flatten(card.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("gym-share-photo", HIDDEN).props.source).toEqual(PHOTO);
  });

  test("who, when and «MuW» are on the photo, 22 points from the top", async () => {
    await render(withPhoto(PHOTO));
    const head = screen.getByTestId("gym-share-head", HIDDEN);
    expect(head).toHaveStyle({
      position: "absolute",
      top: GYM_STORY_HEAD_TOP,
      left: space.lg,
      right: space.lg,
    });
    expect(GYM_STORY_HEAD_TOP).toBe(22);
    expect(GYM_STORY_HEAD_TOP).toBeLessThan(GYM_STORY_PHOTO_HEIGHT);
    expect(within(head).getByTestId("gym-share-name", HIDDEN)).toHaveTextContent(
      "luca",
    );
    expect(within(head).getByTestId("gym-share-day", HIDDEN)).toHaveTextContent(
      "Gym · Tue 22 Dec 2026",
    );
    expect(within(head).getByText("MuW", HIDDEN)).toHaveStyle({ color: NIGHT.text });
    expect(within(head).getByTestId("heart-badge", HIDDEN)).toBeTruthy();
    expect(within(head).getByTestId("gym-share-name", HIDDEN)).toHaveStyle({
      color: NIGHT.text,
    });
  });

  test("no yellow halo over the photo", async () => {
    await render(withPhoto(PHOTO));
    expect(screen.queryByTestId("gym-share-halo", HIDDEN)).toBeNull();
    expect([...coloursOf(screen.toJSON())]).not.toContain(GYM_SHARE_HALO);
  });

  test("the photo fades into the card: our picture, in the ground's colour", async () => {
    await render(withPhoto(PHOTO));
    const fade = screen.getByTestId("gym-share-fade", HIDDEN);
    const from = GYM_STORY_PHOTO_HEIGHT * GYM_PHOTO_FADE_FROM;
    expect(fade.props.source).toBe(GYM_SHARE_FADE);
    // Clear down to 45 % of the photo, the ground alone at its last line.
    expect(fade).toHaveStyle({
      position: "absolute",
      left: 0,
      right: 0,
      top: from,
      height: GYM_STORY_PHOTO_HEIGHT - from,
      tintColor: NIGHT.background,
    });
    expect(from + (GYM_STORY_PHOTO_HEIGHT - from)).toBe(GYM_STORY_PHOTO_HEIGHT);
    // Pulled over its place, every line of it: a gradient, not a tile.
    expect(fade.props.resizeMode).toBe("stretch");
    expect(StyleSheet.flatten(fade.props.style).transform).toBeUndefined();
    expect(StyleSheet.flatten(fade.props.style).opacity).toBeUndefined();
  });

  test("a light fade at the top too, the same picture upside down", async () => {
    await render(withPhoto(PHOTO));
    const top = screen.getByTestId("gym-share-fade-top", HIDDEN);
    expect(top.props.source).toBe(GYM_SHARE_FADE);
    expect(top).toHaveStyle({
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: GYM_PHOTO_TOP_FADE.height,
      opacity: GYM_PHOTO_TOP_FADE.share,
      tintColor: NIGHT.background,
      transform: [{ scaleY: -1 }],
    });
    expect(top.props.resizeMode).toBe("stretch");
    // Light: never the ground alone, and gone before the other begins.
    expect(GYM_PHOTO_TOP_FADE.share).toBeLessThan(1);
    expect(GYM_PHOTO_TOP_FADE.height).toBeLessThan(
      GYM_STORY_PHOTO_HEIGHT * GYM_PHOTO_FADE_FROM,
    );
    // Both in the photo's room, over the photo: cut with it, and in the
    // picture that is taken.
    expect(insideOf("gym-share-photo-room")).toEqual([
      "gym-share-photo",
      "gym-share-fade",
      "gym-share-fade-top",
    ]);
  });

  test("nothing fades in: the picture is taken as it is drawn", async () => {
    await render(withPhoto(PHOTO));
    for (const testID of ["gym-share-photo", "gym-share-fade", "gym-share-fade-top"]) {
      expect(screen.getByTestId(testID, HIDDEN).props.fadeDuration).toBe(0);
    }
  });

  test("the fade's picture is ours: one pixel wide, white, clear at the top and whole at the foot", () => {
    const file = readFileSync(
      join(__dirname, "..", "..", "assets", "ui", "fade-up.png"),
    );
    // A PNG: its signature, then its chunks, each a length, a name, its
    // bytes and a sum.
    expect(file.subarray(1, 4).toString("latin1")).toBe("PNG");
    const chunks = new Map<string, Buffer>();
    for (let at = 8; at < file.length;) {
      const length = file.readUInt32BE(at);
      chunks.set(
        file.subarray(at + 4, at + 8).toString("latin1"),
        file.subarray(at + 8, at + 8 + length),
      );
      at += 12 + length;
    }
    const header = chunks.get("IHDR");
    expect(header?.readUInt32BE(0)).toBe(1);
    expect(header?.readUInt32BE(4)).toBe(256);
    // Eight bits a channel, red, green, blue and how much of them.
    expect([header?.[8], header?.[9]]).toEqual([8, 6]);
    const lines = inflateSync(chunks.get("IDAT") ?? Buffer.alloc(0));
    // Each line: how it is written (as it is), then its one pixel.
    expect(lines.length).toBe(256 * 5);
    for (let line = 0; line < 256; line += 1) {
      expect([...lines.subarray(line * 5, line * 5 + 5)]).toEqual([
        0,
        255,
        255,
        255,
        // Evenly more of it down the picture, as the mock-up's gradient.
        line,
      ]);
    }
  });

  test("from the title down the card is at a place of its own, the photo half gone there", async () => {
    await render(withPhoto(PHOTO, "story", cardOf(FOUR, 3)));
    const under = screen.getByTestId("gym-share-under", HIDDEN);
    expect(under).toHaveStyle({
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      top: GYM_STORY_TITLE_TOP,
      paddingHorizontal: space.lg,
      paddingBottom: space.lg,
      gap: space.md,
    });
    expect(insideOf("gym-share-card")).toEqual(["gym-share-head", "gym-share-under"]);
    // The title, the body beside the numbers two by two, the exercises,
    // the site: the block of part A1, a post's sizes.
    expect(within(under).getByTestId("gym-share-title", HIDDEN)).toHaveTextContent(
      "Push day",
    );
    expect(within(under).getByTestId("gym-share-muscles", HIDDEN)).toBeTruthy();
    expect(within(under).getByTestId("gym-share-body-front", HIDDEN)).toHaveStyle({
      height: 96,
    });
    for (const number of FULL.numbers) {
      expect(within(under).getByTestId(`gym-share-${number.key}`, HIDDEN)).toHaveStyle({
        width: "50%",
      });
    }
    expect(within(under).getByTestId("gym-share-site", HIDDEN)).toHaveTextContent(
      "getmuw.app",
    );
  });

  test("four exercises and «+ N more» fit under the title: nothing is cut", async () => {
    expect(GYM_SHARE_PHOTO_ROWS).toBe(4);
    await render(withPhoto(PHOTO, "story", cardOf(FOUR, 3)));
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(4);
    expect(screen.getByTestId("gym-share-more", HIDDEN)).toHaveTextContent("+ 3 more");
    // 424 of the 428 points the Story has under the title.
    const room = gymCardHeight("story") - GYM_STORY_TITLE_TOP;
    expect(gymPhotoFaceHeight(GYM_SHARE_PHOTO_ROWS)).toBe(424);
    expect(gymPhotoFaceHeight(GYM_SHARE_PHOTO_ROWS)).toBeLessThanOrEqual(room);
    // A fifth would not: the Story without a photo keeps its five.
    expect(gymPhotoFaceHeight(GYM_SHARE_PHOTO_ROWS + 1)).toBeGreaterThan(room);
  });

  test("four exercises with the longest names German has: each on its line, the rows as they were", async () => {
    const longest = [...GYM_EXERCISES]
      .sort((a, b) => b.names.de.length - a.names.de.length)
      .slice(0, GYM_SHARE_PHOTO_ROWS);
    // Longer than a row has room for beside its sets.
    expect(Math.min(...longest.map((one) => one.names.de.length))).toBeGreaterThan(24);
    const rows = longest.map((one) => ({
      exercise: one.key,
      name: one.names.de,
      count: "4 sets",
      best: "80 kg × 6",
      marked: true,
    }));
    await render(withPhoto(PHOTO, "story", cardOf(rows, 3)));
    const shown = screen.getAllByTestId("gym-share-exercise", HIDDEN);
    expect(shown).toHaveLength(GYM_SHARE_PHOTO_ROWS);
    for (const [index, row] of shown.entries()) {
      const name = within(row).getByText(longest[index]?.names.de ?? "", HIDDEN);
      // One line that gives way to the sets beside it: cut with its dots,
      // never a second line, so the row is as tall and the card whole.
      expect(name.props.numberOfLines).toBe(1);
      expect(name).toHaveStyle({ flex: 1 });
      expect(StyleSheet.flatten(row.props.style).flexWrap).toBeUndefined();
      expect(within(row).getByText("4 sets", HIDDEN)).toBeTruthy();
      expect(within(row).getByTestId("gym-share-best-set", HIDDEN)).toHaveTextContent(
        "80 kg × 6",
      );
    }
    expect(screen.getByTestId("gym-share-more", HIDDEN)).toHaveTextContent("+ 3 more");
    expect(screen.getByTestId("gym-share-site", HIDDEN)).toBeTruthy();
  });

  test("a workout of one exercise: the title stays where it is, the site at the foot", async () => {
    await render(withPhoto(PHOTO, "story", cardOf(FULL.rows.slice(0, 1))));
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(1);
    expect(screen.queryByTestId("gym-share-more", HIDDEN)).toBeNull();
    expect(screen.getByTestId("gym-share-under", HIDDEN)).toHaveStyle({
      top: GYM_STORY_TITLE_TOP,
      bottom: 0,
    });
    // The site is pushed to the card's foot, whatever is over it.
    expect(
      (screen.getByTestId("gym-share-site", HIDDEN).parent as { props: object }).props,
    ).toMatchObject({ style: expect.objectContaining({ marginTop: "auto" }) });
    expect(screen.getByTestId("gym-share-muscles", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-photo", HIDDEN)).toBeTruthy();
  });

  test("a photo of the API is read with its headers", async () => {
    await render(withPhoto(OTHER));
    expect(screen.getByTestId("gym-share-photo", HIDDEN).props.source).toEqual(OTHER);
  });

  test("until the photo says its size it fills its room, never stretched", async () => {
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
    ["upright", 810, 1080, { left: 0, top: -47.5, width: 360, height: 480 }],
    ["square", 600, 600, { left: 0, top: -17.5, width: 360, height: 360 }],
    ["very wide", 1080, 360, { left: -255, top: 0, width: 870, height: 290 }],
  ])(
    "a photo %s is drawn in its own shape, its room cut out of it",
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

  test("a photo that does not say its size stays in its room", async () => {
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

  test("another photo starts in its room again, and says when it is drawn", async () => {
    const { rerender } = await render(withPhoto(PHOTO));
    await load(810, 1080);
    await rerender(withPhoto(OTHER));
    const photo = screen.getByTestId("gym-share-photo", HIDDEN);
    expect(photo.props.source).toEqual(OTHER);
    // Not the first photo's size: its own is not known yet.
    expect(photo).toHaveStyle({ top: 0, height: GYM_STORY_PHOTO_HEIGHT });
    await load(600, 600);
    expect(photo).toHaveStyle({ top: -17.5, height: 360 });
    expect(onPhotoLoad.mock.calls).toEqual([[PHOTO.uri], [OTHER.uri]]);
  });

  test("a photo that does not open says which", async () => {
    await render(withPhoto(OTHER));
    await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "error");
    expect(onPhotoError).toHaveBeenCalledWith(OTHER.uri);
    expect(onPhotoLoad).not.toHaveBeenCalled();
  });

  test("with the exercises hidden, the photo over the short card: the time and the heart rate alone", async () => {
    await render(withPhoto(PHOTO, "story", SHORT));
    expect(screen.getByTestId("gym-share-photo", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-fade", HIDDEN)).toBeTruthy();
    const under = screen.getByTestId("gym-share-under", HIDDEN);
    expect(under).toHaveStyle({ top: GYM_STORY_TITLE_TOP });
    // The short card as it is on a post: the dumbbell over its two numbers.
    const short = within(under).getByTestId("gym-share-short", HIDDEN);
    expect(within(short).getByTestId("gym-share-dumbbell", HIDDEN)).toHaveStyle({
      width: 72,
      height: 72,
      tintColor: NIGHT.accent,
    });
    expect(within(short).getByTestId("gym-share-time", HIDDEN)).toHaveTextContent(
      "Time58 min",
    );
    expect(within(short).getByTestId("gym-share-heart", HIDDEN)).toHaveTextContent(
      "Avg heart rate128 bpm",
    );
    // Never more than the post shows, photo or not.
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
    expect(within(under).getByTestId("gym-share-title", HIDDEN)).toHaveTextContent(
      "Push day",
    );
    expect(within(under).getByTestId("gym-share-site", HIDDEN)).toBeTruthy();
  });

  test.each([
    ["with its exercises", FULL],
    ["without them", SHORT],
  ])("%s, every colour is still the night's", async (_name, card) => {
    await render(withPhoto(PHOTO, "story", card));
    // The halo's is not among them: a Story with a photo has none.
    const allowed = new Set(everyColour(NIGHT));
    const used = [...coloursOf(screen.toJSON())];
    expect(used.length).toBeGreaterThan(4);
    expect(used.filter((one) => !allowed.has(one))).toEqual([]);
    // The fades are the ground's own colour, read from the night.
    expect(used).toContain(NIGHT.background);
  });

  test("a photo nearly white and a dark one have the same card over them", async () => {
    // What is drawn over a photo does not look at the photo: the fades are
    // always there, and the words are the night's light ones on both
    // (`gymSharePhoto.test.ts` holds that they are read on the palest).
    const pale: GymSharePhoto = { uri: "data:image/jpeg;base64,PALE" };
    const dark: GymSharePhoto = { uri: "data:image/jpeg;base64,DARK" };
    const drawn: string[] = [];
    for (const photo of [pale, dark]) {
      const { unmount } = await render(withPhoto(photo));
      expect(screen.getByTestId("gym-share-fade", HIDDEN)).toHaveStyle({
        tintColor: NIGHT.background,
      });
      expect(screen.getByTestId("gym-share-fade-top", HIDDEN)).toHaveStyle({
        tintColor: NIGHT.background,
        opacity: GYM_PHOTO_TOP_FADE.share,
      });
      expect(screen.getByTestId("gym-share-name", HIDDEN)).toHaveStyle({
        color: NIGHT.text,
      });
      expect(screen.getByTestId("gym-share-title", HIDDEN)).toHaveStyle({
        color: NIGHT.text,
      });
      drawn.push(JSON.stringify(screen.toJSON()).split(photo.uri).join("photo"));
      await unmount();
    }
    expect(drawn[0]).toBe(drawn[1]);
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

describe("with the phone in the light tone and in the dark one", () => {
  afterEach(() => {
    mockTone = undefined;
  });

  /** The card as a phone in `tone` draws it, and the ground of that phone's
   * own pages. Each phone loads the app anew: the colours are taken as the
   * files load. */
  async function drawnOn(
    tone: Partial<ToneChoice>,
    face: { format: "post" | "story"; photo: GymSharePhoto | null },
  ) {
    mockTone = tone;
    let drawn = { card: "", ground: "", night: "" };
    await jest.isolateModulesAsync(async () => {
      const library = jest.requireActual<
        typeof import("@testing-library/react-native")
      >("@testing-library/react-native/pure");
      const { GymShareCard: Card } =
        jest.requireActual<typeof import("./GymShareCard")>("./GymShareCard");
      const tokens =
        jest.requireActual<typeof import("../theme/tokens")>("../theme/tokens");
      const style =
        jest.requireActual<typeof import("../share/videoStyle")>("../share/videoStyle");
      const { unmount } = await library.render(
        <Card
          format={face.format}
          name="luca"
          day="Tue 22 Dec 2026"
          title="Push day"
          card={cardOf(FOUR, 3)}
          photo={face.photo}
        />,
      );
      drawn = {
        card: JSON.stringify(library.screen.toJSON()),
        ground: tokens.color.background,
        night: style.NIGHT.background,
      };
      await unmount();
    });
    return drawn;
  }

  test.each([
    ["the Story with a photo", { format: "story", photo: PHOTO }],
    ["the Story without one", { format: "story", photo: null }],
    ["the post", { format: "post", photo: null }],
  ] as const)("%s comes out the same", async (_name, face) => {
    const light = await drawnOn({ tone: "light" }, face);
    // A dark phone turned up: not the night's own step either.
    const dark = await drawnOn({ tone: "dark", dark: 4 }, face);
    // Three different grounds: the two phones', and the card's.
    expect(light.ground).not.toBe(dark.ground);
    expect(light.ground).not.toBe(NIGHT.background);
    expect(dark.ground).not.toBe(NIGHT.background);
    expect(light.night).toBe(NIGHT.background);
    expect(dark.night).toBe(NIGHT.background);
    // The same picture, to the last style.
    expect(light.card.length).toBeGreaterThan(2000);
    expect(light.card).toContain(NIGHT.background);
    // Where the two part, if they do: a long string says little.
    const parts = [...light.card].findIndex((letter, at) => letter !== dark.card[at]);
    expect(dark.card.slice(Math.max(0, parts - 300), parts + 80)).toBe(
      light.card.slice(Math.max(0, parts - 300), parts + 80),
    );
    expect(dark.card).toBe(light.card);
    expect(light.card.includes("gym-share-fade")).toBe(face.photo !== null);
  });
});

test("a Story without a photo is the card alone, as before", async () => {
  await render(withPhoto(null));
  expect(screen.queryByTestId("gym-share-story", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-photo", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-fade", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-fade-top", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-under", HIDDEN)).toBeNull();
  const card = screen.getByTestId("gym-share-card", HIDDEN);
  expect(card).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("story"),
    backgroundColor: NIGHT.background,
    // A Story's own sizes, larger than a post's.
    padding: space.xl,
    gap: space.lg,
  });
  // The halo, then the head and the rest one after the other, as part A1.
  expect(insideOf("gym-share-card").slice(0, 3)).toEqual([
    "gym-share-halo",
    "gym-share-head",
    "gym-share-title",
  ]);
  expect(
    StyleSheet.flatten(screen.getByTestId("gym-share-head", HIDDEN).props.style),
  ).not.toHaveProperty("position");
  expect(screen.getByTestId("gym-share-body-front", HIDDEN)).toHaveStyle({
    height: 144,
  });
});

test("a post has no photo, whatever it is given", async () => {
  await render(withPhoto(PHOTO, "post"));
  expect(screen.queryByTestId("gym-share-story", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-photo", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-fade", HIDDEN)).toBeNull();
  const card = screen.getByTestId("gym-share-card", HIDDEN);
  expect(card).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("post"),
    backgroundColor: NIGHT.background,
    padding: space.lg,
    gap: space.md,
  });
  expect(screen.getByTestId("gym-share-halo", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-body-front", HIDDEN)).toHaveStyle({
    height: 96,
  });
});
