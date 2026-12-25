/**
 * The video of a workout at the gym (TASK-669 part B1, ADR-0487): the card
 * shared of the workout building itself, picture by picture, and never
 * more than the card shows. The whole file runs with the phone in the
 * light tone: the video must not follow it.
 */
import type { GymSession, GymSet } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import { createElement } from "react";
import { StyleSheet } from "react-native";

import type { BodyProfile } from "../body/bodyProfile";
import type { Language } from "../i18n/languages";
import { HEART_POINTS } from "../intro/heartLine";
import { VIDEO_PAGE } from "../share/videoPage";
import {
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_SECONDS,
  VIDEO_WIDTH,
  type VideoOp,
  type VideoScene,
} from "../share/videoScene";
import { NIGHT } from "../share/videoStyle";
import { color, font } from "../theme/tokens";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { GYM_EXERCISES } from "./catalog";
import { partsOf } from "./figureParts";
import { GYM_SHARE_HALO, GYM_SHARE_NUMBER_COLOUR } from "./GymShareCard";
import {
  GYM_CARD_WIDTH,
  GYM_SHARE_ROWS,
  gymCardHeight,
  gymShareCard,
  type GymShareCardModel,
} from "./gymShareModel";
import {
  blockPieces,
  type BlockPiece,
  type Box,
  climbing,
  edgePoints,
  emsOf,
  GYM_VIDEO_BODY,
  GYM_VIDEO_COLORS,
  GYM_VIDEO_FORMAT,
  GYM_VIDEO_POINT,
  GYM_VIDEO_S,
  type GymVideo,
  gymVideoPlan,
  gymVideoScene,
  gymVideoSheet,
  litMuscles,
} from "./gymVideo";
import { moveOf } from "./moves";
import { BODY_BOX, MUSCLE_ZONES, MuscleMap, placeShape, type Shape } from "./MuscleMap";
import { MUSCLE_SIDE } from "./muscles";
import { tintOver } from "../ui/tint";

// The phone's tone: light. Nothing is set yet when the files above load,
// so the default is inside the factory.
jest.mock("../theme/tone", () => {
  const actual = jest.requireActual<typeof import("../theme/tone")>("../theme/tone");
  return {
    ...actual,
    loadToneChoice: () => ({ ...actual.DEFAULT_TONE, tone: "light" }),
  };
});

const YEAR = 2026;
const BODY: BodyProfile = { sex: "male", weightKg: 80, heightCm: 180, birthYear: 1990 };
const DURATION_S = 3_480;

function load(exercise: string, reps: number, kg: number, at: number): GymSet {
  return { exercise, kind: "load", reps, load_kg: kg, at_s: at, live: true };
}

/** Seven exercises: the bench with four sets, the plank with one, and one
 * the runner named. */
const SETS: GymSet[] = [
  load("bench_press", 8, 60, 0),
  load("bench_press", 8, 70, 60),
  load("bench_press", 5, 80, 120),
  load("bench_press", 6, 80, 180),
  load("incline_bench_press", 10, 50, 240),
  load("incline_bench_press", 10, 55, 300),
  { exercise: "plank", kind: "timed", duration_s: 90, at_s: 360, live: true },
  load("lat_pulldown", 12, 45, 420),
  load("back_squat", 5, 100, 480),
  load("deadlift", 5, 120, 540),
  { name: "My own move", kind: "bodyweight", reps: 12, at_s: 600, live: true },
];

function session(over: Partial<GymSession> = {}): GymSession {
  return {
    id: "key12345",
    started_at: "2026-12-22T17:00:00Z",
    duration_s: DURATION_S,
    rests: 0,
    rest_s: 0,
    show_exercises: true,
    sets: SETS,
    ...over,
  };
}

/** The card the video is made from, as the share page would ask for it. */
function cardOf(
  from: GymSession | null,
  language: Language = "en",
  durationS = DURATION_S,
): GymShareCardModel {
  return gymShareCard({
    session: from,
    durationS,
    format: GYM_VIDEO_FORMAT,
    body: BODY,
    year: YEAR,
    units: "km",
    language,
  });
}

function videoOf(card: GymShareCardModel, over: Partial<GymVideo> = {}): GymVideo {
  return {
    name: "luca",
    day: "Tue 22 Dec 2026",
    title: "Push day",
    card,
    durationS: DURATION_S,
    ...over,
  };
}

const FULL = cardOf(session({ heart_avg_bpm: 128, heart_shown: true }));
const HIDDEN = cardOf(
  session({ show_exercises: false, heart_avg_bpm: 128, heart_shown: true }),
);

type Text = Extract<VideoOp, { k: "text" }>;
type Line = Extract<VideoOp, { k: "line" }>;
type Rect = Extract<VideoOp, { k: "rect" }>;

/** The picture `seconds` into the video. */
function at(scene: VideoScene, seconds: number): VideoOp[] {
  const frame = scene.frames[Math.round(seconds * VIDEO_FPS)];
  if (frame === undefined) {
    throw new Error(`no picture at ${seconds} s`);
  }
  return frame;
}

function textsOf(ops: readonly VideoOp[]): Text[] {
  return ops.filter((op): op is Text => op.k === "text");
}

function said(ops: readonly VideoOp[]): string[] {
  return textsOf(ops).map((op) => op.text);
}

/** The words written with `text`, whole (alpha 1) or not. */
function word(ops: readonly VideoOp[], text: string): Text {
  const found = textsOf(ops).find((op) => op.text === text);
  if (found === undefined) {
    throw new Error(`«${text}» is not in ${JSON.stringify(said(ops))}`);
  }
  return found;
}

/** The colours' names an op asks for. */
function rolesOf(op: VideoOp): string[] {
  if (op.k === "dot") {
    return op.ring > 0 ? [op.fill, op.ringColor] : [op.fill];
  }
  return op.k === "rect" || op.k === "line" || op.k === "text" ? [op.color] : [];
}

function inRole(ops: readonly VideoOp[], role: string): VideoOp[] {
  return ops.filter((op) => rolesOf(op).includes(role));
}

// The scenes most tests look at are made here, once.
const FULL_SCENE = gymVideoScene(videoOf(FULL));
const HIDDEN_SCENE = gymVideoScene(videoOf(HIDDEN));
const FULL_TEXT = JSON.stringify(FULL_SCENE);
const NO_TITLE_SCENE = gymVideoScene(videoOf(FULL, { title: null }));
/** A workout saved with no exercise at all, its exercises shown. */
const EMPTY = cardOf(session({ sets: [] }));
const EMPTY_SCENE = gymVideoScene(videoOf(EMPTY));
/** The five longest names German has, two sets each, and a long title. */
const LONGEST = [...GYM_EXERCISES]
  .sort((a, b) => b.names.de.length - a.names.de.length)
  .slice(0, 5);
