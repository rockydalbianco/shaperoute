import { forwardRef, memo, type ReactNode, useMemo } from "react";
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  type TextProps,
  View,
} from "react-native";

import { dayLabel } from "../../activities/activityText";
import { fitLines, type Segment } from "../../activities/fitLines";
import { heartSegments } from "../../intro/HeartBadge";
import { HEART_BOX, HEART_POINTS, heartHeight } from "../../intro/heartLine";
import { bearingOf } from "../../map/turnedMap";
import { fontWeight, shareColour, shareInk } from "../../theme/tokens";
import { POST_RESULTS, type PostResult, type PostRun } from "../postRun";
import { type Box, ownerName } from "../trackPhotoFrame";
import { MAP_CREDIT } from "../videoMap";
import { lookPalette } from "./lookMap";
import {
  LOOK_COLOURS,
  LOOK_LINE,
  LOOK_SIZE,
  type LookFormat,
  lookFrame,
  type LookFrame,
  lookLine,
  type LookNumber,
  lookNumbers,
  type ShareLook,
  splitUnit,
  type Veil,
} from "./lookModel";

/** White, clear at its top and whole at its foot (TASK-669 part A2b), drawn
 * in the ground's colour: the app has no gradient of its own. */
const FADE: ImageSourcePropType = require("../../../assets/ui/fade-up.png");

/** The shares of the app's badge (`intro/HeartBadge`), which keeps them to
 * itself and takes the phone's tone: a look is the same on every phone. */
const LOGO = { heart: 0.68, corner: 0.22, line: 1 / 16, dot: 1 / 6, ring: 1 / 24 };

type Props = {
  run: PostRun;
  look: ShareLook;
  format: LookFormat;
  /** The picture's width in points; its height follows the format. */
  width: number;
  /** Who ran it, written «@name»; null, not signed in, writes none. */
  username?: string | null;
  /** The numbers on; the post keeps its own order. */
  shown?: readonly PostResult[];
  /** The map's picture (`LookMapShooter`); null until it comes, or when it
   * does not: the look is then on its plain ground, with no credit. */
  map?: string | null;
  /** The runner's photo, for «Photo». */
  photo?: ImageSourcePropType | null;
  onPhotoLoad?: () => void;
  onPhotoError?: () => void;
};

/**
 * An activity's picture in a ready look (TASK-699, ADR-0508), made only of
 * Views, words and pictures, so `sharePicture` takes it whole. The words
 * keep clear of what Instagram lays over a Story. The ref is the View the
 * picture is made of.
 */
