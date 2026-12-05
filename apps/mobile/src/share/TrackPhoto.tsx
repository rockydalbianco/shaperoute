import { forwardRef, memo, useMemo } from "react";
import { Image, type ImageSourcePropType, StyleSheet, Text, View } from "react-native";

import { fitLines, type Segment } from "../activities/fitLines";
import { HeartBadge } from "../intro/HeartBadge";
import { bearingOf } from "../map/turnedMap";
import { color, fontWeight, type ShareColour, shareColour } from "../theme/tokens";
import type { PostResult, PostRun } from "./postRun";
import type { PostThickness } from "./postStyle";
import {
  type Box,
  FIRST_PLACE,
  ownerName,
  placedDrawing,
  TRACK_PHOTO_RESULTS,
  trackPhotoFrame,
  trackPhotoLine,
  trackPhotoNumbers,
  type TrackPlace,
} from "./trackPhotoFrame";

type Props = {
  /** The photo as taken or chosen, as an `Image` shows it. */
  source: ImageSourcePropType;
  run: PostRun;
  /** Who ran it: always on the photo (TASK-525, the user's choice). */
  username: string;
  /** The picture's width in points; it is TRACK_PHOTO_RATIO tall. */
  width: number;
  /** The line's colour, thickness, numbers and place, as the editor's
   * tools set them (TASK-529 part B2); yellow, medium, the distance and the
   * time, in the middle when it opens. */
  line?: ShareColour;
  thickness?: PostThickness;
  results?: readonly PostResult[];
  place?: TrackPlace;
  onLoad?: () => void;
  onError?: () => void;
};

/**
 * The photo with the yellow line on it (TASK-525, ADR-0422; its colour,
 * thickness, numbers and place chosen in the editor, TASK-529): the photo
 * fills the picture, the line of the run lies in the middle with a dark edge
 * under it (it reads on a light sky as on a dark street, as ComposedPhoto's),
 * the MuW mark at the top and the owner's «@name», the distance and the time
 * at the bottom, each on a darker band. The ref is the View the picture is
 * made of (view-shot).
 */
export const TrackPhoto = forwardRef<View, Props>(function TrackPhoto(
  {
    source,
    run,
    username,
    width,
    line: colour = "yellow",
    thickness = "medium",
    results = TRACK_PHOTO_RESULTS,
    place = FIRST_PLACE,
    onLoad,
    onError,
  },
  ref,
) {
  const frame = trackPhotoFrame(width, thickness);
  const { line, pad } = frame;
  const drawing = placedDrawing(frame, place);
  const bearing = bearingOf(run.rotationDeg);
  const [segments] = useMemo(
    () => fitLines([trackPhotoLine(run)], drawing.width, drawing.height, pad, bearing),
    [run, drawing.width, drawing.height, pad, bearing],
  );
  const numbers = trackPhotoNumbers(run, results);
  const lineColour = shareColour[colour].vivid;
  const name = ownerName(username);
  return (
    <View
      ref={ref}
      // Android draws a View it can fold away into its parent: the picture
      // would come out empty.
      collapsable={false}
      style={[styles.picture, { width, height: frame.height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={[name, numbers].filter(Boolean).join(", ")}
      testID="track-photo"
    >
      <Image
        source={source}
        style={[styles.absolute, { width, height: frame.height }]}
        resizeMode="cover"
        onLoad={onLoad}
        onError={onError}
        testID="track-photo-image"
      />
      <View style={[styles.absolute, styles.band, boxStyle(frame.topBand)]} />
      <View style={[styles.absolute, styles.band, boxStyle(frame.bottomBand)]} />
      <View style={[styles.absolute, boxStyle(drawing)]} testID="track-photo-drawing">
        <PhotoLines segments={segments} line={line} colour={lineColour} />
      </View>
      <View
        style={[styles.absolute, styles.mark, { top: frame.side, left: frame.side }]}
      >
        <HeartBadge size={frame.markSize} />
        <Text style={[styles.light, styles.bold, { fontSize: frame.markSize * 0.7 }]}>
          MuW
        </Text>
      </View>
      <View
        style={[
          styles.absolute,
          { left: frame.side, right: frame.side, bottom: frame.side * 1.5 },
        ]}
      >
        <Text
          style={[styles.light, styles.bold, { fontSize: frame.nameSize }]}
          numberOfLines={1}
          testID="track-photo-name"
        >
          {name}
        </Text>
        {numbers !== null && (
          <Text
            style={[styles.light, styles.numbers, { fontSize: frame.numbersSize }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="track-photo-numbers"
          >
            {numbers}
          </Text>
        )}
      </View>
    </View>
  );
});

function boxStyle(box: Box) {
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

/** The line with its dark edge, two Views a segment: drawn again only when
 * the line changes, not when it is dragged on the photo (TASK-538), where
 * only the box around it moves. */
const PhotoLines = memo(function PhotoLines({
  segments,
  line,
  colour,
}: {
  segments: readonly Segment[];
  line: number;
  colour: string;
}) {
  return (
    <>
      {segments.map((s, i) => (
        <View
          key={`edge-${i}`}
          style={[styles.edge, placed(s, line * 2), { borderRadius: line }]}
        />
      ))}
      {segments.map((s, i) => (
        <View
          key={i}
          testID="track-photo-line"
          style={[
            styles.trackLine,
            { backgroundColor: colour },
            placed(s, line),
            { borderRadius: line / 2 },
          ]}
        />
      ))}
    </>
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
  picture: {
    overflow: "hidden",
    backgroundColor: color.scrim,
  },
  absolute: {
    position: "absolute",
  },
  // Dark enough for the white words on any photo, light enough to keep it.
  band: {
    backgroundColor: color.scrim,
    opacity: 0.45,
  },
  trackLine: {
    position: "absolute",
  },
  edge: {
    position: "absolute",
    backgroundColor: color.onAccent,
    opacity: 0.6,
  },
  mark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  light: {
    color: color.onScrim,
  },
  bold: {
    fontWeight: fontWeight.bold,
  },
  numbers: {
    fontWeight: fontWeight.semibold,
    marginTop: 4,
  },
});