const GERMAN = cardOf(
  session({
    sets: LONGEST.flatMap((exercise, index) => [
      load(exercise.key, 8, 100, index * 120),
      load(exercise.key, 8, 120, index * 120 + 60),
    ]),
    heart_avg_bpm: 128,
    heart_shown: true,
  }),
  "de",
);
const GERMAN_SCENE = gymVideoScene(
  videoOf(GERMAN, { title: "Oberkörper und Rumpf am Dienstag" }),
);
/** One exercise and no body: a figure alone on its row. */
const ONE_ROW: GymShareCardModel = {
  ...FULL,
  worked: null,
  rows: FULL.rows.slice(0, 1),
  more: 0,
};
const ONE_ROW_SCENE = gymVideoScene(videoOf(ONE_ROW));

describe("the video's format", () => {
  it("is a vertical video of twelve seconds, as the run's", () => {
    expect(FULL_SCENE.width).toBe(VIDEO_WIDTH);
    expect(FULL_SCENE.height).toBe(VIDEO_HEIGHT);
    expect(FULL_SCENE.fps).toBe(VIDEO_FPS);
    expect(VIDEO_SECONDS).toBe(12);
    expect(FULL_SCENE.frames).toHaveLength(VIDEO_SECONDS * VIDEO_FPS);
    expect(HIDDEN_SCENE.frames).toHaveLength(VIDEO_SECONDS * VIDEO_FPS);
    expect(FULL_SCENE.map).toBeNull();
    expect(FULL_SCENE.character).toBeNull();
  });

  it("is the card three times as large: 360 × 640 points in 1080 × 1920", () => {
    expect(GYM_VIDEO_FORMAT).toBe("story");
    expect(GYM_VIDEO_POINT * GYM_CARD_WIDTH).toBe(VIDEO_WIDTH);
    expect(GYM_VIDEO_POINT * gymCardHeight(GYM_VIDEO_FORMAT)).toBe(VIDEO_HEIGHT);
  });

  it("gives the same pictures for the same workout: no clock, nothing at random", () => {
    // As text: two scenes compared thing by thing take seconds.
    expect(JSON.stringify(gymVideoScene(videoOf(FULL))) === FULL_TEXT).toBe(true);
    expect(
      JSON.stringify(gymVideoScene(videoOf(HIDDEN))) === JSON.stringify(HIDDEN_SCENE),
    ).toBe(true);
  });

  it("stays light enough to hand to the page", () => {
    // The whole scene goes to the page as text. This one is near the
    // largest a card gives (five exercises, four numbers, both bodies):
    // 2.3 million letters, where a stretching routine's has 1.1.
    expect(FULL_TEXT.length).toBeLessThan(3_000_000);
    expect(JSON.stringify(GERMAN_SCENE).length).toBeLessThan(3_000_000);
  });
});

/** The lines and the things of `scene` the page could not draw. Hundreds of
 * thousands of things: looked at here, held once by the test. */
function wrongIn(scene: VideoScene): { paths: number[][]; ops: VideoOp[] } {
  return {
    paths: scene.paths.filter(
      (path) =>
        path.length < 4 ||
        path.length % 2 !== 0 ||
        !path.every((value) => Number.isFinite(value)),
    ),
    ops: scene.frames.flat().filter((op) => {
      const numbers = Object.values(op).filter(
        (value): value is number => typeof value === "number",
      );
      return !(
        op.alpha > 0 &&
        op.alpha <= 1 &&
        numbers.every((value) => Number.isFinite(value)) &&
        (op.k !== "line" || (scene.paths[op.path] !== undefined && op.width > 0)) &&
        (op.k !== "dot" || op.r > 0) &&
        (op.k !== "rect" || (op.w > 0 && op.h > 0)) &&
        (op.k !== "text" || (op.size > 0 && op.maxWidth > 0 && op.text !== ""))
      );
    }),
  };
}

/** The words of `scene` that leave the picture, in any of its pictures. */
function outsideIn(scene: VideoScene): Text[] {
  return textsOf(scene.frames.flat()).filter((op) => {
    const left = op.align === "center" ? op.x - op.maxWidth / 2 : op.x;
    return (
      left < 0 ||
      left + op.maxWidth > VIDEO_WIDTH ||
      op.y < 0 ||
      op.y + op.size * 1.2 * op.lines > VIDEO_HEIGHT
    );
  });
}

describe("what the page is asked to draw", () => {
  // A whole workout, one with its exercises hidden, one with no exercise at
  // all and one with the longest names German has.
  const scenes = {
    full: FULL_SCENE,
    hidden: HIDDEN_SCENE,
    empty: EMPTY_SCENE,
    german: GERMAN_SCENE,
  };

  it("is only squares, lines, dots and words, which the page draws already", () => {
    for (const scene of Object.values(scenes)) {
      const kinds = new Set(scene.frames.flat().map((op) => op.k));
      expect([...kinds].sort()).toEqual(["dot", "line", "rect", "text"]);
      for (const kind of kinds) {
        expect(VIDEO_PAGE).toContain(`op.k === "${kind}"`);
      }
    }
  });

  it.each(Object.keys(scenes) as (keyof typeof scenes)[])(
    "is a scene the page can draw, whole: %s",
    (name) => {
      const scene = scenes[name];
      expect(scene.frames).toHaveLength(VIDEO_SECONDS * VIDEO_FPS);
      expect(scene.frames.every((frame) => frame.length > 0)).toBe(true);
      expect(wrongIn(scene)).toEqual({ paths: [], ops: [] });
      // No word leaves the picture, in any of them.
      expect(outsideIn(scene)).toEqual([]);
      // Only colours the scene has.
      const colors: Record<string, string> = scene.colors;
      const asked = new Set(scene.frames.flat().flatMap(rolesOf));
      expect([...asked].filter((role) => colors[role] === undefined)).toEqual([]);
      // The same again, and it ends on the logo.
      const last = scene.frames[scene.frames.length - 1] ?? [];
      expect(said(last)).toEqual(["MuW", "getmuw.app"]);
    },
  );

  it("with no exercise at all: the dumbbell beside the numbers, no row and no «more»", () => {
    expect(EMPTY).toMatchObject({ exercises: true, worked: null, rows: [], more: 0 });
    expect(EMPTY.numbers[0]?.key).toBe("time");
    const settled = at(EMPTY_SCENE, 9.2);
    expect(said(settled)).toEqual([
      "L",
      "luca",
      "Gym · Tue 22 Dec 2026",
      "MuW",
      "Push day",
      ...EMPTY.numbers.flatMap((number) => [number.label, number.value]),
      "getmuw.app",
    ]);
    const all = EMPTY_SCENE.frames.flat();
    for (const role of ["muscle", "strong", "surface", "raised", "lifted", "heart"]) {
      expect(inRole(all, role)).toEqual([]);
    }
    // A bar and two plates a side, in the yellow, where the bodies would be.
    const bell = inRole(settled, "accent").filter((op): op is Line => op.k === "line");
    expect(bell).toHaveLength(5);
    const sheet = gymVideoSheet(EMPTY);
    expect(sheet.figure.left).toBe(sheet.left);
    expect(sheet.numbers.left).toBeGreaterThan(sheet.figure.left + sheet.figure.height);
    expect(sheet.numbers.centred).toBe(false);
    // The site comes sooner: there is no list to wait for.
    expect(gymVideoPlan(EMPTY).rows).toEqual([]);
    expect(gymVideoPlan(EMPTY).foot).toBeLessThan(gymVideoPlan(FULL).foot);
  });

  it("writes its lines as round as the page draws them: round ends, round bends", () => {
    // A turned block is a thick line only because of these two.
    expect(VIDEO_PAGE).toContain('g.lineCap = "round"');
    expect(VIDEO_PAGE).toContain('g.lineJoin = "round"');
  });
});

