import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, type Palette, paletteIn, radius } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import {
  Glow,
  GLOW_MIDDLE,
  GLOW_RADIUS,
  GLOW_RINGS,
  GLOW_SHARE,
  glowRings,
} from "./Glow";
import { HERO_HALO_SHARE } from "./HeroCard";
import { contrastOf, TINT_SHARE, tintOver } from "./tint";

// The glow at the top of a page (TASK-666 part B, ADR-0485).

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);

/** The look's colours in every tone at every step. */
const EVERY = TONES.flatMap((tone) =>
  STEPS.map(
    (step) =>
      [
        tone,
        step,
        paletteIn({ ...DEFAULT_TONE, tone, [tone]: step }, true) as Palette,
      ] as const,
  ),
);

// A picture is hidden from screen readers, and so from the plain queries.
const shown = (testID: string) =>
  screen.getByTestId(testID, { includeHiddenElements: true });
const look = (testID: string) => StyleSheet.flatten(shown(testID).props.style);

test("discs one inside the other, each a step stronger, up to the glow's share", () => {
  const rings = glowRings(color.accent, color.background);
  expect(rings).toHaveLength(GLOW_RINGS);
  // The widest reaches as far as the glow does and is the faintest.
  expect(rings[0].radius).toBe(GLOW_RADIUS);
  expect(rings[0].colour).toBe(
    tintOver(color.accent, color.background, GLOW_SHARE / GLOW_RINGS),
  );
  for (let ring = 1; ring < rings.length; ring += 1) {
    expect(rings[ring].radius).toBeLessThan(rings[ring - 1].radius);
    expect(rings[ring].radius).toBeGreaterThan(0);
  }
  expect(rings[GLOW_RINGS - 1].colour).toBe(
    tintOver(color.accent, color.background, GLOW_SHARE),
  );
  // No two alike: every disc shows.
  expect(new Set(rings.map((ring) => ring.colour)).size).toBe(GLOW_RINGS);
});

test("it is drawn on the page, from its top edge, and cut at its own edges", async () => {
  await render(<Glow colour={color.accent} testID="glow" />);
  expect(look("glow")).toMatchObject({
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: GLOW_MIDDLE.top + GLOW_RADIUS,
    overflow: "hidden",
  });
  const rings = glowRings(color.accent, color.background);
  rings.forEach((ring, at) => {
    // Round, its middle on the glow's.
    expect(look(`glow-ring-${at}`)).toMatchObject({
      position: "absolute",
      left: GLOW_MIDDLE.left,
      marginLeft: -ring.radius,
      top: GLOW_MIDDLE.top - ring.radius,
      width: 2 * ring.radius,
      height: 2 * ring.radius,
      borderRadius: radius.pill,
      backgroundColor: ring.colour,
    });
  });
  // The widest first: each one is drawn over the one around it.
  const drawn = shown("glow").children.map((child) =>
    typeof child === "string" ? child : String(child.props.testID),
  );
  expect(drawn).toEqual(rings.map((_, at) => `glow-ring-${at}`));
});

test("it is a picture: it takes no touch and screen readers pass it by", async () => {
  await render(<Glow colour={color.accent} testID="glow" />);
  const glow = shown("glow");
  expect(glow.props.pointerEvents).toBe("none");
  expect(glow.props.accessibilityElementsHidden).toBe(true);
  expect(glow.props.importantForAccessibility).toBe("no-hide-descendants");
});

test("stronger than a veil, gentler than a hero card's halo", () => {
  expect(GLOW_SHARE).toBeGreaterThan(TINT_SHARE);
  expect(GLOW_SHARE).toBeLessThan(HERO_HALO_SHARE);
});

test.each(EVERY)(
  "%s at step %i: a title and the line under it read across the glow",
  (_tone, _step, c) => {
    for (const ring of glowRings(c.section.feed, c.background)) {
      expect(contrastOf(c.text, ring.colour)).toBeGreaterThanOrEqual(4.5);
      expect(contrastOf(c.textMuted, ring.colour)).toBeGreaterThanOrEqual(4.5);
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the yellow itself stands out on its glow",
  (_tone, _step, c) => {
    // An icon, a ring, the line under the open tab: a shape, 3:1.
    for (const ring of glowRings(c.section.feed, c.background)) {
      expect(contrastOf(c.section.feed, ring.colour)).toBeGreaterThanOrEqual(3);
    }
  },
);

test.each(EVERY)(
  "%s at step %i: the glow fades into the page, never a hard edge",
  (_tone, _step, c) => {
    // Each disc is close to the one around it, and the widest to the page.
    const colours = [
      c.background,
      ...glowRings(c.section.feed, c.background).map((ring) => ring.colour),
    ];
    for (let at = 1; at < colours.length; at += 1) {
      expect(contrastOf(colours[at], colours[at - 1])).toBeLessThan(1.25);
    }
  },
);
