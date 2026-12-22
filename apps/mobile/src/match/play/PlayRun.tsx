import { useContext, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { sportName } from "../../activities/calendarText";
import { CheersLine } from "../../cheers/CheersLine";
import { useCheersDuring } from "../../cheers/useCheersDuring";
import { t } from "../../i18n";
import { LiveShareButton } from "../../liveShare/LiveShareButton";
import { useLiveShareFeed } from "../../liveShare/useLiveShareFeed";
import { LocationOff } from "../../location/LocationOff";
import { freeRunActivity } from "../../navigation/freeSport";
import { openMusic } from "../../navigation/music";
import { pauseRun, resumeRun } from "../../navigation/runControl";
import { openPause, type Track } from "../../navigation/trackRecorder";
import { usePocketMode } from "../../navigation/usePocketMode";
import { useRunAwake } from "../../navigation/useRunAwake";
import { Countdown } from "../../screens/Countdown";
import { confirmPocketMode, PocketScreen } from "../../screens/PocketScreen";
import { useRunNumbers } from "../../screens/RunPanel";
import { space } from "../../theme/tokens";
import { useWatch } from "../../watch/useWatch";
import { useWatchTennis } from "../../watch/useWatchLiveMatch";
import { TennisBoard, tennisDone, useTennisUnderWay } from "../TennisLive";
import { TennisStart } from "../TennisStart";
import type { TennisSport } from "../tennisState";
import { PlayFoot, PlayFrame } from "./PlayFrame";
import { TennisPlay } from "./TennisPlay";

/**
 * A match of tennis or padel recorded, on its own screen (TASK-552 part
 * N1): the same recording as every sport (the watch and its heart rate,
 * the live link, the screen kept on, pocket mode, the countdown), without
 * the run's numbers and pages. The sheet before the match stays over the
 * map, as before; at «Done» the match takes the whole screen, and keeps it
 * if the GPS goes: the score goes on, the time stays, «Stop» is there. An app opened
 * again in the middle opens on it, with the score of the file and the time
 * of the track.
 */

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export function PlayRun({
  sport,
  track: recorded,
  live,
  onStop,
  now = Date.now,
}: {
  sport: TennisSport;
  track: Track;
  /** The GPS is on. */
  live: boolean;
  onStop: () => void;
  now?: () => number;
}) {
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  // The GPS gone, the track comes empty: the last one stays on the screen,
  // with its time.
  const [track, setTrack] = useState(recorded);
  if (live && recorded !== track) {
    setTrack(recorded);
  }
  const [match, update] = useTennisUnderWay(sport, track, now);
  useWatchTennis(match, update);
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
  // The match goes on without the GPS: the screen with it.
  useRunAwake(live || (begun && match.set));
  const playing = match.set && begun;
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
        {match.set ? (
          <TennisBoard match={match} update={update} now={now} />
        ) : (
          <TennisStart sport={sport} onDone={tennisDone(match, update, now)} />
        )}
        {foot}
        {over}
      </View>
    );
  }
  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <PlayFrame
        sport={sport}
        time={numbers.time}
        bpm={bpm}
        note={paused ? t("Paused") : sportName(sport)}
        insets={insets}
        foot={foot}
      >
        {!live && <LocationOff use="record" />}
        <TennisPlay match={match} update={update} now={now} paused={paused && live} />
        <CheersLine cheers={cheers} />
        {paused && <LiveShareButton canStart={live} />}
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
