import type { Activity, RunActivity } from "@shaperoute/shared-types";
import { type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { isFlight } from "../air/flight";
import { RunGameLine, useRunGameStrip } from "../game/RunGameStrip";
import { t, tLater } from "../i18n";
import { CheersLine } from "../cheers/CheersLine";
import { useCheersDuring } from "../cheers/useCheersDuring";
import { LiveShareButton } from "../liveShare/LiveShareButton";
import { useLiveShareFeed } from "../liveShare/useLiveShareFeed";
import { openMusic } from "../navigation/music";
import {
  pauseRun,
  resumeRun,
  setAutoPause,
  setVoice,
  useRunControl,
} from "../navigation/runControl";
import { PADDLE_PACE_M, PADDLE_PACE_UNIT } from "../navigation/paddle";
import { speedChange, speedNumber } from "../navigation/ride";
import { changeLabel, climbM, type Split, splits } from "../navigation/runMetrics";
import {
  FIRST_PAGE,
  runPage,
  type RunPage,
  setRunPage,
  swipedTo,
  useRunPage,
} from "../navigation/runPage";
import { paceClock } from "../navigation/runStats";
import { SWIM_PACE_M, SWIM_PACE_UNIT } from "../navigation/swim";
import { openPause, type Track } from "../navigation/trackRecorder";
import { usePocketMode } from "../navigation/usePocketMode";
import { useRunAwake } from "../navigation/useRunAwake";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { RunTileEditor } from "../runTiles/RunTileEditor";
import { RunTiles } from "../runTiles/RunTiles";
import { TileGuide } from "../runTiles/TileGuide";
import { useTileLayout } from "../runTiles/tileStore";
import { runActivityOf, type Sport, sportOfRun } from "../settings/sport";
import { usePlanToGo } from "../gym/planToGo";
import { useSport } from "../settings/useSport";
import { metresPer } from "../units/format";
import type { Units } from "../units/units";
import { VoiceSetting } from "../voice/VoiceSetting";
import {
  KNOTS_UNIT,
  knots,
  METRES_PER_NM,
  NAUTICAL_MILES_UNIT,
} from "../water/waterUnits";
import { useWatch } from "../watch/useWatch";
import { WatchHeart } from "../watch/WatchHeart";
import { CompassLine } from "./CompassLine";
import { Countdown } from "./Countdown";
import { HoldButton, ROUND_BUTTON } from "./HoldButton";
import { confirmPocketMode, PocketScreen } from "./PocketScreen";
import {
  distanceUnitOf,
  RouteBar,
  type RouteProgress,
  RunGrid,
  type RunNumbers,
  RunStrip,
  useRunNumbers,
} from "./RunPanel";
import { FoldHandle, foldedAfter, RunFoldedStrip, upOrDown } from "./RunFoldedStrip";
import { RunPageGlyph } from "./RunPageGlyphs";

/**
 * A run in progress, with a route or without one (TASK-169, ADR-0137):
 * three pages a swipe apart (TASK-422, ADR-0350). «Compass», on the left,
 * is the map alone, turned where the phone points, with only the run's
 * buttons under it; «Map» is the map with the turn over it and, under it,
 * a few numbers; «Data» is every number, the kilometres one by one and the
 * run's switches, with no map. All have the same way to pause, to go on
 * and to stop. With miles (TASK-182) the kilometres are miles, one by one
 * too: worked out here from the track, which stays in metres. Under the
 * numbers of «Map» and «Data», on a run on foot with an account, the
 * game's line (TASK-296 part E): the next shape to collect, or the pace
 * piece in hand against its target; read once as the run starts. The page
 * open lives in `runPage.ts`: the map above the card reads it too.
 */

export { type RunPage, SWIPE_M, swipedTo } from "../navigation/runPage";

/** Whether a drag has gone sideways enough to be taken from what is under it. */
function sideways(dx: number, dy: number): boolean {
  return Math.abs(dx) > 16 && Math.abs(dx) > 2 * Math.abs(dy);
}

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** How long the page of the data takes to slide in or out. */
const SLIDE_MS = 220;

type Props = {
  /** The line run so far. */
  track: Track;
  /** The GPS is on and the run is not over. */
  live: boolean;
  /** Along a route: what is left of it. */
  route?: RouteProgress;
  /** The route is run to its end: only «Finish» is left. */
  arrived?: boolean;
  /** On «Data», in place of the map: the next turn, or where the start is. */
  heading?: ReactNode;
  /** The run ends: «Stop» held, or «Finish». */
  onStop: () => void;
  /** The route's: on a bike the numbers are speeds (TASK-216). */
  activity?: Activity;
  /** What is really being recorded, for the watch, the live, the calories
   * and the tiles: a paddle along a friend's drawing is one whatever
   * «Settings» has. Absent, the sport of «Settings». */
  sport?: RunActivity;
  /** For the tests: the fetch and the key the game's line asks with. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

export function RunCard({
  track,
  live,
  route,
  arrived = false,
  heading,
  onStop,
  activity,
  sport: recorded,
  fetchFn,
  apiKey,
}: Props) {
  // The sport «Save» takes, the recording's or the one of «Settings»: its
  // calories (TASK-424 part C2), and the watch's activity.
  const settings = useSport();
  const sport = recorded ?? runActivityOf(settings);
  const chosen =
    sport === runActivityOf(settings) ? settings : (sportOfRun(sport) ?? settings);
  // Recorded freely on a day of a plan (TASK-461 B2c): what is left of it,
  // as of a route.
  const climbed = useMemo(() => climbM(track), [track]);
  const planDay = usePlanToGo(chosen, track.distanceM, climbed);
  const shown = route ?? planDay ?? undefined;
  const numbers = useRunNumbers(track, live && !arrived, shown, activity, sport);
  const control = useRunControl();
  const pocket = usePocketMode(live && !arrived);
  // The screen on for the whole run, pocket mode or not (TASK-255).
  useRunAwake(live && !arrived);
  // The game's line (TASK-296 part E): the API asked once, here, as the
  // run starts; the line then follows the track, on both pages.
  const game = useRunGameStrip(track, activity, { fetchFn, key: apiKey });
  // The Apple Watch along (TASK-370 A3): the same state on both, its heart
  // rate here.
  const bpm = useWatch(sport, onStop);
  const page = useRunPage();
  // The next run opens on «Map» again.
  useEffect(() => () => setRunPage(FIRST_PAGE), []);
  const paused = openPause(track) !== null;
  // «Share live» (TASK-424 part B1): the numbers go to the live link, when
  // the runner made one; the end of this screen ends it.
  // A flight sends the numbers of the air too (TASK-305 part R2).
  useLiveShareFeed(track, numbers.energy, bpm, paused, isFlight(sport));
  // The cheers that reach the live, under its button (TASK-592 part E2).
  const cheers = useCheersDuring(live && !arrived, { fetchFn, key: apiKey });
  const share = (
    <>
      <LiveShareButton
        canStart={live && !arrived}
        sport={sport}
        fetchFn={fetchFn}
        apiKey={apiKey}
      />
      <CheersLine cheers={cheers} />
    </>
  );
  // The card of «Map» folded to a strip (TASK-472): only while running,
  // paused it is open with «Stop» and «Resume».
  const [folded, setFolded] = useState(false);
  const foldable =
    page === "map" && live && !arrived && !paused && track.fixes.length > 0;
  // One responder for the whole run: the page it starts from is read as
  // the finger lifts; up or down, on «Map», folds the card or opens it.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, { dx, dy }) =>
          sideways(dx, dy) || (foldable && upOrDown(dx, dy)),
        onPanResponderRelease: (_event, { dx, dy }) => {
          const to = swipedTo(dx, dy, runPage());
          if (to !== null) {
            setRunPage(to);
          } else if (foldable) {
            setFolded(foldedAfter(dx, dy, folded));
          }
        },
      }),
    [folded, foldable],
  );
  // «Compass» (TASK-422): the map, and under it the way to pause and to
  // stop, with one small line of how far and how long (TASK-518 A) so the
  // map keeps the room.
  const compassPage = page === "compass";

  const buttons = (
    <RunButtons
      live={live}
      started={track.fixes.length > 0}
      arrived={arrived}
      paused={paused}
      auto={control.auto}
      onPocket={() => confirmPocketMode(pocket.enter)}
      onStop={onStop}
    />
  );
  // One screen is dark at a time: over the page that is open.
  const dark = <PocketScreen on={pocket.on} onExit={pocket.exit} />;

  return (
    <View style={styles.card} testID="run-card" {...swipe.panHandlers}>
      {foldable && folded ? (
        <RunFoldedStrip
          numbers={numbers}
          onOpen={() => setFolded(false)}
          onPause={pauseRun}
        />
      ) : (
        <>
          {foldable && <FoldHandle folded={false} onPress={() => setFolded(true)} />}
          {!compassPage &&
            (paused ? (
              <>
                <Kilometres numbers={numbers} />
                <RunGrid numbers={numbers} />
              </>
            ) : (
              <RunStrip numbers={numbers} />
            ))}
          {!compassPage && <RunGameLine text={game} />}
          {!compassPage && <WatchHeart bpm={bpm} />}
          {!compassPage && shown && <RouteBar route={shown} numbers={numbers} />}
          {!compassPage && page !== "data" && share}
          {compassPage && <CompassLine numbers={numbers} />}
          {buttons}
          <PageTabs page={page} onPage={setRunPage} />
        </>
      )}
      {page !== "data" && dark}
      <Countdown />
      <DataPage
        open={page === "data"}
        onClose={setRunPage}
        sport={chosen}
        track={track}
        numbers={numbers}
        bpm={bpm}
        game={game}
        route={shown}
        heading={heading}
        share={share}
        buttons={buttons}
        dark={dark}
      />
    </View>
  );
}

function Kilometres({
  numbers,
  hero = false,
}: {
  numbers: RunNumbers;
  hero?: boolean;
}) {
  return (
    <View
      style={styles.km}
      accessible
      accessibilityLabel={t("Distance: {distance} {units}", {
        distance: numbers.km,
        units: distanceUnitOf(numbers),
      })}
    >
      <Text
        style={hero ? styles.kmHero : styles.kmNumber}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {numbers.km}
      </Text>
      <Text style={styles.kmUnit}>
        {/* Under sail in nautical miles (TASK-533 part B2b). */}
        {numbers.nautical === true
          ? NAUTICAL_MILES_UNIT
          : numbers.units === "mi"
            ? t("miles")
            : "kilometres"}
      </Text>
    </View>
  );
}

