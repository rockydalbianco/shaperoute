import type { LatLon } from "@shaperoute/shared-types";

import type { PostRun } from "./postRun";
import {
  canMakeTrackPhoto,
  MIN_LINE,
  ownerName,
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
