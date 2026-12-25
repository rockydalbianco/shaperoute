/**
 * The photo at the top of the «Story» shared of a workout at the gym
 * (TASK-669 part A2, ADR-0487): which photo it is, where it is drawn, and
 * when the picture can be taken. Since part A2b its room is the mock-up's,
 * 290 of the Story's 640 points, and it fades into the card.
 */
import { DAY, NIGHT } from "../share/videoStyle";
import { font } from "../theme/tokens";
import { contrastOf, tintOver } from "../ui/tint";
import { GYM_CARD_WIDTH, gymCardHeight } from "./gymShareModel";
import {
  firstPostPhoto,
  GYM_PHOTO_FADE_FROM,
  GYM_PHOTO_TOP_FADE,
  GYM_PHOTO_TOP_SHARE,
  GYM_PHOTO_WAIT_MS,
  GYM_STORY_HEAD_TOP,
  GYM_STORY_PHOTO_HEIGHT,
  GYM_STORY_TITLE_TOP,
  photoDrawn,
  photoGroundAt,
  photoLeft,
  photoPlace,
  photoToolName,
  storyPhotoOf,
} from "./gymSharePhoto";

const ONE = { uri: "data:image/jpeg;base64,one" };
const TWO = { uri: "http://api/photos/2.jpg", headers: { Authorization: "Bearer t" } };
const THREE = { uri: "data:image/jpeg;base64,three" };

const PHOTOS = [
  { n: 1, source: ONE },
  { n: 2, source: TWO },
  { n: 3, source: THREE },
];

describe("the first photo of the post", () => {
  test("is the first in the post's order, not the lowest place", () => {
    expect(firstPostPhoto(PHOTOS, ["photo:2", "drawing", "photo:1"])).toBe(TWO);
    // The map, or the tile, is no photo: the first photo after it.
    expect(firstPostPhoto(PHOTOS, ["drawing", "photo:3", "photo:1"])).toBe(THREE);
  });

  test("without an order, the photos go by place", () => {
    expect(firstPostPhoto(PHOTOS, null)).toBe(ONE);
    expect(firstPostPhoto(PHOTOS, undefined)).toBe(ONE);
    expect(firstPostPhoto([PHOTOS[2]!, PHOTOS[1]!], null)).toBe(TWO);
  });

  test("an order naming a photo that is not there skips it", () => {
    expect(firstPostPhoto([PHOTOS[2]!], ["photo:1", "photo:3"])).toBe(THREE);
    // A photo the order does not name comes after those it names.
    expect(firstPostPhoto(PHOTOS, ["photo:3"])).toBe(THREE);
  });

  test("a post without photos has none", () => {
    expect(firstPostPhoto([], null)).toBeNull();
    expect(firstPostPhoto([], ["drawing", "photo:1"])).toBeNull();
  });
});

test("a photo given up leaves its place to the next one wanted", () => {
  expect(photoLeft([TWO, ONE], [])).toBe(TWO);
  expect(photoLeft([TWO, ONE], [TWO.uri])).toBe(ONE);
  expect(photoLeft([null, ONE], [])).toBe(ONE);
  expect(photoLeft([TWO, ONE], [TWO.uri, ONE.uri])).toBeNull();
  expect(photoLeft([null, undefined], [])).toBeNull();
});

test("a Story shows the photo chosen from the phone, else the post's; a post none", () => {
  expect(storyPhotoOf("story", null, TWO)).toBe(TWO);
  expect(storyPhotoOf("story", ONE, TWO)).toBe(ONE);
  expect(storyPhotoOf("story", ONE, null)).toBe(ONE);
  expect(storyPhotoOf("story", null, null)).toBeNull();
  expect(storyPhotoOf("post", ONE, TWO)).toBeNull();
});

test("the picture is taken once its photo is the one drawn", () => {
  expect(photoDrawn(null, null)).toBe(true);
  expect(photoDrawn(ONE, null)).toBe(false);
  expect(photoDrawn(ONE, ONE.uri)).toBe(true);
  // Another photo was drawn, not this one: the last one chosen counts.
  expect(photoDrawn(THREE, ONE.uri)).toBe(false);
});

