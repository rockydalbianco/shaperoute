import type { LatLon } from "@shaperoute/shared-types";
import {
  GOLF_PAR_MAX,
  GOLF_PAR_MIN,
  GOLF_STROKES_MAX,
  type GolfCourse,
} from "@shaperoute/shared-types/src/golf";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import {
  currentHole,
  golfFairway,
  golfPutt,
  golfScore,
  golfStroke,
  golfUndo,
  type GolfUnderWay,
  goToHole,
  playedHoles,
  setGolfPar,
} from "../../golf/golfState";
import { greenDistanceText, holeText, parText, toParText } from "../../golf/golfText";
import { type GreenDistances, greenDistances, greenOf } from "../../golf/greenDistance";
import { t, tLater } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { useUnits } from "../../units/useUnits";
import { Chip } from "../MatchStart";
import { PLAY_TEXT_GROWS, PlayUndo } from "./PlayFrame";
import { PLAY_ICONS } from "./playIcons";
import {
  heightWith,
  LOW_POINT_BOX,
  PlayHead,
  POINT_BOX,
  SidePoints,
  useSpokenScore,
} from "./PlayScore";

/**
 * The middle of the playing screen for golf (TASK-552 part N4): the hole,
 * large, with its par and the round against the par under it, an arrow each
 * side; the metres to the green when the map has it; the stroke and the
 * putt to touch without looking; the fairway on a par 4 or 5; «Undo» beside
 * the next hole. The round is the one of GolfLive.tsx (golfState.ts).
 */

const PARS = Array.from(
  { length: GOLF_PAR_MAX - GOLF_PAR_MIN + 1 },
  (_, i) => GOLF_PAR_MIN + i,
);

type Update = (change: (round: GolfUnderWay) => GolfUnderWay) => void;

/** The round against the par, without the hole being played: a hole half
 * way would say «−3» after the drive. */
function toParSoFar(round: GolfUnderWay): string {
  const done = playedHoles(round).filter((hole) => hole.number !== round.current);
  return toParText(golfScore(round.holesCount, done).to_par);
}

