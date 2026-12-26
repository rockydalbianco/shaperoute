import type { MatchSport } from "@shaperoute/shared-types";
import type { GolfCourse } from "@shaperoute/shared-types/src/golf";
import { type ReactNode, useContext, useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { sportName } from "../../activities/calendarText";
import { CheersLine } from "../../cheers/CheersLine";
import { useCheersDuring } from "../../cheers/useCheersDuring";
import {
  GolfBoard,
  positionOf,
  startedRound,
  useGolfUnderWay,
} from "../../golf/GolfLive";
import { GolfStart, useGolfCoursesNear } from "../../golf/GolfStart";
import { t } from "../../i18n";
import { LiveShareButton } from "../../liveShare/LiveShareButton";
import { useLiveShareFeed } from "../../liveShare/useLiveShareFeed";
import { LocationOff } from "../../location/LocationOff";
import { clockLabel } from "../../navigation/freeRun";
import { freeRunActivity } from "../../navigation/freeSport";
import { openMusic } from "../../navigation/music";
import { pauseRun, resumeRun } from "../../navigation/runControl";
import { activeMs, openPause, type Track } from "../../navigation/trackRecorder";
import { usePocketMode } from "../../navigation/usePocketMode";
import { useRunAwake } from "../../navigation/useRunAwake";
import { CheckinDuringPlay } from "../../safetyCheckin/CheckinLine";
import { Countdown } from "../../screens/Countdown";
import { confirmPocketMode, PocketScreen } from "../../screens/PocketScreen";
import { useRunNumbers } from "../../screens/RunPanel";
import { space } from "../../theme/tokens";
import { useWatch } from "../../watch/useWatch";
import {
  useWatchBasket,
  useWatchFootball,
  useWatchGolf,
  useWatchTennis,
} from "../../watch/useWatchLiveMatch";
import { BasketBoard, basketDone, useBasketUnderWay } from "../BasketLive";
import { BasketStart } from "../BasketStart";
import { MatchBoard, matchDone, useMatchUnderWay } from "../MatchLive";
import { MatchStart } from "../MatchStart";
import { TennisBoard, tennisDone, useTennisUnderWay } from "../TennisLive";
import { TennisStart } from "../TennisStart";
import { isTennisSport, type TennisSport } from "../tennisState";
import { BasketPlay } from "./BasketPlay";
import { FootballPlay } from "./FootballPlay";
import { GolfPlay } from "./GolfPlay";
import { PlayFoot, PlayFrame } from "./PlayFrame";
import type { PlaySport } from "./playSports";
import { TennisPlay } from "./TennisPlay";

/**
 * A match recorded, on its own screen (TASK-552 part N; tennis and padel
 * N1, football and five-a-side N2, basketball N3, a round of golf N4): the same recording as every sport (the watch and its heart rate,
 * the live link, the screen kept on, pocket mode, the countdown), without
 * the run's numbers and pages. The sheet before the match stays over the
 * map, as before; at «Done» the match takes the whole screen, and keeps it
 * if the GPS goes: the score and the time go on, «Stop» is there. An app opened
 * again in the middle opens on it, with the score of the file and the time
 * of the track.
 */

/** How often the clock without the GPS is read. */
const TICK_MS = 1000;

/**
 * The time of a match whose GPS has gone: the phone's clock carries on from
 * what the track had, as the players do. A pause open when it went ends
 * there, with nothing left to resume. Null while the GPS is on.
 */
function useClockWithoutGps(gone: boolean, track: Track): string | null {
  const [clock, setClock] = useState<{ fromMs: number; nowMs: number } | null>(null);
  useEffect(() => {
    if (!gone) {
      return;
    }
    const fromMs = Date.now();
    const tick = () => setClock({ fromMs, nowMs: Date.now() });
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [gone]);
  if (!gone || clock === null) {
    return null;
  }
  const { fromMs, nowMs } = clock;
  return clockLabel(activeMs(track, fromMs) + nowMs - fromMs);
}

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

type RunProps<S extends PlaySport> = {
  sport: S;
  track: Track;
  /** The GPS is on. */
  live: boolean;
  onStop: () => void;
  now?: () => number;
};

/** The sport's own match, on the screen they share. */
export function PlayRun({ sport, ...props }: RunProps<PlaySport>) {
  if (isTennisSport(sport)) {
    return <TennisRun sport={sport} {...props} />;
  }
  if (sport === "golf") {
    return <GolfRun sport={sport} {...props} />;
  }
  return sport === "basketball" ? (
    <BasketRun sport={sport} {...props} />
  ) : (
    <FootballRun sport={sport} {...props} />
  );
}

function TennisRun(props: RunProps<TennisSport>) {
  const { sport, track, now = Date.now } = props;
  const [match, update] = useTennisUnderWay(sport, track, now);
  useWatchTennis(match, update);
  return (
    <MatchRun
      {...props}
      set={match.set}
      before={
        match.set ? (
          <TennisBoard match={match} update={update} now={now} />
        ) : (
          <TennisStart sport={sport} onDone={tennisDone(match, update, now)} />
        )
      }
      middle={(paused) => (
        <TennisPlay match={match} update={update} now={now} paused={paused} />
      )}
    />
  );
}

function FootballRun(props: RunProps<MatchSport>) {
  const { sport, track, now = Date.now } = props;
  const [match, update] = useMatchUnderWay(sport, track, now);
  useWatchFootball(match, update);
  return (
    <MatchRun
      {...props}
      set={match.set}
      before={
        match.set ? (
          <MatchBoard match={match} update={update} now={now} />
        ) : (
          <MatchStart sport={sport} onDone={matchDone(match, update, now)} />
        )
      }
      middle={(paused) => (
        <FootballPlay match={match} update={update} now={now} paused={paused} />
      )}
    />
  );
}

function BasketRun(props: RunProps<"basketball">) {
  const { track, now = Date.now } = props;
  const [match, update] = useBasketUnderWay(track, now);
  useWatchBasket(match, update);
  return (
    <MatchRun
      {...props}
      set={match.set}
      before={
        match.set ? (
          <BasketBoard match={match} update={update} now={now} />
        ) : (
          <BasketStart onDone={basketDone(match, update, now)} />
        )
      }
      middle={(paused) => (
        <BasketPlay match={match} update={update} now={now} paused={paused} />
      )}
    />
  );
}

/** A round of golf, as GolfLive.tsx keeps it: none until the holes and the
 * course are chosen. */
function GolfRun(props: RunProps<"golf">) {
  const { track, live, now = Date.now } = props;
  const [round, update, start] = useGolfUnderWay(track, now);
  useWatchGolf(round, update);
  const position = positionOf(track);
  const [chosen, setChosen] = useState<GolfCourse | null>(null);
  // Opened again in the middle: the course again, for its greens.
  const again = useGolfCoursesNear(
    round !== null && round.course.osm !== null && chosen === null ? position : null,
  );
  const course = chosen ?? again?.find((one) => one.id === round?.course.osm) ?? null;
  return (
    <MatchRun
      {...props}
      set={round !== null}
      before={
        round === null ? (
          <GolfStart
            position={position}
            onDone={(holesCount, picked) => {
              setChosen(picked);
              start(startedRound(now(), holesCount, picked));
            }}
          />
        ) : (
          <GolfBoard
            round={round}
            update={update}
            course={course}
            position={position}
          />
        )
      }
      middle={(paused) =>
        round !== null && (
          <GolfPlay
            round={round}
            update={update}
            course={course}
            position={live ? position : null}
            paused={paused}
          />
        )
      }
    />
  );
}

function MatchRun({
  sport,
  track: recorded,
  live,
  onStop,
  set,
  before,
  middle,
}: RunProps<PlaySport> & {
  /** «Done» was touched on the sheet. */
  set: boolean;
  /** Over the map, before the recording and «Done» are both there. */
  before: ReactNode;
  middle: (paused: boolean) => ReactNode;
}) {
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  // The GPS gone, the track comes empty: the last one stays, for the time.
  const [track, setTrack] = useState(recorded);
  if (live && recorded !== track) {
    setTrack(recorded);
  }
  const numbers = useRunNumbers(track, live, undefined, freeRunActivity(sport), sport);
  const pocket = usePocketMode(live);
  const bpm = useWatch(sport, onStop);
  const paused = openPause(track) !== null;
  useLiveShareFeed(track, numbers.energy, bpm, paused);
  const cheers = useCheersDuring(live);
  // Once the recording has begun, the screen stays without the GPS too.
  const [begun, setBegun] = useState(live);
  if (live && !begun) {
    setBegun(true);
  }
  const clock = useClockWithoutGps(begun && !live, track);
  // The match goes on without the GPS: the screen with it.
  useRunAwake(live || (begun && set));
  const playing = set && begun;
  const foot = (
    <PlayFoot
      paused={paused}
      live={live}
      onPocket={() => confirmPocketMode(pocket.enter)}
      onPause={pauseRun}
      onResume={resumeRun}
      onMusic={() => void openMusic()}
      onStop={onStop}
    />
  );
  // Over whatever is open: a screen inside another one has to be its child.
  const over = (
    <>
      <PocketScreen on={pocket.on} onExit={pocket.exit} />
      <Countdown />
    </>
  );
  if (!playing) {
    return (
      <View style={styles.before} testID="play-before">
        {before}
        {foot}
        {over}
      </View>
    );
  }
  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <PlayFrame
        sport={sport}
        time={clock ?? numbers.time}
        bpm={bpm}
        note={paused ? t("Paused") : sportName(sport)}
        insets={insets}
        foot={foot}
      >
        {!live && <LocationOff use="record" />}
        {middle(paused && live)}
        <CheersLine cheers={cheers} />
        {paused ? <LiveShareButton canStart={live} /> : <CheckinDuringPlay />}
      </PlayFrame>
      {over}
    </Modal>
  );
}

const styles = StyleSheet.create({
  before: {
    gap: space.md,
  },
});
