import { Animated, View } from "react-native";

import { figureColour } from "../theme/figureColours";
import { Joint, type Place, placed, played, turned } from "./BodyParts";
import type { RoundTrack, Track } from "./motion";

/**
 * What the moving figure holds (TASK-676 part C3): the ring, the small ball
 * and the band or a strap. One View each, moved like the bones by the native
 * side: a ring and a ball are circles that lean and narrow, a band is a line
 * between two points that grows with their distance.
 */

/** How thick the ring and the band are, in shares of the body's height. */
const RING = 0.022;
const BAND = 0.012;

export function RoundTool({
  tool,
  track,
  place,
}: {
  tool: "ring" | "ball";
  track: RoundTrack;
  place: Place;
}) {
  const { clock, unit, left, top } = place;
  const half = Math.max(...track.wide, ...track.tall);
  const look =
    tool === "ring"
      ? { borderWidth: RING * unit, borderColor: figureColour.tool }
      : { backgroundColor: figureColour.tool };
  return (
    <Animated.View
      testID={`figure-${tool}`}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 2 * half * unit,
        height: 2 * half * unit,
        borderRadius: half * unit,
        ...look,
        transform: [
          {
            translateX: played(
              clock,
              track.x.map((x) => (x - left - half) * unit),
            ),
          },
          {
            translateY: played(
              clock,
              track.y.map((y) => (top - y - half) * unit),
            ),
          },
          { rotate: turned(clock, track.turn) },
          {
            scaleX: played(
              clock,
              track.wide.map((w) => w / half),
            ),
          },
          {
            scaleY: played(
              clock,
              track.tall.map((h) => h / half),
            ),
          },
        ],
      }}
    />
  );
}

export function BandLine({ track, place }: { track: Track; place: Place }) {
  const bone = placed(track, place);
  const thick = BAND * place.unit;
  return (
    <Joint bone={bone}>
      <View
        testID="figure-band"
        style={{
          position: "absolute",
          // From the joint, which is one pixel in its frame: see BodyParts.
          left: 1,
          top: 1 - thick / 2,
          width: bone.length,
          height: thick,
          borderRadius: thick / 2,
          backgroundColor: figureColour.tool,
        }}
      />
    </Joint>
  );
}