describe("the colours", () => {
  it("are the night's, whatever tone the phone is in", () => {
    expect(color.background).not.toBe(NIGHT.background);
    expect(FULL_SCENE.colors).toBe(GYM_VIDEO_COLORS);
    expect(FULL_SCENE.colors).toMatchObject({
      paper: NIGHT.background,
      ink: NIGHT.text,
      muted: NIGHT.textMuted,
      faint: NIGHT.textFaint,
      accent: NIGHT.accent,
      onAccent: NIGHT.onAccent,
      dot: NIGHT.text,
      scrim: NIGHT.scrim,
      surface: NIGHT.surface,
      raised: NIGHT.surfaceRaised,
      border: NIGHT.border,
      strong: NIGHT.borderStrong,
    });
  });

  it("are the Feed's for the data, as on the card: muscles, time, energy, kilograms, heart rate", () => {
    const colors: Record<string, string> = FULL_SCENE.colors;
    expect(colors.muscle).toBe(NIGHT.muscle);
    expect(colors.time).toBe(NIGHT.readiness.easy);
    expect(colors.energy).toBe(NIGHT.energy);
    expect(colors.lifted).toBe(NIGHT.readiness.train);
    expect(colors.heart).toBe(NIGHT.readiness.heart);
    for (const [key, colour] of Object.entries(GYM_SHARE_NUMBER_COLOUR)) {
      expect(colors[key]).toBe(colour);
    }
    // Each number is written in its own.
    const settled = at(FULL_SCENE, 9.2);
    for (const number of FULL.numbers) {
      expect(word(settled, number.value).color).toBe(number.key);
      expect(word(settled, number.label).color).toBe("muted");
    }
  });

  it("has a colour for every role an op asks for, and none written by hand", () => {
    const palette = new Set<string>();
    const open = (group: object) => {
      for (const value of Object.values(group)) {
        if (typeof value === "string") {
          palette.add(value);
        } else if (typeof value === "object" && value !== null) {
          open(value);
        }
      }
    };
    open(NIGHT);
    for (const colour of Object.values(FULL_SCENE.colors)) {
      expect(palette.has(colour)).toBe(true);
    }
    const colors: Record<string, string> = FULL_SCENE.colors;
    for (const scene of [FULL_SCENE, HIDDEN_SCENE]) {
      const asked = new Set(scene.frames.flat().flatMap(rolesOf));
      for (const role of asked) {
        expect(colors[role]).toBeDefined();
      }
    }
    // The card's own roles are really used.
    const asked = new Set(FULL_SCENE.frames.flat().flatMap(rolesOf));
    for (const role of ["muscle", "time", "energy", "lifted", "heart", "surface"]) {
      expect(asked.has(role)).toBe(true);
    }
  });

  it("reach the page by their name: the page takes any role of the scene's colours", () => {
    // If the page ever keeps a closed list of roles, the card's own colours
    // would turn into the ink: this line is what the video stands on.
    expect(VIDEO_PAGE).toContain("return scene.colors[role] || scene.colors.ink;");
  });

  it("has the card's halo: the yellow over the ground, at the top", () => {
    const [halo] = at(FULL_SCENE, 0);
    expect(halo).toMatchObject({ k: "dot", fill: "accent", alpha: HERO_HALO_SHARE });
    expect(tintOver(NIGHT.accent, NIGHT.background, HERO_HALO_SHARE)).toBe(
      GYM_SHARE_HALO,
    );
    // In every picture, under everything.
    for (const frame of FULL_SCENE.frames) {
      expect(frame[0]).toEqual(halo);
    }
  });
});

