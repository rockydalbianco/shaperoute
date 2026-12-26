import type { RunActivity } from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { distanceCount, EndHero } from "../activities/EndHero";
import { isOnSnow } from "../activities/snow";
import { isFlight } from "../air/flight";
import { FlightFinishCard } from "../air/FlightFinishCard";
import { flightAirOf } from "../air/flightLegs";
import { FlightLive } from "../air/FlightLive";
import { useFlightNotice } from "../air/flightNotice";
import { useStartLiveAtStart } from "../air/liveAtStart";
import { usePlannedStart } from "../liveShare/usePlannedStart";
import { useClimbNotice } from "../mountain/climbNotice";
import { type FreeRun, pendingFreeRun } from "../navigation/freeRun";
import { freeRunActivity } from "../navigation/freeSport";
import { loadRun } from "../navigation/trackStore";
import { t } from "../i18n";
import { LocationOff } from "../location/LocationOff";
import { GolfEnd } from "../golf/GolfEnd";
import { GolfLive } from "../golf/GolfLive";
import { isGolfRound } from "../golf/golfMode";
import { BasketEnd } from "../match/BasketEnd";
import { BasketLive } from "../match/BasketLive";
import { isBasketMatch, isTennisMatch } from "../match/courtSport";
import { PlayRun } from "../match/play/PlayRun";
import { playsOnItsScreen } from "../match/play/playSports";
import { TennisEnd } from "../match/TennisEnd";
import { TennisLive } from "../match/TennisLive";
import { MatchEnd } from "../match/MatchEnd";
import { MatchLive } from "../match/MatchLive";
import { isMatchSport } from "../match/matchSport";
import { distanceLabel } from "../navigation/phrases";
import {
  AT_START_M,
  compassWords,
  headingDeg,
  relativeDeg,
  toStart,
} from "../navigation/runStats";
import { emptyTrack, type Track } from "../navigation/trackRecorder";
import type { FreeRunState } from "../navigation/useFreeRun";
import { recordedAs, runActivityOf } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { postOfTrack } from "../share/postRun";
import { SharePostButton } from "../share/SharePost";
import { DayResort } from "../ski/DayResort";
import { SkiLegend } from "../skimode/SkiLegend";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { runDistanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { useOutNotice } from "../water/outNotice";
import { WaterEnd } from "../water/WaterEnd";
import { WaterLive } from "../water/WaterLive";
import { isWaterSport } from "../water/waterSport";
import { RunCard } from "./RunDashboard";
import { RunGrid, useRunNumbers } from "./RunPanel";
import { SkiTourFinishCard } from "./SkiTourFinishCard";
import { SkiTourLive } from "./SkiTourLive";
import { SnowFinishCard } from "./SnowFinishCard";

/**
 * A run without a route (TASK-149): over the map that follows the runner,
 * where the start is and which way the runner heads; under it the run's
 * card, with its two pages (TASK-169). At the end, how far, how long and
 * the rest of the numbers, and the line that was run.
 */

export function FreeRunBanner({ state }: { state: FreeRunState }) {
  if (state.status === "denied") {
    return (
      <View style={styles.banner}>
        <LocationOff use="record" />
      </View>
    );
  }
  return <StartPointer track={state.status === "running" ? state.track : null} />;
}

/** Where the start is and which way the runner heads: over the map, and on
 * the page of the data in its place. */
function StartPointer({
  track,
  flat = false,
}: {
  track: Track | null;
  flat?: boolean;
}) {
  // The way to the start in the app's units (TASK-182).
  const units = useUnits();
  const heading = useMemo(() => (track ? headingDeg(track) : null), [track]);
  const start = useMemo(() => (track ? toStart(track) : null), [track]);
  const box = flat ? styles.flat : styles.banner;
  if (start === null) {
    return (
      <View style={box}>
        <Text style={styles.message}>{t("Finding your position…")}</Text>
      </View>
    );
  }
  const headingText =
    heading === null
      ? null
      : t("Heading {direction}", { direction: t(compassWords(heading)) });
  if (start.distanceM < AT_START_M) {
    return (
      <View style={box}>
        <Text style={styles.title}>{t("You are at your start")}</Text>
        {headingText && <Text style={styles.message}>{headingText}</Text>}
      </View>
    );
  }
  // As the runner sees it: up is ahead. Before a heading, up is north, as
  // on the map.
  const turn = Math.round(relativeDeg(start.bearing, heading ?? 0));
  return (
    <View
      style={box}
      accessible
      accessibilityLabel={t(
        "Your start: {distance} in a straight line, to the {direction}",
        {
          distance: distanceLabel(start.distanceM, units),
          direction: t(compassWords(start.bearing)),
        },
      )}
    >
      <View style={styles.row}>
        <View style={styles.badge}>
          <Text
            testID="start-arrow"
            style={[styles.arrow, { transform: [{ rotate: `${turn}deg` }] }]}
          >
            ↑
          </Text>
        </View>
        <View style={styles.words}>
          <Text style={styles.distance}>{distanceLabel(start.distanceM, units)}</Text>
          <Text style={styles.title}>{t("Your start, in a straight line")}</Text>
          {headingText && <Text style={styles.message}>{headingText}</Text>}
        </View>
      </View>
    </View>
  );
}

/** No line yet: one track, so the panel is not told again of nothing. */
const NO_TRACK = emptyTrack();

export function FreeRunCard({
  running,
  track = NO_TRACK,
  onStop,
}: {
  /** The GPS is on: there is a run to pause, and pocket mode makes sense. */
  running: boolean;
  /** The line run so far, for the numbers (TASK-164). */
  track?: Track;
  onStop: () => void;
}) {
  // With «Paddle» in «Settings» the numbers are a paddler's (TASK-251),
  // with «Bike» speeds, as along a route (TASK-251 C); a run's as before.
  // A recording of before MuW for routes only, opened again, goes on with the
  // sport it was made with.
  const settings = runActivityOf(useSport());
  const [madeWith] = useState(() => recordedAs(loadRun()));
  const sport = madeWith ?? settings;
  // Before the first flight on this phone, the notice (TASK-305 part R2).
  useFlightNotice(isFlight(sport));
  // «Share live at start»: the link at the end of the countdown (part R5b).
  useStartLiveAtStart(isFlight(sport));
  // A planned live within its hours: «Start live “…”?» (TASK-468 part B2b1).
  usePlannedStart();
  // Before the first day of mountaineering, its own (TASK-463 part B).
  useClimbNotice(sport === "alpinism");
  // Before the first outing under sail or on a board, one for the four
  // (TASK-533 part B).
  useOutNotice(isWaterSport(sport));
  // A match of tennis or padel on a screen of its own (TASK-552 part N1),
  // while its switch is on: no run's card under it.
  if (playsOnItsScreen(sport)) {
    return <PlayRun sport={sport} track={track} live={running} onStop={onStop} />;
  }
  const card = (
    <RunCard
      track={track}
      live={running}
      heading={<StartPointer track={running ? track : null} flat />}
      onStop={onStop}
      activity={freeRunActivity(sport)}
    />
  );
  // On the slopes, the resort of the day and its weather over the numbers
  // (TASK-406 part D2); on a ski tour, its phase, its VAM, the metres
  // climbed and the height (TASK-415 part B); in flight, the altitude, the
  // vario and the highest altitude (TASK-305 part R2); under sail and on a
  // board, the top speed, a boat's nautical miles, a surf session's waves
  // (TASK-533 part B); in a football or five-a-side match, the sheet before
  // the whistle, then the halves and the taps (TASK-552 part B3).
  return sport === "skiing" ? (
    <View style={styles.skiing}>
      <DayResort />
      {card}
    </View>
  ) : sport === "ski_touring" ? (
    <View style={styles.skiing}>
      <SkiTourLive track={track} live={running} />
      {card}
    </View>
  ) : isFlight(sport) ? (
    <View style={styles.skiing}>
      <FlightLive track={track} live={running} />
      {card}
    </View>
  ) : isWaterSport(sport) ? (
    <View style={styles.skiing}>
      <WaterLive sport={sport} track={track} />
      {card}
    </View>
  ) : isGolfRound(sport) ? (
    // A round of golf (TASK-552 part C4), only with GOLF_ON.
    <View style={styles.skiing}>
      <GolfLive track={track} />
      {card}
    </View>
  ) : isBasketMatch(sport) ? (
    // A basketball match (TASK-552 part D2b), only with COURT_MATCHES_ON.
    <View style={styles.skiing}>
      <BasketLive track={track} />
      {card}
    </View>
  ) : isTennisMatch(sport) ? (
    // A match of tennis or padel (part H2b), only with COURT_MATCHES_ON.
    <View style={styles.skiing}>
      <TennisLive sport={sport} track={track} />
      {card}
    </View>
  ) : isMatchSport(sport) ? (
    <View style={styles.skiing}>
      <MatchLive sport={sport} track={track} />
      {card}
    </View>
  ) : (
    card
  );
}

/** The sport of the run that ended: the one it came with, for a workout of
 * the watch (TASK-533 part F), else the one of «Settings», which a run of
 * the phone was recorded with. */
function useEndedSport(sport: RunActivity | undefined): RunActivity {
  const settings = runActivityOf(useSport());
  return sport ?? settings;
}

export function FreeFinishBanner({ sport }: { sport?: RunActivity } = {}) {
  // A day on the snow is a day, not a run (TASK-375 part C); a day of
  // skiing has its descents yellow and its lifts red and dashed on the map,
  // numbered, and the legend says so (TASK-429 part B, ADR-0357).
  const activity = useEndedSport(sport);
  // A race on foot and in the air, its map in two colours (TASK-305 part
  // R6c): the run that ended, read once.
  const race = useMemo(
    () => isFlight(activity) && flightAirOf(pendingFreeRun()) !== null,
    [activity],
  );
  if (isFlight(activity)) {
    // A flight is a flight (TASK-305 part R2).
    return (
      <View style={styles.banner}>
        <Text style={styles.title}>{t("Your flight")}</Text>
        <Text style={styles.message}>
          {race
            ? t("White: on foot. Yellow: in the air.")
            : t("White: where you flew.")}
        </Text>
      </View>
    );
  }
  if (isWaterSport(activity)) {
    // An outing under sail or on a board (TASK-533 part B): «outing» for
    // the four, as everywhere else.
    return (
      <View style={styles.banner}>
        <Text style={styles.title}>{t("Your outing")}</Text>
        <Text style={styles.message}>{t("White: your track.")}</Text>
      </View>
    );
  }
  if (
    isMatchSport(activity) ||
    isBasketMatch(activity) ||
    isTennisMatch(activity) ||
    isGolfRound(activity)
  ) {
    // A match (TASK-552 parts B3, D2b and H2b), or a round of golf (part
    // C4): where it was played.
    return (
      <View style={styles.banner}>
        <Text style={styles.title}>{t("Where you played")}</Text>
        <Text style={styles.message}>{t("White: your track.")}</Text>
      </View>
    );
  }
  const snow = isOnSnow(activity);
  // A day on snowshoes is a day too, walked (TASK-413 part C).
  const snowshoes = activity === "snowshoeing";
  return (
    <View style={styles.banner}>
      <Text style={styles.title}>
        {snow || snowshoes ? t("Your day") : t("Your run")}
      </Text>
      {activity === "skiing" ? (
        <SkiLegend />
      ) : (
        <Text style={styles.message}>
          {snowshoes
            ? t("White: where you walked.")
            : snow
              ? t("White: where you skied.")
              : t("White: what you ran.")}
        </Text>
      )}
    </View>
  );
}

type FinishProps = {
  run: FreeRun;
  /** Goes back to the run, when its track can still go on. */
  onResume?: () => void;
  /** Leaves the screen, and the run with it. Absent when the way out is
   * not the card's: «Save» and «Discard», under it (TASK-172). */
  onDone?: () => void;
  /** The sport the run came with, over the one of «Settings»: a workout of
   * the watch says its own (TASK-533 part F). */
  sport?: RunActivity;
};

/** The end of a run without a route or, on the snow, of the day
 * (TASK-375 part C), or of a ski tour with its phases (TASK-415 part B), or
 * of a flight (TASK-305 part R2), or of a day on snowshoes (TASK-413 C),
 * or of an outing under sail or on a board (TASK-533 part B), or of a
 * football or five-a-side match (TASK-552 part B3): the sport of
 * «Settings» says which, or the watch's for its workout (TASK-533 part F). */
export function FreeFinishCard(props: FinishProps) {
  const activity = useEndedSport(props.sport);
  return activity === "paragliding" ? (
    <FlightFinishCard {...props} activity={activity} />
  ) : activity === "ski_touring" ? (
    <SkiTourFinishCard {...props} activity={activity} />
  ) : isWaterSport(activity) ? (
    // Before the days on the snow: `isOnSnow` is every sport recorded
    // without a shape, these four too.
    <WaterEnd {...props} activity={activity} />
  ) : isGolfRound(activity) ? (
    // A round of golf (part C4), before the days on the snow too.
    <GolfEnd {...props} />
  ) : isBasketMatch(activity) ? (
    // A basketball match (part D2b), before the days on the snow too.
    <BasketEnd {...props} />
  ) : isTennisMatch(activity) ? (
    // A match of tennis or padel (part H2b), before the days on the snow too.
    <TennisEnd {...props} sport={activity} />
  ) : isMatchSport(activity) ? (
    // Before the days on the snow too, for the same reason.
    <MatchEnd {...props} activity={activity} />
  ) : isOnSnow(activity) || activity === "snowshoeing" ? (
    // A day on snowshoes ends as a day of cross-country (TASK-413 part C).
    <SnowFinishCard {...props} activity={activity} />
  ) : (
    <RunFinishCard {...props} />
  );
}

function RunFinishCard({ run, onResume, onDone }: FinishProps) {
  const { track } = run;
  // A run that is over: its clock stands at the last fix.
  // On the water, a paddler's numbers: the file says so (TASK-251).
  const numbers = useRunNumbers(track, false, undefined, run.activity);
  // "4.01 km" or, with miles, "2.49 mi" (TASK-182).
  const total = runDistanceLabel(track.distanceM, numbers.units);
  const distance = distanceCount(track.distanceM, numbers.units);
  // The road's apricot (TASK-523 part G1): what reaches here is on the
  // road, on foot, by bike or on the water.
  const colour = color.section.draw;
  return (
    <View style={styles.finish}>
      <Cascade index={0}>
        <EndHero
          colour={colour}
          activity={run.activity}
          count={distance.count}
          format={distance.format}
          unit={numbers.units}
          label={t("Distance: {distance}", { distance: total })}
        />
      </Cascade>
      <Cascade index={1}>
        <RunGrid numbers={numbers} veil={colour} />
      </Cascade>
      <Cascade index={2} style={styles.finishButtons}>
        {/* The post of the run (TASK-231). */}
        <SharePostButton makeRun={() => postOfTrack(track, run.activity)} />
        {onResume && (
          <Pressable
            style={styles.button}
            onPress={onResume}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Keep running")}</Text>
          </Pressable>
        )}
        {onDone && (
          <Pressable style={styles.button} onPress={onDone} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Done")}</Text>
          </Pressable>
        )}
      </Cascade>
    </View>
  );
}

/** The disc of the arrow: a thumb wide, as the round buttons of the run. */
const BADGE = MIN_TAP_SIZE + space.md;

const box = {
  gap: space.xs,
  padding: space.md,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: color.borderStrong,
  backgroundColor: color.surfaceRaised,
} as const;

const styles = StyleSheet.create({
  skiing: {
    gap: space.md,
  },
  // Alone at the top of the map: it takes the width the way back leaves.
  banner: {
    ...box,
    flex: 1,
  },
  // On the page of the data: as tall as what it says.
  flat: box,
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  // A dark disc under the arrow, so it reads as a sign (TASK-204).
  badge: {
    width: BADGE,
    height: BADGE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.background,
  },
  // The colour of the start (ADR-0040), not the yellow: that is the route's
  // and the main action's (ADR-0046).
  arrow: {
    color: color.startHere,
    fontSize: fontSize.title + space.sm,
    fontWeight: fontWeight.bold,
  },
  words: {
    flex: 1,
  },
  distance: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  title: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  message: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  finish: {
    gap: space.md,
  },
  finishButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
