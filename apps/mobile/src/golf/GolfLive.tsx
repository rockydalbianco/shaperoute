import type { LatLon } from "@shaperoute/shared-types";
import {
  GOLF_PAR_MAX,
  GOLF_PAR_MIN,
  type GolfCourse,
  type GolfHoleCount,
} from "@shaperoute/shared-types/src/golf";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { currentOwner } from "../account/currentOwner";
import { t } from "../i18n";
import { Chip } from "../match/MatchStart";
import type { Track } from "../navigation/trackRecorder";
import { runSpan, useFirstFixKept } from "../match/runSpan";
import { Tile } from "../screens/RunPanel";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { useUnits } from "../units/useUnits";
import { GolfStart, useGolfCoursesNear } from "./GolfStart";
import { greenDistances, greenOf, parsOf } from "./greenDistance";
import {
  currentHole,
  golfBelongsToRun,
  golfFairway,
  golfMarked,
  golfPutt,
  golfStroke,
  golfUndo,
  type GolfUnderWay,
  goToHole,
  newGolfRound,
  setGolfPar,
} from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { askGolfWithoutGps } from "./golfWithoutGps";
import { fairwayText, greenDistanceText, holeText, parText } from "./golfText";
import { rememberedPars } from "./parMemory";
import { useWatchGolf } from "../watch/useWatchLiveMatch";

/**
 * A round of golf as it goes (TASK-552 part C4, ADR-0436, part 0 choice 8),
 * over the numbers of the recording, as a basketball match (BasketLive):
 * first 9 or 18 holes and the course, then the hole and its par, a big
 * button a stroke, the putt, the fairway on a par 4 or 5, «Undo» of the
 * last tap; «To the green» with the front, middle and back when the map
 * has the green. Kept in a file at each change (golfStore.ts): an app
 * closed in the middle finds it again.
 */

/** Where the player is now: the recording's last fix. */
export function positionOf(track: Track): LatLon | null {
  return track.fixes[track.fixes.length - 1]?.point ?? null;
}

type Update = (change: (round: GolfUnderWay) => GolfUnderWay) => void;

/** The round of this recording, kept at each change: the one in the file
 * when it is this recording's (back from the end with «Keep running», it
 * goes on), else none until the player starts it.
 *
 * One left by another recording that had no line (the app closed in the
 * middle without GPS), with anything marked on it, is offered as the
 * screen opens: taken up here, or discarded, never written over by the
 * next one in silence. `offers` is false at the end of a run, which starts
 * no round. */
export function useGolfUnderWay(
  track: Track,
  now: () => number = Date.now,
  offers = true,
): [GolfUnderWay | null, Update, (round: GolfUnderWay) => void] {
  const [round, setRound] = useState<GolfUnderWay | null>(() => {
    const kept = loadGolfRound();
    const [first, last] = runSpan(track, now());
    if (kept !== null && golfBelongsToRun(kept, first, last, now())) {
      const resumed = kept.endedMs === null ? kept : { ...kept, endedMs: null };
      saveGolfRound(resumed);
      return resumed;
    }
    return null;
  });
  const update = useCallback<Update>((change) => {
    setRound((before) => {
      if (before === null) {
        return before;
      }
      const next = change(before);
      if (next !== before) {
        saveGolfRound(next);
      }
      return next;
    });
  }, []);
  const start = useCallback((fresh: GolfUnderWay) => {
    saveGolfRound(fresh);
    setRound(fresh);
  }, []);
  const [left] = useState<GolfUnderWay | null>(() => {
    const kept = offers && round === null ? loadGolfRound() : null;
    return kept !== null && golfMarked(kept) ? kept : null;
  });
  useEffect(() => {
    if (left !== null) {
      askGolfWithoutGps(
        () => saveGolfRound(null),
        // Its first fix is then this recording's (useFirstFixKept).
        () => start({ ...left, endedMs: null }),
      );
    }
  }, [left, start]);
  useFirstFixKept(track, round, update);
  return [round, update, start];
}

/** The round started with `holesCount` holes on `course`: its pars from the
 * map, and those the player set before on the same course where the map
 * has none. */
export function startedRound(
  startedMs: number,
  holesCount: GolfHoleCount,
  course: GolfCourse | null,
): GolfUnderWay {
  const owner = currentOwner();
  const remembered =
    owner === null || course === null ? {} : rememberedPars(owner, course.id);
  return newGolfRound(
    startedMs,
    holesCount,
    { osm: course?.id ?? null, name: course?.name ?? null },
    { ...remembered, ...parsOf(course) },
  );
}

type Props = { track: Track; now?: () => number; fetchFn?: typeof fetch };

export function GolfLive({ track, now = Date.now, fetchFn }: Props) {
  const [round, update, start] = useGolfUnderWay(track, now);
  // The buttons on the wrist (TASK-552 part F4).
  useWatchGolf(round, update);
  const position = positionOf(track);
  const [chosen, setChosen] = useState<GolfCourse | null>(null);
  // Back in the app with a round on a course: the course again, for its
  // greens (only its id and name are kept).
  const again = useGolfCoursesNear(
    round !== null && round.course.osm !== null && chosen === null ? position : null,
    fetchFn,
  );
  const course = chosen ?? again?.find((one) => one.id === round?.course.osm) ?? null;
  if (round === null) {
    return (
      <GolfStart
        position={position}
        fetchFn={fetchFn}
        onDone={(holesCount, picked) => {
          setChosen(picked);
          start(startedRound(now(), holesCount, picked));
        }}
      />
    );
  }
  return (
    <GolfBoard round={round} update={update} course={course} position={position} />
  );
}

