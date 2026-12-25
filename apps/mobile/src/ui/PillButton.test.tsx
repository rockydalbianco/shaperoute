import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import {
  color,
  font,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  paletteIn,
  radius,
  tone,
} from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type Tone, TONES } from "../theme/tone";
import { buttonGlass } from "./buttonGlass";
import {
  PILL_EDGE_CONTRAST,
  PILL_OFF_OPACITY,
  PillButton,
  pillColours,
  pillInk,
  type PillKind,
} from "./PillButton";
import { contrastOf } from "./tint";
import { useGlassMode } from "./useGlassMode";

// The buttons of the black-and-yellow look (TASK-666 part B, ADR-0485).

jest.mock("./useGlassMode", () => ({
  ...jest.requireActual("./useGlassMode"),
  useGlassMode: jest.fn(),
}));

// No glass unless a test asks for it: the faces below are the buttons' own.
beforeEach(() => jest.mocked(useGlassMode).mockReturnValue("solid"));

const KINDS: readonly PillKind[] = ["primary", "secondary", "neutral", "danger"];

/** The look's colours in the tone the tests run in. */
const LOOK = paletteIn(tone, true);

function at(shown: Tone, step: number): Palette {
  return paletteIn({ ...DEFAULT_TONE, tone: shown, [shown]: step }, true);
}

const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
const EVERY = TONES.flatMap((shown) =>
  STEPS.map((step) => [shown, step, at(shown, step)] as const),
);
const DARK = EVERY.filter(([shown]) => shown === "dark");
const LIGHT = EVERY.filter(([shown]) => shown === "light");

const face = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

