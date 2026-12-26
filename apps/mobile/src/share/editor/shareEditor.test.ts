import { formatName, formatsOf, isSwitch, toolName, toolsOf } from "./shareEditor";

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

  it("offers «Post» and «Story» for the card of a workout at the gym (TASK-669)", () => {
    // A workout is a tile for everything else: no tools, no Strava.
    expect(formatsOf({ tileOnly: true, trackPhoto: false, gymCard: true })).toEqual([
      "post",
      "story",
    ]);
    expect(formatsOf({ tileOnly: true, trackPhoto: false, gymCard: false })).toEqual(
      [],
    );
    expect(toolsOf("post")).toEqual([]);
    // The Story has a photo at its top, and its one tool changes it (part A2).
    expect(toolsOf("story")).toEqual(["photo"]);
    expect(toolName("photo")).toBe("Change photo");
    expect(isSwitch("photo")).toBe(false);
    // «Post» alone is the verb: the format has a text of its own.
    expect(formatName("post")).toBe("Post");
    expect(formatName("story")).toBe("Story");
  });

  it("offers «Video» after them for a workout's video, with the music alone (part B2)", () => {
    expect(
      formatsOf({ tileOnly: true, trackPhoto: false, gymCard: true, gymVideo: true }),
    ).toEqual(["post", "story", "video"]);
    // Never without the card: the tile alone, as before.
    expect(
      formatsOf({ tileOnly: true, trackPhoto: false, gymCard: false, gymVideo: true }),
    ).toEqual([]);
    expect(toolsOf("video", true)).toEqual(["music"]);
    // The card's own formats keep their tools, and a run's video its own.
    expect(toolsOf("post", true)).toEqual([]);
    expect(toolsOf("story", true)).toEqual(["photo"]);
    expect(toolsOf("video", false)).toEqual(toolsOf("video"));
    expect(toolsOf("video")).toHaveLength(5);
    expect(formatName("video")).toBe("Video");
    expect(toolName("music")).toBe("Music");
  });

  it("has «Title» as the only switch", () => {
    expect(isSwitch("title")).toBe(true);
    expect(isSwitch("colour")).toBe(false);
    expect(isSwitch("style")).toBe(false);
  });
});