describe("the opening", () => {
  const heart = (seconds: number) =>
    at(FULL_SCENE, seconds).find((op): op is Line => op.k === "line" && op.path === 0);

  it("starts on the ground alone", () => {
    expect(at(FULL_SCENE, 0)).toHaveLength(1);
  });

  it("draws the logo's heart, in the yellow", () => {
    expect(FULL_SCENE.paths[0]).toHaveLength(HEART_POINTS.length * 2);
    const early = heart(0.3);
    const later = heart(0.7);
    const whole = heart(1.2);
    expect(early?.color).toBe("accent");
    expect(early?.upTo).toBeGreaterThan(0);
    expect(later?.upTo).toBeGreaterThan(early?.upTo ?? 0);
    expect(whole?.upTo).toBeGreaterThan(later?.upTo ?? 0);
    // In the middle of the picture, a third of it wide.
    const xs = (FULL_SCENE.paths[0] ?? []).filter((_, index) => index % 2 === 0);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(VIDEO_WIDTH, 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(VIDEO_WIDTH / 3, 0);
  });

  it("brings the title, then who, what and how long", () => {
    expect(said(at(FULL_SCENE, 0.3))).toEqual([]);
    expect(said(at(FULL_SCENE, 0.7))).toEqual(["Push day"]);
    const whole = at(FULL_SCENE, 1.4);
    expect(said(whole)).toEqual(["Push day", "luca · Gym · 58 min"]);
    expect(word(whole, "Push day")).toMatchObject({
      alpha: 1,
      align: "center",
      x: VIDEO_WIDTH / 2,
      color: "ink",
      weight: Number(font.display.fontWeight),
      size: font.display.fontSize * GYM_VIDEO_POINT,
    });
    expect(word(whole, "luca · Gym · 58 min").color).toBe("muted");
    // Coming up: lower and fainter before.
    expect(word(at(FULL_SCENE, 0.7), "Push day").y).toBeGreaterThan(
      word(whole, "Push day").y,
    );
    expect(word(at(FULL_SCENE, 0.7), "Push day").alpha).toBeLessThan(1);
  });

  it("without a title says «Gym» once, not twice", () => {
    expect(said(at(NO_TITLE_SCENE, 1.4))).toEqual(["Gym", "luca · 58 min"]);
  });

  it("makes a longer title smaller rather than cut it", () => {
    const longer = "Legs and core";
    const title = word(
      at(gymVideoScene(videoOf(FULL, { title: longer })), 1.4),
      longer,
    );
    expect(title.size).toBeLessThan(font.display.fontSize * GYM_VIDEO_POINT);
    expect(title.size).toBeGreaterThanOrEqual(font.title.fontSize * GYM_VIDEO_POINT);
    expect(title.lines).toBe(1);
    expect(emsOf(longer) * title.size).toBeLessThanOrEqual(title.maxWidth + 1);
  });

  it("writes a long title on two lines, never smaller than a page's title", () => {
    const long = "Allenamento completo di gambe e spalle";
    const scene = gymVideoScene(videoOf(FULL, { title: long }));
    const title = word(at(scene, 1.4), long);
    expect(title.size).toBe(font.title.fontSize * GYM_VIDEO_POINT);
    expect(title.lines).toBe(2);
    expect(emsOf(long) * title.size).toBeLessThanOrEqual(2 * title.maxWidth);
    // Who and how long go a line lower, under both.
    const under = word(at(scene, 1.4), "luca · Gym · 58 min");
    const short = word(at(FULL_SCENE, 1.4), "luca · Gym · 58 min");
    expect(under.y - short.y).toBeCloseTo(title.size * 1.2, 0);
    expect(under.y).toBeGreaterThan(title.y + 2 * title.size * 1.2);
  });

  it("gives way to the card", () => {
    expect(heart(1.7)?.alpha).toBeLessThan(1);
    expect(heart(2)).toBeUndefined();
    expect(said(at(FULL_SCENE, 2))).not.toContain("luca · Gym · 58 min");
  });
});

describe("the card building itself", () => {
  const sheet = gymVideoSheet(FULL);
  const plan = gymVideoPlan(FULL);

  it("first says who, what and when, with the logo, then the title", () => {
    const frame = at(FULL_SCENE, 2.5);
    expect(said(frame)).toEqual([
      "L",
      "luca",
      "Gym · Tue 22 Dec 2026",
      "MuW",
      "Push day",
    ]);
    expect(word(frame, "L").color).toBe("onAccent");
    expect(word(frame, "Gym · Tue 22 Dec 2026").color).toBe("muted");
    expect(word(frame, "Push day")).toMatchObject({
      x: sheet.left,
      y: sheet.title.top,
      size: font.title.fontSize * GYM_VIDEO_POINT,
      weight: Number(font.title.fontWeight),
      align: "left",
    });
    // The logo: its square, the heart on it, the start dot in its ring.
    const badge = frame.find((op): op is Rect => op.k === "rect");
    expect(badge).toMatchObject({ color: "accent", alpha: 1 });
    expect(inRole(frame, "onAccent").some((op) => op.k === "line")).toBe(true);
    expect(
      frame.some((op) => op.k === "dot" && op.ring > 0 && op.ringColor === "onAccent"),
    ).toBe(true);
  });

  it("without a title says «Gym» as the title and the day alone under the name", () => {
    const frame = at(NO_TITLE_SCENE, 2.5);
    expect(said(frame)).toEqual(["L", "luca", "Tue 22 Dec 2026", "MuW", "Gym"]);
  });

  it("draws the two bodies, the front first, before any muscle lights", () => {
    const edges = (seconds: number) =>
      inRole(at(FULL_SCENE, seconds), "strong").filter(
        (op): op is Line => op.k === "line",
      );
    expect(edges(2.05)).toEqual([]);
    // Only the front, part of the way round.
    const first = edges(2.2);
    expect(first).toHaveLength(GYM_VIDEO_BODY.length);
    expect(first.every((op) => op.upTo < 10_000)).toBe(true);
    // Both whole; the back of the head is hair, filled.
    const whole = at(FULL_SCENE, 2.69);
    expect(edges(2.69)).toHaveLength(2 * GYM_VIDEO_BODY.length);
    expect(inRole(whole, "strong").filter((op) => op.k === "dot")).toHaveLength(1);
    expect(inRole(whole, "muscle")).toEqual([]);
  });

  it("lights the muscles one at a time: the front then the back, the main ones filled, those that help outlined", () => {
    if (FULL.worked === null) {
      throw new Error("no muscles");
    }
    const lit = litMuscles(FULL.worked);
    expect(lit.length).toBeGreaterThan(3);
    // The front first, and on each side the main ones first.
    const order = lit.map((one) => `${one.side}-${one.main ? "main" : "also"}`);
    expect(order).toEqual(
      [...order].sort((a, b) => {
        const rank = ["front-main", "front-also", "back-main", "back-also"];
        return rank.indexOf(a) - rank.indexOf(b);
      }),
    );
    expect(lit.every((one) => MUSCLE_SIDE[one.muscle] === one.side)).toBe(true);
    expect(plan.muscles).toHaveLength(lit.length);
    expect(plan.muscles[0]).toBe(GYM_VIDEO_S.muscles);
    // One more right after each of its moments, never one fewer.
    const shapes = (seconds: number) =>
      inRole(at(FULL_SCENE, seconds), "muscle").length;
    let before = 0;
    for (const moment of plan.muscles) {
      const now = shapes(moment + 0.05);
      expect(now).toBeGreaterThan(before);
      before = now;
    }
    expect(shapes(GYM_VIDEO_S.muscles)).toBe(0);
    // All of them, before the numbers come.
    const last = plan.muscles[plan.muscles.length - 1] ?? 0;
    expect(last + GYM_VIDEO_S.muscleTakes).toBeLessThanOrEqual(
      GYM_VIDEO_S.count[0] + 0.1,
    );
    const all = lit.reduce((sum, one) => sum + MUSCLE_ZONES[one.muscle].length, 0);
    expect(shapes(5)).toBeGreaterThanOrEqual(all);
    expect(shapes(9.2)).toBe(shapes(5));
  });

  it("lights many muscles sooner apart, so all are lit when the numbers come", () => {
    const many = {
      ...FULL,
      worked: { primary: [...Object.keys(MUSCLE_SIDE)], secondary: [] },
    };
    const moments = gymVideoPlan(many as GymShareCardModel).muscles;
    expect(moments.length).toBeGreaterThan(20);
    expect(moments[moments.length - 1]).toBeLessThanOrEqual(GYM_VIDEO_S.musclesLast);
    expect((moments[1] ?? 0) - (moments[0] ?? 0)).toBeLessThan(GYM_VIDEO_S.muscleStep);
    // A few keep the mock-up's pace.
    const few = gymVideoPlan({
      ...FULL,
      worked: { primary: ["chest", "triceps"], secondary: [] },
    }).muscles;
    expect(few).toHaveLength(2);
    expect(few[0]).toBe(GYM_VIDEO_S.muscles);
    expect((few[1] ?? 0) - (few[0] ?? 0)).toBeCloseTo(GYM_VIDEO_S.muscleStep);
  });

  it("brings the numbers, then counts them up to the card's own", () => {
    expect(said(at(FULL_SCENE, 4.2))).not.toContain("Time");
    // One after the other, each in its place on the card.
    const labels = FULL.numbers.map((number) => number.label);
    expect(labels).toEqual(["Time", "Energy", "Lifted", "Avg heart rate"]);
    const come = (seconds: number) =>
      labels.filter((label) => said(at(FULL_SCENE, seconds)).includes(label));
    expect(come(4.45)).toEqual(labels.slice(0, 2));
    expect(come(4.8)).toEqual(labels);
    // Half way: less than the card's, in the card's words.
    const half = said(at(FULL_SCENE, 5));
    const figure = (texts: readonly string[], unit: RegExp) =>
      Number(texts.find((text) => unit.test(text))?.replace(/\D+$/, ""));
    const whole = FULL.numbers.map((number) => number.value);
    expect(figure(whole, / kg$/)).toBe(4610);
    for (const unit of [/ min$/, / kcal$/, / kg$/, / bpm$/]) {
      expect(figure(half, unit)).toBeGreaterThan(0);
      expect(figure(half, unit)).toBeLessThan(figure(whole, unit));
    }
    // Never down, and at the end the card's own words.
    let before = 0;
    for (let seconds = 4.7; seconds <= 7; seconds += 0.1) {
      const now = figure(said(at(FULL_SCENE, seconds)), / kg$/);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
    const counted = said(at(FULL_SCENE, GYM_VIDEO_S.count[1]));
    for (const number of FULL.numbers) {
      expect(counted).toContain(number.value);
      expect(counted).toContain(number.label);
    }
  });

  it("brings the exercises one after the other, from the side, the best set on the yellow", () => {
    expect(FULL.rows).toHaveLength(GYM_SHARE_ROWS[GYM_VIDEO_FORMAT]);
    expect(plan.rows).toEqual([7, 7.3, 7.6, 7.9, 8.2]);
    const names = FULL.rows.map((row) => row.name);
    const shown = (seconds: number) =>
      names.filter((name) => said(at(FULL_SCENE, seconds)).includes(name));
    expect(shown(6.95)).toEqual([]);
    expect(shown(7.2)).toEqual(names.slice(0, 1));
    expect(shown(7.75)).toEqual(names.slice(0, 3));
    expect(shown(8.7)).toEqual(names);
    // From the right, into its place.
    const first = names[0] ?? "";
    expect(word(at(FULL_SCENE, 7.1), first).x).toBeGreaterThan(
      word(at(FULL_SCENE, 8.7), first).x,
    );
    expect(word(at(FULL_SCENE, 7.1), first).alpha).toBeLessThan(1);
    // Each with its sets and its best one: marked on the yellow, a set
    // alone on the grey.
    const settled = at(FULL_SCENE, 9.2);
    for (const row of FULL.rows) {
      const best = word(settled, row.best);
      expect(best.color).toBe(row.marked ? "onAccent" : "muted");
      const pill = settled.find(
        (op): op is Rect =>
          op.k === "rect" &&
          op.x < best.x &&
          best.x < op.x + op.w &&
          op.y < best.y &&
          best.y < op.y + op.h &&
          op.h < 100,
      );
      expect(pill?.color).toBe(row.marked ? "accent" : "raised");
      if (row.count !== null) {
        expect(word(settled, row.count).color).toBe("muted");
      }
    }
    expect(FULL.rows.some((row) => row.marked)).toBe(true);
    expect(FULL.rows.some((row) => !row.marked)).toBe(true);
  });

  it("ends with «+ N more» and getmuw.app with the logo, nothing over anything", () => {
    expect(FULL.more).toBe(2);
    expect(plan.more).toBe(8.5);
    expect(plan.foot).toBe(8.7);
    expect(said(at(FULL_SCENE, 8.45))).not.toContain("+ 2 more");
    const settled = at(FULL_SCENE, 9.2);
    expect(word(settled, "+ 2 more")).toMatchObject({ color: "muted", alpha: 1 });
    expect(word(settled, "getmuw.app")).toMatchObject({ color: "muted", alpha: 1 });
    // The list ends above the site.
    const lastRow = sheet.rows.top + 5 * sheet.rows.height + 4 * sheet.rows.gap;
    expect(sheet.more.top).toBeGreaterThanOrEqual(lastRow);
    expect(sheet.more.top + sheet.more.height).toBeLessThanOrEqual(sheet.foot.top);
    expect(sheet.foot.top + sheet.foot.height).toBeLessThanOrEqual(VIDEO_HEIGHT);
    // The numbers beside the bodies, not over them.
    expect(sheet.numbers.left).toBeGreaterThan(
      sheet.figure.left + (2 * sheet.figure.height * BODY_BOX.width) / BODY_BOX.height,
    );
    expect(sheet.numbers.left + 2 * sheet.numbers.cell.width).toBeLessThanOrEqual(
      sheet.left + sheet.wide + 0.5,
    );
  });

  it("shows everything the card shows, and nothing else", () => {
    const expected = [
      "L",
      "luca",
      "Gym · Tue 22 Dec 2026",
      "MuW",
      "Push day",
      ...FULL.numbers.flatMap((number) => [number.label, number.value]),
      ...FULL.rows.flatMap((row) =>
        row.count === null ? [row.name, row.best] : [row.name, row.count, row.best],
      ),
      "+ 2 more",
      "getmuw.app",
    ];
    expect(said(at(FULL_SCENE, 9.2))).toEqual(expected);
    // Nothing the approved card dropped.
    const ever = new Set(FULL_SCENE.frames.flatMap(said));
    for (const text of ever) {
      expect(text).not.toMatch(/New level|Made with/i);
    }
  });

  it("keeps every word inside the picture, and the names clear of their sets", () => {
    const settled = at(FULL_SCENE, 9.2);
    for (const op of textsOf(settled)) {
      const left = op.align === "center" ? op.x - op.maxWidth / 2 : op.x;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + op.maxWidth).toBeLessThanOrEqual(VIDEO_WIDTH);
      expect(op.lines).toBe(1);
      expect(op.maxWidth).toBeGreaterThan(0);
    }
    for (const row of FULL.rows) {
      const name = word(settled, row.name);
      const next = word(settled, row.count ?? row.best);
      expect(name.x + name.maxWidth).toBeLessThan(next.x - next.maxWidth / 2 + 1);
    }
  });

  it("leaves with the logo coming", () => {
    expect(word(at(FULL_SCENE, 9.7), "Push day").alpha).toBeLessThan(1);
    expect(said(at(FULL_SCENE, 10))).not.toContain("Push day");
  });
});

describe("the exercises' figures", () => {
  it("are the app's own, part for part, and do their move", () => {
    const bench = moveOf("bench_press");
    if (bench === null) {
      throw new Error("no bench");
    }
    const parts = partsOf(bench);
    const only = ONE_ROW_SCENE;
    // What a row with a figure draws beyond its two grounds, its words and
    // its pill: the figure's parts, each one thing.
    const drawn = (seconds: number) =>
      at(only, seconds).filter(
        (op) =>
          (op.k === "line" || op.k === "dot") &&
          rolesOf(op).every((role) =>
            ["ink", "faint", "strong", "border", "muted"].includes(role),
          ),
      );
    const still = drawn(9);
    // The dumbbell in the bodies' place is yellow, and so is the load.
    expect(still.length).toBeGreaterThanOrEqual(
      parts.filter((p) => p.shade !== "load").length,
    );
    expect(still.length).toBeLessThanOrEqual(parts.length);
    // It moves: the same parts, elsewhere, a moment later.
    const later = drawn(9.3);
    expect(later).toHaveLength(still.length);
    expect(later).not.toEqual(still);
    // Inside its square on the row.
    const sheet = gymVideoSheet(ONE_ROW);
    for (const op of still) {
      if (op.k === "dot") {
        expect(op.y).toBeGreaterThan(sheet.rows.top);
        expect(op.y).toBeLessThan(sheet.rows.top + sheet.rows.height);
        expect(op.x).toBeLessThan(sheet.left + 150);
      }
    }
  });

  it("gives an exercise the runner named the dumbbell, as the card", () => {
    const named = FULL.rows.find((row) => row.exercise === undefined);
    const own = cardOf(
      session({
        sets: [
          { name: "My own move", kind: "bodyweight", reps: 12, at_s: 0, live: true },
        ],
      }),
    );
    expect(named).toBeUndefined();
    expect(own.rows).toHaveLength(1);
    expect(own.rows[0]?.exercise).toBeUndefined();
    const scene = gymVideoScene(videoOf(own));
    const settled = at(scene, 9.2);
    expect(said(settled)).toContain("My own move");
    // No body: the large dumbbell in the yellow, the small one in the grey.
    expect(inRole(settled, "strong")).toEqual([]);
    expect(inRole(settled, "muscle")).toEqual([]);
    expect(inRole(settled, "accent").filter((op) => op.k === "line")).toHaveLength(5);
    expect(inRole(settled, "muted").filter((op) => op.k === "line")).toHaveLength(5);
  });
});

describe("the ending", () => {
  it("is the heart whole, «MuW» and getmuw.app, still to the last picture", () => {
    const last = FULL_SCENE.frames[FULL_SCENE.frames.length - 1] ?? [];
    expect(said(last)).toEqual(["MuW", "getmuw.app"]);
    expect(last).toHaveLength(4);
    expect(last.every((op) => op.alpha === 1 || op.alpha === HERO_HALO_SHARE)).toBe(
      true,
    );
    const heart = last.find((op): op is Line => op.k === "line");
    expect(heart).toMatchObject({ path: 0, color: "accent" });
    expect(heart?.upTo).toBeGreaterThan(10_000);
    expect(word(last, "MuW")).toMatchObject({ align: "center", color: "ink" });
    expect(word(last, "getmuw.app").color).toBe("muted");
    // Still for the last second and a half.
    expect(at(FULL_SCENE, 10.5)).toEqual(last);
    expect(at(HIDDEN_SCENE, 11.9)).toEqual(last);
  });

  it("comes in a little smaller and grows", () => {
    const coming = at(FULL_SCENE, 9.9);
    const whole = at(FULL_SCENE, 11);
    expect(word(coming, "MuW").alpha).toBeLessThan(1);
    expect(word(coming, "MuW").size).toBeLessThan(word(whole, "MuW").size);
    expect(word(coming, "MuW").size).toBeGreaterThan(word(whole, "MuW").size * 0.9);
    // Not before the card has started to go.
    const centred = (seconds: number) =>
      textsOf(at(FULL_SCENE, seconds))
        .filter((op) => op.align === "center")
        .map((op) => op.text);
    expect(centred(9.65)).toEqual(centred(9.2));
    expect(centred(9.8)).toEqual([...centred(9.2), "MuW", "getmuw.app"]);
    expect(centred(9.9)).toEqual(["MuW", "getmuw.app"]);
  });

  it("has two seconds more than the mock-up: one for the numbers, one for the logo", () => {
    expect(GYM_VIDEO_S.count[1] - GYM_VIDEO_S.count[0]).toBeCloseTo(1.5 + 1);
    expect(VIDEO_SECONDS - GYM_VIDEO_S.ending[0]).toBeCloseTo(1.3 + 1);
  });
});

describe("with the exercises hidden", () => {
  const settled = at(HIDDEN_SCENE, 8);

  it("shows the time and the heart rate alone, as the post", () => {
    expect(HIDDEN.exercises).toBe(false);
    expect(said(settled)).toEqual([
      "L",
      "luca",
      "Gym · Tue 22 Dec 2026",
      "MuW",
      "Push day",
      "Time",
      "58 min",
      "Avg heart rate",
      "128 bpm",
      "getmuw.app",
    ]);
  });

  it("never draws a muscle, an exercise, a kilogram or a kcal, in any picture", () => {
    const all = HIDDEN_SCENE.frames.flat();
    for (const role of [
      "muscle",
      "energy",
      "lifted",
      "strong",
      "surface",
      "raised",
      "faint",
      "border",
    ]) {
      expect(inRole(all, role)).toEqual([]);
    }
    for (const text of new Set(HIDDEN_SCENE.frames.flatMap(said))) {
      expect(text).not.toMatch(/kcal|kg|set|more|Bench|Plank|press/i);
    }
    expect(all.some((op) => op.k === "rect" && op.w > 200)).toBe(false);
    expect(gymVideoPlan(HIDDEN)).toMatchObject({ muscles: [], rows: [] });
  });

  it("has the dumbbell in the body's place, in the middle, over the numbers", () => {
    const bell = inRole(settled, "accent").filter((op): op is Line => op.k === "line");
    // A bar and two plates a side.
    expect(bell).toHaveLength(5);
    const sheet = gymVideoSheet(HIDDEN);
    expect(sheet.figure.left + sheet.figure.height / 2).toBe(VIDEO_WIDTH / 2);
    expect(sheet.numbers.top).toBeGreaterThan(sheet.figure.top + sheet.figure.height);
    expect(sheet.numbers.centred).toBe(true);
    expect(word(settled, "58 min")).toMatchObject({ align: "center", color: "time" });
    expect(word(settled, "128 bpm")).toMatchObject({ align: "center", color: "heart" });
    // The two side by side about the middle.
    expect(word(settled, "58 min").x + word(settled, "128 bpm").x).toBe(VIDEO_WIDTH);
  });

  it("brings its numbers right after the dumbbell, and counts them too", () => {
    const plan = gymVideoPlan(HIDDEN);
    expect(plan.numbers[0]).toBe(GYM_VIDEO_S.shortNumbers);
    expect(plan.count).toEqual(GYM_VIDEO_S.shortCount);
    const half = said(at(HIDDEN_SCENE, 3.6));
    expect(half).not.toContain("128 bpm");
    expect(half.some((text) => / bpm$/.test(text))).toBe(true);
    expect(said(at(HIDDEN_SCENE, plan.count[1]))).toContain("128 bpm");
  });

  it("shows the heart rate only when the post does", () => {
    const quiet = cardOf(
      session({ show_exercises: false, heart_avg_bpm: 128, heart_shown: false }),
    );
    const scene = gymVideoScene(videoOf(quiet));
    const ever = new Set(scene.frames.flatMap(said));
    expect([...ever].some((text) => /bpm|heart/i.test(text))).toBe(false);
    expect(inRole(scene.frames.flat(), "heart")).toEqual([]);
    // Alone, the time is in the middle.
    expect(word(at(scene, 8), "58 min").x).toBe(VIDEO_WIDTH / 2);
    // With the exercises shown too.
    const open = gymVideoScene(
      videoOf(cardOf(session({ heart_avg_bpm: 128, heart_shown: false }))),
    );
    expect(inRole(open.frames.flat(), "heart")).toEqual([]);
    expect([...new Set(open.frames.flatMap(said))].some((t) => /bpm/.test(t))).toBe(
      false,
    );
  });

  it("has the time alone until the API has said what the post shows", () => {
    const waiting = cardOf(null);
    const scene = gymVideoScene(videoOf(waiting));
    expect(said(at(scene, 8))).toEqual([
      "L",
      "luca",
      "Gym · Tue 22 Dec 2026",
      "MuW",
      "Push day",
      "Time",
      "58 min",
      "getmuw.app",
    ]);
  });
});

describe("workouts of other sizes", () => {
  it("one exercise: one row, no «more», the site soon after", () => {
    const one = cardOf(session({ sets: [load("bench_press", 8, 60, 0)] }));
    expect(one.rows).toHaveLength(1);
    const plan = gymVideoPlan(one);
    expect(plan.rows).toEqual([7]);
    expect(plan.foot).toBeLessThan(gymVideoPlan(FULL).foot);
    const scene = gymVideoScene(videoOf(one));
    const settled = at(scene, 9.2);
    expect(said(settled)).toContain("Bench press");
    expect(said(settled).some((text) => /more/.test(text))).toBe(false);
    expect(said(settled)).toContain("getmuw.app");
    // One set says it all: no «1 set», and it is not marked.
    expect(word(settled, one.rows[0]?.best ?? "").color).toBe("muted");
  });

  it("many exercises: the card's five, then «+ N more»", () => {
    const sets = GYM_EXERCISES.slice(0, 12).map((exercise, index) =>
      load(exercise.key, 8, 40, index * 60),
    );
    const many = cardOf(session({ sets }));
    expect(many.rows).toHaveLength(5);
    expect(many.more).toBe(7);
    const settled = at(gymVideoScene(videoOf(many)), 9.2);
    expect(said(settled)).toContain("+ 7 more");
    expect(
      textsOf(settled).filter((op) => op.text === many.rows[0]?.best),
    ).toHaveLength(5);
  });

  it("the longest names German has: one line each, cut before the sets, the rows where they were", () => {
    const german = GERMAN;
    expect(Math.min(...LONGEST.map((one) => one.names.de.length))).toBeGreaterThan(24);
    expect(german.rows.map((row) => row.name)).toEqual(
      LONGEST.map((one) => one.names.de),
    );
    const settled = at(GERMAN_SCENE, 9.2);
    const english = gymVideoSheet(FULL);
    expect(gymVideoSheet(german).rows).toEqual(english.rows);
    for (const row of german.rows) {
      const name = word(settled, row.name);
      const count = word(settled, row.count ?? "");
      expect(name.lines).toBe(1);
      // Longer than its room: the page cuts it with its dots.
      expect(emsOf(row.name) * name.size).toBeGreaterThan(name.maxWidth);
      expect(name.x + name.maxWidth).toBeLessThan(count.x - count.maxWidth / 2 + 1);
      // The sets are whole, on a pill as wide as they are.
      const best = word(settled, row.best);
      expect(emsOf(row.best) * best.size).toBeLessThanOrEqual(best.maxWidth + 24);
      expect(best.x + best.maxWidth / 2).toBeLessThan(VIDEO_WIDTH);
    }
  });

  it("a workout of more than an hour: its numbers a little smaller, all alike, none cut", () => {
    const long = cardOf(
      session({ heart_avg_bpm: 128, heart_shown: true }),
      "en",
      3_900,
    );
    expect(long.numbers[0]?.value).toBe("1 h 05 min");
    const settled = at(gymVideoScene(videoOf(long, { durationS: 3_900 })), 9.2);
    const values = long.numbers.map((number) => word(settled, number.value));
    const sizes = new Set(values.map((value) => value.size));
    expect(sizes.size).toBe(1);
    const [size] = [...sizes];
    expect(size).toBeLessThan(font.heading.fontSize * GYM_VIDEO_POINT);
    expect(size).toBeGreaterThan(font.small.fontSize * GYM_VIDEO_POINT);
    for (const value of values) {
      expect(emsOf(value.text) * value.size).toBeLessThanOrEqual(value.maxWidth + 0.5);
    }
    // An hour or less keeps the card's size.
    expect(word(at(FULL_SCENE, 9.2), "58 min").size).toBe(
      font.heading.fontSize * GYM_VIDEO_POINT,
    );
  });
});

describe("a number climbing", () => {
  const [time, energy, lifted, heart] = FULL.numbers;
  if (
    time === undefined ||
    energy === undefined ||
    lifted === undefined ||
    heart === undefined
  ) {
    throw new Error("four numbers");
  }

  it("says the time in the app's words all the way", () => {
    expect(climbing(time, 0, DURATION_S)).toBe("1 min");
    expect(climbing(time, 0.5, DURATION_S)).toBe("29 min");
    expect(climbing(time, 1, DURATION_S)).toBe("58 min");
    expect(climbing({ ...time, value: "1 h 05 min" }, 0.5, 3_900)).toBe("33 min");
    expect(climbing({ ...time, value: "1 h 05 min" }, 0.99, 3_900)).toBe("1 h 04 min");
  });

  it("counts the others whole, in the card's words, and ends on the card's own", () => {
    expect(climbing(lifted, 0, DURATION_S)).toBe("0 kg");
    expect(climbing(lifted, 0.5, DURATION_S)).toBe("2305 kg");
    expect(climbing(lifted, 1, DURATION_S)).toBe(lifted.value);
    expect(climbing(heart, 0.25, DURATION_S)).toBe("32 bpm");
    expect(climbing(energy, 1, DURATION_S)).toBe(energy.value);
    // A figure with a comma: whole on the way, its own at the end.
    const pounds = { ...lifted, value: "1016,5 lb" };
    expect(climbing(pounds, 0.5, DURATION_S)).toBe("508 lb");
    expect(climbing(pounds, 1, DURATION_S)).toBe("1016,5 lb");
    expect(climbing(pounds, -1, DURATION_S)).toBe("0 lb");
  });
});

// ── The blocks ─────────────────────────────────────────────────────────

/** How far `x`, `y` is outside `box` (inside, below zero): a turned square
 * with round corners. */
function outside(box: Box, x: number, y: number): number {
  const angle = (-box.turn * Math.PI) / 180;
  const dx = x - box.x;
  const dy = y - box.y;
  const r = Math.min(box.r, box.w / 2, box.h / 2);
  const qx = Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) - (box.w / 2 - r);
  const qy = Math.abs(dx * Math.sin(angle) + dy * Math.cos(angle)) - (box.h / 2 - r);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  );
}

