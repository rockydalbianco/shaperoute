import { color, shareColour, shareInk } from "../theme/tokens";
import {
  FIRST_STYLE,
  lineHex,
  linesOn,
  POST_GROUNDS,
  type PostStyle,
  styleColours,
  thicknessShare,
  withGround,
} from "./postStyle";

describe("the style of the post's picture (TASK-529)", () => {
  it("opens as the post always was: yellow, a black line, the title", () => {
    expect(FIRST_STYLE).toEqual({
      ground: "yellow",
      line: "black",
      thickness: "medium",
      title: true,
    });
    expect(styleColours(FIRST_STYLE)).toEqual({
      ground: color.accent,
      ink: color.onAccent,
      line: color.onAccent,
    });
    expect(thicknessShare("medium")).toBe(0.02);
  });

  it("has three thicknesses, thinner to thicker", () => {
    expect(thicknessShare("thin")).toBeLessThan(thicknessShare("medium"));
    expect(thicknessShare("medium")).toBeLessThan(thicknessShare("thick"));
  });

  it("never offers white among the grounds: «Day» is white", () => {
    expect(POST_GROUNDS).not.toContain("white");
  });

  it("draws a colour vivid on a dark ground and deep on a light one", () => {
    expect(lineHex("blue", "night")).toBe(shareColour.blue.vivid);
    expect(lineHex("blue", "day")).toBe(shareColour.blue.deep);
    expect(lineHex("blue", "yellow")).toBe(shareColour.blue.deep);
    expect(lineHex("black", "night")).toBe(shareInk.dark);
  });

  it("never offers the ground's own colour for the line", () => {
    for (const ground of POST_GROUNDS) {
      expect(linesOn(ground)).not.toContain(ground);
    }
  });

  it("keeps the line on a new ground where it still reads", () => {
    const pink: PostStyle = { ...FIRST_STYLE, ground: "night", line: "pink" };
    expect(withGround(pink, "day")).toEqual({ ...pink, ground: "day" });
  });

  it("turns the line black or white where it would not read", () => {
    const white: PostStyle = { ...FIRST_STYLE, ground: "night", line: "white" };
    expect(withGround(white, "yellow")).toEqual({
      ...white,
      ground: "yellow",
      line: "black",
    });
    expect(withGround(FIRST_STYLE, "night")).toEqual({
      ...FIRST_STYLE,
      ground: "night",
      line: "white",
    });
  });
});