export const LookPicture = forwardRef<View, Props>(function LookPicture(
  {
    run,
    look,
    format,
    width,
    username = null,
    shown = POST_RESULTS,
    map = null,
    photo = null,
    onPhotoLoad,
    onPhotoError,
  },
  ref,
) {
  const frame = useMemo(() => lookFrame(look, format, width), [look, format, width]);
  const colours = LOOK_COLOURS[look];
  const { drawing, pad, line } = frame;
  const bearing = bearingOf(run.rotationDeg);
  const [segments] = useMemo(
    () => fitLines([lookLine(run)], drawing.width, drawing.height, pad, bearing),
    [run, drawing.width, drawing.height, pad, bearing],
  );
  const numbers = lookNumbers(run, shown);
  const name = username === null ? null : ownerName(username);
  const title = look === "photo" ? null : run.title;
  const mapped = lookPalette(look) !== null && map !== null;
  const backed = mapped || (look === "photo" && photo !== null);
  const day = run.startedAt === undefined ? "" : dayLabel(run.startedAt);
  const caption = [numbers.map(({ value }) => value).join(" · "), day].filter(Boolean);
  const said = [title, name, ...caption].filter(Boolean).join(", ");

  return (
    <View
      ref={ref}
      // Android draws a View it can fold away into its parent: the picture
      // would come out empty.
      collapsable={false}
      style={[
        styles.picture,
        { width, height: frame.height, backgroundColor: colours.ground },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={said}
      testID="look-picture"
    >
      {mapped && (
        <Image
          source={{ uri: map }}
          style={[styles.absolute, { width, height: frame.height }]}
          resizeMode="cover"
          fadeDuration={0}
          testID="look-map"
        />
      )}
      {look === "photo" && photo !== null && (
        <Image
          source={photo}
          style={[styles.absolute, { width, height: frame.height }]}
          resizeMode="cover"
          fadeDuration={0}
          onLoad={onPhotoLoad}
          onError={onPhotoError}
          testID="look-photo"
        />
      )}
      {mapped && colours.wash > 0 && (
        <View
          style={[
            styles.absolute,
            { width, height: frame.height },
            { backgroundColor: colours.ground, opacity: colours.wash },
          ]}
          testID="look-wash"
        />
      )}
      {backed && (
        <>
          <VeilOver
            veil={frame.top}
            colour={colours.ground}
            share={colours.veil}
            down
          />
          <VeilOver veil={frame.bottom} colour={colours.ground} share={colours.veil} />
        </>
      )}
      <View style={[styles.absolute, boxStyle(drawing)]}>
        <LookLines
          segments={segments}
          line={line}
          colour={colours.line}
          edge={colours.edge}
        />
      </View>
      {look !== "print" && (
        <Row frame={frame} top={frame.headTop}>
          <Mark width={width} ink={colours.ink} turned={look === "yellow"} />
          {name !== null && (
            <Words
              style={[
                styles.name,
                { color: colours.ink, fontSize: width * LOOK_SIZE.name },
              ]}
              numberOfLines={1}
              testID="look-name"
            >
              {name}
            </Words>
          )}
        </Row>
      )}
      {title !== null && (
        <Words
          style={[
            styles.absolute,
            { left: frame.side, right: frame.side, top: frame.titleTop },
            { color: colours.ink },
            look === "print"
              ? [styles.printTitle, sized(width * LOOK_SIZE.printTitle)]
              : [styles.title, sized(width * LOOK_SIZE.title)],
          ]}
          numberOfLines={2}
          adjustsFontSizeToFit
          testID="look-title"
        >
          {title}
        </Words>
      )}
      {(look === "night" || look === "yellow") && (
        <Row frame={frame} top={frame.numbersTop}>
          {numbers.map(({ key, name: label, value }) => (
            <View key={key} style={styles.number} testID="look-number">
              <Words
                style={[{ color: colours.muted }, sized(width * LOOK_SIZE.label)]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {label}
              </Words>
              <Words
                style={[
                  styles.bold,
                  { color: colours.ink },
                  sized(width * LOOK_SIZE.value),
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {value}
              </Words>
            </View>
          ))}
        </Row>
      )}
      {look === "photo" && (
        <LargeNumbers frame={frame} numbers={numbers} ink={colours.ink} />
      )}
      {look === "print" && (
        <View
          style={[
            styles.absolute,
            styles.caption,
            { left: frame.side, right: frame.side, top: frame.numbersTop },
            { borderTopColor: colours.ink, paddingTop: width * 0.018 },
          ]}
        >
          <View style={styles.captionWords}>
            {[...caption, name]
              .filter(Boolean)
              .slice(0, 3)
              .map((words) => (
                <Words
                  key={words}
                  style={[{ color: colours.ink }, sized(width * LOOK_SIZE.caption)]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {words}
                </Words>
              ))}
          </View>
          <Mark width={width} ink={colours.ink} />
        </View>
      )}
      {mapped && (
        <Words
          style={[
            styles.absolute,
            { left: frame.side, right: frame.side, top: frame.creditTop },
            { color: colours.muted },
            sized(width * LOOK_SIZE.credit),
          ]}
          numberOfLines={1}
          testID="look-credit"
        >
          {MAP_CREDIT}
        </Words>
      )}
    </View>
  );
});

/** A picture's words: the same whatever text size the phone is set to. */
function Words(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}

function sized(size: number) {
  return { fontSize: size, lineHeight: size * LOOK_LINE };
}

function boxStyle({ left, top, width, height }: Box) {
  return { left, top, width, height };
}

function Row({
  frame,
  top,
  children,
}: {
  frame: LookFrame;
  top: number;
  children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.absolute,
        styles.row,
        { left: frame.side, right: frame.side, top },
      ]}
    >
      {children}
    </View>
  );
}

/** The ground over the map or the photo: whole under the words, fading
 * towards the line. `down`, the fade hangs from the top. */
function VeilOver({
  veil,
  colour,
  share,
  down = false,
}: {
  veil: Veil;
  colour: string;
  share: number;
  down?: boolean;
}) {
  return (
    // One share for the two together: each see-through by itself, they
    // showed a line where they met.
    <View
      style={[styles.absolute, styles.whole, { opacity: share }]}
      needsOffscreenAlphaCompositing
      testID="look-veil"
    >
      <View
        style={[styles.absolute, boxStyle(veil.whole), { backgroundColor: colour }]}
      />
      <Image
        source={FADE}
        style={[
          styles.absolute,
          boxStyle(veil.fade),
          { tintColor: colour },
          down && styles.upsideDown,
        ]}
        resizeMode="stretch"
        fadeDuration={0}
      />
    </View>
  );
}

/** The photo's numbers: the first one large, the others small beside it. */
function LargeNumbers({
  frame,
  numbers,
  ink,
}: {
  frame: LookFrame;
  numbers: readonly LookNumber[];
  ink: string;
}) {
  const [first, ...others] = numbers;
  if (first === undefined) {
    return null;
  }
  const { number, unit } = splitUnit(first.value);
  return (
    <Row frame={frame} top={frame.numbersTop}>
      <Words
        style={[
          styles.large,
          { color: ink },
          { fontSize: frame.width * LOOK_SIZE.distance },
          { lineHeight: frame.width * LOOK_SIZE.distance * 1.05 },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        testID="look-large"
      >
        {number}
        {unit !== "" && (
          <Text style={{ fontSize: frame.width * LOOK_SIZE.unit }}>{` ${unit}`}</Text>
        )}
      </Words>
      <View style={styles.beside}>
        {others.map(({ key, value }) => (
          <Words
            key={key}
            style={[
              styles.besideWords,
              { color: ink },
              sized(frame.width * LOOK_SIZE.beside),
            ]}
            numberOfLines={1}
            testID="look-beside"
          >
            {value}
          </Words>
        ))}
      </View>
    </Row>
  );
}

/** The logo's heart on its yellow and «MuW»; `turned`, on the yellow ground,
 * the heart yellow on black, or its square would not show. */
function Mark({
  width,
  ink,
  turned = false,
}: {
  width: number;
  ink: string;
  turned?: boolean;
}) {
  const under = turned ? shareInk.dark : shareColour.yellow.vivid;
  const heart = turned ? shareColour.yellow.vivid : shareInk.dark;
  const size = width * LOOK_SIZE.mark;
  const heartWidth = size * LOGO.heart;
  const line = size * LOGO.line;
  const dot = size * LOGO.dot;
  const pieces = useMemo(() => heartSegments(heartWidth, line), [heartWidth, line]);
  const [startX, startY] = HEART_POINTS[0];
  const scale = heartWidth / HEART_BOX.width;
  return (
    <View style={[styles.mark, { gap: size * 0.3 }]}>
      <View
        style={[
          styles.logo,
          { width: size, height: size, borderRadius: size * LOGO.corner },
          { backgroundColor: under },
        ]}
        testID="look-logo"
      >
        <View style={{ width: heartWidth, height: heartHeight(heartWidth) }}>
          {pieces.map((piece, index) => (
            <View
              key={index}
              style={[
                styles.absolute,
                { left: piece.left, top: piece.top, width: piece.width, height: line },
                {
                  backgroundColor: heart,
                  borderRadius: line / 2,
                  transform: [{ rotate: `${piece.angle}deg` }],
                },
              ]}
            />
          ))}
          <View
            style={[
              styles.absolute,
              styles.logoDot,
              { left: startX * scale - dot / 2, top: startY * scale - dot / 2 },
              { width: dot, height: dot, borderRadius: dot / 2 },
              { borderWidth: size * LOGO.ring, borderColor: heart },
            ]}
          />
        </View>
      </View>
      <Words style={[styles.bold, { color: ink, fontSize: size * 0.7 }]}>MuW</Words>
    </View>
  );
}

/** The line over its edge, two Views a segment: drawn again only when the
 * line changes (TASK-538). */
const LookLines = memo(function LookLines({
  segments,
  line,
  colour,
  edge,
}: {
  segments: readonly Segment[];
  line: number;
  colour: string;
  edge: string;
}) {
  return (
    <>
      {/* See-through as a whole: segment by segment, the edge was darker
          wherever two of them met. */}
      <View
        style={[styles.absolute, styles.whole, styles.edge]}
        needsOffscreenAlphaCompositing
        testID="look-edge"
      >
        {segments.map((segment, index) => (
          <View
            key={index}
            style={[
              styles.absolute,
              laid(segment, line * 2),
              { backgroundColor: edge },
            ]}
          />
        ))}
      </View>
      {segments.map((segment, index) => (
        <View
          key={index}
          style={[styles.absolute, laid(segment, line), { backgroundColor: colour }]}
          testID="look-line"
        />
      ))}
    </>
  );
});

/** A segment with a round end about each of its two points. Longer by the
 * same at both ends: a View turns about its middle, and one made longer at
 * one end alone lies off the line. */
export function laid(segment: Segment, thickness: number) {
  return {
    left: segment.left - thickness / 2,
    top: segment.top - thickness / 2,
    width: segment.length + thickness,
    height: thickness,
    borderRadius: thickness / 2,
    transform: [{ rotate: `${segment.angle}deg` }],
  };
}

const styles = StyleSheet.create({
  picture: {
    overflow: "hidden",
  },
  absolute: {
    position: "absolute",
  },
  whole: {
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  },
  upsideDown: {
    transform: [{ scaleY: -1 }],
  },
  edge: {
    opacity: 0.6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  number: {
    flex: 1,
  },
  bold: {
    fontWeight: fontWeight.bold,
  },
  title: {
    fontWeight: fontWeight.bold,
  },
  printTitle: {
    fontWeight: fontWeight.light,
    textAlign: "center",
  },
  name: {
    flexShrink: 1,
    fontWeight: fontWeight.bold,
  },
  large: {
    flex: 1,
    fontWeight: fontWeight.bold,
  },
  beside: {
    alignItems: "flex-end",
  },
  besideWords: {
    fontWeight: fontWeight.semibold,
  },
  caption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderTopWidth: 1,
  },
  captionWords: {
    flex: 1,
  },
  mark: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    alignItems: "center",
    justifyContent: "center",
  },
  logoDot: {
    backgroundColor: shareInk.light,
  },
});