export function GolfPlay({
  round,
  update,
  course,
  position,
  paused = false,
}: {
  round: GolfUnderWay;
  update: Update;
  course: GolfCourse | null;
  /** Null when the GPS has gone: metres of before would be wrong. */
  position: LatLon | null;
  paused?: boolean;
}) {
  const hole = currentHole(round);
  // The par is set for one hole: another one closes the choice.
  const [parOf, setParOf] = useState<number | null>(null);
  const away = greenDistances(position, greenOf(course, hole.number));
  const last = round.current === round.holesCount;
  const go = (by: 1 | -1) => update((was) => goToHole(was, was.current + by));
  useSpokenScore(
    `${holeText(hole.number)}. ${t("Stroke")}: ${hole.strokes}, ${t("Putt")}: ${hole.putts}`,
  );
  return (
    <>
      <View style={styles.head}>
        <Arrow
          label={t("Previous hole")}
          disabled={round.current === 1}
          onPress={() => go(-1)}
        />
        <Pressable
          style={({ pressed }) => [styles.hole, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${holeText(hole.number)}. ${parText(hole.par)}`}
          onPress={() => setParOf(parOf === hole.number ? null : hole.number)}
          testID="play-hole"
        >
          <PlayHead
            big={holeText(hole.number)}
            strong={parText(hole.par)}
            rest={toParSoFar(round)}
          />
        </Pressable>
        <Arrow next label={t("Next hole")} disabled={last} onPress={() => go(1)} />
      </View>
      {(hole.par === null || parOf === hole.number) && (
        <View style={styles.chips} testID="play-pars">
          {PARS.map((par) => (
            <Chip
              key={par}
              label={t("Par {number}", { number: par })}
              on={hole.par === par}
              onPress={() => {
                update((was) => setGolfPar(was, hole.number, par));
                setParOf(null);
              }}
            />
          ))}
        </View>
      )}
      {away !== null && <ToGreen away={away} />}
      <StrokeCard
        strokes={hole.strokes}
        putts={hole.putts}
        closed={paused || hole.strokes >= GOLF_STROKES_MAX}
        onStroke={() => update(golfStroke)}
        onPutt={() => update(golfPutt)}
      />
      {hole.par !== null && hole.par > GOLF_PAR_MIN && (
        <Fairway
          hit={hole.fairwayHit}
          disabled={paused}
          onMark={(hit) => update((was) => golfFairway(was, hit))}
        />
      )}
      <PlayUndo
        onPress={() => update(golfUndo)}
        disabled={paused || round.taps.length === 0}
        whistle={
          last
            ? undefined
            : {
                label: holeText(round.current + 1),
                icon: PLAY_ICONS.arrow,
                starts: false,
                disabled: false,
                onPress: () => go(1),
              }
        }
      />
    </>
  );
}

function Arrow({
  label,
  next = false,
  disabled,
  onPress,
}: {
  label: string;
  next?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.arrow,
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
    >
      <Image source={PLAY_ICONS.back} style={[styles.icon, next && styles.mirrored]} />
    </Pressable>
  );
}

const GREEN_LABELS: Record<keyof GreenDistances, string> = {
  front: tLater("Front"),
  middle: tLater("Middle"),
  back: tLater("Back of the green"),
};

function ToGreen({ away }: { away: GreenDistances }) {
  const units = useUnits();
  return (
    <View style={styles.green} testID="play-green">
      <Text style={styles.small} maxFontSizeMultiplier={PLAY_TEXT_GROWS}>
        {t("To the green")}
      </Text>
      <View style={styles.row}>
        {(["front", "middle", "back"] as const).map((part, index) => (
          <View
            key={part}
            style={[styles.distance, index > 0 && styles.line]}
            accessible
            accessibilityLabel={`${t(GREEN_LABELS[part])}: ${greenDistanceText(away[part], units)}`}
          >
            <Text
              style={[styles.metres, part === "middle" && styles.middle]}
              maxFontSizeMultiplier={PLAY_TEXT_GROWS}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {greenDistanceText(away[part], units)}
            </Text>
            <Text
              style={styles.small}
              maxFontSizeMultiplier={PLAY_TEXT_GROWS}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {t(GREEN_LABELS[part])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** One card in two: the stroke, wider, and the putt, which is a stroke too. */
function StrokeCard({
  strokes,
  putts,
  closed,
  onStroke,
  onPutt,
}: {
  strokes: number;
  putts: number;
  closed: boolean;
  onStroke: () => void;
  onPutt: () => void;
}) {
  const [low, setLow] = useState(false);
  const halves = [
    { side: "us", label: t("Stroke"), count: strokes, onPress: onStroke },
    { side: "them", label: t("Putt"), count: putts, onPress: onPutt },
  ] as const;
  return (
    <View
      style={[styles.card, closed && styles.off]}
      onLayout={(event) =>
        setLow(event.nativeEvent.layout.height < heightWith(POINT_BOX))
      }
      testID="play-card"
    >
      {halves.map(({ side, label, count, onPress }) => (
        <Pressable
          key={side}
          style={({ pressed }) => [
            side === "us" ? styles.stroke : styles.putt,
            pressed && styles.pressed,
          ]}
          disabled={closed}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${count}`}
          accessibilityState={{ disabled: closed }}
          onPress={onPress}
        >
          <View style={styles.halfIn}>
            <SidePoints
              side={side}
              label={label}
              points={String(count)}
              low={low}
              second={side === "them"}
            />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function Fairway({
  hit,
  disabled,
  onMark,
}: {
  hit: boolean | null;
  disabled: boolean;
  /** Null takes the mark back: a second touch on the same. */
  onMark: (hit: boolean | null) => void;
}) {
  return (
    <View style={styles.row}>
      {[true, false].map((value) => {
        const on = hit === value;
        const ink = on ? color.background : color.text;
        const label = value ? t("Fairway hit") : t("Fairway missed");
        return (
          <Pressable
            key={label}
            style={({ pressed }) => [
              styles.mark,
              on && styles.marked,
              disabled && styles.off,
              pressed && styles.pressed,
            ]}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on, disabled }}
            onPress={() => onMark(on ? null : value)}
          >
            <Image
              source={value ? PLAY_ICONS.check : PLAY_ICONS.cross}
              style={[styles.markIcon, { tintColor: ink }]}
            />
            <Text
              style={[styles.markText, { color: ink }]}
              maxFontSizeMultiplier={PLAY_TEXT_GROWS}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
  },
  hole: {
    flex: 1,
  },
  arrow: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    width: fontSize.title,
    height: fontSize.title,
    tintColor: color.text,
  },
  mirrored: {
    transform: [{ scaleX: -1 }],
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignSelf: "stretch",
    gap: space.sm,
  },
  green: {
    alignItems: "center",
    gap: space.xs / 2,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  distance: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  line: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: color.border,
  },
  metres: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  middle: {
    fontSize: fontSize.title,
  },
  small: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  card: {
    flexGrow: 1,
    minHeight: heightWith(LOW_POINT_BOX),
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: radius.card,
  },
  // The tap of every shot: the wider one.
  stroke: {
    flex: 5,
    backgroundColor: color.accent,
  },
  putt: {
    flex: 3,
    backgroundColor: color.surfaceRaised,
  },
  halfIn: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  mark: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  marked: {
    backgroundColor: color.text,
  },
  markIcon: {
    width: fontSize.input,
    height: fontSize.input,
  },
  markText: {
    flexShrink: 1,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  off: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
