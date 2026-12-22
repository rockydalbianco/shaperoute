/**
 * The photo at the top of the «Story» shared of a workout at the gym
 * (TASK-669 part A2, ADR-0487): which photo it is, where it is drawn, and
 * when the picture can be taken.
 */
import { GYM_CARD_WIDTH, gymCardHeight } from "./gymShareModel";
import {
  firstPostPhoto,
  GYM_PHOTO_TOP_SHARE,
  GYM_PHOTO_WAIT_MS,
  GYM_STORY_PHOTO_HEIGHT,
  gymCardFace,
  photoDrawn,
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

test("under its photo a Story is the «Post»: the photo takes what a Story has more", () => {
  expect(GYM_STORY_PHOTO_HEIGHT).toBe(190);
  expect(GYM_STORY_PHOTO_HEIGHT + gymCardHeight("post")).toBe(gymCardHeight("story"));
  expect(gymCardFace("story", true)).toBe("post");
  expect(gymCardFace("story", false)).toBe("story");
  expect(gymCardFace("post", true)).toBe("post");
  expect(gymCardFace("post", false)).toBe("post");
});

describe("where the photo is drawn in its band", () => {
  const BAND = { width: GYM_CARD_WIDTH, height: GYM_STORY_PHOTO_HEIGHT };

  /** A photo is never stretched: drawn in its own shape. */
  function shapeOf(place: { width: number; height: number }): number {
    return place.width / place.height;
  }

  test("before it says its size, the band itself", () => {
    expect(photoPlace(null)).toEqual({ left: 0, top: 0, ...BAND });
    expect(photoPlace({ width: 0, height: 1080 })).toEqual({
      left: 0,
      top: 0,
      ...BAND,
    });
    expect(photoPlace({ width: Number.NaN, height: 1080 })).toEqual({
      left: 0,
      top: 0,
      ...BAND,
    });
  });

  test("an upright photo fills the width and loses less above than below", () => {
    const place = photoPlace({ width: 810, height: 1080 });
    expect(place.width).toBe(BAND.width);
    expect(place.height).toBe(480);
    expect(shapeOf(place)).toBeCloseTo(810 / 1080);
    expect(place.left).toBe(0);
    // 290 points are cut: a quarter above, where a face is, the rest below.
    expect(GYM_PHOTO_TOP_SHARE).toBe(0.25);
    expect(place.top).toBe(-72.5);
    expect(-place.top).toBeLessThan(place.height - BAND.height + place.top);
  });

  test("a photo on its side fills the width too", () => {
    const place = photoPlace({ width: 1080, height: 810 });
    expect(place).toEqual({ left: 0, top: -20, width: 360, height: 270 });
    expect(shapeOf(place)).toBeCloseTo(1080 / 810);
  });

  test("one wider than the band fills the height and loses its sides evenly", () => {
    const place = photoPlace({ width: 1080, height: 360 });
    expect(place.height).toBe(BAND.height);
    expect(place.width).toBe(570);
    expect(place.top).toBe(0);
    expect(place.left).toBe(-105);
    expect(shapeOf(place)).toBeCloseTo(3);
  });

  test("whatever its shape, the band is covered", () => {
    for (const size of [
      { width: 1080, height: 1920 },
      { width: 1920, height: 1080 },
      { width: 600, height: 600 },
      { width: 40, height: 30 },
    ]) {
      const place = photoPlace(size);
      expect(place.left).toBeLessThanOrEqual(0);
      expect(place.top).toBeLessThanOrEqual(0);
      expect(place.left + place.width).toBeGreaterThanOrEqual(BAND.width - 1e-9);
      expect(place.top + place.height).toBeGreaterThanOrEqual(BAND.height - 1e-9);
      expect(shapeOf(place)).toBeCloseTo(size.width / size.height);
    }
  });
});
