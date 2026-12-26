import { t } from "../../i18n";
import type { PostGround, PostLineColour, PostThickness } from "../postStyle";

/**
 * The share page as one editor (TASK-529, ADR-0425, the direction the user
 * approved on 2026-12-02): the formats at the top, the tools under the
 * picture. «Photo» and «Sticker» are TASK-525's, drawn in the editor since
 * part B2. «Post» and «Story» are the card of a workout at the gym
 * (TASK-669, ADR-0487): the 4:5 of a post of Instagram and the 9:16 of a
 * Story, which has a photo at its top (part A2); a workout has its «Video»
 * too (part B2), with the music alone to choose.
 */
export type ShareFormat = "poster" | "photo" | "sticker" | "video" | "post" | "story";

/** What a tool under the picture changes. */
export type ShareTool =
  | "colour"
  | "line"
  | "numbers"
  | "title"
  | "emoji"
  | "style"
  | "character"
  | "music"
  | "photo";

type Can = {
  /** A workout at the gym or a swim in a pool: its tile alone. */
  tileOnly: boolean;
  /** Whether the runner's photo with the track can be made (TASK-525). */
  trackPhoto: boolean;
  /** Another member's post: only the photo and the sticker (part B4,
   * TASK-355: no poster nor video of another's drawing). */
  trackOnly?: boolean;
  /** One's own workout at the gym with its card (TASK-669): «Post» and
   * «Story», in place of the tile alone. */
  gymCard?: boolean;
  /** Its video too (part B2): «Video» after them. Only with the card. */
  gymVideo?: boolean;
};

/** The formats the page offers, in the segments' order; none for a tile. */
export function formatsOf({
  tileOnly,
  trackPhoto,
  trackOnly = false,
  gymCard = false,
  gymVideo = false,
}: Can): ShareFormat[] {
  if (gymCard) {
    return gymVideo ? ["post", "story", "video"] : ["post", "story"];
  }
  if (tileOnly) {
    return [];
  }
  if (trackOnly) {
    return trackPhoto ? ["photo", "sticker"] : [];
  }
  return trackPhoto ? ["poster", "photo", "sticker", "video"] : ["poster", "video"];
}

/** The tools of a format, in the row's order; `gymCard` for the formats of
 * a workout at the gym. */
export function toolsOf(format: ShareFormat, gymCard = false): ShareTool[] {
  switch (format) {
    case "poster":
      return ["colour", "line", "numbers", "title", "emoji"];
    case "photo":
      return ["colour", "line", "numbers", "photo"];
    case "sticker":
      return ["colour", "line", "numbers"];
    case "video":
      // The choices of «Edit video» as panels since part B3. A workout's
      // video is its card building itself: the music alone is a choice.
      return gymCard ? ["music"] : ["colour", "style", "character", "music", "emoji"];
    case "post":
      // The card is the post's, as it is: nothing to change on it.
      return [];
    case "story":
      // The photo at its top alone (TASK-669 part A2): the page names the
      // tool «Add photo» while the Story has none.
      return ["photo"];
  }
}

/** Whether a tool turns something on and off instead of opening a panel. */
export function isSwitch(tool: ShareTool): boolean {
  return tool === "title";
}

export function formatName(format: ShareFormat): string {
  switch (format) {
    case "poster":
      return t("Poster");
    case "photo":
      return t("Photo");
    case "sticker":
      return t("Sticker");
    case "video":
      return t("Video");
    case "post":
      // «Post» alone is the verb, «Pubblica» (the user's texts, 2026-12-22).
      return t("Post@@format");
    case "story":
      return t("Story");
  }
}

export function toolName(tool: ShareTool): string {
  switch (tool) {
    case "colour":
      return t("Colour");
    case "line":
      return t("Line");
    case "numbers":
      return t("Numbers");
    case "title":
      return t("Title");
    case "emoji":
      return t("Emoji");
    case "style":
      return t("Style");
    case "character":
      return t("Character");
    case "music":
      return t("Music");
    case "photo":
      return t("Change photo");
  }
}

/** A ground's name, for VoiceOver. */
export function groundName(ground: PostGround): string {
  switch (ground) {
    case "night":
      return t("Night");
    case "day":
      return t("Day");
    default:
      return colourName(ground);
  }
}

/** A line colour's name, for VoiceOver. */
export function colourName(colour: PostLineColour): string {
  switch (colour) {
    case "yellow":
      return t("Yellow");
    case "orange":
      return t("Orange");
    case "pink":
      return t("Pink");
    case "purple":
      return t("Purple");
    case "blue":
      return t("Blue");
    case "lightBlue":
      return t("Light blue");
    case "green":
      return t("Green");
    case "white":
      return t("White");
    case "black":
      return t("Black");
  }
}

export function thicknessName(thickness: PostThickness): string {
  switch (thickness) {
    case "thin":
      return t("Thin");
    case "medium":
      return t("Medium");
    case "thick":
      return t("Thick");
  }
}
