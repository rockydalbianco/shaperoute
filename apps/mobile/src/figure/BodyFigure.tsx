import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { REACH } from "../stretch/poses";
import { figureColour } from "../theme/figureColours";
import { ArmPart, BackPart, HeadPart, LegPart, type Place } from "./BodyParts";
import { type Motion, tracksOf } from "./motion";
import { Reformer } from "./Reformer";
import { BandLine, RoundTool } from "./Tools";
import { useMotionClock } from "./useMotionClock";

/**
 * The moving figure (TASK-676 part P, ADR-0492): a person with some volume
 * and a back that bends, doing one exercise over and over. Views only and no
 * drawing library (ADR-0147). It is told what to do as `stretch/Figure.tsx`
 * is and takes the same frame, so either can stand where the other is; its
 * `pose` is the whole exercise, whose movement is already in it.
 */

type Props = {
  pose: Motion;
  /** The figure's height on screen, in pixels. */
  height: number;
  /** Turned round, to do the other side. */
  mirrored?: boolean;
  /** Whether it moves now: the exercise runs and is not paused. */
  breathing?: boolean;
  /** One cycle's time, when it is not the exercise's own. */
  breathMs?: number;
  /** Already in the pose that says the exercise best. */
  still?: boolean;
  testID?: string;
};

/** Pixels in one height of the body: as large as the frame allows. */
export function unitIn(height: number, box: Motion["box"]): number {
  // As wide as `stretch/Figure.tsx` lets a pose be: whole on a narrow phone.
  return Math.min(
    height,
    height / (box.top - box.bottom),
    (2 * REACH * height) / (box.right - box.left),
  );
}

/** The dots of the trail, in shares of the body's height. */
const DOT = 0.01;

function MovingFigure({
  pose,
  height,
  mirrored = false,
  breathing = false,
  breathMs = pose.ms,
  still = false,
  testID,
}: Props) {
  const clock = useMotionClock({
    ms: breathMs,
    shown: pose.shown,
    running: breathing,
    still,
  });
  const { box } = pose;
  const unit = unitIn(height, box);

  // All the drawing, made once for an exercise and a size: a pause or
  // another pace leaves it as it is.
  const drawing = useMemo(() => {
    const place: Place = { clock, unit, left: box.left, top: box.top };
    const tracks = tracksOf(pose);
    const back = (
      <BackPart
        key="back"
        back={tracks.back}
        belly={tracks.belly}
        spine={tracks.spine}
        facing={pose.facing}
        place={place}
      />
    );
    const leg = (
      <LegPart key="leg" leg={tracks.legNear} working={tracks.thigh} place={place} />
    );
    const dot = Math.max(1, DOT * unit);
    return (
      <>
        {pose.mat !== undefined && (
          <View
            testID="figure-mat"
            style={{
              position: "absolute",
              left: (pose.mat.left - box.left) * unit,
              top: (box.top - pose.mat.top) * unit,
              width: (pose.mat.right - pose.mat.left) * unit,
              height: (pose.mat.top - pose.mat.bottom) * unit,
              borderRadius: 0.012 * unit,
              backgroundColor: figureColour.mat,
            }}
          />
        )}
        {tracks.carriage !== null && (
          <Reformer carriage={tracks.carriage} straps={pose.straps} place={place} />
        )}
        {pose.trail.map((p, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: (p.x - box.left) * unit - dot / 2,
              top: (box.top - p.y) * unit - dot / 2,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: figureColour.trail,
            }}
          />
        ))}
        <ArmPart arm={tracks.armFar} place={place} far />
        {tracks.legFar !== null && <LegPart leg={tracks.legFar} place={place} far />}
        {tracks.ring !== null && (
          <RoundTool tool="ring" track={tracks.ring} place={place} />
        )}
        {tracks.ball !== null && (
          <RoundTool tool="ball" track={tracks.ball} place={place} />
        )}
        {pose.legsInFront ? [back, leg] : [leg, back]}
        {tracks.bands.map((band, i) => (
          <BandLine key={i} track={band} place={place} />
        ))}
        <HeadPart
          neck={tracks.neck}
          facing={pose.facing}
          front={pose.look === "front"}
          place={place}
        />
        <ArmPart arm={tracks.armNear} place={place} />
      </>
    );
  }, [clock, pose, box, unit]);

  return (
    <View
      style={[styles.stage, { height }]}
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View
        style={{
          width: (box.right - box.left) * unit,
          height: (box.top - box.bottom) * unit,
          transform: [{ scaleX: mirrored ? -1 : 1 }],
        }}
      >
        {drawing}
      </View>
    </View>
  );
}

/** Another exercise is another figure: it begins at its own beginning. */
function BodyFigureView(props: Props) {
  return <MovingFigure key={props.pose.id} {...props} />;
}

/** Drawn again only when what it is told changes, not at every second. */
export const BodyFigure = memo(BodyFigureView);

const styles = StyleSheet.create({
  stage: {
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "flex-end",
  },
});
