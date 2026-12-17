import { StyleSheet, Text, View } from "react-native";

import type { Language } from "../i18n/languages";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import {
  type BodySide,
  type Muscle,
  MUSCLE_SIDE,
  muscleNames,
  musclesLabel,
  muscleWord,
  sideOf,
  type Worked,
} from "./muscles";

/** A rounded block of the body: x, y, width, height and the radius of its
 * corners, in the box's units, and how many degrees it is turned
 * clockwise around its middle (none if left out). */
export type Shape =
  | readonly [number, number, number, number, number]
  | readonly [number, number, number, number, number, number];

/** The box a body is drawn in. */
export const BODY_BOX = { width: 40, height: 104 } as const;

/** A block and its mirror on the other half of the body, turned the other
 * way. */
export function both(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  turn = 0,
): Shape[] {
  return [
    [x, y, w, h, r, turn],
    [BODY_BOX.width - x - w, y, w, h, r, turn === 0 ? 0 : -turn],
  ];
}

/** Where a block goes on a body drawn `scale` times the box. */
export function placeShape([x, y, w, h, r, turn = 0]: Shape, scale: number) {
  return {
    left: x * scale,
    top: y * scale,
    width: w * scale,
    height: h * scale,
    borderRadius: r * scale,
    ...(turn === 0 ? {} : { transform: [{ rotate: `${turn}deg` }] }),
  };
}

/** The body, the same from the front and from the back: the head first. */
const BODY: readonly Shape[] = [
  [13.5, 1.5, 13, 13, 6.5],
  [10, 17, 20, 34, 5],
  ...both(2, 18, 6.5, 32, 3.25),
  ...both(10, 52, 9.5, 24, 4.75),
  ...both(11, 77, 8, 24, 4),
];

/** Where each muscle is on its side of the body, each with a shape of its
 * own (the user's «Sì, A» of 2026-12-16): the traps a diamond with its
 * slopes, the mid back two slanted bands between the shoulder blades, the
 * lats a fan narrowing to the waist, the lower back two columns by the
 * spine, and the abs in six. */
export const MUSCLE_ZONES: Readonly<Record<Muscle, readonly Shape[]>> = {
  upper_chest: both(11, 17.8, 8.5, 5.4, 2.7, 8),
  chest: both(11, 23.6, 8.5, 6.8, 3.4),
  front_delts: both(3.5, 17.5, 6, 6.5, 3, 20),
  shoulders: both(1.4, 18.5, 3.5, 9, 1.75, 8),
  biceps: both(2.4, 27, 5.6, 9.5, 2.8),
  forearms: [...both(2, 37.5, 6.5, 7, 3.25), ...both(2.7, 44, 5.1, 6, 2.55)],
  abs: [
    ...both(15.2, 30, 4.5, 4.8, 1.4),
    ...both(15.2, 35.3, 4.5, 4.8, 1.4),
    ...both(15.2, 40.6, 4.5, 4.8, 1.4),
    [16, 46, 8, 4.5, 2],
  ],
  obliques: both(10.4, 37.5, 4, 11, 2, -12),
  hip_flexors: both(13.2, 48.5, 3.6, 6.5, 1.8, -30),
  quads: [
    ...both(10.4, 53, 4.4, 19, 2.2, 3),
    ...both(14.2, 53.5, 4.4, 15, 2.2, -3),
    ...both(15.2, 66, 4.2, 7.5, 3.5),
  ],
  adductors: both(17.6, 53.5, 2.2, 11, 1.1, -8),
  traps: [[16, 16.5, 8, 8, 1.5, 45], ...both(11, 17.6, 7, 3.2, 1.6, -14)],
  mid_back: both(15, 24.5, 4, 9.5, 1.6, 20),
  lats: [...both(10, 24.5, 6.8, 11, 3.4, -8), ...both(12.3, 33.5, 4.6, 9, 2.3, -24)],
  lower_back: both(16.3, 37, 3.4, 11, 1.7),
  rear_delts: both(2, 17.3, 7, 7, 3.5),
  triceps: both(2.6, 25.5, 5.4, 11.5, 2.7),
  glutes: both(10.5, 46.5, 9, 10, 4.5),
  abductors: both(9, 44.5, 4, 7, 2, -15),
  hamstrings: [...both(10.6, 58, 4.2, 17, 2.1, 3), ...both(14.8, 58, 4.2, 17, 2.1, -3)],
  calves: [...both(11.4, 78, 3.7, 11, 1.85, 5), ...both(15, 78, 3.7, 11, 1.85, -5)],
  soleus: both(12, 88.5, 6, 7.5, 3),
};

/** One side of the body, `height` tall: hollow, the main muscles of that
 * side filled and, with `also`, those that help with an outline. */