/** The hole being played, its taps and the way to its green. */
export function GolfBoard({
  round,
  update,
  course,
  position,
}: {
  round: GolfUnderWay;
  update: Update;
  course: GolfCourse | null;
  position: LatLon | null;
}) {
  const units = useUnits();
  const hole = currentHole(round);
  const [settingPar, setSettingPar] = useState(false);
  const away = greenDistances(position, greenOf(course, hole.number));
  const fairway = hole.par !== null && hole.par > GOLF_PAR_MIN;
  const marked = fairwayText(hole.fairwayHit);
  const pars = Array.from(
    { length: GOLF_PAR_MAX - GOLF_PAR_MIN + 1 },
    (_, i) => GOLF_PAR_MIN + i,
  );
  return (
    <View style={styles.box} testID="golf-live">
      <View style={styles.row}>
        <Pressable
          style={styles.arrow}
          disabled={round.current === 1}
          accessibilityRole="button"
          accessibilityLabel={t("Previous hole")}
          accessibilityState={{ disabled: round.current === 1 }}
          onPress={() => update((before) => goToHole(before, before.current - 1))}
        >
          <Text style={[styles.arrowText, round.current === 1 && styles.off]}>‹</Text>
        </Pressable>
        <View style={styles.hole}>
          <Text style={styles.holeText} testID="golf-hole">
            {holeText(hole.number)}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSettingPar(!settingPar)}
            testID="golf-par"
          >
            <Text style={styles.parText}>{parText(hole.par)}</Text>
          </Pressable>
        </View>
        <Pressable
          style={styles.arrow}
          disabled={round.current === round.holesCount}
          accessibilityRole="button"
          accessibilityLabel={t("Next hole")}
          accessibilityState={{ disabled: round.current === round.holesCount }}
          onPress={() => update((before) => goToHole(before, before.current + 1))}
        >
          <Text
            style={[styles.arrowText, round.current === round.holesCount && styles.off]}
          >
            ›
          </Text>
        </Pressable>
      </View>
      {(settingPar || hole.par === null) && (
        <View style={styles.chips} testID="golf-pars">
          {pars.map((par) => (
            <Chip
              key={par}
              label={t("Par {number}", { number: par })}
              on={hole.par === par}
              onPress={() => {
                update((before) => setGolfPar(before, hole.number, par));
                setSettingPar(false);
              }}
            />
          ))}
        </View>
      )}
      <View style={styles.taps}>
        <Pressable
          style={[styles.tap, styles.stroke]}
          accessibilityRole="button"
          accessibilityLabel={`${t("Stroke")}: ${hole.strokes}`}
          onPress={() => update(golfStroke)}
          testID="golf-stroke"
        >
          <Text style={styles.tapText}>{t("Stroke")}</Text>
          <Text style={styles.count}>{hole.strokes}</Text>
        </Pressable>
        <Pressable
          style={styles.tap}
          accessibilityRole="button"
          accessibilityLabel={`${t("Putt")}: ${hole.putts}`}
          onPress={() => update(golfPutt)}
          testID="golf-putt"
        >
          <Text style={styles.tapText}>{t("Putt")}</Text>
          <Text style={styles.count}>{hole.putts}</Text>
        </Pressable>
      </View>
      {fairway && (
        <View style={styles.chips}>
          <Chip
            label={t("Fairway hit")}
            on={hole.fairwayHit === true}
            onPress={() =>
              update((before) =>
                golfFairway(before, hole.fairwayHit === true ? null : true),
              )
            }
          />
          <Chip
            label={t("Fairway missed")}
            on={hole.fairwayHit === false}
            onPress={() =>
              update((before) =>
                golfFairway(before, hole.fairwayHit === false ? null : false),
              )
            }
          />
        </View>
      )}
      {away !== null && (
        <View style={styles.green} testID="golf-green">
          <Text style={styles.label}>{t("To the green")}</Text>
          <View style={styles.tiles}>
            <Tile label={t("Front")} value={greenDistanceText(away.front, units)} />
            <Tile label={t("Middle")} value={greenDistanceText(away.middle, units)} />
            <Tile
              label={t("Back of the green")}
              value={greenDistanceText(away.back, units)}
            />
          </View>
        </View>
      )}
      {round.taps.length > 0 && (
        <View style={styles.row}>
          <Text style={styles.last} testID="golf-marked">
            {marked ?? ""}
          </Text>
          <Pressable
            style={styles.undo}
            accessibilityRole="button"
            onPress={() => update(golfUndo)}
          >
            <Text style={styles.undoText}>{t("Undo")}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  arrow: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: {
    color: color.text,
    fontSize: fontSize.heading,
  },
  off: {
    opacity: 0.3,
  },
  hole: {
    flex: 1,
    alignItems: "center",
  },
  holeText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  parText: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  // The stroke the biggest: the tap of every shot.
  taps: {
    flexDirection: "row",
    gap: space.sm,
  },
  tap: {
    flex: 1,
    minHeight: MIN_TAP_SIZE * 1.6,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  stroke: {
    flex: 2,
    minHeight: MIN_TAP_SIZE * 2.2,
  },
  tapText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  count: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  green: {
    gap: space.xs,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  last: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  undo: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  undoText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
