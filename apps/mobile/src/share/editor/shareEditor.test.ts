import { formatsOf, isSwitch, opensSheet, toolsOf } from "./shareEditor";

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

  it("gives each format its tools, in the row's order", () => {
    expect(toolsOf("poster")).toEqual(["colour", "line", "numbers", "title", "emoji"]);
    expect(toolsOf("video")).toEqual(["colour", "style", "music", "emoji"]);
    // The photo and the sticker since part B2: no title nor emoji of their
    // own, and the photo can be changed.
    expect(toolsOf("photo")).toEqual(["colour", "line", "numbers", "photo"]);
    expect(toolsOf("sticker")).toEqual(["colour", "line", "numbers"]);
  });

  it("has «Title» as a switch and «Style» opening «Edit video»", () => {
    expect(isSwitch("title")).toBe(true);
    expect(isSwitch("colour")).toBe(false);
    expect(opensSheet("style")).toBe(true);
    expect(opensSheet("music")).toBe(false);
  });
});
