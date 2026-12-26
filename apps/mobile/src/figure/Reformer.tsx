import { Animated, View } from "react-native";

import { figureColour } from "../theme/figureColours";
import { type Place, played, turned } from "./BodyParts";
import { BAR, BED, GRIP, REST_TOP } from "./footwork";
import { PULLEY } from "./legCirclesStraps";

/**
 * The reformer behind the body (TASK-676 part P): the frame and the bar stay,
 * the carriage goes with the hip, and the springs open from the fixed end as
 * it goes away. All of it is drawn before the body, and nothing of it rises
 * above the bed near the neck.
 */

/** Where the springs hang from the frame, and from the carriage's end. */
const SPRING_END = 0.52;
const SPRING_FROM = 0.09;
/** The strokes of each spring's zigzag, and its height. */
const STROKES = 16;
const ZIGZAG = 0.02;
/** The springs' two heights. */
const SPRINGS = [0.186, 0.164] as const;

type Rect = { left: number; right: number; top: number; high: number; round: number };

export function Reformer({
  carriage,
  straps = false,
  place,
}: {
  carriage: readonly number[];
  /** With the post the straps come from. */
  straps?: boolean;
  place: Place;
}) {
  const { unit, clock, left, top } = place;
  const block = (key: string, rect: Rect, fill: string) => (
    <View
      key={key}
      style={{
        position: "absolute",
        left: (rect.left - left) * unit,
        top: (top - rect.top) * unit,
        width: (rect.right - rect.left) * unit,
        height: rect.high * unit,
        borderRadius: rect.round * unit,
        backgroundColor: fill,
      }}
    />
  );
  const { metal, rail, grip, mat } = figureColour;
  const barFoot = { x: 0.545, y: 0.14 };
  const barLong = Math.hypot(BAR.x - barFoot.x, BAR.y - barFoot.y);
  const barTurn = (Math.atan2(BAR.x - barFoot.x, BAR.y - barFoot.y) * 180) / Math.PI;
  const middle = { x: (BAR.x + barFoot.x) / 2, y: (BAR.y + barFoot.y) / 2 };
  // Each stroke leans more as the spring opens, and grows as it leans.
  const pitches = carriage.map((x) => (SPRING_END - x - SPRING_FROM) / STROKES);
  const longest = Math.hypot(Math.max(...pitches), ZIGZAG);
  const grows = played(
    clock,
    pitches.map((p) => Math.hypot(p, ZIGZAG) / longest),
  );
  const leans = pitches.map((p) => (Math.atan2(ZIGZAG, p) * 180) / Math.PI);
  const strokes = Array.from({ length: STROKES }, (_, i) => ({
    x: played(
      clock,
      pitches.map((p) => -p * (i + 0.5) * unit),
    ),
    turn: turned(clock, i % 2 === 0 ? leans : leans.map((d) => -d)),
  }));
  return (
    <>
      {[-0.66, 0.52].map((x) =>
        block(
          `leg${x}`,
          { left: x, right: x + 0.035, top: 0.13, high: 0.13, round: 0.01 },
          metal,
        ),
      )}
      {block(
        "rail",
        { left: -0.7, right: 0.6, top: 0.145, high: 0.05, round: 0.016 },
        rail,
      )}
      {straps &&
        block(
          "post",
          {
            left: PULLEY.x - 0.0125,
            right: PULLEY.x + 0.0125,
            top: PULLEY.y + 0.012,
            high: PULLEY.y - 0.108,
            round: 0.0125,
          },
          metal,
        )}
      {SPRINGS.map((height) =>
        strokes.map(({ x, turn }, i) => (
          <Animated.View
            key={`${height}-${i}`}
            style={{
              position: "absolute",
              left: (SPRING_END - left - longest / 2) * unit,
              top: (top - height) * unit - 0.75,
              width: longest * unit,
              height: 1.5,
              borderRadius: 0.75,
              backgroundColor: grip,
              transform: [{ translateX: x }, { rotate: turn }, { scaleX: grows }],
            }}
          />
        )),
      )}
      <View
        style={{
          position: "absolute",
          left: (middle.x - 0.01 - left) * unit,
          top: (top - middle.y - barLong / 2) * unit,
          width: 0.02 * unit,
          height: barLong * unit,
          borderRadius: 0.01 * unit,
          backgroundColor: metal,
          transform: [{ rotate: `${barTurn}deg` }],
        }}
      />
      {block(
        "bar",
        {
          left: BAR.x - GRIP,
          right: BAR.x + GRIP,
          top: BAR.y + GRIP,
          high: 2 * GRIP,
          round: GRIP,
        },
        grip,
      )}
      <Animated.View
        testID="figure-carriage"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 2,
          height: 2,
          transform: [
            {
              translateX: played(
                clock,
                carriage.map((x) => x * unit),
              ),
            },
          ],
        }}
      >
        {block(
          "bed",
          { left: -0.525, right: 0.09, top: BED, high: 0.04, round: 0.016 },
          mat,
        )}
        {[-0.4, 0.04].map((x) =>
          block(
            `wheel${x}`,
            {
              left: x - 0.018,
              right: x + 0.018,
              top: 0.176,
              high: 0.036,
              round: 0.018,
            },
            grip,
          ),
        )}
        {/* Low, under the head and the shoulder: never beside the neck. */}
        {block(
          "head",
          { left: -0.525, right: -0.36, top: REST_TOP, high: 0.024, round: 0.012 },
          metal,
        )}
      </Animated.View>
    </>
  );
}
