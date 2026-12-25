import type { MatchSport } from "@shaperoute/shared-types";
import { useState } from "react";
import {
  type DimensionValue,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { color, radius } from "../../theme/tokens";
import { tintOver } from "../../ui/tint";
import { LineupPlayer, PLAYER_SIZE } from "./LineupPlayer";
import { type Lineup, placeNear } from "./lineupState";
import type { Spot } from "./formations";

/** The pitch as drawn: its width for its length. A pitch of eleven is
 * longer than this: a little shorter, it leaves the squad in sight. */
const PITCH_RATIO = 0.7;

/** The lines, as shares of the pitch: the centre circle's width, and the
 * area's and the goal area's width and depth. Five-a-side has one area,
 * round, and no other. */
const LINES = {
  football: { circle: 0.26, area: [0.58, 0.15], goalArea: [0.27, 0.055] },
  futsal: { circle: 0.28, area: [0.62, 0.16], goalArea: null },
} as const;

type Props = {
  sport: MatchSport;
  lineup: Lineup;
  nameOf: (shirt: number) => string;
  /** The place on the pitch picked with a touch; null with none. */
  picked: number | null;
  onTouch: (at: number) => void;
  /** A touch on the grass. */
  onSpot: (spot: Spot) => void;
  onMove: (at: number, spot: Spot) => void;
  onSwap: (a: number, b: number) => void;
};

function pct(share: number): DimensionValue {
  return `${Math.round(share * 1000) / 10}%`;
}

/**
 * The pitch of the lineup from above, one's own goal at the bottom, and its
 * players (TASK-579 part A1). Drawn with plain views, as PitchHeat.
 */
export function LineupPitch({
  sport,
  lineup,
  nameOf,
  picked,
  onTouch,
  onSpot,
  onMove,
  onSwap,
}: Props) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  function drop(at: number, spot: Spot) {
    if (size === null) {
      return;
    }
    const other = placeNear(lineup, at, spot, size, PLAYER_SIZE * 0.6);
    if (other === null) {
      onMove(at, spot);
    } else {
      onSwap(at, other);
    }
  }

  function touchGrass(event: GestureResponderEvent) {
    if (size !== null) {
      const { locationX, locationY } = event.nativeEvent;
      onSpot({ x: locationX / size.width, y: locationY / size.height });
    }
  }

  return (
    <View
      style={styles.pitch}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
      testID="lineup-pitch"
    >
      <PitchLines sport={sport} />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={touchGrass}
        accessible={false}
        importantForAccessibility="no"
        testID="lineup-grass"
      />
      {size !== null &&
        lineup.spots.map((spot, at) => {
          const shirt = lineup.order[at];
          return (
            <LineupPlayer
              key={shirt}
              shirt={shirt}
              name={nameOf(shirt)}
              spot={spot}
              pitch={size}
              keeper={at === 0}
              picked={picked === at}
              other={
                picked === null || picked === at ? null : nameOf(lineup.order[picked])
              }
              onTouch={() => onTouch(at)}
              onDrop={(to) => drop(at, to)}
            />
          );
        })}
    </View>
  );
}

function PitchLines({ sport }: { sport: MatchSport }) {
  const { circle, area, goalArea } = LINES[sport];
  const round = sport === "futsal";
  const box = ([width, height]: readonly [number, number]) => ({
    width: pct(width),
    left: pct((1 - width) / 2),
    height: pct(height),
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.halfway} />
      <View
        style={[
          styles.circle,
          {
            width: pct(circle),
            left: pct((1 - circle) / 2),
            top: pct(0.5 - (circle * PITCH_RATIO) / 2),
          },
        ]}
      />
      <View style={[styles.box, styles.top, round && styles.roundTop, box(area)]} />
      <View
        style={[styles.box, styles.bottom, round && styles.roundBottom, box(area)]}
      />
      {goalArea !== null && (
        <>
          <View style={[styles.box, styles.top, box(goalArea)]} />
          <View style={[styles.box, styles.bottom, box(goalArea)]} />
        </>
      )}
    </View>
  );
}

const LINE = 1.5;
/** The colour the field sports have on the Live map, as a veil. */
const GRASS = tintOver(color.liveMap.field, color.surface, 0.25);
/** The corner of five-a-side's round area. */
const ROUND = 60;

const styles = StyleSheet.create({
  pitch: {
    width: "100%",
    aspectRatio: PITCH_RATIO,
    overflow: "hidden",
    borderRadius: radius.md,
    borderWidth: LINE,
    borderColor: color.textMuted,
    backgroundColor: GRASS,
  },
  halfway: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    height: LINE,
    backgroundColor: color.textMuted,
  },
  circle: {
    position: "absolute",
    aspectRatio: 1,
    borderRadius: radius.pill,
    borderWidth: LINE,
    borderColor: color.textMuted,
  },
  box: {
    position: "absolute",
    borderWidth: LINE,
    borderColor: color.textMuted,
  },
  top: {
    top: -LINE,
  },
  bottom: {
    bottom: -LINE,
  },
  roundTop: {
    borderBottomLeftRadius: ROUND,
    borderBottomRightRadius: ROUND,
  },
  roundBottom: {
    borderTopLeftRadius: ROUND,
    borderTopRightRadius: ROUND,
  },
});
