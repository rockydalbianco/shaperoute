import { forwardRef, memo, useMemo, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { dayLabel } from "../activities/activityText";
import { fitLines, type Segment } from "../activities/fitLines";
import { t } from "../i18n";
import { HeartBadge } from "../intro/HeartBadge";
import { bearingOf } from "../map/turnedMap";
import { fontWeight } from "../theme/tokens";
import { FIRST_LOOK, lookStyle, type PostLook } from "./postLook";
import {
  POST_RESULTS,
  postLine,
  type PostResult,
  type PostRun,
  resultName,
  resultValue,
} from "./postRun";
import { type PostStyle, styleColours, thicknessShare } from "./postStyle";
import { isTap, type Sticker } from "./stickers";

/** A story's shape on Instagram: 9 wide, 16 tall. */
export const POST_RATIO = 16 / 9;

/** Where the drawing sits, as shares of the post's height: between the
 * title and the numbers. */
const DRAWING_TOP = 0.2;
const DRAWING_BOTTOM = 0.7;
/** Where the title and the day under it begin, as a share of the post's
 * height: under the logo, and with two lines of title still over the
 * drawing. */
const HEADING_TOP = 0.085;
/** Every size of the post is a share of its width: the picture made from it
 * looks the same on any phone. */
const SIDE = 0.08;
const BADGE = 0.09;
const NAME = 0.05;
const TITLE = 0.065;
const DAY = 0.035;
/** A line of the title and of the day, as a multiple of its size: fixed, so
 * two lines of title and the day end over the drawing on any phone. */
const LINE_HEIGHT = 1.2;
const LABEL = 0.035;
const VALUE = 0.075;
const EMOJI = 0.11;

type Props = {
  run: PostRun;
  /** The results on, in any order: the post keeps its own. */
  shown: readonly PostResult[];
  stickers: readonly Sticker[];
  /** Its ground and colours (TASK-450); the logo's yellow when not given. */
  look?: PostLook;
  /** How it is drawn (TASK-529, ADR-0425): ground, line, thickness, title.
   * Given, it stands for `look`. */
  postStyle?: PostStyle;
  /** The post's width in points; its height follows (POST_RATIO). */
  width: number;
  onMoveSticker: (id: number, x: number, y: number) => void;
  onRemoveSticker: (id: number) => void;
};

/**
 * The post as it is shared (TASK-231): on the yellow of Sgrava, the logo,
 * the title, the day of the run under it (TASK-450), the drawing the run
 * made in black, the results chosen and the emoji where the runner dragged
 * them. On «Night» and «Day» the ground and the colours are the look's
 * (postLook); or, given a style, its ground, line, thickness and whether the
 * title and the day show (postStyle, TASK-529). The whole track is drawn,
 * start and end too (ADR-0330). A run along a turned route is drawn turned
 * back, so the drawing reads upright (TASK-232). The ref is the View the
 * picture is made of.
 */
export const PostImage = forwardRef<View, Props>(function PostImage(
  {
    run,
    shown,
    stickers,
    look = FIRST_LOOK,
    postStyle,
    width,
    onMoveSticker,
    onRemoveSticker,
  },
  ref,
) {
  const drawn = postStyle ?? lookStyle(look);
  const colours = styleColours(drawn);
  const ink = { color: colours.ink };
  // "" for a run that does not know its day: no line then.
  const day = run.startedAt === undefined ? "" : dayLabel(run.startedAt);
  const height = width * POST_RATIO;
  const boxWidth = width * (1 - 2 * SIDE);
  const boxHeight = height * (DRAWING_BOTTOM - DRAWING_TOP);
  const line = width * thicknessShare(drawn.thickness);
  const bearing = bearingOf(run.rotationDeg);
  const [segments] = useMemo(
    () => fitLines([postLine(run.track)], boxWidth, boxHeight, line, bearing),
    [run.track, boxWidth, boxHeight, line, bearing],
  );
  const results = POST_RESULTS.filter(
    (result) => shown.includes(result) && resultValue(run, result) !== null,
  );

  return (
    <View
      ref={ref}
      // Android draws a View it can fold away into its parent: the picture
      // would come out empty.
      collapsable={false}
      style={[styles.post, { width, height, backgroundColor: colours.ground }]}
      testID="post-image"
    >
      <View
        style={[styles.brand, { top: width * SIDE * 0.6, left: width * SIDE * 0.6 }]}
      >
        <HeartBadge size={width * BADGE} />
        <Text style={[styles.name, ink, { fontSize: width * NAME }]}>MuW</Text>
      </View>
      <View
        style={[
          styles.heading,
          { top: height * HEADING_TOP, left: width * SIDE, right: width * SIDE },
        ]}
        testID="post-heading"
      >
        {drawn.title && run.title !== null && (
          <Text
            style={[
              styles.title,
              ink,
              { fontSize: width * TITLE, lineHeight: width * TITLE * LINE_HEIGHT },
            ]}
            numberOfLines={2}
          >
            {run.title}
          </Text>
        )}
        {drawn.title && day !== "" && (
          <Text
            style={[
              styles.day,
              ink,
              { fontSize: width * DAY, lineHeight: width * DAY * LINE_HEIGHT },
            ]}
            numberOfLines={1}
            testID="post-day"
          >
            {day}
          </Text>
        )}
      </View>
      <View
        style={[
          styles.drawing,
          { top: height * DRAWING_TOP, left: width * SIDE },
          { width: boxWidth, height: boxHeight },
        ]}
        accessible={false}
      >
        <DrawingLines segments={segments} line={line} colour={colours.line} />
      </View>
      <View
        style={[
          styles.results,
          { left: width * SIDE, right: width * SIDE, bottom: height * 0.04 },
        ]}
      >
        {results.map((result) => (
          <View key={result} style={styles.result}>
            <Text style={[styles.label, ink, { fontSize: width * LABEL }]}>
              {resultName(result)}
            </Text>
            <Text style={[styles.value, ink, { fontSize: width * VALUE }]}>
              {resultValue(run, result)}
            </Text>
          </View>
        ))}
      </View>
      {stickers.map((sticker) => (
        <StickerView
          key={sticker.id}
          sticker={sticker}
          width={width}
          height={height}
          onMove={onMoveSticker}
          onRemove={onRemoveSticker}
        />
      ))}
    </View>
  );
});

/** The run's line, a View a segment: hundreds of them on a long run, drawn
 * again only when the line changes, not at each move of an emoji or each
 * choice of the editor around it (TASK-538). */
const DrawingLines = memo(function DrawingLines({
  segments,
  line,
  colour,
}: {
  segments: readonly Segment[];
  line: number;
  colour: string;
}) {
  return segments.map((s, i) => (
    <View
      key={i}
      testID="post-drawing"
      style={[
        styles.line,
        placed(s, line),
        { borderRadius: line / 2, backgroundColor: colour },
      ]}
    />
  ));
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

/** How far a VoiceOver «Move» takes an emoji: a twentieth of the post. */
export const STICKER_STEP = 0.05;

/** The VoiceOver moves of an emoji, as the shape's (TASK-541). */
const STICKER_MOVES: Readonly<Record<string, { dx: number; dy: number }>> = {
  up: { dx: 0, dy: -STICKER_STEP },
  down: { dx: 0, dy: STICKER_STEP },
  left: { dx: -STICKER_STEP, dy: 0 },
  right: { dx: STICKER_STEP, dy: 0 },
};

function inPost(value: number): number {
  return Math.min(1, Math.max(0, value));
}

type StickerProps = {
  sticker: Sticker;
  width: number;
  height: number;
  onMove: (id: number, x: number, y: number) => void;
  onRemove: (id: number) => void;
};

/** One emoji on the post: dragged, it moves; tapped, it goes. While the
 * finger is on it, it moves here alone; the editor hears where it ended
 * when the finger lets go (TASK-538): a move is not the whole editor drawn
 * again. */
function StickerView({ sticker, width, height, onMove, onRemove }: StickerProps) {
  const size = width * EMOJI;
  // Where the finger went down, on the screen, and the emoji then.
  const from = useRef({ pageX: 0, pageY: 0, x: sticker.x, y: sticker.y });
  // Where the finger has it now; null when no finger is on it.
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const at = dragging ?? sticker;
  const moved = (event: GestureResponderEvent) => ({
    dx: event.nativeEvent.pageX - from.current.pageX,
    dy: event.nativeEvent.pageY - from.current.pageY,
  });
  const placedAt = (dx: number, dy: number) => ({
    x: from.current.x + dx / width,
    y: from.current.y + dy / height,
  });
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // A drag on the emoji is the emoji's, not the page's under it.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const { pageX, pageY } = event.nativeEvent;
        from.current = { pageX, pageY, x: sticker.x, y: sticker.y };
      }}
      onResponderMove={(event) => {
        const { dx, dy } = moved(event);
        setDragging(placedAt(dx, dy));
      }}
      onResponderRelease={(event) => {
        const { dx, dy } = moved(event);
        setDragging(null);
        if (isTap(dx, dy)) {
          onRemove(sticker.id);
          return;
        }
        const end = placedAt(dx, dy);
        onMove(sticker.id, end.x, end.y);
      }}
      // Taken by the system (a call, a swipe from the edge): it stays where
      // the finger left it.
      onResponderTerminate={() => {
        if (dragging !== null) {
          onMove(sticker.id, dragging.x, dragging.y);
        }
        setDragging(null);
      }}
      style={[
        styles.sticker,
        {
          left: at.x * width - size * 0.7,
          top: at.y * height - size * 0.7,
          width: size * 1.4,
          height: size * 1.4,
        },
      ]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={sticker.emoji}
      accessibilityHint={t("Drag it to move it. Tap it to take it off.")}
      // VoiceOver cannot drag (TASK-541): its actions move the emoji a step,
      // and its double tap takes it off.
      accessibilityActions={[
        { name: "activate", label: t("Remove {name}", { name: sticker.emoji }) },
        { name: "up", label: t("Move up") },
        { name: "down", label: t("Move down") },
        { name: "left", label: t("Move left") },
        { name: "right", label: t("Move right") },
      ]}
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        const action = event.nativeEvent.actionName;
        if (action === "activate") {
          onRemove(sticker.id);
          return;
        }
        const move = STICKER_MOVES[action];
        if (move !== undefined) {
          onMove(sticker.id, inPost(sticker.x + move.dx), inPost(sticker.y + move.dy));
        }
      }}
      testID="post-sticker"
    >
      <Text style={{ fontSize: size }}>{sticker.emoji}</Text>
    </View>
  );
}

// The post is a picture of Sgrava, the same in any theme: its ground and
// its colours are its look's (postLook), the logo's yellow and black first
// (ADR-0129).
const styles = StyleSheet.create({
  post: {
    overflow: "hidden",
  },
  brand: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  name: {
    fontWeight: fontWeight.bold,
  },
  heading: {
    position: "absolute",
    alignItems: "center",
  },
  title: {
    fontWeight: fontWeight.bold,
    textAlign: "center",
  },
  day: {
    fontWeight: fontWeight.medium,
    textAlign: "center",
  },
  drawing: {
    position: "absolute",
  },
  line: {
    position: "absolute",
  },
  results: {
    position: "absolute",
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 8,
  },
  result: {
    width: "50%",
  },
  label: {
    fontWeight: fontWeight.medium,
  },
  value: {
    fontWeight: fontWeight.bold,
  },
  sticker: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
