import { formatsOf, isInEditor, isSwitch, opensSheet, toolsOf } from "./shareEditor";

describe("the share editor's formats and tools (TASK-529)", () => {
  it("offers the four formats when the photo with the track can be made", () => {
    expect(formatsOf({ tileOnly: false, trackPhoto: true })).toEqual([
      "poster",
      "photo",
      "sticker",
      "video",
    ]);
  });

  it("leaves out the photo and the sticker when it cannot, and every format for a tile", () => {
    expect(formatsOf({ tileOnly: false, trackPhoto: false })).toEqual([
      "poster",
      "video",
    ]);
    expect(formatsOf({ tileOnly: true, trackPhoto: true })).toEqual([]);
  });

  it("draws the poster and the video in the editor; the photo and the sticker in their sheet, until B2", () => {
    expect(isInEditor("poster")).toBe(true);
    expect(isInEditor("video")).toBe(true);
    expect(isInEditor("photo")).toBe(false);
    expect(isInEditor("sticker")).toBe(false);
  });

  it("gives each format its tools, in the row's order", () => {
    expect(toolsOf("poster")).toEqual(["colour", "line", "numbers", "title", "emoji"]);
    expect(toolsOf("video")).toEqual(["colour", "style", "music", "emoji"]);
    expect(toolsOf("photo")).toEqual([]);
  });

  it("has «Title» as a switch and «Style» opening «Edit video»", () => {
    expect(isSwitch("title")).toBe(true);
    expect(isSwitch("colour")).toBe(false);
    expect(opensSheet("style")).toBe(true);
    expect(opensSheet("music")).toBe(false);
  });
});
