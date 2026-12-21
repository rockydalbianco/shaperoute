import { formatsOf, isSwitch, toolsOf } from "./shareEditor";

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

  it("offers only the photo and the sticker on another member's post (part B4)", () => {
    expect(formatsOf({ tileOnly: false, trackPhoto: true, trackOnly: true })).toEqual([
      "photo",
      "sticker",
    ]);
    expect(formatsOf({ tileOnly: false, trackPhoto: false, trackOnly: true })).toEqual(
      [],
    );
  });

  it("gives each format its tools, in the row's order", () => {
    expect(toolsOf("poster")).toEqual(["colour", "line", "numbers", "title", "emoji"]);
    // The video's choices of «Edit video» as panels since part B3.
    expect(toolsOf("video")).toEqual([
      "colour",
      "style",
      "character",
      "music",
      "emoji",
    ]);
    // The photo and the sticker since part B2: no title nor emoji of their
    // own, and the photo can be changed.
    expect(toolsOf("photo")).toEqual(["colour", "line", "numbers", "photo"]);
    expect(toolsOf("sticker")).toEqual(["colour", "line", "numbers"]);
  });

  it("has «Title» as the only switch", () => {
    expect(isSwitch("title")).toBe(true);
    expect(isSwitch("colour")).toBe(false);
    expect(isSwitch("style")).toBe(false);
  });
});