type ButtonsProps = {
  live: boolean;
  /** The run has its first fix: there is something to pause. */
  started: boolean;
  arrived: boolean;
  paused: boolean;
  /** Paused by standing still, not by the runner. */
  auto: boolean;
  onPocket: () => void;
  onStop: () => void;
};

/**
 * The way out and the way on. Before the first fix and without the GPS,
 * «Stop» as it was (nothing is lost by a touch); running, «Pause» with
 * «Pocket» on one side and «Music», which opens Spotify (TASK-173), on the
 * other; paused, «Stop» to hold and «Resume»; at the end of a route,
 * «Finish».
 */
function RunButtons({
  live,
  started,
  arrived,
  paused,
  auto,
  onPocket,
  onStop,
}: ButtonsProps) {
  const pocket = (
    <Pressable
      style={styles.small}
      onPress={onPocket}
      accessibilityRole="button"
      accessibilityLabel={t("Pocket mode")}
    >
      <Text style={styles.pillText}>{t("Pocket")}</Text>
    </Pressable>
  );
  if (arrived || !live || (!started && !paused)) {
    return (
      <View style={styles.waiting}>
        {live && !arrived && pocket}
        <Pressable style={styles.pill} onPress={onStop} accessibilityRole="button">
          {/* Both end the run and, along a route, show its score (TASK-113). */}
          <Text style={styles.pillText}>{arrived ? t("Finish") : t("Stop")}</Text>
        </Pressable>
      </View>
    );
  }
  if (paused) {
    return (
      <View style={styles.pausedBox}>
        <View style={styles.pausedChip}>
          <View style={styles.chipBars} accessibilityElementsHidden>
            <View style={styles.chipBar} />
            <View style={styles.chipBar} />
          </View>
          <Text style={styles.pausedText} accessibilityLiveRegion="polite">
            {auto ? t("Paused: you stopped moving") : t("Paused")}
          </Text>
        </View>
        <View style={styles.rounds}>
          <HoldButton onHeld={onStop} />
          <View style={styles.round}>
            <Pressable
              style={[styles.circle, styles.resume]}
              onPress={resumeRun}
              accessibilityRole="button"
              accessibilityLabel={t("Resume")}
            >
              <View style={styles.play} />
            </Pressable>
            <Text style={styles.roundLabel}>{t("Resume")}</Text>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.running}>
      <View style={styles.side}>
        <SideButton label={t("Pocket")} a11yLabel={t("Pocket mode")} onPress={onPocket}>
          <PhoneIcon />
        </SideButton>
      </View>
      <View style={styles.round}>
        <Pressable
          style={[styles.circle, styles.pause]}
          onPress={pauseRun}
          accessibilityRole="button"
          accessibilityLabel={t("Pause")}
        >
          <View style={styles.bars}>
            <View style={styles.bar} />
            <View style={styles.bar} />
          </View>
        </Pressable>
        <Text style={styles.roundLabel}>{t("Pause")}</Text>
      </View>
      <View style={[styles.side, styles.sideEnd]}>
        <SideButton
          label={t("Music")}
          a11yHint={t("Opens Spotify")}
          onPress={() => void openMusic()}
        >
          <Text style={styles.note}>♪</Text>
        </SideButton>
      </View>
    </View>
  );
}

