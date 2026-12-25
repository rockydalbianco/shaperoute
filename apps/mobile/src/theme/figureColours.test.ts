import { type FigureColours, figureColoursOf } from "./figureColours";
import { paletteIn } from "./tokens";
import { BRIGHTNESS_STEPS, type ToneChoice, TONES } from "./tone";

/** The moving figure's colours (TASK-676), WCAG 2 contrast. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const CHOICES: ToneChoice[] = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => ({
    tone,
    dark: step,
    light: step,
  })),
);

test.each(CHOICES)("$tone at $dark: the body reads on every ground", (choice) => {
  const c = figureColoursOf(choice);
  // With the black-and-yellow look (ADR-0485) as without.
  for (const look of [false, true]) {
    const palette = paletteIn(choice, look);
    for (const ground of [palette.background, palette.surface]) {
      expect(contrast(c.top, ground)).toBeGreaterThan(3);
      expect(contrast(c.leg, ground)).toBeGreaterThan(3);
      expect(contrast(c.trail, ground)).toBeGreaterThan(3);
    }
    // The figure's yellow is the app's, whichever look is on.
    expect(c.work).toBe(palette.accent);
  }
});

test.each(CHOICES)("$tone at $dark: the parts read on one another", (choice) => {
  const c = figureColoursOf(choice);
  const pairs: [keyof FigureColours, keyof FigureColours, number][] = [
    // The yellow has its edge on any cloth, and the edge its yellow.
    ["work", "workEdge", 10],
    // The arm on the shirt and on the leg, the face in its hair.
    ["skin", "top", 1.5],
    ["skin", "hair", 3],
    ["leg", "legFar", 1.8],
    ["skin", "skinFar", 1.3],
    // Lying on the mat.
    ["top", "mat", 4],
    ["leg", "mat", 4],
  ];
  for (const [a, b, least] of pairs) {
    expect([a, b, contrast(c[a], c[b]) >= least]).toEqual([a, b, true]);
  }
});