function Body({
  side,
  worked,
  height,
  also,
}: {
  side: BodySide;
  worked: Worked;
  height: number;
  also: boolean;
}) {
  const scale = height / BODY_BOX.height;
  const place = (shape: Shape) => placeShape(shape, scale);
  const here = (muscles: readonly Muscle[]) =>
    muscles.filter((muscle) => MUSCLE_SIDE[muscle] === side);
  const zones = (muscles: readonly Muscle[], kind: "main" | "also", style: object) =>
    here(muscles).flatMap((muscle) =>
      MUSCLE_ZONES[muscle].map((shape, index) => (
        <View
          key={`${kind}-${muscle}-${index}`}
          style={[styles.part, style, place(shape)]}
          testID={index === 0 ? `muscle-${kind}-${muscle}` : undefined}
        />
      )),
    );
  return (
    <View
      style={{ width: BODY_BOX.width * scale, height }}
      testID={`muscle-body-${side}`}
    >
      {BODY.map((shape, index) => (
        <View
          key={`body-${index}`}
          style={[
            styles.part,
            styles.body,
            { borderWidth: Math.max(1, scale * 0.7) },
            // The back of the head is hair: filled, so the two sides differ.
            index === 0 && side === "back" && styles.hair,
            place(shape),
          ]}
        />
      ))}
      {also &&
        zones(worked.secondary, "also", [
          styles.also,
          { borderWidth: Math.max(1.5, scale * 1.4) },
        ])}
      {zones(worked.primary, "main", styles.main)}
    </View>
  );
}

/**
 * The muscles an exercise works, on a body drawn beside its figure
 * (TASK-465, ADR-0376, the user's «B, sagoma accanto»). Small, one side:
 * where the first main muscle is, the main ones filled. With `detail`, in
 * the guide, the front and the back with their names under them, and the
 * muscles that help with an outline: filled or outlined, never the colour
 * alone. It does not move. The screen reader says the names, unless
 * `labelled` is off because the words beside it say them already.
 */
export function MuscleMap({
  worked,
  height,
  language,
  detail = false,
  labelled = true,
  testID,
}: {
  worked: Worked;
  height: number;
  language: Language;
  detail?: boolean;
  labelled?: boolean;
  testID?: string;
}) {
  const sides: readonly BodySide[] = detail ? ["front", "back"] : [sideOf(worked)];
  const said = labelled
    ? ({
        accessible: true,
        accessibilityRole: "image",
        accessibilityLabel: musclesLabel(worked, language, { secondary: detail }),
      } as const)
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants",
      } as const);
  return (
    <View style={styles.map} testID={testID} {...said}>
      {sides.map((side) => (
        <View key={side} style={styles.side}>
          <Body side={side} worked={worked} height={height} also={detail} />
          {detail && <Text style={styles.sideName}>{muscleWord(side, language)}</Text>}
        </View>
      ))}
    </View>
  );
}

/**
 * The names of what an exercise works, under its bodies in the guide: the
 * main muscles beside a filled mark, those that help beside an outlined
 * one, as they are drawn. One element for the screen reader.
 */
export function MuscleCaption({
  worked,
  language,
  testID,
}: {
  worked: Worked;
  language: Language;
  testID?: string;
}) {
  return (
    <View
      style={styles.caption}
      accessible
      accessibilityLabel={musclesLabel(worked, language)}
      testID={testID}
    >
      <View style={styles.line}>
        <View style={[styles.mark, styles.main]} />
        <Text style={styles.mainNames}>{muscleNames(worked.primary, language)}</Text>
      </View>
      {worked.secondary.length > 0 && (
        <View style={styles.line}>
          <View style={[styles.mark, styles.also, styles.markAlso]} />
          <Text style={styles.alsoNames}>
            {`${muscleWord("also", language)}: ${muscleNames(worked.secondary, language, { capital: false })}`}
          </Text>
        </View>
      )}
    </View>
  );
}

const MARK = 12;

const styles = StyleSheet.create({
  map: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  side: {
    alignItems: "center",
    gap: space.xs,
  },
  sideName: {
    color: color.textMuted,
    fontSize: fontSize.label,
  },
  part: {
    position: "absolute",
  },
  body: {
    borderColor: color.borderStrong,
  },
  hair: {
    backgroundColor: color.borderStrong,
  },
  main: {
    backgroundColor: color.muscle,
  },
  also: {
    borderColor: color.muscle,
  },
  caption: {
    alignSelf: "stretch",
    gap: space.xs,
    paddingHorizontal: space.md,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
  },
  markAlso: {
    borderWidth: 2,
  },
  mainNames: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  alsoNames: {
    flexShrink: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
