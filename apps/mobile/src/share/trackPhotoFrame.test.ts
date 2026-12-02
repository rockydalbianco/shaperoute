import type { LatLon } from "@shaperoute/shared-types";

import type { PostRun } from "./postRun";
import {
  canMakeTrackPhoto,
  dragged,
  FIRST_PLACE,
  keptPlace,
  MAX_SCALE,
  MIN_LINE,
  MIN_SCALE,
  ownerName,
  pinched,
  placedDrawing,
  STICKER_RATIO,
  stickerFrame,
  TRACK_PHOTO_RATIO,
  trackPhotoFrame,
  trackPhotoLine,
  trackPhotoNumbers,
} from "./trackPhotoFrame";

jest.mock("expo-file-system");

/** A straight line north from Trento, a point every 50 m. */
function north(metres: number): LatLon[] {
  const degree = 111_195;
  return Array.from({ length: Math.round(metres / 50) + 1 }, (_, i): LatLon => [
    46.07 + (i * 50) / degree,
    11.12,
  ]);
}

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: north(5200),
  distanceM: 5200,
  durationMs: (28 * 60 + 10) * 1000,
};

describe("the frame of the photo", () => {
  it("is a Story, 9:16, whatever its width", () => {
    for (const width of [320, 390, 1080]) {
      const frame = trackPhotoFrame(width);
      expect(frame.height / frame.width).toBeCloseTo(TRACK_PHOTO_RATIO);
      expect(TRACK_PHOTO_RATIO).toBeCloseTo(16 / 9);
    }
  });

  it("draws the line between the two bands, inside the picture", () => {
    const frame = trackPhotoFrame(390);
    const { drawing, topBand, bottomBand } = frame;
    expect(drawing.left).toBeGreaterThan(0);
    expect(drawing.left + drawing.width).toBeLessThan(frame.width);
    expect(drawing.top).toBeGreaterThanOrEqual(topBand.top + topBand.height);
    expect(drawing.top + drawing.height).toBeLessThanOrEqual(bottomBand.top);
    expect(bottomBand.top + bottomBand.height).toBeCloseTo(frame.height);
  });

  it("keeps the line thick enough to read on a busy photo", () => {
    expect(trackPhotoFrame(100).line).toBe(MIN_LINE);
    expect(trackPhotoFrame(1080).line).toBeGreaterThan(MIN_LINE);
    const frame = trackPhotoFrame(390);
    expect(frame.pad).toBe(frame.line * 2);
  });

  it("writes the name larger than the numbers", () => {
    const frame = trackPhotoFrame(390);
    expect(frame.nameSize).toBeGreaterThan(frame.numbersSize);
  });
});

describe("what the photo says", () => {
  it("is the owner's name, the distance and the time", () => {
    expect(ownerName("cleo_draws")).toBe("@cleo_draws");
    expect(ownerName(" cleo ")).toBe("@cleo");
    expect(trackPhotoNumbers(RUN)).toBe("5.20 km · 28:10");
  });

  it("leaves out a time it was not told, and has nothing without numbers", () => {
    expect(trackPhotoNumbers({ ...RUN, durationMs: 0 })).toBe("5.20 km");
    expect(trackPhotoNumbers({ ...RUN, durationMs: 0, activity: "gym" })).toBeNull();
  });
});

describe("whether the photo can be made", () => {
  it("needs a line and a name", () => {
    expect(canMakeTrackPhoto(RUN, "cleo")).toBe(true);
    expect(canMakeTrackPhoto(RUN, null)).toBe(false);
    expect(canMakeTrackPhoto(RUN, "  ")).toBe(false);
    expect(canMakeTrackPhoto({ ...RUN, track: north(0) }, "cleo")).toBe(false);
  });

  it("draws the whole track, and none for a workout without one", () => {
    expect(trackPhotoLine(RUN)).toEqual(RUN.track);
    expect(trackPhotoLine({ ...RUN, activity: "gym" })).toEqual([]);
    expect(canMakeTrackPhoto({ ...RUN, activity: "gym" }, "cleo")).toBe(false);
  });
});

