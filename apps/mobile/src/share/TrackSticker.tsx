import { forwardRef, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { fitLines, type Segment } from "../activities/fitLines";
import { bearingOf } from "../map/turnedMap";
import { color, fontWeight, type ShareColour, shareColour } from "../theme/tokens";
import type { PostResult, PostRun } from "./postRun";
import type { PostThickness } from "./postStyle";
import {
  ownerName,
  stickerFrame,
  TRACK_PHOTO_RESULTS,
  trackPhotoLine,
  trackPhotoNumbers,
} from "./trackPhotoFrame";

type Props = {
  run: PostRun;
  /** Who ran it: always on the sticker (TASK-525, the user's choice). */
  username: string;
  /** The sticker's width in points; it is STICKER_RATIO tall. */
  width: number;
  /** The line's colour, thickness and numbers, as the editor's tools set
   * them (TASK-529 part B2); yellow, medium, the distance and the time. */
  line?: ShareColour;
  thickness?: PostThickness;
  results?: readonly PostResult[];
};

/**
 * The sticker (TASK-525, ADR-0422, the user's choice of 2026-12-02; its
 * colour, thickness and numbers chosen in the editor, TASK-529): the
 * yellow line of the run with its dark edge, the owner's «@name», the
 * distance and the time, on a clear ground. Shared as a PNG, it keeps the
 * clear ground, so in an Instagram Story it lies on the runner's own photo
 * as a layer. The words have a dark shadow: they read on any photo. The ref
 * is the View the picture is made of (view-shot).
 */
export const TrackSticker = forwardRef<View, Props>(function TrackSticker(
  {
    run,
    username,
    width,
    line: colour = "yellow",
    thickness = "medium",
    results = TRACK_PHOTO_RESULTS,
  },
  ref,
) {
  const frame = stickerFrame(width, thickness);
  const { drawing, line, pad } = frame;
  const bearing = bearingOf(run.rotationDeg);
  const [segments] = useMemo(
    () => fitLines([trackPhotoLine(run)], drawing.width, drawing.height, pad, bearing),
    [run, drawing.width, drawing.height, pad, bearing],
  );
  const numbers = trackPhotoNumbers(run, results);
  const lineColour = { backgroundColor: shareColour[colour].vivid };
  const name = ownerName(username);
  return (
    <View
      ref={ref}
      // Android draws a View it can fold away into its parent: the picture
      // would come out empty.
      collapsable={false}
      style={{ width, height: frame.height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={[name, numbers].filter(Boolean).join(", ")}
      testID="track-sticker"
    >
      <View
        style={[
          styles.absolute,
          {
            left: drawing.left,
            top: drawing.top,
            width: drawing.width,
            height: drawing.height,
          },
        ]}
      >
        {segments.map((s, i) => (
          <View
            key={`edge-${i}`}
            style={[styles.edge, placed(s, line * 2), { borderRadius: line }]}
          />
        ))}
        {segments.map((s, i) => (
          <View
            key={i}
            testID="track-sticker-line"
            style={[
              styles.trackLine,
              lineColour,
              placed(s, line),
              { borderRadius: line / 2 },
            ]}
          />
        ))}
      </View>
      <View style={[styles.absolute, styles.words, { top: frame.wordsTop, width }]}>
        <Text
          style={[styles.light, styles.bold, { fontSize: frame.nameSize }]}
          numberOfLines={1}
          testID="track-sticker-name"
        >
          {name}
        </Text>
        {numbers !== null && (
          <Text
            style={[styles.light, styles.numbers, { fontSize: frame.numbersSize }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="track-sticker-numbers"
          >
            {numbers}
          </Text>
        )}
      </View>
    </View>
  );
});

function placed(s: Segment, thickness: number) {
  return {
    left: s.left,
    top: s.top - thickness / 2,
    width: s.length + thickness / 2,
    height: thickness,
    transform: [{ rotate: `${s.angle}deg` }],
  };
}

const styles = StyleSheet.create({
  absolute: {
    position: "absolute",
  },
  trackLine: {
    position: "absolute",
  },
  // Solid, not see-through as on a photo of ours: on a photo nobody chose
  // for it, the line needs its whole edge.
  edge: {
    position: "absolute",
    backgroundColor: color.onAccent,
  },
  words: {
    alignItems: "center",
  },
  light: {
    color: color.onScrim,
    textShadowColor: color.scrim,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  bold: {
    fontWeight: fontWeight.bold,
  },
  numbers: {
    fontWeight: fontWeight.semibold,
    marginTop: 2,
  },
});