/** The size of «Pocket» and «Music»: smaller than «Pause», which is the
 * button of the run, and still more than the smallest tap. */
export const SIDE_BUTTON = MIN_TAP_SIZE + space.md;

/** A round button beside «Pause», with its name under it, as «Stop» and
 * «Resume» have (TASK-204). */
function SideButton({
  label,
  a11yLabel = label,
  a11yHint,
  onPress,
  children,
}: {
  label: string;
  a11yLabel?: string;
  a11yHint?: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.round}>
      <View style={styles.sideBox}>
        <Pressable
          style={styles.sideCircle}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          accessibilityHint={a11yHint}
        >
          {children}
        </Pressable>
      </View>
      <Text style={styles.roundLabel}>{label}</Text>
    </View>
  );
}

/** A phone, drawn: the screen that goes dark in pocket mode. */
function PhoneIcon() {
  return (
    <View style={styles.phone}>
      <View style={styles.phoneBar} />
    </View>
  );
}

/** «Compass», «Map» and «Data»: a thumb's height, not the smallest a
 * control may be. */
export const PAGE_TAB_HEIGHT = MIN_TAP_SIZE + space.md;

const PAGES: readonly { page: RunPage; title: string }[] = [
  { page: "compass", title: tLater("Compass") },
  { page: "map", title: tLater("Map") },
  { page: "data", title: tLater("Data") },
];

