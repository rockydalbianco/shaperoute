/**
 * The yellow button the gym's pages share, in the black-and-yellow look
 * (TASK-666 part G3, ADR-0485): it keeps its yellow and takes the edge of
 * the kit's yellow pill, dark in the light tone, where the yellow alone
 * does not stand out from the page. Off, it is as it was, and nothing else
 * of `gymStyles` changes with the look.
 */
import { StyleSheet } from "react-native";

import { BRIGHTNESS_STEPS, DEFAULT_TONE, type ToneChoice, TONES } from "../theme/tone";

type Loaded = {
  gymStyles: typeof import("./gymStyles").gymStyles;
  tokens: typeof import("../theme/tokens");
  kit: typeof import("../ui/PillButton");
  tint: typeof import("../ui/tint");
};

/** The gym's styles as the app builds them when opened in `choice`, with
 * the look on or off. */
function openedIn(choice: ToneChoice, look: boolean): Loaded {
  let loaded: Loaded | null = null;
  jest.isolateModules(() => {
    jest.doMock("../theme/tone", () => ({
      ...jest.requireActual<typeof import("../theme/tone")>("../theme/tone"),
      loadToneChoice: () => choice,
    }));
    jest.doMock("../theme/blackYellow", () => ({ BLACK_YELLOW_ON: look }));
    const tokens =
      jest.requireActual<typeof import("../theme/tokens")>("../theme/tokens");
    const kit =
      jest.requireActual<typeof import("../ui/PillButton")>("../ui/PillButton");
    const tint = jest.requireActual<typeof import("../ui/tint")>("../ui/tint");
    const { gymStyles } =
      jest.requireActual<typeof import("./gymStyles")>("./gymStyles");
    loaded = { gymStyles, tokens, kit, tint };
  });
  return loaded!;
}

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
/** Every tone, at every step of its brightness. */
const EVERY = TONES.flatMap((shown) =>
  STEPS.map(
    (step) =>
      [
        shown,
        step,
        { ...DEFAULT_TONE, tone: shown, [shown]: step } as ToneChoice,
      ] as const,
  ),
);
const LIGHT = EVERY.filter(([shown]) => shown === "light");
const DARK = EVERY.filter(([shown]) => shown === "dark");

const faceOf = ({ gymStyles }: Loaded) => StyleSheet.flatten(gymStyles.primary);

test.each(EVERY)(
  "off, in %s at step %i the yellow button is as it was",
  (_shown, _step, choice) => {
    const opened = openedIn(choice, false);
    const { accent, onAccent } = opened.tokens.color;
    expect(faceOf(opened)).toEqual({ borderColor: accent, backgroundColor: accent });
    expect(StyleSheet.flatten(opened.gymStyles.primaryText)).toEqual({
      color: onAccent,
    });
  },
);

test.each(EVERY)(
  "on, in %s at step %i it keeps its yellow and takes the kit's edge",
  (_shown, _step, choice) => {
    const opened = openedIn(choice, true);
    const { tokens, kit, tint } = opened;
    const pill = kit.pillColours("primary", tokens.color);
    const face = faceOf(opened);
    expect(face.backgroundColor).toBe(tokens.color.accent);
    expect(face.backgroundColor).toBe(pill.fill);
    expect(face.borderColor).toBe(pill.edge);
    expect(StyleSheet.flatten(opened.gymStyles.primaryText)).toEqual({
      color: pill.ink,
    });
    // On the page, on a card and on a raised ground the button's shape is
    // found: by its edge, or by the yellow itself.
    for (const under of [
      tokens.color.background,
      tokens.color.surface,
      tokens.color.surfaceRaised,
    ]) {
      expect(tint.contrastOf(String(face.borderColor), under)).toBeGreaterThanOrEqual(
        kit.PILL_EDGE_CONTRAST,
      );
    }
  },
);

test.each(LIGHT)(
  "on, in %s at step %i the edge is dark: the yellow alone is lost on the page",
  (_shown, _step, choice) => {
    const opened = openedIn(choice, true);
    const { tokens, kit, tint } = opened;
    expect(tint.contrastOf(tokens.color.accent, tokens.color.background)).toBeLessThan(
      kit.PILL_EDGE_CONTRAST,
    );
    expect(faceOf(opened).borderColor).toBe(tokens.color.onAccent);
  },
);

test.each(DARK)(
  "on, in %s at step %i the yellow is its own edge",
  (_shown, _step, choice) => {
    const opened = openedIn(choice, true);
    expect(faceOf(opened).borderColor).toBe(opened.tokens.color.accent);
  },
);

test.each(EVERY)(
  "in %s at step %i the look changes nothing else here: the title's weight is the look's own",
  (_shown, _step, choice) => {
    const { primary: _on, title: onTitle, ...on } = openedIn(choice, true).gymStyles;
    const {
      primary: _off,
      title: offTitle,
      ...off
    } = openedIn(choice, false).gymStyles;
    expect(on).toEqual(off);
    // Titles are bold in the look (part A): that is `font.title`, not this
    // file, and nothing else of the title moves.
    const { fontWeight: _bold, ...onRest } = StyleSheet.flatten(onTitle);
    const { fontWeight: _was, ...offRest } = StyleSheet.flatten(offTitle);
    expect(onRest).toEqual(offRest);
  },
);