test("«Share» waits for a photo six seconds at most", () => {
  expect(GYM_PHOTO_WAIT_MS).toBe(6000);
});

test("the tool changes the photo, or adds one to a Story without", () => {
  expect(photoToolName(true)).toBe("Change photo");
  expect(photoToolName(false)).toBe("Add photo");
});

test("the photo has the top 290 of the Story's 640 points, as the mock-up", () => {
  expect(GYM_STORY_PHOTO_HEIGHT).toBe(290);
  expect(gymCardHeight("story")).toBe(640);
  // 1080 × 870 pixels of the picture; no longer what a Story has more than
  // a post (part A2's band): the card is laid over the photo, not under it.
  expect(GYM_STORY_PHOTO_HEIGHT * 3).toBe(870);
  expect(GYM_STORY_PHOTO_HEIGHT + gymCardHeight("post")).toBeGreaterThan(
    gymCardHeight("story"),
  );
});

describe("the fades over the photo", () => {
  test("into the card: clear to 45 % of its height, the ground alone at its foot", () => {
    expect(GYM_PHOTO_FADE_FROM).toBe(0.45);
    const from = GYM_STORY_PHOTO_HEIGHT * GYM_PHOTO_FADE_FROM;
    expect(from).toBe(130.5);
    expect(photoGroundAt(from)).toBe(0);
    expect(photoGroundAt(GYM_STORY_PHOTO_HEIGHT)).toBe(1);
    // Evenly: halfway down the fade, half the ground.
    expect(photoGroundAt((from + GYM_STORY_PHOTO_HEIGHT) / 2)).toBeCloseTo(0.5);
    // Never less of the ground further down.
    for (let y = from; y < GYM_STORY_PHOTO_HEIGHT; y += 1) {
      expect(photoGroundAt(y + 1)).toBeGreaterThan(photoGroundAt(y));
    }
    // Under the photo there is the ground alone.
    expect(photoGroundAt(GYM_STORY_PHOTO_HEIGHT + 40)).toBe(1);
  });

  test("a light one at the top, gone before the fade into the card begins", () => {
    expect(GYM_PHOTO_TOP_FADE).toEqual({ height: 96, share: 0.85 });
    expect(photoGroundAt(0)).toBe(GYM_PHOTO_TOP_FADE.share);
    expect(photoGroundAt(GYM_PHOTO_TOP_FADE.height / 2)).toBeCloseTo(
      GYM_PHOTO_TOP_FADE.share / 2,
    );
    expect(photoGroundAt(GYM_PHOTO_TOP_FADE.height)).toBe(0);
    // Between the two the photo is whole.
    expect(GYM_PHOTO_TOP_FADE.height).toBeLessThan(
      GYM_STORY_PHOTO_HEIGHT * GYM_PHOTO_FADE_FROM,
    );
    expect(photoGroundAt(110)).toBe(0);
    expect(photoGroundAt(130)).toBe(0);
  });

  /** What is under the words `y` points down a photo of one colour. */
  function under(photo: string, y: number): string {
    return tintOver(NIGHT.background, photo, photoGroundAt(y));
  }

  /** The least a sign is read at (WCAG 2, what is not words). */
  const READ = 3;

  // The head's lines: the name over the day, «MuW» at the middle of the two.
  const NAME_MIDDLE = GYM_STORY_HEAD_TOP + font.body.lineHeight / 2;
  const BRAND_MIDDLE =
    GYM_STORY_HEAD_TOP + (font.body.lineHeight + font.detail.lineHeight) / 2;

  test("on a photo nearly white the name and «MuW» are still read", () => {
    // The palest photo there is: the day's own white.
    const white = DAY.background;
    expect(contrastOf(white, NIGHT.text)).toBeLessThan(1.2);
    expect(contrastOf(NIGHT.text, under(white, NAME_MIDDLE))).toBeGreaterThan(READ);
    expect(contrastOf(NIGHT.text, under(white, BRAND_MIDDLE))).toBeGreaterThan(READ);
    // Without the fade at the top they were not.
    expect(GYM_STORY_HEAD_TOP).toBe(22);
    expect(BRAND_MIDDLE).toBeLessThan(GYM_PHOTO_TOP_FADE.height);
  });

  test("on a dark photo nothing is lost: the words read as on the card", () => {
    const dark = NIGHT.background;
    for (const y of [NAME_MIDDLE, BRAND_MIDDLE]) {
      expect(under(dark, y)).toBe(NIGHT.background);
      expect(contrastOf(NIGHT.text, under(dark, y))).toBe(
        contrastOf(NIGHT.text, NIGHT.background),
      );
    }
  });

  test("the title begins where the photo is half gone, whatever the photo", () => {
    expect(GYM_STORY_TITLE_TOP).toBe(212);
    expect(GYM_STORY_TITLE_TOP).toBeLessThan(GYM_STORY_PHOTO_HEIGHT);
    expect(photoGroundAt(GYM_STORY_TITLE_TOP)).toBeGreaterThan(0.5);
    // Half the title's height down, on the palest photo: still read.
    const middle = GYM_STORY_TITLE_TOP + font.title.lineHeight / 2;
    expect(contrastOf(NIGHT.text, under(DAY.background, middle))).toBeGreaterThan(READ);
  });
});