/**
 * The three pages by name, in the order they lie in: touched, or swiped to.
 * Three buttons as wide as the card and taller than the smallest tap
 * (TASK-186): they are hit while running, without looking for them. Each
 * has its drawing over its name (TASK-431, ADR-0359); the page open is
 * lighter, its drawing blue (`you`) and a blue line under it.
 */
function PageTabs({
  page,
  onPage,
}: {
  page: RunPage;
  onPage: (page: RunPage) => void;
}) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {PAGES.map((each) => {
        const selected = each.page === page;
        return (
          <Pressable
            key={each.page}
            style={[styles.tab, selected && styles.tabSelected]}
            onPress={() => onPage(each.page)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t(each.title)}
          >
            <RunPageGlyph
              page={each.page}
              tint={selected ? color.you : color.textMuted}
            />
            <Text style={[styles.tabText, selected && styles.tabTextSelected]}>
              {t(each.title)}
            </Text>
            <View
              testID={selected ? "run-page-tab-line" : undefined}
              style={[styles.tabLine, selected && styles.tabLineSelected]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

type DataProps = {
  open: boolean;
  /** The page has slid away: the one it leaves for. */
  onClose: (page: RunPage) => void;
  /** The sport of «Settings»: whose tiles these are (TASK-528). */
  sport: Sport;
  track: Track;
  numbers: RunNumbers;
  /** The watch's heart rate, as the card has it; null for none. */
  bpm: number | null;
  /** The game's line, as the card has it; null for none. */
  game: string | null;
  route?: RouteProgress;
  heading?: ReactNode;
  /** «Share live», or «Sharing live» (TASK-424 part B1). */
  share: ReactNode;
  buttons: ReactNode;
  dark: ReactNode;
};

/**
 * «Data»: the page with every number and no map. It lies to the right of
 * the map and slides over it; a swipe to the right, or «Map», slides it
 * back, «Compass» slides it back and opens that page. The run's switches
 * live here: they are set once, not while running; under «Voice», the
 * language and the voice it speaks with (TASK-209).
 */
function DataPage({
  open,
  onClose,
  sport,
  track,
  numbers,
  bpm,
  game,
  route,
  heading,
  share,
  buttons,
  dark,
}: DataProps) {
  const { width } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  const control = useRunControl();
  // The tiles of the numbers (TASK-528, ADR-0424): the sport's own, held
  // to edit; while editing the page does not swipe and a drag is a tile's.
  const has = {
    paddle: numbers.paddle,
    swim: numbers.swim,
    energy: numbers.energy !== null,
    water: numbers.water === true,
  };
  const [layout, setLayout] = useTileLayout(sport, has);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // The page closed, the tiles are left as they are.
  if (!open && editing) {
    setEditing(false);
    setSelected(null);
  }
  const stopEditing = () => {
    setEditing(false);
    setSelected(null);
  };
  // Where the page is: a screen to the right while it is away.
  const [x] = useState(() => new Animated.Value(width));

  useEffect(() => {
    if (open) {
      x.setValue(width);
      Animated.timing(x, {
        toValue: 0,
        duration: SLIDE_MS,
        useNativeDriver: true,
      }).start();
    }
  }, [open, width, x]);

  const toMap = useMemo(() => {
    /** The page slides away, then it is closed: never cut short. A swipe
     * leaves for «Map», next to it; a name touched for its page. */
    const close = (to: RunPage = "map") =>
      Animated.timing(x, {
        toValue: width,
        duration: SLIDE_MS,
        useNativeDriver: true,
      }).start(() => onClose(to));
    /** The page slides back where it was: a swipe too short, or taken. */
    const stay = () =>
      Animated.timing(x, {
        toValue: 0,
        duration: SLIDE_MS,
        useNativeDriver: true,
      }).start();
    return {
      close,
      pan: PanResponder.create({
        onMoveShouldSetPanResponder: (_event, { dx, dy }) =>
          !editing && dx > 0 && sideways(dx, dy),
        // The page follows the finger to the right.
        onPanResponderMove: (_event, { dx }) => x.setValue(Math.max(0, dx)),
        onPanResponderRelease: (_event, { dx, dy }) => {
          if (swipedTo(dx, dy, "data") === "map") {
            close();
          } else {
            stay();
          }
        },
        // A swipe under way is not given to the numbers that scroll under
        // it (TASK-268); taken all the same, the page is not left halfway.
        onPanResponderTerminationRequest: () => false,
        onPanResponderTerminate: stay,
      }),
    };
  }, [editing, onClose, width, x]);

  return (
    <Modal
      visible={open}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => toMap.close()}
    >
      <Animated.View
        style={[
          styles.page,
          {
            paddingTop: insets.top + space.md,
            paddingBottom: insets.bottom + space.md,
            transform: [{ translateX: x }],
          },
        ]}
        {...toMap.pan.panHandlers}
        testID="data-page"
      >
        {heading}
        {/* Between the turn and the buttons, the numbers scroll: a turn
            that grows, or a long run, never pushes «Map» and «Pause» off
            the screen (TASK-268). */}
        <ScrollView
          testID="data-numbers"
          style={styles.numbers}
          contentContainerStyle={styles.numbersContent}
          // A swipe sideways is the page's, not a scroll.
          directionalLockEnabled
          // A tile dragged is not taken by the scroll (TASK-528).
          scrollEnabled={!dragging}
          showsVerticalScrollIndicator={false}
        >
          {editing && (
            <RunTileEditor
              layout={layout}
              onChange={setLayout}
              has={has}
              numbers={numbers}
              selected={selected}
              onSelect={setSelected}
              onDone={stopEditing}
            />
          )}
          {/* The first time, three tips on the tiles (TASK-528 part C). */}
          {open && !editing && <TileGuide />}
          {/* Every number of the run, the heart rate too (TASK-424 part
              C1, the user's choice), as tiles the runner sets (TASK-528). */}
          <RunTiles
            layout={layout}
            onChange={setLayout}
            numbers={numbers}
            bpm={bpm}
            route={route}
            editing={editing}
            onEdit={setEditing}
            selected={selected}
            onSelect={setSelected}
            onDragging={setDragging}
          />
          {!editing && (
            <Pressable
              onPress={() => setEditing(true)}
              style={styles.editTiles}
              accessibilityRole="button"
              testID="run-tiles-edit"
            >
              <Text style={styles.editTilesText}>{t("Edit tiles")}</Text>
            </Pressable>
          )}
          <RunGameLine text={game} />
          {open && share}
          <Splits
            track={track}
            ride={numbers.ride}
            paddle={numbers.paddle}
            swim={numbers.swim}
            units={numbers.units}
            knots={numbers.knots === true}
            nautical={numbers.nautical === true}
          />
          <View style={styles.switches}>
            <Switch
              label={t("Auto-pause")}
              on={control.autoPause}
              onChange={setAutoPause}
            />
            {/* A swim says nothing (TASK-323 D): no voice to switch. */}
            {!numbers.swim && (
              <Switch label={t("Voice")} on={control.voice} onChange={setVoice} />
            )}
          </View>
          {!numbers.swim && <VoiceSetting />}
        </ScrollView>
        {buttons}
        <PageTabs page="data" onPage={(page) => page !== "data" && toMap.close(page)} />
        {dark}
      </Animated.View>
    </Modal>
  );
}

/** How long the bar of a kilometre of `seconds` is, 0 to 1, among
 * kilometres run in `fastest` to `slowest` seconds: the fastest is whole,
 * the slowest still shows. */
export function splitShare(seconds: number, fastest: number, slowest: number): number {
  if (slowest <= fastest) {
    return 1;
  }
  return (
    MIN_SPLIT_SHARE +
    (1 - MIN_SPLIT_SHARE) * ((slowest - seconds) / (slowest - fastest))
  );
}

/** The bar of the slowest kilometre, as a share of the fastest one's. */
const MIN_SPLIT_SHARE = 0.35;

/** The metres of a row in knots, under sail, on a windsurf and on a kite
 * (TASK-533 part B2b): a speed is in knots there. Null: not in knots. */
type KnotsRow = number | null;

/** "6.8": a row of `everyM` metres in `seconds`, in knots. */
function rowKnots(everyM: number, seconds: number): number {
  return seconds > 0 ? knots(everyM / seconds) : 0;
}

/** A kilometre's pace, or on a bike its speed in km/h (TASK-216). A row a
 * mile long (TASK-182) gives the mile's pace, and mph; in knots, its speed
 * in knots. */
function splitSpeed(row: Split, ride: boolean, inKnots: KnotsRow = null): string {
  if (inKnots !== null) {
    return rowKnots(inKnots, row.seconds).toFixed(1);
  }
  return ride ? speedNumber(row.seconds) : paceClock(row.seconds);
}

/** How a kilometre went against the one before: seconds more or fewer, or
 * on a bike km/h more or less, in knots knots more or less. Nothing for
 * the first. */
function splitChange(row: Split, ride: boolean, inKnots: KnotsRow = null): string {
  if (row.change === null) {
    return "";
  }
  if (inKnots !== null) {
    const tenths = Math.round(
      (rowKnots(inKnots, row.seconds) - rowKnots(inKnots, row.seconds - row.change)) *
        10,
    );
    const sign = tenths > 0 ? "+" : tenths < 0 ? "-" : "";
    return `${sign}${(Math.abs(tenths) / 10).toFixed(1)}`;
  }
  return ride
    ? speedChange(row.seconds, row.seconds - row.change)
    : changeLabel(row.change);
}

/** What a row of the splits is read as: "Kilometre 2: 5:30", on a bike
 * "Kilometre 2: 24.3 km/h"; with miles "Mile 2: 8:51", "Mile 2: 15.1 mph".
 * On the water, with miles too, "1000 metres: 5:10" (TASK-251); a swim's
 * "300 metres: 2:05" (TASK-323 D). */
function splitName(
  row: Split,
  ride: boolean,
  waterM: number | null,
  units: Units,
  inKnots: KnotsRow = null,
  nautical = false,
): string {
  if (inKnots !== null) {
    // In knots (TASK-533 part B2b): "Kilometre 2: 6.8 kn", "Mile 2: 6.8 kn";
    // under sail "2 NM: 6.8 kn", whose units are the same in every language.
    const speed = `${splitSpeed(row, ride, inKnots)} ${KNOTS_UNIT}`;
    if (nautical) {
      return `${row.km} ${NAUTICAL_MILES_UNIT}: ${speed}`;
    }
    return units === "mi"
      ? t("Mile {mile}: {pace}", { mile: row.km, pace: speed })
      : t("Kilometre {km}: {pace}", { km: row.km, pace: speed });
  }
  if (waterM !== null) {
    return t("{metres} metres: {pace}", {
      metres: row.km * waterM,
      pace: paceClock(row.seconds),
    });
  }
  if (units === "mi") {
    return ride
      ? t("Mile {mile}: {speed} mph", { mile: row.km, speed: splitSpeed(row, ride) })
      : t("Mile {mile}: {pace}", { mile: row.km, pace: paceClock(row.seconds) });
  }
  return ride
    ? t("Kilometre {km}: {speed} km/h", { km: row.km, speed: splitSpeed(row, ride) })
    : t("Kilometre {km}: {pace}", { km: row.km, pace: paceClock(row.seconds) });
}

/** Each whole kilometre, its pace, and how it went against the one before;
 * a bar beside each, longer the faster it was (TASK-204). On a bike, the
 * speed (TASK-216). With miles, each whole mile (TASK-182). On the water,
 * each 500 m and their time, a paddler's pace, with miles too (TASK-251);
 * swum, each 100 m (TASK-323 D). Under sail, on a windsurf and on a kite
 * the speeds are in knots, and under sail a row is a nautical mile
 * (TASK-533 part B2b). */
function Splits({
  track,
  ride,
  paddle,
  swim,
  units,
  knots: inKnots = false,
  nautical = false,
}: {
  track: Track;
  ride: boolean;
  paddle: boolean;
  swim: boolean;
  units: Units;
  /** The speeds are in knots. */
  knots?: boolean;
  /** A row is a nautical mile. */
  nautical?: boolean;
}) {
  // The metres of a row on the water; null elsewhere.
  const waterM = paddle ? PADDLE_PACE_M : swim ? SWIM_PACE_M : null;
  const water = waterM !== null;
  const everyM = waterM ?? (nautical ? METRES_PER_NM : metresPer(units));
  const knotsRow: KnotsRow = inKnots ? everyM : null;
  const rows = useMemo(() => splits(track, everyM), [track, everyM]);
  // On the water a row is named by its metres, "1500": wider than a "12".
  const nameStyle = water ? styles.splitMetres : styles.splitKm;
  const fastest = Math.min(...rows.map((row) => row.seconds));
  const slowest = Math.max(...rows.map((row) => row.seconds));
  return (
    <View style={styles.splits}>
      <View style={styles.splitRow}>
        <Text style={[styles.splitHead, nameStyle]}>
          {water
            ? "m"
            : nautical
              ? NAUTICAL_MILES_UNIT
              : units === "mi"
                ? t("Mi")
                : t("Km")}
        </Text>
        <View style={styles.splitBarCell} />
        <Text style={[styles.splitHead, styles.splitCell]}>
          {ride || inKnots
            ? t("Speed")
            : paddle
              ? PADDLE_PACE_UNIT
              : swim
                ? SWIM_PACE_UNIT
                : t("Pace")}
        </Text>
        <Text style={[styles.splitHead, styles.splitCell]}>{t("Change")}</Text>
      </View>
      {rows.length === 0 ? (
        // Under sail no line: the first nautical mile would be a new text.
        nautical ? null : (
          <Text style={styles.noSplits}>
            {paddle
              ? t("Your first 500 metres will show here.")
              : swim
                ? t("Your first 100 metres will show here.")
                : units === "mi"
                  ? t("Your first mile will show here.")
                  : t("Your first kilometre will show here.")}
          </Text>
        )
      ) : (
        // In the page's scroll, not one of their own (TASK-268).
        <>
          {/* The last one first: it is the one just run. */}
          {[...rows].reverse().map((row) => (
            <View
              key={row.km}
              style={styles.splitRow}
              accessible
              accessibilityLabel={
                splitName(row, ride, waterM, units, knotsRow, nautical) +
                (row.change === null ? "" : `, ${splitChange(row, ride, knotsRow)}`)
              }
            >
              <Text style={[styles.splitText, nameStyle]}>
                {waterM !== null ? row.km * waterM : row.km}
              </Text>
              <View style={styles.splitBarCell}>
                <View
                  testID={`split-bar-${row.km}`}
                  style={[
                    styles.splitBar,
                    rows.length > 1 && row.seconds === fastest && styles.splitBarBest,
                    {
                      width: `${Math.round(splitShare(row.seconds, fastest, slowest) * 100)}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.splitText, styles.splitCell]}>
                {splitSpeed(row, ride, knotsRow)}
              </Text>
              <Text style={[styles.splitChange, styles.splitCell]}>
                {splitChange(row, ride, knotsRow)}
              </Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      style={[styles.switch, on && styles.switchOn]}
      onPress={() => onChange(!on)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
    >
      <Text style={styles.switchText}>{label}</Text>
      <View style={[styles.track, on && styles.trackOn]}>
        <View style={[styles.knob, on && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
  },
  page: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.surface,
  },
  km: {
    alignItems: "center",
  },
  // Not the yellow: that is the route's and the main action's (ADR-0046).
  kmNumber: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  kmHero: {
    color: color.text,
    fontSize: fontSize.hero,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  kmUnit: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  waiting: {
    flexDirection: "row",
    gap: space.sm,
  },
  pill: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  pillText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  running: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  // As wide as each other, so «Pause» stays in the middle.
  side: {
    flex: 1,
    alignItems: "flex-start",
  },
  sideEnd: {
    alignItems: "flex-end",
  },
  small: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  circle: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  // Light, not yellow: pausing does not make the route.
  pause: {
    backgroundColor: color.text,
  },
  bars: {
    flexDirection: "row",
    gap: space.sm,
  },
  bar: {
    width: space.sm,
    height: space.xl,
    borderRadius: 2,
    backgroundColor: color.background,
  },
  // Going on is the main action of a paused run.
  resume: {
    backgroundColor: color.accent,
  },
  // A triangle pointing right, of borders.
  play: {
    width: 0,
    height: 0,
    marginLeft: space.xs,
    borderTopWidth: space.md,
    borderBottomWidth: space.md,
    borderLeftWidth: space.xl - space.xs,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
    borderLeftColor: color.onAccent,
  },
  pausedBox: {
    alignItems: "center",
    gap: space.sm,
  },
  // The state of the run, said where the eye already is: over its buttons.
  pausedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  chipBars: {
    flexDirection: "row",
    gap: 3,
  },
  chipBar: {
    width: 3,
    height: space.md,
    borderRadius: 1,
    backgroundColor: color.text,
  },
  pausedText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  // As tall as «Pause»: the circles and the names under them line up.
  sideBox: {
    height: ROUND_BUTTON,
    justifyContent: "center",
  },
  sideCircle: {
    width: SIDE_BUTTON,
    height: SIDE_BUTTON,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  phone: {
    width: 16,
    height: 26,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 3,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: color.text,
  },
  phoneBar: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: color.text,
  },
  note: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    lineHeight: fontSize.title + space.xs,
  },
  rounds: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space.xxl * 2,
  },
  round: {
    alignItems: "center",
    gap: space.xs,
  },
  roundLabel: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  tabs: {
    flexDirection: "row",
    padding: space.xs,
    gap: space.xs,
    borderRadius: radius.lg,
    backgroundColor: color.background,
  },
  tab: {
    flex: 1,
    minHeight: PAGE_TAB_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs / 2,
    paddingTop: space.xs,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  // The page on screen is told by a lighter surface and the runner's blue,
  // not by yellow: that is the route's (TASK-431).
  tabSelected: {
    backgroundColor: color.surfaceRaised,
  },
  tabText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  tabTextSelected: {
    color: color.text,
  },
  // A line under the page open, as wide as half the tab.
  tabLine: {
    width: "50%",
    height: 3,
    borderRadius: 2,
    marginTop: space.xs / 2,
    backgroundColor: "transparent",
  },
  tabLineSelected: {
    backgroundColor: color.you,
  },
  // What is left between the turn and the buttons: the numbers scroll in it.
  numbers: {
    flex: 1,
  },
  numbersContent: {
    gap: space.md,
  },
  editTiles: {
    alignSelf: "center",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  editTilesText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  splits: {
    minHeight: MIN_TAP_SIZE * 2,
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border,
  },
  splitKm: {
    width: space.xl,
  },
  splitMetres: {
    width: space.xl + space.xxl,
  },
  splitCell: {
    width: space.xxl * 2,
    textAlign: "right",
  },
  splitBarCell: {
    flex: 1,
  },
  // Grey, and the fastest kilometre light: not yellow, which is the route's.
  splitBar: {
    height: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.borderStrong,
  },
  splitBarBest: {
    backgroundColor: color.text,
  },
  splitHead: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  splitText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  splitChange: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontVariant: ["tabular-nums"],
  },
  noSplits: {
    paddingVertical: space.md,
    color: color.textFaint,
    fontSize: fontSize.small,
  },
  switches: {
    flexDirection: "row",
    gap: space.sm,
  },
  switch: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.background,
  },
  switchOn: {
    borderColor: color.borderStrong,
  },
  switchText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  // A switch as phones draw one: the knob on the right when it is on.
  track: {
    width: 40,
    height: 24,
    justifyContent: "center",
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  trackOn: {
    backgroundColor: color.text,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: color.textMuted,
  },
  knobOn: {
    alignSelf: "flex-end",
    backgroundColor: color.background,
  },
});