/** How far `x`, `y` is from a line of points. */
function fromLine(points: readonly number[], x: number, y: number): number {
  let least = Infinity;
  for (let i = 2; i < points.length; i += 2) {
    const ax = points[i - 2] ?? 0;
    const ay = points[i - 1] ?? 0;
    const bx = points[i] ?? 0;
    const by = points[i + 1] ?? 0;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const u =
      length === 0
        ? 0
        : Math.min(
            1,
            Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length),
          );
    least = Math.min(least, Math.hypot(x - ax - u * (bx - ax), y - ay - u * (by - ay)));
  }
  return least;
}

/** Whether a piece, drawn as the page draws it, covers `x`, `y`. */
function covers(piece: BlockPiece, x: number, y: number): boolean {
  if (piece.kind === "disc") {
    return Math.hypot(x - piece.x, y - piece.y) <= piece.r;
  }
  if (piece.kind === "line") {
    return fromLine(piece.points, x, y) <= piece.width / 2;
  }
  return (
    outside(
      {
        x: piece.x + piece.w / 2,
        y: piece.y + piece.h / 2,
        w: piece.w,
        h: piece.h,
        r: piece.r,
        turn: 0,
      },
      x,
      y,
    ) <= 0
  );
}

const SCALE = (144 * GYM_VIDEO_POINT) / BODY_BOX.height;