test("a pill as high as a finger needs, that answers the press", async () => {
  const onPress = jest.fn();
  await render(
    <PillButton kind="primary" label="Save" onPress={onPress} testID="save" />,
  );
  expect(face("save")).toMatchObject({
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: "row",
  });
  fireEvent.press(screen.getByRole("button", { name: "Save" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test.each(KINDS)(
  "%s takes its colours from the look, in the app's tone",
  async (kind) => {
    await render(
      <PillButton kind={kind} label="Go" onPress={jest.fn()} testID="pill" />,
    );
    const colours = pillColours(kind, LOOK);
    const look = face("pill");
    expect(look.borderColor).toBe(colours.edge);
    expect(look.backgroundColor).toBe(colours.fill ?? undefined);
    expect(screen.getByText("Go")).toHaveStyle({ color: colours.ink });
    // The icon beside the words is drawn in the same colour.
    expect(pillInk(kind)).toBe(colours.ink);
  },
);

test("the yellow one is the brand yellow, its words dark and the heaviest", async () => {
  expect(pillColours("primary", LOOK)).toEqual({
    fill: color.accent,
    edge: color.accent,
    ink: color.onAccent,
  });
  await render(
    <>
      <PillButton kind="primary" label="Save" onPress={jest.fn()} />
      <PillButton kind="neutral" label="Share" onPress={jest.fn()} />
    </>,
  );
  expect(screen.getByText("Save")).toHaveStyle({
    fontSize: font.body.fontSize,
    fontWeight: fontWeight.bold,
  });
  expect(screen.getByText("Share")).toHaveStyle({
    fontSize: font.body.fontSize,
    fontWeight: fontWeight.semibold,
  });
});

test.each(EVERY)(
  "%s at step %i: every button's words read and every edge is found",
  (_shown, _step, c) => {
    for (const kind of KINDS) {
      const { fill, edge, ink } = pillColours(kind, c);
      // An outlined button lets the page or the card show through.
      const grounds = fill === null ? [c.background, c.surface] : [fill];
      for (const under of grounds) {
        expect(contrastOf(ink, under)).toBeGreaterThanOrEqual(4.5);
      }
      for (const under of [c.background, c.surface]) {
        expect(contrastOf(edge, under)).toBeGreaterThanOrEqual(PILL_EDGE_CONTRAST);
      }
    }
  },
);

test.each(DARK)(
  "%s at step %i: the yellow button stands out of the page by its fill",
  (_shown, _step, c) => {
    const { fill, edge } = pillColours("primary", c);
    expect(fill).toBe(c.accent);
    // No edge of another colour: the yellow is found by itself.
    expect(edge).toBe(c.accent);
    for (const under of [c.background, c.surface]) {
      expect(contrastOf(c.accent, under)).toBeGreaterThanOrEqual(PILL_EDGE_CONTRAST);
    }
  },
);

test.each(LIGHT)(
  "%s at step %i: the dark of its words edges the yellow button",
  (_shown, _step, c) => {
    // On a light page the brand yellow is no shape: 1.5:1 on white.
    expect(contrastOf(c.accent, c.background)).toBeLessThan(PILL_EDGE_CONTRAST);
    const { fill, edge, ink } = pillColours("primary", c);
    // It is still the brand yellow with its dark words, as in the dark tone.
    expect(fill).toBe(c.accent);
    expect(ink).toBe(c.onAccent);
    expect(edge).toBe(c.onAccent);
  },
);

test.each(EVERY)(
  "%s at step %i: the outlined buttons are never full",
  (_shown, _step, c) => {
    expect(pillColours("secondary", c).fill).toBeNull();
    expect(pillColours("danger", c)).toEqual({
      fill: null,
      edge: c.borderStrong,
      ink: c.error,
    });
  },
);

test("the second button's words are yellow where a section reads as words", () => {
  const dark = at("dark", 0);
  expect(pillColours("secondary", dark)).toEqual({
    fill: null,
    edge: dark.accent,
    ink: dark.accent,
  });
  // The light tone at its brightest: the ochre outlines it, the words are
  // the text's (`inkOn`).
  const light = at("light", BRIGHTNESS_STEPS - 1);
  expect(pillColours("secondary", light)).toEqual({
    fill: null,
    edge: light.section.feed,
    ink: light.text,
  });
});

test("one that cannot be pressed is dimmed whole, says so, and answers nothing", async () => {
  const onPress = jest.fn();
  await render(
    <PillButton kind="primary" label="Save" onPress={onPress} disabled testID="save" />,
  );
  const button = screen.getByRole("button", { name: "Save" });
  expect(button).toBeDisabled();
  expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  // The frame dims the button, its yellow too: `Tap` owns the pill's opacity.
  expect(screen.getByTestId("save-frame")).toHaveStyle({ opacity: PILL_OFF_OPACITY });
  expect(face("save").backgroundColor).toBe(color.accent);
  fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
});

test("one that can be pressed is not dimmed, and says it is not disabled", async () => {
  await render(
    <PillButton kind="primary" label="Save" onPress={jest.fn()} testID="save" />,
  );
  expect(screen.getByTestId("save-frame")).not.toHaveStyle({
    opacity: PILL_OFF_OPACITY,
  });
  expect(
    screen.getByRole("button", { name: "Save" }).props.accessibilityState,
  ).toMatchObject({ disabled: false });
});

test("an icon goes before the words, and the hint reaches screen readers", async () => {
  await render(
    <PillButton
      kind="danger"
      label="Discard"
      onPress={jest.fn()}
      icon={<View testID="bin" />}
      accessibilityHint="Deletes this activity."
      testID="discard"
    />,
  );
  expect(screen.getByTestId("bin")).toBeOnTheScreen();
  const button = screen.getByRole("button", { name: "Discard" });
  expect(button.props.accessibilityHint).toBe("Deletes this activity.");
});

test("a fuller name, where the page gives one, is what screen readers hear", async () => {
  const onPress = jest.fn();
  await render(
    <PillButton
      kind="primary"
      label="Save"
      accessibilityLabel="Save to My activities"
      onPress={onPress}
    />,
  );
  expect(screen.getByText("Save")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("its place in a row is the caller's: two can share it as wide each", async () => {
  await render(
    <PillButton
      kind="neutral"
      label="Share"
      onPress={jest.fn()}
      style={{ flex: 1 }}
      testID="share"
    />,
  );
  expect(screen.getByTestId("share-frame")).toHaveStyle({ flex: 1 });
  // The pill fills its frame, as high as the row makes it.
  expect(face("share")).toMatchObject({ flexGrow: 1 });
});

test("in the glass look the yellow one keeps its yellow and takes the light", async () => {
  jest.mocked(useGlassMode).mockReturnValue("glass");
  await render(
    <PillButton kind="primary" label="Save" onPress={jest.fn()} testID="save" />,
  );
  const raised = buttonGlass("glass", "primary");
  expect(Object.keys(raised).length).toBeGreaterThan(0);
  expect(face("save")).toMatchObject(raised);
  expect(face("save").backgroundColor).toBe(color.accent);
});

test("in the glass look the neutral one is laid glass with its edge", async () => {
  jest.mocked(useGlassMode).mockReturnValue("glass");
  await render(
    <PillButton kind="neutral" label="Share" onPress={jest.fn()} testID="share" />,
  );
  expect(face("share")).toMatchObject(buttonGlass("glass", "plain"));
  expect(face("share").borderColor).toBe(color.borderStrong);
});

test.each(["secondary", "danger"] as const)(
  "in the glass look %s stays flat: the page shows through it",
  async (kind) => {
    jest.mocked(useGlassMode).mockReturnValue("glass");
    await render(
      <PillButton kind={kind} label="Go" onPress={jest.fn()} testID="pill" />,
    );
    expect(face("pill").boxShadow).toBeUndefined();
    expect(face("pill").backgroundColor).toBeUndefined();
  },
);

test.each(["solid", "contrast"] as const)(
  "with the phone asking for a %s look nothing is added to a button",
  async (mode) => {
    jest.mocked(useGlassMode).mockReturnValue(mode);
    await render(
      <>
        <PillButton kind="primary" label="Save" onPress={jest.fn()} testID="save" />
        <PillButton kind="neutral" label="Share" onPress={jest.fn()} testID="share" />
      </>,
    );
    expect(face("save").boxShadow).toBeUndefined();
    expect(face("share").boxShadow).toBeUndefined();
    expect(face("share").backgroundColor).toBe(color.surfaceRaised);
  },
);