describe("where the photo is drawn in its room", () => {
  const ROOM = { width: GYM_CARD_WIDTH, height: GYM_STORY_PHOTO_HEIGHT };

  /** A photo is never stretched: drawn in its own shape. */
  function shapeOf(place: { width: number; height: number }): number {
    return place.width / place.height;
  }

  test("before it says its size, the room itself", () => {
    expect(photoPlace(null)).toEqual({ left: 0, top: 0, ...ROOM });
    expect(photoPlace({ width: 0, height: 1080 })).toEqual({
      left: 0,
      top: 0,
      ...ROOM,
    });
    expect(photoPlace({ width: Number.NaN, height: 1080 })).toEqual({
      left: 0,
      top: 0,
      ...ROOM,
    });
  });

  test("an upright photo fills the width and loses less above than below", () => {
    const place = photoPlace({ width: 810, height: 1080 });
    expect(place.width).toBe(ROOM.width);
    expect(place.height).toBe(480);
    expect(shapeOf(place)).toBeCloseTo(810 / 1080);
    expect(place.left).toBe(0);
    // 190 points are cut: a quarter above, where a face is, the rest below.
    expect(GYM_PHOTO_TOP_SHARE).toBe(0.25);
    expect(place.top).toBe(-47.5);
    expect(-place.top).toBeLessThan(place.height - ROOM.height + place.top);
  });

  test("a photo on its side is wider than the room: its sides are cut evenly", () => {
    const place = photoPlace({ width: 1080, height: 810 });
    expect(place.height).toBe(ROOM.height);
    expect(place.top).toBe(0);
    expect(place.width).toBeCloseTo((1080 * 290) / 810);
    expect(place.left).toBeCloseTo((ROOM.width - place.width) / 2);
    expect(place.left).toBeLessThan(0);
    expect(shapeOf(place)).toBeCloseTo(1080 / 810);
  });

  test("a square one fills the width, cut above and below", () => {
    const place = photoPlace({ width: 600, height: 600 });
    expect(place).toEqual({ left: 0, top: -17.5, width: 360, height: 360 });
  });

  test("a very wide one fills the height and loses its sides evenly", () => {
    const place = photoPlace({ width: 1080, height: 360 });
    expect(place.height).toBe(ROOM.height);
    expect(place.width).toBe(870);
    expect(place.top).toBe(0);
    expect(place.left).toBe(-255);
    expect(shapeOf(place)).toBeCloseTo(3);
  });

  test("whatever its shape, the room is covered", () => {
    for (const size of [
      { width: 1080, height: 1920 },
      { width: 1920, height: 1080 },
      { width: 600, height: 600 },
      { width: 40, height: 30 },
    ]) {
      const place = photoPlace(size);
      expect(place.left).toBeLessThanOrEqual(0);
      expect(place.top).toBeLessThanOrEqual(0);
      expect(place.left + place.width).toBeGreaterThanOrEqual(ROOM.width - 1e-9);
      expect(place.top + place.height).toBeGreaterThanOrEqual(ROOM.height - 1e-9);
      expect(shapeOf(place)).toBeCloseTo(size.width / size.height);
    }
  });
});