function boxAt([x, y, w, h, r, turn = 0]: Shape): Box {
  return {
    x: 300 + (x + w / 2) * SCALE,
    y: 200 + (y + h / 2) * SCALE,
    w: w * SCALE,
    h: h * SCALE,
    r: r * SCALE,
    turn,
  };
}

describe("a block of the body, as the page can draw it", () => {
  const shapes = [...GYM_VIDEO_BODY, ...Object.values(MUSCLE_ZONES).flat()];

  it("covers the block and nothing beside it, turned or not", () => {
    expect(shapes.length).toBeGreaterThan(60);
    expect(shapes.some((shape) => (shape[5] ?? 0) !== 0)).toBe(true);
    // Thousands of places a block: counted here, held once.
    const wrong: { shape: Shape; x: number; y: number; drawn: boolean }[] = [];
    for (const shape of shapes) {
      const box = boxAt(shape);
      const pieces = blockPieces(box);
      const reach = Math.hypot(box.w, box.h) / 2 + 4;
      for (let x = box.x - reach; x <= box.x + reach; x += 1.5) {
        for (let y = box.y - reach; y <= box.y + reach; y += 1.5) {
          const away = outside(box, x, y);
          const drawn = pieces.some((piece) => covers(piece, x, y));
          // A third of a pixel is the rounding's.
          if ((away < -0.35 && !drawn) || (away > 0.35 && drawn)) {
            wrong.push({ shape, x, y, drawn });
          }
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it("is one thing when it is as round as it is wide: a dot, or a thick line", () => {
    // The head: a circle.
    expect(blockPieces(boxAt(GYM_VIDEO_BODY[0] ?? [0, 0, 1, 1, 1]))).toEqual([
      expect.objectContaining({ kind: "disc" }),
    ]);
    // An arm, and a muscle turned on the shoulder.
    for (const shape of [GYM_VIDEO_BODY[2], MUSCLE_ZONES.front_delts[0]]) {
      const pieces = blockPieces(boxAt(shape ?? [0, 0, 1, 1, 1]));
      expect(pieces).toHaveLength(1);
      expect(pieces[0]).toMatchObject({ kind: "line" });
      expect(pieces[0]?.kind === "line" && pieces[0].points).toHaveLength(4);
    }
    // The torso, upright with small corners: a square.
    expect(blockPieces(boxAt(GYM_VIDEO_BODY[1] ?? [0, 0, 1, 1, 1]))).toEqual([
      expect.objectContaining({ kind: "rect" }),
    ]);
    // The traps' diamond, turned and no capsule: lines round it.
    const diamond = blockPieces(boxAt(MUSCLE_ZONES.traps[0] ?? [0, 0, 1, 1, 1]));
    expect(diamond.length).toBeGreaterThan(1);
    expect(diamond.every((piece) => piece.kind === "line")).toBe(true);
  });

  it("has its edge inside it, closed, as a View's border", () => {
    for (const shape of shapes) {
      const box = boxAt(shape);
      const border = 3;
      const points = edgePoints(box, border / 2);
      expect(points.slice(0, 2)).toEqual(points.slice(-2));
      for (let i = 0; i < points.length; i += 2) {
        const away = outside(box, points[i] ?? 0, points[i + 1] ?? 0);
        // The middle of the border: half a border inside the block.
        expect(away).toBeGreaterThan(-border / 2 - 0.6);
        expect(away).toBeLessThan(-border / 2 + 0.6);
      }
    }
  });

  it("is the guide's own body, block for block", async () => {
    const height = 208;
    await render(
      createElement(MuscleMap, {
        worked: { primary: [], secondary: [] },
        height,
        language: "en",
        detail: true,
      }),
    );
    const guide = screen
      .getByTestId("muscle-body-front", { includeHiddenElements: true })
      .children.map((block) => {
        const style = StyleSheet.flatten(
          (typeof block === "string" ? {} : block.props).style as never,
        ) as Record<string, unknown>;
        return ["left", "top", "width", "height", "borderRadius"].map(
          (key) => style[key],
        );
      });
    const mine = GYM_VIDEO_BODY.map((shape) => {
      const placed: Record<string, unknown> = placeShape(
        shape,
        height / BODY_BOX.height,
      );
      return ["left", "top", "width", "height", "borderRadius"].map(
        (key) => placed[key],
      );
    });
    expect(mine.length).toBeGreaterThan(5);
    expect(mine).toEqual(guide);
  });
});

describe("how wide words are counted", () => {
  it("is generous: wider letters count more, and a longer word is wider", () => {
    expect(emsOf("")).toBe(0);
    expect(emsOf("MuW")).toBeGreaterThan(emsOf("ill"));
    expect(emsOf("80 kg × 6")).toBeGreaterThan(emsOf("80 kg"));
    expect(emsOf("1 h 05 min")).toBeGreaterThan(emsOf("58 min"));
    // About half a letter's size for each letter, never less.
    expect(emsOf("Bench press") / "Bench press".length).toBeGreaterThan(0.5);
  });
});