describe("the frame of the sticker", () => {
  it("is a little taller than wide, the line on top and the words under it", () => {
    const frame = stickerFrame(300);
    expect(frame.height / frame.width).toBeCloseTo(STICKER_RATIO);
    expect(frame.drawing.top + frame.drawing.height).toBeLessThanOrEqual(
      frame.wordsTop,
    );
    expect(frame.wordsTop).toBeLessThan(frame.height);
  });

  it("has a thicker line than the photo: Instagram shows it small at first", () => {
    expect(stickerFrame(390).line).toBeGreaterThan(trackPhotoFrame(390).line);
    expect(stickerFrame(100).line).toBe(MIN_LINE);
  });
});

describe("the line's thickness and numbers, as the editor sets them (TASK-529 B2)", () => {
  it("draws «Medium» as the photo and the sticker always had, thinner and thicker around it", () => {
    for (const frameOf of [trackPhotoFrame, stickerFrame]) {
      const thin = frameOf(1080, "thin").line;
      const medium = frameOf(1080, "medium").line;
      const thick = frameOf(1080, "thick").line;
      expect(medium).toBe(frameOf(1080).line);
      expect(thin).toBeLessThan(medium);
      expect(thick).toBeGreaterThan(medium);
    }
    // Never thinner than a busy photo allows.
    expect(trackPhotoFrame(100, "thin").line).toBe(MIN_LINE);
  });

  it("writes the numbers chosen, in the order given, and nothing without one", () => {
    expect(trackPhotoNumbers(RUN, ["distance", "pace"])).toBe(
      `${trackPhotoNumbers(RUN, ["distance"])} · ${trackPhotoNumbers(RUN, ["pace"])}`,
    );
    expect(trackPhotoNumbers(RUN, [])).toBeNull();
    expect(trackPhotoNumbers({ ...RUN, climbM: 84 }, ["climb"])).toBe("↑ 84 m");
  });
});

describe("the line's place on the photo (TASK-529 B2)", () => {
  const frame = trackPhotoFrame(300);

  it("is the photo's own box when nobody moved it", () => {
    const box = placedDrawing(frame, FIRST_PLACE);
    for (const side of ["left", "top", "width", "height"] as const) {
      expect(box[side]).toBeCloseTo(frame.drawing[side]);
    }
  });

  it("follows the finger, as a share of the picture", () => {
    const moved = dragged(FIRST_PLACE, 30, -frame.height / 10, 300, frame.height);
    expect(moved.dx).toBeCloseTo(0.1);
    expect(moved.dy).toBeCloseTo(-0.1);
    const box = placedDrawing(frame, moved);
    expect(box.left - frame.drawing.left).toBeCloseTo(30);
    expect(box.width).toBeCloseTo(frame.drawing.width);
  });

  it("grows and shrinks around its middle with two fingers", () => {
    const box = placedDrawing(frame, pinched(FIRST_PLACE, 1.5));
    expect(box.width).toBeCloseTo(frame.drawing.width * 1.5);
    expect(box.left + box.width / 2).toBeCloseTo(
      frame.drawing.left + frame.drawing.width / 2,
    );
  });

  it("never leaves the picture, nor grows or shrinks past its bounds", () => {
    const far = dragged(FIRST_PLACE, 10_000, 10_000, 300, frame.height);
    const box = placedDrawing(frame, far);
    expect(box.left + box.width / 2).toBeLessThanOrEqual(300);
    expect(box.top + box.height / 2).toBeLessThanOrEqual(frame.height);
    expect(pinched(FIRST_PLACE, 10).scale).toBe(MAX_SCALE);
    expect(pinched(FIRST_PLACE, 0.01).scale).toBe(MIN_SCALE);
    expect(keptPlace({ dx: -9, dy: -9, scale: 1 }).dx).toBe(-0.5);
  });
});
