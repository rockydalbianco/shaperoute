import type {
  Activity,
  Direction,
  LatLon,
  LetterStyle,
  PenUpShape,
  RunActivity,
  Shape,
  Stretch,
  Walk,
} from "@shaperoute/shared-types";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useCurrentOwner } from "./src/account/currentOwner";
import { useActivitiesDoor } from "./src/activities/activitiesDoor";
import { ActivityCard } from "./src/activities/ActivityCard";
import { type Drawn, sameLine } from "./src/activities/recordedRun";
import { EndFoldedStrip } from "./src/activities/EndFoldedStrip";
import { RunEnd } from "./src/activities/RunEnd";
import { snowParts } from "./src/activities/snowDay";
import { type Lifts, snowLiftsOf } from "./src/activities/snowLifts";
import { activityFlightOf, flightAirOf } from "./src/air/flightLegs";
import { apiUrl } from "./src/api/apiUrl";
import { PickStart } from "./src/location/PickStart";
import {
  type ChosenPlace,
  chooseStart,
  showsSearch,
  type StartMode,
} from "./src/location/startMode";
import { startStatus } from "./src/location/startStatus";
import { useCurrentPosition } from "./src/location/useCurrentPosition";
import { useMayWorkAhead } from "./src/intro/firstPage";
import { ExploredCard } from "./src/explore/ExploredCard";
import { useExplored } from "./src/explore/explored";
import { prepareExplore } from "./src/explore/exploreAhead";
import { ExploreScreen } from "./src/explore/ExploreScreen";
import {
  gameCatalog,
  refreshGameCatalog,
  useGameCatalog,
} from "./src/game/gameCatalog";
import { PlayOverlay } from "./src/game/PlayOverlay";
import { PlayRow } from "./src/game/PlayRow";
import { onOpenPlay } from "./src/game/unlocks";
import { useRecordAsked } from "./src/groupRuns/recordDoor";
import { GymWorkoutHost } from "./src/gym/GymWorkoutHost";
import { WorkoutBar } from "./src/gym/WorkoutBar";
import type { DayShape } from "./src/gym/shapePlan";
import { stopFreeRun } from "./src/match/endWithoutGps";
import { forgetMatchOfRunInFile } from "./src/match/forgetMatchOfRun";
import { IndoorMatchHost } from "./src/match/IndoorMatchHost";
import { useIndoorHandover } from "./src/match/useIndoorHandover";
import { PoolSwimHost } from "./src/pool/PoolSwimHost";
import { startGymWorkout } from "./src/gym/useWorkout";
import {
  loadRecentCities,
  remember,
  saveRecentCities,
} from "./src/explore/recentCities";
import { mapStops } from "./src/explore/StopPhotos";
import { ThemedCard, themedGpx } from "./src/explore/ThemedCard";
import { startViewOf, useStartDirections } from "./src/explore/useStartDirections";
import { isHere, nearMeRequest } from "./src/explore/themedIdeas";
import { useThemedRoute } from "./src/explore/useThemedRoute";
import { FavoriteHeart } from "./src/favorites/FavoriteHeart";
import { SaveRouteButton } from "./src/favorites/SaveRouteButton";
import { useWatchRuns } from "./src/watch/useWatchRuns";
import { clearsPhoneRun } from "./src/watch/watchRunEnd";
import {
  drawnKeepable,
  exploredKeepable,
  themedKeepable,
} from "./src/favorites/favoriteRoute";
import { useFavoritesDoor } from "./src/favorites/favoritesDoor";
import { DrawAgainContext, useDrawAgainOf } from "./src/feed/drawAgainDoor";
import { bringing, type Brought, editedWith, goingBack } from "./src/feed/editedWith";
import { EditRunContext, useEditRunOf } from "./src/feed/editRunDoor";
import { fetchPostRoute, postRoute } from "./src/feed/feedRoute";
import { fetchMuwRoute, muwCardRoute } from "./src/feed/muwRoute";
import type { SamplePost } from "./src/feed/sampleFeed";
import { PhoneEngineView } from "./src/engine/PhoneEngineView";
import { usePhoneZones } from "./src/engine/usePhoneZones";
import { ZoneNotice } from "./src/engine/ZoneNotice";
import { useLanguage } from "./src/i18n/useLanguage";
import { CanvasTop } from "./src/mapdraw/CanvasTop";
import { DrawOnMap } from "./src/mapdraw/DrawOnMap";
import { drawingOf } from "./src/mapdraw/edit";
import { FigureTiles } from "./src/mapdraw/FigureTiles";
import {
  changedRequest,
  drawnTile,
  type FigureChoice,
  isChosen,
  NO_TILE,
  placedTile,
} from "./src/mapdraw/resultFigure";
import { useMapCanvas } from "./src/mapdraw/useMapCanvas";
import {
  canResume,
  endFreeRun,
  type FreeRun,
  isFreeRun,
  pendingFreeRun,
} from "./src/navigation/freeRun";
import {
  clearRun,
  endRun,
  goOnNextStart,
  interruptedRun,
  loadRun,
  pendingRun,
  type SavedRun,
  type ScorableRun,
} from "./src/navigation/trackStore";
import { nextEndKey } from "./src/navigation/endKey";
import { useLiveRun } from "./src/navigation/liveRun";
import { screenForRecord } from "./src/navigation/recordNew";
import {
  FreeRunDriver,
  MapTurnDriver,
  NavigationDriver,
} from "./src/navigation/LiveRunDrivers";
import {
  LiveFreeRunBanner,
  LiveFreeRunCard,
  LiveNavigationBanner,
  LiveNavigationCard,
  LiveNorthArrow,
  LiveRunMap,
} from "./src/navigation/LiveRunViews";
import { trackOf } from "./src/navigation/useFreeRun";
import { bearingOf } from "./src/map/turnedMap";
import type { Place } from "./src/places/photon";
import { choicesOf, type Picked, pickedIndex } from "./src/route/choices";
import { distanceLimitsM } from "./src/route/distance";
import {
  againDistanceM,
  againOfDrawing,
  againOfRequest,
  type DrawAgain,
  drawsAgain,
} from "./src/route/drawAgain";
import { ImageEditsContext } from "./src/route/imageEdits";
import { type ImageAsked, imageAsked } from "./src/route/imagePieces";
import type { ChoiceKind } from "./src/route/problems";
import { type Redo, redoOf } from "./src/route/redoBetter";
import { withPenUp } from "./src/route/penUpHint";
import { drawKindOf, figuresOf, shapeOfSport } from "./src/route/sportDraw";
import { shapeAsked } from "./src/route/penUpShapes";
import { DrawHint, drawMissing } from "./src/route/DrawHint";
import { drawLabel, drawWhat } from "./src/route/drawLabel";
import { DrawHero } from "./src/route/DrawHero";
import { DrawButton, RouteChoice, RouteOutcome } from "./src/route/RoutePanel";
import { averagePace } from "./src/route/runTime";
import { WaitingShape } from "./src/route/ShapeGhost";
import { usePlanDay, useDrawShapeAsker } from "./src/route/drawShapeDoor";
import { shapeName, toShape } from "./src/route/shapeWords";
import { announcePick } from "./src/route/SurprisePill";
import type { SurprisePick } from "./src/route/surprisePick";
import { type ExportState, useGpxExport } from "./src/route/useGpxExport";
import { useImageOutline } from "./src/route/useImageOutline";
import { drawingTrack, routeTrack, type TrackInPlace } from "./src/route/figureLines";
import { EditDrawingButton } from "./src/route/EditDrawingButton";
import { NearYou } from "./src/route/NearYou";
import { useNearYou } from "./src/route/nearYouShapes";
import { samplePicture } from "./src/route/samplePictures";
import { useEarlyRoute } from "./src/route/useEarlyRoute";
import {
  type AnyRouteRequest,
  type RouteState,
  sameRequest,
  useRouteRequest,
} from "./src/route/useRouteRequest";
import { useShapeReading } from "./src/route/useShapeReading";
import { useSurprise } from "./src/route/useSurprise";
import { checkWord } from "./src/route/wordInput";
import { ChooseScreen } from "./src/screens/ChooseScreen";
import { FeedScreen } from "./src/screens/FeedScreen";
import { FinishBanner, FinishCard } from "./src/screens/FinishScreen";
import { FreeFinishBanner, FreeFinishCard } from "./src/screens/FreeRunScreen";
import { MapScreen } from "./src/screens/MapScreen";
import { showsMap } from "./src/screens/mapOver";
import { useCoverOverApp } from "./src/screens/overAppContext";
import { pageTitle } from "./src/screens/pageTitles";
import {
  OwnProfile,
  ProfileFace,
  ProfileLayer,
  useOwnPage,
  useProfileTab,
} from "./src/screens/ProfileLayer";
import { useInboxTab, useMessagesDoor } from "./src/messages/messagesDoor";
import { MessagesPage } from "./src/tabs/MessagesPage";
import { type ShellPage, TabShell } from "./src/tabs/TabShell";
import { StretchReminder } from "./src/screens/StretchReminder";
import { clearSkiDay, queueSkiDay } from "./src/ski/skiDayStore";
import { useSkiDayOutbox } from "./src/ski/useSkiDayOutbox";
import { useLiveMapAtStart } from "./src/liveMap/useLiveMapAtStart";
import { useLiveEnds } from "./src/liveShare/useLiveEnds";
import { MorningReadyLayer } from "./src/readiness/MorningReadyLayer";
import { MorningStretchLayer } from "./src/stretch/MorningStretchLayer";
import { StretchScreen } from "./src/stretch/StretchScreen";
import {
  StretchSessionHost,
  startStretchSession,
} from "./src/stretchSport/StretchSessionHost";
import { useSwimNotice } from "./src/swim/safetyNotice";
import { SwimNotice } from "./src/swim/SwimNotice";
import { isOnWater } from "./src/swim/water";
import { isPlacedFree } from "./src/snow/snow";
import { useSnowNotice } from "./src/snow/safetyNotice";
import { SnowNotice } from "./src/snow/SnowNotice";
import { PaddleExplore } from "./src/paddle/PaddleExplore";
import { MoveShape } from "./src/paddle/MoveShape";
import { PaddleNotice } from "./src/paddle/PaddleNotice";
import { distanceOnSpot, SPOT_SEARCH_HINT, spotPlaces } from "./src/paddle/placeSpots";
import { usePaddleNotice } from "./src/paddle/safetyNotice";
import { useMoveExample } from "./src/paddle/useMoveExample";
import { useMoveShape } from "./src/paddle/useMoveShape";
import {
  activityOf,
  loadSport,
  mayGoWithoutRoute,
  recordedAs,
  runActivityOf,
  saveSport,
  type Sport,
  withoutRouteLabel,
} from "./src/settings/sport";
import { withoutRouteIcon } from "./src/screens/RunNoRouteButton";
import { followedAs } from "./src/routesOnly/followedAs";
import { freeSportNow, routeEndsAs } from "./src/routesOnly/goingOn";
import { ROUTES_ONLY } from "./src/routesOnly/routesOnly";
import { RoutesOnlyLayer } from "./src/routesOnly/RoutesOnlyLayer";
import { SportButton } from "./src/settings/SportButton";
import { useSport } from "./src/settings/useSport";
import { MessagesButton } from "./src/skimode/MessagesButton";
import { type SkiLabel, skiDayLabels } from "./src/skimode/skiDayLabels";
import { SkiDaysPage } from "./src/skimode/SkiDaysPage";
import { SkiMessages } from "./src/skimode/SkiMessages";
import { SkiResortsPage } from "./src/skimode/SkiResortsPage";
import { SkiTabIcon } from "./src/skimode/SkiTabIcon";
import { SkiTodayPage } from "./src/skimode/SkiTodayPage";
import { useSkiDayMap } from "./src/skimode/useSkiDayMap";
import { DrawingCard } from "./src/social/DrawingCard";
import { drawingDoubleTapped } from "./src/social/DrawingReactions";
import { drawnOf, followedOf } from "./src/social/drawingRoute";
import { useDrawingsDoor } from "./src/social/drawingsDoor";
import { t } from "./src/i18n";
import { color, statusBarStyle } from "./src/theme/tokens";
import { FlightTabIcon } from "./src/sportmode/FlightTabIcon";
import { FlightToday } from "./src/sportmode/FlightToday";
import { OutingsPage } from "./src/sportmode/OutingsPage";
import { OutingsToday } from "./src/sportmode/OutingsToday";
import { outingActivityOf } from "./src/sportmode/sportMode";
import { SportTabIcon } from "./src/sportmode/SportTabIcon";
import { TakeoffsTabPage } from "./src/sportmode/TakeoffsTabPage";
import { SpotsTabIcon } from "./src/spots/SpotsTabIcon";
import { SPOTS_TAB_TITLE, SpotsTabPage } from "./src/spots/SpotsTabPage";
import { isWaterSport } from "./src/water/waterSport";
import { TrainingTabIcon } from "./src/trainingmode/TrainingTabIcon";
import { TrainingTodayPage } from "./src/trainingmode/TrainingTodayPage";
import { TrainingWorkoutsPage } from "./src/trainingmode/TrainingWorkoutsPage";
import { NutritionPage } from "./src/nutrition/NutritionPage";
import { NutritionWindow } from "./src/nutrition/NutritionWindow";
import { nutritionShown, useAskedNutrition } from "./src/nutrition/nutritionDoor";
import {
  barPagesOf,
  modeOf,
  pageAfterModeChange,
  pagesOfMode,
  shellPagesOf,
} from "./src/trainingmode/trainingMode";
import { useDrawDistance } from "./src/units/useDrawDistance";
import { useUnits } from "./src/units/useUnits";
import { StretchRoutinesPage } from "./src/stretch/StretchRoutinesPage";
import { StretchTabIcon } from "./src/stretch/StretchTabIcon";
import { StretchToday } from "./src/stretch/StretchToday";
import { PilatesSessionHost } from "./src/pilates/PilatesSessionHost";
import { PilatesSessions } from "./src/pilates/PilatesSessions";
import { PilatesTabIcon } from "./src/pilates/PilatesTabIcon";
import { PilatesToday } from "./src/pilates/PilatesToday";
import { YogaPractice } from "./src/yoga/YogaPractice";
import { YogaTabIcon } from "./src/yoga/YogaTabIcon";
import { YogaToday } from "./src/yoga/YogaToday";
import { GolfPage } from "./src/golf/GolfPage";
import { GolfTabIcon } from "./src/golf/GolfTabIcon";
import { GolfToday } from "./src/golf/GolfToday";
import { isGolfRound } from "./src/golf/golfMode";
import { BasketPage } from "./src/match/BasketPage";
import { BasketToday } from "./src/match/BasketToday";
import { TennisPage } from "./src/match/TennisPage";
import { TennisToday } from "./src/match/TennisToday";
import { MatchesPage } from "./src/match/MatchesPage";
import { MatchesTabIcon } from "./src/match/MatchesTabIcon";
import { MatchesToday } from "./src/match/MatchesToday";
import { isMatchesModeSport } from "./src/match/courtSport";
import { ChoicesHost } from "./src/ui/ChoicesHost";

/** A route without directions: one list, so navigation does not restart. */
const NO_DIRECTIONS: Direction[] = [];
/** No other routes on the map: one list, so the map is not told again. */
const NO_OTHERS: LatLon[][] = [];

/** The API on the PC that serves the app (ADR-0031); null if unknown. */
const API_URL = apiUrl();

/** The screens (TASK-051): what to draw, the map with the route, the
 * turn-by-turn along it (TASK-049), the run with its score (TASK-113), the
 * best routes near the start (TASK-126), a run without a route with its
 * end (TASK-149), what runners publish (TASK-154, then TASK-118), the
 * account's own profile (TASK-278), the map to draw a figure on
 * (TASK-281), and the map to choose the start on (TASK-292). */
type Screen =
  | "choose"
  | "map"
  | "navigate"
  | "finish"
  | "explore"
  | "run"
  | "runFinish"
  | "feed"
  | "profile"
  | "messages"
  | "canvas"
  | "pickStart"
  | "play"
  // The pages of the ski mode (TASK-429, ADR-0357): «Days» and «Resorts».
  | "skiDays"
  | "skiResorts"
  // The page of the training mode (TASK-490, ADR-0398): «Workouts».
  | "trainingWorkouts"
  | "trainingFood"
  // The page of the «Outings» mode (TASK-526, ADR-0421).
  | "outings"
  // The page of the paragliding mode (TASK-526 part C): «Takeoffs».
  | "takeoffs"
  // The page of the mode on the water (TASK-533 part E): «Spots».
  | "waterSpots"
  // The page of the Yoga mode (TASK-531 part B3, ADR-0426): «Practice».
  | "yogaPractice"
  // The page of the football and five-a-side mode (TASK-552 part B4b).
  | "matches"
  // The page of the Stretching mode (TASK-526 part B): «Routines».
  | "stretchRoutines"
  // The page of the Pilates mode (TASK-676 part D2, ADR-0492): «Sessions».
  | "pilatesSessions";

/** The screens that are pages of the tab bar, in the order of their tabs
 * (TASK-367, ADR-0311): «Feed», «Draw», «Messages», «Explore», «Profile».
 * The others take the whole screen, the bar and the header with them.
 * «Play», the shape game (TASK-296, ADR-0255), is not among them since
 * 2026-10-29 (the user's choice): it opens from its row under the distance
 * of «Draw», over the app. With «Ski» chosen, the ski mode's pages instead
 * (TASK-429, ADR-0357): «Today», «Days», «Resorts», «Feed», «Profile»
 * (`src/skimode/skiMode.ts`); with «Gym», the training mode's (TASK-490,
 * ADR-0398): «Today», «Workouts», «Feed», «Profile»
 * (`src/trainingmode/trainingMode.ts`). */

/** A run that ended, shown on the finish screen. */
type Finished = {
  /** Its own card and form (TASK-702 part A2). */
  key: number;
  run: ScorableRun;
  /** Its points, once: a new list would draw the line again. */
  line: ScorableRun["route"];
  /** Stopped just now, its route still on screen: it can go on. */
  resumable: boolean;
  /** The sport a workout of the watch came with, over «Settings» at its
   * «Save» (TASK-533 part F1b); absent for a run of the phone. */
  sport?: RunActivity;
  /** That workout saved or discarded: it waits no more (TASK-702). */
  letGo?: () => void;
  /** A recording of before MuW for routes only, made with a sport it offers
   * no more: it ends as that sport (`recordedAs`); there, else what the route
   * was followed with. */
  madeWith?: RunActivity;
  /** The sport of «Settings» when it ended (TASK-700): it comes back when
   * «Record» shows this end again, so its card, «Keep running» and «Save»
   * are of the sport it was recorded with. */
  stoppedWith?: Sport;
};

/** A route of "Explore" run with the directions asked for it (TASK-145). */
type ExploreRun = {
  points: LatLon[];
  directions: Direction[];
  similarity: number;
  /** A favorite of a word with the pen up (TASK-199): its walks and word. */
  walks?: Walk[];
  word?: string | null;
  /** A bike route (TASK-206): its stretches with the bike on foot. */
  on_foot?: Stretch[];
  /** What it is for (TASK-216): a favorite kept by bike is followed by bike. */
  activity?: Activity;
  /** How far its shape is turned (TASK-232): the map stays turned as it. */
  rotation_deg?: number;
  /** The route of a run the app was closed during, opened again with the
   * app (TASK-272): it has no card of "Explore" to go back to. */
  reopened?: true;
  /** The track of a drawing opened on the map (TASK-307): what it draws,
   * for the run saved, and the page the drawing was opened over, which
   * the end of the run goes back to, the drawing still on it. */
  drawing?: { drawn: Drawn; page: Screen };
};

/** A run the app was closed during, lately, if any (TASK-272): it opens
 * again, paused. */
function leftRunning(): SavedRun | null {
  return interruptedRun(loadRun(), Date.now());
}

/** The route of a run opened again with the app (TASK-272), as its file
 * keeps it: followed as it was, with its turns, its word, its stretches
 * on foot. */
function reopenedRoute(run: SavedRun): ExploreRun {
  return {
    points: run.route,
    directions: run.directions ?? NO_DIRECTIONS,
    // Always there: a run of a route without it is not opened again.
    similarity: run.similarity ?? 0,
    // The word even without walks: a word starts at its start, never where
    // the runner reaches it as a closed shape does (TASK-273).
    word: run.word ?? null,
    ...(run.walks !== undefined ? { walks: run.walks } : {}),
    ...(run.on_foot !== undefined ? { on_foot: run.on_foot } : {}),
    ...(run.activity !== undefined ? { activity: run.activity } : {}),
    ...(run.rotation_deg !== undefined ? { rotation_deg: run.rotation_deg } : {}),
    reopened: true,
  };
}

function finishedRun(run: ScorableRun, resumable: boolean): Finished {
  return {
    key: nextEndKey(),
    run,
    line: run.track.fixes.map((fix) => fix.point),
    resumable,
    madeWith: routeEndsAs(run),
    stoppedWith: loadSport(),
  };
}

/** A run left without its score when the app was last open, if any. */
function leftRun(): Finished | null {
  const run = pendingRun();
  return run === null ? null : finishedRun(run, false);
}

/** A run without a route that ended (TASK-149). */
type FreeFinished = {
  /** As for `Finished`. */
  key: number;
  run: FreeRun;
  /** Its points, once: a new list would draw the line again. */
  line: LatLon[];
  /** «Run» again would go on with its track. */
  resumable: boolean;
  lifts: Lifts | null;
  /** The numbers of its descents and lifts on the map (TASK-429 part B). */
  liftLabels: SkiLabel[];
  /** The sport a workout of the watch came with, over «Settings» at its end
   * (TASK-533 part F); absent for a run of the phone. */
  sport?: RunActivity;
  /** As for `Finished` (TASK-702). */
  letGo?: () => void;
  /** As for `Finished`: a sport gone. */
  madeWith?: RunActivity;
  /** The sport of «Settings» when it ended, as for `Finished` (TASK-700). */
  stoppedWith?: Sport;
};

function freeFinishedRun(run: FreeRun, resumable: boolean): FreeFinished {
  const line = run.track.fixes.map((fix) => fix.point);
  const lifts = snowLiftsOf(run);
  return {
    key: nextEndKey(),
    run,
    line,
    resumable,
    lifts,
    liftLabels: lifts === null ? [] : skiDayLabels(line, snowParts(run.track)),
    madeWith: recordedAs(run),
    stoppedWith: loadSport(),
  };
}

/** A run without a route left when the app was last open, if any. */
function leftFreeRun(): FreeFinished | null {
  const run = pendingFreeRun();
  return run === null ? null : freeFinishedRun(run, canResume(run, Date.now()));
}

/** The track «Edit the drawing» puts on the map, of a route or a drawing
 * on a card (TASK-320, TASK-331, TASK-369): none for lines that make no
 * drawing (`drawingOf`). On the water too (TASK-369 part B, ADR-0313):
 * «Draw route» asks for it with the sport of «Draw», as every drawing of
 * the map, and a canoe paddles it where it fits. */
function cardTrack(track: TrackInPlace | null): TrackInPlace | null {
  return track === null || drawingOf(track.lines) === null ? null : track;
}

/** Whether «Edit & run» puts a post's line on the map (TASK-410). */
function editsLine(line: readonly LatLon[]): boolean {
  return cardTrack(routeTrack(line)) !== null;
}

export default function App() {
  // A new language from «Settings» renders the whole app again in it (TASK-210).
  useLanguage();
  // And so do new units (TASK-182 part E).
  useUnits();
  return (
    <SafeAreaProvider>
      {/* The account, and «Profile» over the app (TASK-115, TASK-154). */}
      <ProfileLayer apiUrl={API_URL}>
        <MuW />
      </ProfileLayer>
      {/* Light on the dark tone, dark on the light one, on any phone
          setting (TASK-263). */}
      <StatusBar style={statusBarStyle} />
      {/* Routes drawn on the phone, out of sight (TASK-214). */}
      <PhoneEngineView />
    </SafeAreaProvider>
  );
}

function MuW() {
  // A run the app was closed during opens again, paused, on its run screen
  // (TASK-272, ADR-0240: the user's choice).
  const [reopened] = useState(leftRunning);
  // Else a run still waiting for its score comes first (TASK-113).
  const [finished, setFinished] = useState<Finished | null>(() =>
    reopened === null ? leftRun() : null,
  );
  // Or a run without a route, closed with the app (TASK-149).
  const [freeFinished, setFreeFinished] = useState<FreeFinished | null>(() =>
    reopened === null && finished === null ? leftFreeRun() : null,
  );
  // A run that just ended asks for the stretching first (TASK-285 part A):
  // never one opened again with the app, which ended long ago.
  const [stretchAsked, setStretchAsked] = useState(false);
  // The five exercises are on (TASK-285 part B), over «Your run».
  const [stretching, setStretching] = useState(false);
  const [screenNow, setScreen] = useState<Screen>(() =>
    reopened !== null
      ? isFreeRun(reopened)
        ? "run"
        : "navigate"
      : finished !== null
        ? "finish"
        : freeFinished !== null
          ? "runFinish"
          : "choose",
  );
  // A favorite opened from «Profile» (TASK-171) takes the map at once, over
  // the page it was opened from, as a route of "Explore" does.
  const {
    opened: favorite,
    close: closeFavorite,
    showList: showFavorites,
  } = useFavoritesDoor();
  // And so does a run opened from «My activities» (TASK-172).
  const {
    opened: activity,
    close: closeActivity,
    showList: showActivities,
    remove: removeActivity,
    record: recordRun,
    signedIn,
    list: savedRuns,
  } = useActivitiesDoor();
  // The resort, snow and gear of the days of skiing saved (TASK-406 D2).
  useSkiDayOutbox();
  // Who chose the Live map goes on it when an activity starts (TASK-592
  // part D); nothing while LIVE_MAP_ON is off.
  useLiveMapAtStart();
  // The end of a live that the server did not hear is told again.
  useLiveEnds();
  // The time under the distance of «Draw» (TASK-361): the pace of the last
  // runs saved, or a usual one.
  const pace = useMemo(() => averagePace(savedRuns), [savedRuns]);
  // And so does a drawing opened from a profile (TASK-117).
  const {
    opened: drawing,
    back: backFromDrawing,
    leave: leaveDrawing,
  } = useDrawingsDoor();
  // «Play» has its row in «Draw» while the API has the shape game
  // (TASK-296): asked once as the app opens, kept on the phone for the next
  // opening.
  const playOn = useGameCatalog() !== null;
  // The sport of «Settings» decides the pages: with «Ski», the ski mode's.
  const barSport = useSport();
  // «app», «ski» or «training» (TASK-490): a mode has its own bar, and
  // «Messages» in the header instead of a tab.
  const mode = modeOf(barSport);
  const ownBar = mode !== "app";
  // The sport of the «Outings» mode (TASK-526), on the water too (TASK-533
  // part C: its own mode, its own bar, the same «Today»); null in any other.
  const outingsActivity =
    mode === "outings" || mode === "water" ? outingActivityOf(barSport) : null;
  // The sport of the football and five-a-side mode (TASK-552 part B4b);
  // null in any other.
  // Basketball, tennis and padel too while their matches are on (parts
  // D2b, H2b).
  const matchesSport =
    mode === "matches" && isMatchesModeSport(barSport) ? barSport : null;
  // Golf in the same mode while its rounds are on (part C4): «Today» and
  // «Rounds».
  const golfMode = mode === "matches" && isGolfRound(barSport);
  const pages: readonly Screen[] = barPagesOf(barSport);
  useEffect(() => {
    void refreshGameCatalog(API_URL);
  }, []);
  if (screenNow === "play" && !playOn) {
    // The API said it has no game while the game was on screen.
    setScreen("choose");
  }
  const onPage = pages.includes(screenNow);
  const screen: Screen = showsMap(
    screenNow,
    pages,
    favorite !== null || activity !== null || drawing !== null,
  )
    ? "map"
    : screenNow;
  // «Play» over the pages over the app (a profile, a conversation) keeps
  // them, out of sight, until its «←» (TASK-470 D).
  useCoverOverApp(screen === "play");
  // The fourth page asked for from elsewhere (TASK-278 part B, the user's
  // choice): from the map or the end of a run with nobody signed in (the
  // heart, «Save»), «←» goes back there, and so does signing in, with the
  // route kept or «Save» under the run. A run in progress keeps its screen.
  /** The start a group outing asked for while an end was waiting
   * (TASK-700): its sport, recorded once that end is saved or discarded.
   * «Keep running» and another page let it go. */
  const startAfterEnd = useRef<Sport | null>(null);
  const ownPage = useOwnPage();
  const [askSeen, setAskSeen] = useState(ownPage.asked.n);
  const [profileFrom, setProfileFrom] = useState<Screen | null>(null);
  if (ownPage.asked.n !== askSeen) {
    setAskSeen(ownPage.asked.n);
    if (screenNow !== "run" && screenNow !== "navigate") {
      startAfterEnd.current = null;
      setProfileFrom(onPage || signedIn ? null : screenNow);
      setScreen("profile");
    }
  }
  if (profileFrom !== null && signedIn) {
    setProfileFrom(null);
    setScreen(profileFrom);
  }
  // A run of «My activities» on the map, as the end of a run shows one: its
  // route, and over it what was run. Or a drawing: the run cut as the
  // others see it, in the route's yellow as in «Feed», the map framed on it.
  const reviewing = screen === "map" && (activity !== null || drawing !== null);
  // A post of a day of skiing with its parts: its lifts and numbers, in the
  // ski mode's colours (TASK-429 part C).
  const skiDayMap = useSkiDayMap(drawing);
  // A race's post (TASK-305 part R6e): its flights on its line, when the
  // API gives them and they fit it.
  const postAir = useMemo(
    () => (drawing === null ? null : (activityFlightOf(drawing)?.air ?? null)),
    [drawing],
  );
  const reviewed = useMemo(
    () =>
      activity !== null
        ? {
            start: activity.track[0] ?? null,
            route: activity.points,
            // A word with the pen up, dashed as at the end of the run
            // (TASK-199); none from an API older than that.
            walks: activity.walks ?? null,
            others: NO_OTHERS,
            track: activity.track,
            // A race: the flights yellow over the white (TASK-305 R6d).
            flightAir: activityFlightOf(activity)?.air ?? null,
          }
        : drawing !== null && skiDayMap !== null
          ? {
              // A day of skiing as at its end: the track, not a route.
              start: null,
              route: null,
              walks: null,
              others: NO_OTHERS,
              track: drawing.track,
              lifts: skiDayMap.lifts,
              liftLabels: skiDayMap.labels,
            }
          : drawing !== null && postAir !== null
            ? {
                // A race as in «My activities»: white on foot, the flights
                // yellow over it, the map framed on the line.
                start: null,
                route: null,
                walks: null,
                others: NO_OTHERS,
                track: drawing.track,
                flightAir: postAir,
              }
            : drawing !== null
              ? {
                  start: null,
                  route: drawing.track.length > 1 ? drawing.track : null,
                  walks: null,
                  others: NO_OTHERS,
                  track: null,
                }
              : null,
    [activity, drawing, skiDayMap, postAir],
  );
  const { position, refresh } = useCurrentPosition();
  // The size of the first maps of the phone while they download (TASK-214).
  const firstMaps = usePhoneZones(position, API_URL);
  const [startMode, setStartMode] = useState<StartMode>("gps");
  // A place searched for, or a point chosen on the map (TASK-292).
  const [place, setPlace] = useState<ChosenPlace | null>(null);
  // While the start is chosen on the map: the point under the pin.
  const [pickedCentre, setPickedCentre] = useState<LatLon | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  // «Retry» under «Draw» mounts the map again (TASK-259): its own «Retry»
  // is hidden there. If it fails again, it says so again.
  const [mapTries, setMapTries] = useState(0);
  const [kind, setKind] = useState<ChoiceKind>("shape");
  const [shapeText, setShapeText] = useState("heart");
  const tableShape = toShape(shapeText);
  const shapeReading = useShapeReading(API_URL);
  // The table first; the AI only for other words (ADR-0012).
  const reading =
    tableShape === null && shapeText.trim() !== ""
      ? shapeReading.stateOf(shapeText)
      : null;
  const shape = tableShape ?? (reading?.status === "read" ? reading.shape : null);
  // The sport of «Settings» (TASK-190): «Bike» asks for routes a bike may
  // ride, at its own distances; «Explore», «Feed» and the run stay a run's.
  // «Paddle» asks for a shape on the water, and has its own «Explore»
  // (TASK-191).
  const sport = useSport();
  const sportActivity = activityOf(sport);
  // The distance typed, or the metres the app chose (TASK-182 part E): in
  // the app's units, brought within the limits of a sport just chosen.
  const distance = useDrawDistance(sportActivity);
  const distanceM = distance.metres;
  const [wordText, setWordText] = useState("");
  // A run of a plan with shapes opens «Draw» with its shape or word
  // (TASK-600, ADR-0466); its day, for a shape that does not fit.
  useDrawShapeAsker(
    useCallback((chosen: DayShape) => {
      if (chosen.kind === "word") {
        setKind("word");
        setWordText(chosen.word);
      } else {
        setKind("shape");
        setShapeText(shapeName(chosen.shape));
      }
    }, []),
  );
  const planDay = usePlanDay();
  const wordCheck = checkWord(wordText, distanceM, sportActivity);
  const [letterStyle, setLetterStyle] = useState<LetterStyle>("round");
  // The pen lifted between the letters (TASK-198), on until switched off:
  // the user's choice (TASK-202). An API older than TASK-197 refuses it.
  // The same switch for the pieces of a shape that has them (TASK-223).
  const [penUp, setPenUp] = useState(true);
  const image = useImageOutline(API_URL);
  // Past RouteChoice to the image panel (TASK-079).
  const { edits, add, undo } = image;
  const imageEdits = useMemo(() => ({ ...edits, add, undo }), [edits, add, undo]);
  const { draw, cancel, retry, state, prepare, stopPreparing, forgetPrepared } =
    useRouteRequest(API_URL);
  const gpx = useGpxExport(API_URL);
  const {
    explored: exploredRoute,
    open: openExplored,
    close: closeExplored,
    redraw: redrawExplored,
  } = useExplored(API_URL);
  const explored = favorite ?? exploredRoute;
  // The page a route was opened from, where «←» goes back to: a drawing of
  // «Feed» opens as a route of "Explore" does (TASK-188); a tour of «Draw»
  // goes back to «Draw» (TASK-280).
  const [routeList, setRouteList] = useState<"explore" | "feed" | "choose">("explore");
  // "Explore" for any city, and a shape through a theme's places (TASK-129).
  const [exploreCity, setExploreCity] = useState<Place | null>(null);
  // The cities chosen last, kept on the phone (TASK-134).
  const [recentCities, setRecentCities] = useState<Place[]>(loadRecentCities);
  const themed = useThemedRoute(API_URL);
  const themedExport = useMemo(
    () => (themed.state.status === "done" ? themedGpx(themed.state.result) : null),
    [themed.state],
  );
  // Its places on the map, those passed by numbered as the photos under it
  // (TASK-329); a photo tapped takes the map to its place.
  const themedStops = useMemo(
    () => (themed.state.status === "done" ? mapStops(themed.state.result.stops) : null),
    [themed.state],
  );
  const [placeFocus, setPlaceFocus] = useState<{ point: LatLon } | null>(null);

  const start = useMemo(
    () => chooseStart(startMode, position, place),
    [startMode, position, place],
  );
  // «Surprise me» (TASK-448): a tap writes a shape and a distance in
  // «Draw», as a tile and a «Try» do; the route waits for «Draw route».
  const { choose: chooseDistance } = distance;
  const onSurprise = useCallback(
    (pick: SurprisePick) => {
      setKind("shape");
      setShapeText(shapeName(pick.shape));
      chooseDistance(pick.distanceM);
      announcePick(pick);
    },
    [chooseDistance],
  );
  const surprise = useSurprise({
    apiUrl: API_URL,
    start: start?.point ?? null,
    activity: sportActivity,
    state,
    onPick: onSurprise,
  });
  // One of our ideas opened far from the start: «Make it near me» asks its
  // words from the start instead of «Start».
  const farIdea =
    themed.state.status === "done" &&
    themed.state.idea !== undefined &&
    start !== null &&
    !isHere(themed.state.idea, start.point)
      ? { idea: themed.state.idea, from: start.point }
      : null;

  // One of them (ADR-0051): the kinds not chosen are not sent. An image
  // sends the outline the engine traced and the user has seen (ADR-0069),
  // with the details drawn on it (TASK-079), or with the pen up its pieces
  // instead (TASK-297); a figure drawn by hand is asked from the map
  // (TASK-331).
  // On the water only a shape of the catalogue is drawn (TASK-191): a word or
  // a picture chosen before «Paddle» waits for another sport. A swim draws a
  // shape or a drawing, a word chosen before it waits too (TASK-323). A
  // wheelchair draws four shapes only: another chosen before waits too
  // (TASK-414). Each sport says it in its profile.
  const drawKind: ChoiceKind = drawKindOf(kind, sportActivity);
  const sportShape = shapeOfSport(shape, sportActivity);
  const resultFigures = figuresOf(sportActivity);
  const drawn:
    | { shape: Shape }
    | { shape: PenUpShape; pen_up: true }
    | { word: string; style: LetterStyle; pen_up?: true }
    | ImageAsked
    | null =
    drawKind === "shape"
      ? sportShape !== null
        ? // A shape in pieces with the pen up, on the roads (TASK-223).
          shapeAsked(sportShape, penUp, sportActivity)
        : null
      : drawKind === "word"
        ? wordCheck.ok
          ? {
              word: wordCheck.word,
              style: letterStyle,
              // Only when on: a request without it is the one of before.
              ...(penUp ? { pen_up: true as const } : {}),
            }
          : null
        : image.state.status === "traced"
          ? imageAsked(image.state.outline, penUp)
          : null;
  // Something written or picked, even if it cannot be drawn yet: its own
  // field says why (a word the AI is reading, a letter no word has). Only
  // nothing at all gets the line over «Draw route» (TASK-508).
  const givenToDraw =
    drawKind === "shape"
      ? shapeText.trim() !== ""
      : drawKind === "word"
        ? wordText.trim() !== ""
        : image.state.status !== "none";
  const request: AnyRouteRequest | null =
    start && drawn !== null && distanceM !== null
      ? { start: start.point, ...drawn, distance_m: distanceM, activity: sportActivity }
      : null;
  // The route of «Create» asked before «Draw» (TASK-446, ADR-0367).
  useEarlyRoute(screen === "choose" ? request : null, screen === "choose", {
    prepare,
    stopPreparing,
    forgetPrepared,
  });
  // «Draw on the map» (TASK-281): the figure on the map of the start, and
  // its request. The route on the map is the figure's after its «Draw
  // route», until «Draw route» of «Draw».
  const mapDraw = useMapCanvas({
    apiUrl: API_URL,
    penUp,
    activity: sportActivity,
    limitsM: distanceLimitsM(sportActivity),
    distanceM,
    start: start?.point ?? null,
  });
  const [fromCanvas, setFromCanvas] = useState(false);
  // The figure on the map came from an edit («Edit & run» of a post, «Edit
  // the drawing» of «Explore»): its route gets «Save» beside «Start».
  const [fromEdit, setFromEdit] = useState(false);
  // The sport an edit brought, and the one it took the place of.
  const broughtSport = useRef<Brought | null>(null);
  const asked = fromCanvas ? mapDraw.request : request;
  // A new start, shape, word or distance leaves the last answer behind; so
  // does a figure moved or changed.
  const view: RouteState =
    asked && state.status !== "idle" && sameRequest(state.request, asked)
      ? state
      : { status: "idle" };
  // The routes to choose from (TASK-093): what follows shows, runs and
  // exports the one chosen; a new result starts from the engine's.
  const [picked, setPicked] = useState<Picked>(null);
  const answer = view.status === "done" ? view.result : null;
  const choices = useMemo(() => (answer ? choicesOf(answer) : []), [answer]);
  const chosenIndex = pickedIndex(picked, answer);
  const chosen = choices[chosenIndex] ?? null;
  const shown: RouteState =
    view.status === "done" && chosen !== null ? { ...view, result: chosen } : view;
  // The tile of the figure of the route drawn, under it (TASK-286).
  const resultTile =
    view.status !== "done"
      ? NO_TILE
      : fromCanvas
        ? placedTile(mapDraw.placed)
        : drawnTile(view.request);
  // «Edit the drawing» on the card of a route of «Explore» (an example, a
  // search, a favorite, a message's drawing, an example of the Feed) and of
  // a themed route: the line of the route, where it is and as big, an
  // emoji's and a word's too (TASK-369, ADR-0313).
  const exploredTrack = useMemo(
    () =>
      explored?.status === "done"
        ? cardTrack(routeTrack(explored.result.points))
        : null,
    [explored],
  );
  const exploredActivity =
    explored?.status === "done" ? explored.request.activity : undefined;
  const themedTrack = useMemo(
    () =>
      themed.state.status === "done"
        ? cardTrack(routeTrack(themed.state.result.points))
        : null,
    [themed.state],
  );
  // A member's drawing gives its track, where it was run and as big
  // (TASK-346, ADR-0299).
  const drawingTrackInPlace = useMemo(
    () => cardTrack(drawing !== null ? drawingTrack(drawing) : null),
    [drawing],
  );
  // «Edit the drawing» under A, B and C (TASK-403, ADR-0337): the line of
  // the route chosen, where it is.
  const resultTrack = useMemo(
    () =>
      view.status === "done" && chosen !== null
        ? cardTrack(routeTrack(chosen.points))
        : null,
    [view.status, chosen],
  );
  const others = useMemo(
    () =>
      choices.length < 2
        ? NO_OTHERS
        : choices.filter((_, i) => i !== chosenIndex).map((other) => other.points),
    [choices, chosenIndex],
  );
  // The export state of another route does not belong on screen.
  const exporting: ExportState =
    chosen !== null && gpx.state.status !== "idle" && gpx.state.result === chosen
      ? gpx.state
      : { status: "idle" };
  const themedExporting: ExportState =
    themedExport !== null &&
    gpx.state.status !== "idle" &&
    gpx.state.result === themedExport.result
      ? gpx.state
      : { status: "idle" };

  // Start on a route of "Explore": its directions are asked for first,
  // then it is the route followed, in place of the drawn one (TASK-145).
  const startDirections = useStartDirections(API_URL);
  // Start on the water: the safety notice first, the first time (TASK-191).
  const paddleNotice = usePaddleNotice();
  // A swim has its own notice, read once on this phone (TASK-323 C).
  const swimNotice = useSwimNotice();
  // Snowshoes have the avalanche notice, read once on this phone (TASK-413 B).
  const snowNotice = useSnowNotice();
  /** The end of a run of the phone not saved yet shows before anything new
   * is recorded (TASK-700): a new recording would go on with its track or
   * write over it, a new match open on its score. False when none waits.
   * Its sport comes back to «Settings». A run of the phone behind a workout
   * of the watch is in the file only: it is read from there. */
  function showWaitingEnd(): boolean {
    let end = screenForRecord(finished, freeFinished);
    let waiting =
      end === "finish" ? finished : end === "runFinish" ? freeFinished : null;
    if (waiting === null) {
      const route = leftRun();
      const free = route === null ? leftFreeRun() : null;
      if (route !== null) setFinished(route);
      else if (free !== null) setFreeFinished(free);
      end = route !== null ? "finish" : "runFinish";
      waiting = route ?? free;
    }
    if (waiting === null) {
      return false;
    }
    const sportOfIt = waiting.stoppedWith;
    if (sportOfIt !== undefined && sportOfIt !== loadSport()) {
      saveSport(sportOfIt);
    }
    setScreen(end);
    return true;
  }
  /** «Record» of something new without a route (TASK-700): the end
   * waiting first, else the recording, through `notice` when it has one. */
  function recordNew(notice?: { ask: (go: () => void) => void }) {
    if (showWaitingEnd()) {
      return;
    }
    if (notice !== undefined) notice.ask(() => setScreen("run"));
    else setScreen("run");
  }
  /** Where an end left the screen: the start a group outing asked for, if
   * one waits (TASK-700). */
  function startAsked() {
    const wanted = startAfterEnd.current;
    startAfterEnd.current = null;
    if (wanted === null) {
      return;
    }
    saveSport(wanted);
    if (wanted === "snowshoe") snowNotice.ask(() => setScreen("run"));
    else setScreen("run");
  }
  // «Start» of a group outing without a route (TASK-495 part C2): the
  // sport is already chosen by the door, its recording opens; after the
  // end waiting, if one does (TASK-700).
  useRecordAsked((sport) => {
    if (showWaitingEnd()) {
      startAfterEnd.current = sport;
      return;
    }
    if (sport === "snowshoe") snowNotice.ask(() => setScreen("run"));
    else setScreen("run");
  });
  /** The notice before «Start» of a route of `activity`, the first time: on
   * the water (paddle or swim) and on the snow; none on the networks. */
  function noticeOf(activity: Activity | undefined) {
    switch (activity) {
      case "paddling":
        return paddleNotice;
      case "swimming":
        return swimNotice;
      case "snowshoeing":
        return snowNotice;
      default:
        return null;
    }
  }
  // A run opened again with the app follows the route of its file (TASK-272).
  const [exploreRun, setExploreRun] = useState<ExploreRun | null>(() =>
    reopened !== null && !isFreeRun(reopened) ? reopenedRoute(reopened) : null,
  );
  const followed = exploreRun ?? chosen;
  // The shape of a drawn route on the water, moved with a finger (TASK-238).
  const move = useMoveShape(view, chosen, draw);
  // Only with the drawn route on the map, not one of "Explore" or a theme's.
  const movingShape =
    move.moving &&
    screen === "map" &&
    !reviewing &&
    explored === null &&
    themed.state.status === "idle";
  // And that of an example of "Explore" on the water (TASK-244): not of a
  // favorite, nor of a drawing of «Feed».
  const moveExample = useMoveExample(
    API_URL,
    favorite === null && routeList === "explore" ? exploredRoute : null,
    redrawExplored,
  );
  const movingExample =
    moveExample.moving && screen === "map" && !reviewing && explored !== null;
  // The walks of a drawn word with the pen up (TASK-198), or of a favorite
  // (TASK-199); a route of "Explore" has none.
  const followedWalks =
    exploreRun === null ? (chosen?.walks ?? null) : (exploreRun.walks ?? null);
  // The stretches with the bike on foot of a bike route (TASK-206).
  const followedOnFoot =
    exploreRun === null ? (chosen?.on_foot ?? null) : (exploreRun.on_foot ?? null);
  // What the route followed is for: a bike route is followed by bike (TASK-216).
  const followedActivity =
    exploreRun === null
      ? view.status === "done"
        ? view.request.activity
        : undefined
      : exploreRun.activity;
  // How far the shape of the route followed is turned (TASK-232): a drawn
  // route, and one of "Explore" that says how it is turned, an example
  // drawn for a place. Any other route, and a route that does not say,
  // keeps north up.
  const followedRotation =
    exploreRun === null
      ? (chosen?.rotation_deg ?? null)
      : (exploreRun.rotation_deg ?? null);
  const navigating = screen === "navigate" && followed !== null;
  // Its state lives outside this root (TASK-504): `NavigationDriver`
  // records it, what shows it reads it (`LiveRunViews`).
  const navigationOptions = {
    walks: followedWalks ?? undefined,
    word: exploreRun === null ? chosen?.word : (exploreRun.word ?? null),
    onFoot: followedOnFoot ?? undefined,
    activity: followedActivity,
    // Kept with the run: its drawing in «My activities» and its post are
    // turned back too (TASK-232 part C).
    rotationDeg: followedRotation ?? undefined,
  };
  const finishing = screen === "finish" && finished !== null;
  // A run without a route (TASK-149): the map follows the runner and draws
  // the line run so far.
  const running = screen === "run";
  // Its fixes live outside this root (TASK-504, `FreeRunDriver`): here
  // only its first point, the same for the whole run.
  const freeFirst = useLiveRun((run) => trackOf(run.free).fixes[0]?.point);
  const freeStart = freeFirst ?? (position.status === "ok" ? position.point : null);
  const freeFinishing = screen === "runFinish" && freeFinished !== null;
  // «Indoors» on the sheet of a match (TASK-552 part B6b): the recording
  // just started is let go, with nothing kept, and the match goes on
  // without the GPS over the app (IndoorMatchHost).
  useIndoorHandover(() => {
    if (screen === "run") {
      endFreeRun();
      clearRun();
      setScreen("choose");
    }
  });
  // The «Save» of the form under the end card, for the folded card's strip
  // (TASK-478 part b).
  const endSave = useRef<(() => void) | null>(null);
  // «Save & redo» (TASK-451): what «Draw» opens with once «Save» kept the run.
  const redoAfterSave = useRef<Redo | null>(null);
  const ended = finishing ? finished.run : freeFinishing ? freeFinished.run : null;
  // The end on screen, with the sport a workout of the watch came with: its
  // «Save» reads that workout, not the file of the phone's run (TASK-533
  // part F1b).
  const endedHere = finishing ? finished : freeFinishing ? freeFinished : null;
  // Whose the run on screen is (TASK-507 part B2, the user's choice
  // «Nascosta finché rientra»): the end of another account's run leaves the
  // screen, and the run waits on the phone, set aside (trackStore), until
  // that account signs in again; then its own end shows. A run being
  // recorded is never touched: its file says whose it is, and its end comes
  // through here too.
  const owner = useCurrentOwner();
  const [ownerSeen, setOwnerSeen] = useState(owner);
  const othersRun = (run: SavedRun) => run.owner !== undefined && run.owner !== owner;
  if (finished !== null && othersRun(finished.run)) {
    setFinished(null);
    if (screen === "finish") {
      setScreen("choose");
    }
  } else if (freeFinished !== null && othersRun(freeFinished.run)) {
    setFreeFinished(null);
    if (screen === "runFinish") {
      setScreen("choose");
    }
  } else if (ownerSeen !== owner) {
    setOwnerSeen(owner);
    // An account signed in with the app open: its own run left on the
    // phone, if any, as the app would show it opening.
    if (
      owner !== null &&
      finished === null &&
      freeFinished === null &&
      !running &&
      !navigating
    ) {
      const own = leftRun();
      const free = own === null ? leftFreeRun() : null;
      if (own !== null) {
        setFinished(own);
        setScreen("finish");
      } else if (free !== null) {
        setFreeFinished(free);
        setScreen("runFinish");
      }
    }
  }
  // A route of "Explore" on the map, in place of the drawn one (TASK-126).
  const theming =
    screen === "map" &&
    !reviewing &&
    explored === null &&
    themed.state.status !== "idle";
  const exploring = screen === "map" && !reviewing && explored !== null;
  // A route whose shape is turned turns the map, so the drawing is upright
  // (TASK-232): choosing it, running it and at its end.
  const canvasOn = screen === "canvas";
  const pickOn = screen === "pickStart";
  // Work ahead of the user (TASK-306): once the first page shows, never
  // while running or navigating, nor with the app in the background.
  const mayWorkAhead = useMayWorkAhead(running || screen === "navigate");
  // «NEAR YOU» under the distance of «Draw», a run's only: shapes from the
  // phone's position, if the app has it (none is asked for here); without
  // it, shapes of other cities.
  const nearYou = useNearYou(
    API_URL,
    position.status === "ok"
      ? position.point
      : position.status === "loading"
        ? undefined
        : null,
    mayWorkAhead && sportActivity === "running",
  );
  // «Explore» prepared around the start until it is first opened: then
  // the page asks for itself. On the water it has its own (TASK-246).
  const [exploreSeen, setExploreSeen] = useState(false);
  if (screen === "explore" && !exploreSeen) {
    setExploreSeen(true);
  }
  const aheadLat = start?.point[0];
  const aheadLon = start?.point[1];
  useEffect(() => {
    if (
      !mayWorkAhead ||
      exploreSeen ||
      sport === "paddle" ||
      sport === "swim" ||
      API_URL === null ||
      aheadLat === undefined ||
      aheadLon === undefined
    ) {
      return;
    }
    return prepareExplore(API_URL, [aheadLat, aheadLon]);
  }, [mayWorkAhead, exploreSeen, sport, aheadLat, aheadLon]);
  const mapRotation =
    reviewing || running || freeFinishing || theming || canvasOn || pickOn
      ? null
      : exploring
        ? explored.status === "done"
          ? (explored.result.rotation_deg ?? null)
          : null
        : finishing
          ? followed !== null && sameLine(finished.run.route, followed.points)
            ? followedRotation
            : null
          : exploreRun === null
            ? (followedRotation ?? move.left?.rotationDeg ?? null)
            : followedRotation;
  // The run's «Compass» page (TASK-422, ADR-0350): the map turned where the
  // phone points, over the drawing's turn; off that page, the drawing's.
  // Worked out by `MapTurnDriver` (TASK-504): here only whether there is
  // an arrow.
  const mapArrow = useLiveRun((run) => run.mapTurn.arrow);
  const exploredExport: ExportState =
    explored?.status === "done" &&
    gpx.state.status !== "idle" &&
    gpx.state.result === explored.result
      ? gpx.state
      : { status: "idle" };
  // The route on the map as a favorite keeps it (TASK-171), made once per
  // route: the heart knows it by its key.
  const startPlace = start?.source === "search" ? start.label : null;
  const drawnRequest = view.status === "done" ? view.request : null;
  const drawnFavorite = useMemo(
    () =>
      drawnRequest && chosen ? drawnKeepable(drawnRequest, chosen, startPlace) : null,
    [drawnRequest, chosen, startPlace],
  );
  // «Redo better» (TASK-451, ADR-0419): the request of the route the run
  // ended on, while the app still has it, and what «Draw» opens with.
  const redo = useMemo(() => {
    if (screen !== "finish" || finished === null) {
      return null;
    }
    const { route, track, activity, walks } = finished.run;
    const request =
      drawnRequest !== null && chosen !== null && sameLine(chosen.points, route)
        ? drawnRequest
        : explored?.status === "done" && sameLine(explored.result.points, route)
          ? explored.request
          : null;
    return redoOf({
      request,
      activity: activity ?? "running",
      route,
      walks,
      track: track.fixes.map((fix) => fix.point),
    });
  }, [screen, finished, drawnRequest, chosen, explored]);
  const exploredFavorite = useMemo(
    () =>
      exploredRoute?.status === "done"
        ? exploredKeepable(exploredRoute.route, exploredRoute.detail)
        : null,
    [exploredRoute],
  );
  const themedFavorite = useMemo(
    () => (themed.state.status === "done" ? themedKeepable(themed.state.result) : null),
    [themed.state],
  );
  const onMap =
    screen !== "map" || reviewing
      ? null
      : theming
        ? themedFavorite
        : exploring
          ? (favorite?.keepable ?? exploredFavorite)
          : drawnFavorite;

  // A workout of the Apple Watch, opened from its card on top of «My
  // activities» (TASK-370 part B3c2): the end of a run of always.
  useWatchRuns((watch, letGo) => {
    if (watch.kind === "route") {
      setFinished({
        ...finishedRun(watch.run, false),
        sport: (watch.run.activity ?? "running") as RunActivity,
        letGo,
      });
      setScreen("finish");
    } else {
      setFreeFinished({
        ...freeFinishedRun(watch.run, false),
        sport: (watch.run.activity ?? "running") as RunActivity,
        letGo,
      });
      setScreen("runFinish");
    }
  });

  /** Stop or Finish: the run ends, and with a line to judge shows its score. */
  function onEndRun() {
    const run = endRun();
    if (run === null) {
      setScreen(exploreRun?.drawing?.page ?? "map");
      return;
    }
    setFinished(finishedRun(run, run.status !== "arrived"));
    setStretchAsked(true);
    setScreen("finish");
  }

  /** Stop on a run without a route: its end, when there is a line to show. */
  function onStopFreeRun() {
    // A match with no line from the GPS goes to its end indoors (TASK-700),
    // never lost in silence. With one indoors there already, nothing moves
    // and the recording goes on: that one is over the app, to finish first.
    const stop = stopFreeRun(
      endFreeRun,
      clearRun,
      Date.now(),
      undefined,
      // A match of before MuW for routes only closes as its own.
      freeSportNow(),
    );
    if (stop.kind === "stay") {
      return;
    }
    if (stop.kind === "choose") {
      setScreen("choose");
      return;
    }
    setFreeFinished(freeFinishedRun(stop.run, true));
    setStretchAsked(true);
    setScreen("runFinish");
  }

  /** What the route of a run draws, while the app still has that route: a
   * run left from another opening has only its line. */
  function drawnBy(route: LatLon[]): Drawn | null {
    // The track of a drawing says what it draws (TASK-307).
    if (exploreRun?.drawing !== undefined && sameLine(exploreRun.points, route)) {
      return exploreRun.drawing.drawn;
    }
    const kept = [
      drawnFavorite,
      exploredFavorite,
      themedFavorite,
      favorite?.keepable ?? null,
    ].find((known) => known != null && sameLine(known.request.points, route));
    return kept?.request ?? null;
  }

  /** The end of a run without a route leaves the screen. */
  function leaveFreeFinish() {
    clearSkiDay();
    setFreeFinished(null);
    setScreen("choose");
    startAsked();
  }

  /** «Done», with nobody signed in: with no score to wait for, the run
   * leaves the phone at once. A workout of the watch goes on waiting, and
   * the phone's run in the file stays (TASK-702). */
  function onFreeDone() {
    if (clearsPhoneRun(freeFinished)) {
      forgetMatchOfRunInFile();
      clearRun();
    }
    leaveFreeFinish();
  }

  /** The end of a run along a route leaves the screen. */
  function leaveFinish() {
    setFinished(null);
    // A run opened again with the app has no card to go back to (TASK-272).
    if (exploreRun?.reopened === true) {
      setExploreRun(null);
      setScreen("choose");
    } else if (exploreRun?.drawing !== undefined) {
      // A drawing's track goes back to the drawing (TASK-307).
      setScreen(exploreRun.drawing.page);
    } else {
      // A run of "Explore" goes back to its route's card.
      setScreen(exploreRun !== null || view.status === "done" ? "map" : "choose");
    }
    startAsked();
  }

  /** «Done», with nobody signed in: with no score to wait for (TASK-241),
   * the run leaves the phone at once; a workout of the watch as above. */
  function onFinishDone() {
    if (clearsPhoneRun(finished)) {
      forgetMatchOfRunInFile();
      clearRun();
    }
    leaveFinish();
  }

  /** «Save» (TASK-172): the run that ended goes to «My activities», where
   * the API scores it by itself, and leaves the screen. False when the
   * phone could not keep it: the run stays where it is. */
  function onSaveRun(): boolean {
    const end = endOnScreen();
    const kept =
      end.route !== null
        ? recordRun(end.route.run, drawnBy(end.route.run.route))
        : end.free !== null && recordRun(end.free.run, null);
    if (kept) {
      const skied = (end.free?.madeWith ?? runActivityOf(sport)) === "skiing";
      if (end.free !== null && skied) {
        queueSkiDay(end.free.run);
      }
      onDiscardRun();
      if (redoAfterSave.current !== null) {
        openRedo(redoAfterSave.current);
      }
    }
    return kept;
  }

  /** «Save & redo» (TASK-451, ADR-0419): the run saved as «Save» saves it,
   * then «Draw» with the same figure, distance and start; a run the phone
   * could not keep stays where it is. With nobody signed in, the run leaves
   * the phone as «Done» lets it. */
  function onRedo(again: Redo) {
    if (!signedIn) {
      onFinishDone();
      openRedo(again);
      return;
    }
    redoAfterSave.current = again;
    endSave.current?.();
    redoAfterSave.current = null;
  }

  /** «Draw» with the figure and the distance of «Draw it near me», and the
   * start of the run as a place chosen on the map. */
  function openRedo({ again, start: from }: Redo) {
    onDrawAgain(again);
    setPlace({ point: from, label: null });
    setStartMode("place");
  }

  /** «Discard», or what follows «Save»: the run leaves the file of the run
   * in progress, with its score or without, and the screen. */
  function onDiscardRun() {
    const end = endOnScreen();
    // A workout of the watch was never in the file: a run of the phone left
    // there stays (TASK-533 part F1b).
    const shown = end.route ?? end.free;
    if (clearsPhoneRun(shown)) {
      // Its match goes with it (TASK-700).
      forgetMatchOfRunInFile();
      clearRun();
    } else {
      // The workout leaves the ones waiting only now (TASK-702).
      shown?.letGo?.();
    }
    if (end.route !== null) {
      leaveFinish();
    } else {
      leaveFreeFinish();
    }
  }

  /** The end «Save» and «Discard» are under (TASK-700): the one on screen,
   * also with another one still in memory. */
  function endOnScreen(): { route: Finished | null; free: FreeFinished | null } {
    if (screen === "runFinish" && freeFinished !== null) {
      return { route: null, free: freeFinished };
    }
    return finished !== null
      ? { route: finished, free: null }
      : { route: null, free: freeFinished };
  }

  /** "Explore" leaves the map: its route, its directions, its run. */
  function closeExplore() {
    closeExplored();
    closeFavorite();
    themed.close();
    startDirections.reset();
    setExploreRun(null);
  }

  /**
   * A drawing of «Feed» found by the search at the top of «Explore»
   * (TASK-367 part B): fetched whole as «Feed» fetches it, and back goes to
   * «Explore», where the search was.
   */
  function openFoundExample(post: SamplePost) {
    closeExplore();
    openExplored(postRoute(post), fetchPostRoute(post));
    setRouteList("explore");
    setScreen("map");
  }

  /** Start on a route of "Explore": its directions first (TASK-145). A
   * favorite of a word with the pen up brings its walks (TASK-199), a bike
   * route its stretches with the bike on foot (TASK-206), and is followed
   * by bike (TASK-216). On the water there are none to ask for (TASK-191):
   * the notice, then the run. */
  function onStartExplore(
    route: {
      points: LatLon[];
      similarity: number;
      walks?: Walk[];
      word?: string | null;
      on_foot?: Stretch[];
      rotation_deg?: number;
    },
    activity?: Activity,
  ) {
    // An end not saved yet first (TASK-700), before the route changes.
    if (showWaitingEnd()) {
      return;
    }
    // Turned on the map, it stays turned while it is run (TASK-232).
    const turn =
      route.rotation_deg !== undefined ? { rotation_deg: route.rotation_deg } : {};
    // On the water and on the snow, no directions: the shape is placed
    // freely (TASK-413 B: isPlacedFree).
    const notice = noticeOf(activity);
    // A route of a sport gone, with one of the four; where it was drawn on
    // the snow it still has no directions, and its notice.
    const as = followedAs(activity);
    if (as === null) {
      return;
    }
    if (isPlacedFree(activity) && notice !== null) {
      notice.ask(() => {
        startDirections.reset();
        setExploreRun({
          points: route.points,
          directions: NO_DIRECTIONS,
          similarity: route.similarity,
          activity: as,
          ...turn,
          // A shape in pieces: the pen up between them (TASK-226).
          ...(route.walks !== undefined && route.walks.length > 0
            ? { walks: route.walks, word: null }
            : {}),
        });
        setScreen("navigate");
      });
      return;
    }
    startDirections.start(route.points, (directions) => {
      setExploreRun({
        points: route.points,
        directions,
        similarity: route.similarity,
        ...(route.walks !== undefined && route.walks.length > 0
          ? { walks: route.walks, word: route.word ?? null }
          : {}),
        ...(route.on_foot !== undefined && route.on_foot.length > 0
          ? { on_foot: route.on_foot }
          : {}),
        ...(as !== undefined ? { activity: as } : {}),
        ...turn,
      });
      setScreen("navigate");
    });
  }

  /** «Start» on a drawing opened on the map (TASK-307): its track is the
   * route, followed without directions, since a GPS line is not on the
   * roads of the graph that /route-directions knows. On the water, the
   * notice first, as for any route there. The drawing stays open: the end
   * of the run goes back to it, and «Back» from it to where it was. */
  function onStartDrawing() {
    if (drawing === null || showWaitingEnd()) {
      return;
    }
    const route = followedOf(drawing);
    const as = followedAs(route.activity);
    if (as === null) {
      return;
    }
    // The page under the drawing («Feed», a profile's), or the map it was
    // opened over from «Profile».
    const page = screenNow;
    const run = () => {
      startDirections.reset();
      setExploreRun({
        ...route,
        ...(as !== undefined ? { activity: as } : {}),
        directions: NO_DIRECTIONS,
        drawing: { drawn: drawnOf(drawing), page },
      });
      setScreen("navigate");
    };
    const notice = noticeOf(route.activity);
    if (notice !== null) {
      notice.ask(run);
      return;
    }
    run();
  }

  /** «Draw it near me» (TASK-313): the shape or the word of a route of
   * «Explore» or of a drawing, chosen in «Draw» at the same distance, and
   * the route or the drawing left. The start stays «Draw»'s: «Draw route»
   * asks the engine for the route there. */
  function onDrawAgain(again: DrawAgain) {
    if (again.kind === "shape") {
      setKind("shape");
      setShapeText(shapeName(again.shape));
    } else {
      setKind("word");
      setWordText(again.word);
      setLetterStyle(again.style);
    }
    distance.choose(againDistanceM(again, sportActivity));
    closeExplore();
    leaveDrawing();
    setScreen("choose");
  }

  // The same for the cards of «Feed» (TASK-355).
  const drawAgainDoor = useDrawAgainOf(sportActivity, onDrawAgain);
  // «Edit & run» on the page of a post (TASK-410): its line where it is.
  const editRunDoor = useEditRunOf(
    (line, made) => editTrackOf(cardTrack(routeTrack(line)), made),
    editsLine,
  );

  /** The button's action for `again`, when «Draw» can draw it. */
  function drawAgainOf(again: DrawAgain | null): (() => void) | undefined {
    return drawsAgain(again, sportActivity) ? () => onDrawAgain(again) : undefined;
  }

  /** The sport an edit needs, chosen for it; the one of before is kept, to
   * come back if nothing is drawn. Never with an end waiting to be saved: a
   * recording without a route takes its sport from «Settings» after a
   * restart. */
  function bringSport(wanted: Sport | null) {
    if (wanted === null || finished !== null || freeFinished !== null) {
      return;
    }
    broughtSport.current = bringing(broughtSport.current, loadSport(), wanted);
    saveSport(wanted);
  }
  /** «←» from the map of the edit, nothing drawn: the sport of before, unless
   * another was chosen since. */
  function giveSportBack() {
    const before = goingBack(broughtSport.current, loadSport());
    broughtSport.current = null;
    if (before !== null) {
      saveSport(before);
    }
  }

  /** «Edit the drawing» on a card (TASK-346, ADR-0299, TASK-369): the
   * track of a member's drawing, or the line of a route, on the map of
   * «Draw on the map» where it is and as big, to change there; the card is
   * left as «Draw it near me» leaves it. Drawing on it, moving it and «Draw
   * route» are the map's; nothing is asked before «Draw route», and «←» goes
   * to «Draw». */
  function editTrackOf(
    track: TrackInPlace | null,
    /** What it was made with: a canoe's drawing brings the canoe. */
    made?: RunActivity,
  ): (() => void) | undefined {
    if (track === null) {
      return undefined;
    }
    return () => {
      Keyboard.dismiss();
      closeExplore();
      leaveDrawing();
      if (mapDraw.editInPlace(track.lines, track.centre, track.unitM)) {
        bringSport(editedWith(made, sportActivity));
        setFromEdit(true);
        setScreen("canvas");
      }
    };
  }

  function onDraw() {
    // The decimal pad has no return key: drawing closes it.
    Keyboard.dismiss();
    // The drawn route takes the map back from "Explore".
    closeExplore();
    setFromCanvas(false);
    setFromEdit(false);
    // The same route already drawn is shown again, not asked for again.
    if (request && (fromCanvas || view.status !== "done")) {
      draw(request);
    }
    setScreen("map");
  }

  /** «Freehand» in «Draw» (TASK-281, TASK-340): the map of the start, to
   * draw on. */
  function onOpenCanvas() {
    Keyboard.dismiss();
    mapDraw.open();
    setFromEdit(false);
    setScreen("canvas");
  }

  /** «Choose on the map» (TASK-292): the map of the start, with the pin
   * in its middle; the map says where the middle is. */
  function onOpenPick() {
    Keyboard.dismiss();
    setPickedCentre(null);
    setScreen("pickStart");
  }

  /** «Start here»: the point under the pin is the start, as a place
   * searched for is, and «Draw» is back. */
  function onPicked(point: LatLon) {
    setPlace({ point, label: null });
    setStartMode("place");
    setScreen("choose");
  }

  /** «Draw route» on the map: the route of the figure, shown as one of
   * «Draw»; «←» comes back to the figure as it was. */
  function onDrawCanvas() {
    if (mapDraw.request === null) {
      return;
    }
    closeExplore();
    // Drawn with it: the sport the edit brought stays.
    broughtSport.current = null;
    setFromCanvas(true);
    // The same figure already drawn is shown again, not asked for again.
    if (!fromCanvas || view.status !== "done") {
      draw(mapDraw.request);
    }
    setScreen("map");
  }

  /** A tile under the route drawn (TASK-286): its shape or picture in place
   * of the figure, from the same start and as long, asked at once. From
   * «Draw» it becomes the choice of «Draw»; from the map it takes the place
   * of the figure there. */
  function onChangeFigure(choice: FigureChoice) {
    if (view.status !== "done" || isChosen(choice, resultTile)) {
      return;
    }
    if (fromCanvas) {
      const changed = mapDraw.changeTo(choice, view.request.distance_m);
      if (changed) {
        draw(changed);
      }
      return;
    }
    if (choice.kind === "shape") {
      setKind("shape");
      setShapeText(shapeName(choice.shape));
    } else {
      setKind("image");
      image.show(samplePicture(choice.sample), choice.sample.outline);
    }
    draw(changedRequest(view.request, choice, penUp));
  }

  /** A run of «My activities» leaves the map for the list it came from. */
  function onActivityList() {
    closeActivity();
    showActivities();
  }

  function onBack() {
    // The start chosen on the map stays as it was (TASK-292).
    if (pickOn) {
      setScreen("choose");
      return;
    }
    if (reviewing) {
      if (activity !== null) {
        onActivityList();
      } else {
        backFromDrawing();
      }
      return;
    }
    if (favorite !== null) {
      // Back to the list it was opened from, over the page left under it.
      closeExplore();
      if (!onPage) {
        setScreen("choose");
      }
      showFavorites();
      return;
    }
    if (theming || exploring) {
      closeExplore();
      setScreen(routeList);
      return;
    }
    // Nobody is left watching the wait: drop it, as Cancel does.
    if (view.status === "waiting") {
      cancel();
    }
    // The route of a figure goes back to the figure (TASK-281).
    setScreen(fromCanvas ? "canvas" : "choose");
  }

  function onPickShape(picked: Shape) {
    setShapeText(shapeName(picked));
    setScreen("choose");
  }

  // The page on screen; -1 while the map, a run or «Play» takes the whole
  // screen.
  const page = pages.indexOf(screen);

  // With the routes of «Draw» on the map to choose from (TASK-442): under
  // the one chosen, the shape asked for as the search placed it; while they
  // are drawn, the shape itself over the map.
  const drawnOnMap =
    screen === "map" && !reviewing && !theming && !exploring && exploreRun === null;
  const ghost = drawnOnMap ? (chosen?.placed_outline ?? null) : null;
  const waitingFor = drawnOnMap && view.status === "waiting" ? view.request : null;

  // The card of a shape unlocked, or its notification, asks for «Play»
  // (TASK-296): only while a page is on screen, never over a run; already
  // open, it stays as it is.
  const latestPage = useRef({ onPage, showPage });
  latestPage.current = { onPage, showPage };
  useEffect(
    () =>
      onOpenPlay(() => {
        if (latestPage.current.onPage && gameCatalog() !== null) {
          latestPage.current.showPage("play");
        }
      }),
    [],
  );

  // The list of «Messages» asked for from elsewhere is its tab's (TASK-367):
  // only while a page is on screen, never over a run.
  useInboxTab(() => {
    if (latestPage.current.onPage) {
      latestPage.current.showPage("messages");
    }
  });
  // «Nutrition» asked for by the push «Your food list is ready.» (TASK-489
  // part M3c): the «Food» tab where the bar has it (the training mode),
  // else the page in its window over the app, as the sport tile and the
  // profile open it. Only with an account and while a page is on screen:
  // until then the request waits in its door, never over a run. The window
  // is the request itself: closed, it is no longer wanted.
  const nutritionAsked =
    useAskedNutrition() !== null && signedIn && onPage && !ROUTES_ONLY;
  const foodTab = pages.includes("trainingFood");
  const nutritionWindow = nutritionAsked && !foodTab;
  useEffect(() => {
    if (nutritionAsked && foodTab) {
      latestPage.current.showPage("trainingFood");
      nutritionShown();
    }
  }, [nutritionAsked, foodTab]);
  const messages = useMessagesDoor();
  const messagesWaiting =
    messages.unread === null ? 0 : messages.unread.unread + messages.unread.requests;
  // A mode coming on opens «Today»; going off, its own pages («Days»,
  // «Resorts», «Workouts») go to «Draw» (TASK-429, TASK-490). Only on a
  // page of the bar being left: never over a run. The bar of the new mode
  // has no page of the old one, so it cannot say (TASK-490).
  const wasMode = useRef(mode);
  useEffect(() => {
    const was = wasMode.current;
    const next = pageAfterModeChange(screenNow, was, mode);
    wasMode.current = mode;
    const onPageLeft = (pagesOfMode(was) as readonly string[]).includes(screenNow);
    if (next !== null && onPageLeft) {
      latestPage.current.showPage(next);
    }
    // Only when the mode changes: the page then is the one to leave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  // «Messages» of the ski and training modes, over the app: «Back» returns where they
  // were opened from.
  const messagesFrom = useRef<Screen>("choose");
  const profileTab = useProfileTab();

  /** Another page, by its tab. */
  function showPage(next: Screen) {
    // A keyboard left open would follow to the next page.
    Keyboard.dismiss();
    // Another page: the start of a group outing waits no more (TASK-700).
    startAfterEnd.current = null;
    if (screenNow === "profile" && next !== "profile") {
      // Out of the profile: whatever it was asked for waits no more.
      ownPage.leave();
      setProfileFrom(null);
    }
    setScreen(next);
  }

  /** «←» of the fourth page asked for from the map or the end of a run:
   * back there, nothing kept (TASK-278 part B). */
  function backFromProfile() {
    if (profileFrom === null) {
      return;
    }
    Keyboard.dismiss();
    ownPage.leave();
    setProfileFrom(null);
    setScreen(profileFrom);
  }

  return (
    <View style={styles.screen}>
      {/* The run, recorded outside this root (TASK-504). */}
      <FreeRunDriver active={running} />
      <NavigationDriver
        points={followed?.points ?? null}
        directions={followed?.directions ?? NO_DIRECTIONS}
        active={navigating}
        similarity={followed?.similarity}
        options={navigationOptions}
      />
      <MapTurnDriver
        rotationDeg={mapRotation}
        on={running || navigating}
        navigating={navigating}
      />
      <MapScreen
        active={
          screen === "map" ||
          canvasOn ||
          pickOn ||
          navigating ||
          finishing ||
          running ||
          freeFinishing
        }
        // At the end of an activity the card scrolls: «Save» and «Discard»
        // under a tall end card stay on the screen (TASK-477).
        scrolls={finishing || freeFinishing}
        // Folded, a strip of how far and how long, and «Save» (TASK-478 b).
        endStrip={
          ended === null
            ? undefined
            : (open) => (
                <EndFoldedStrip
                  track={ended.track}
                  activity={ended.activity}
                  onOpen={open}
                  onSave={
                    signedIn
                      ? () => {
                          endSave.current?.();
                          // Not kept: the card says why.
                          open();
                        }
                      : undefined
                  }
                />
              )
        }
        onBack={onBack}
        mapError={mapError}
        banner={
          canvasOn ? (
            <CanvasTop
              place={start?.source === "search" ? start.label : null}
              onBack={() => {
                giveSportBack();
                setScreen("choose");
              }}
            />
          ) : finishing ? (
            <FinishBanner activity={finished?.sport ?? finished?.madeWith} />
          ) : freeFinishing ? (
            <FreeFinishBanner sport={freeFinished.sport ?? freeFinished.madeWith} />
          ) : running ? (
            <LiveFreeRunBanner />
          ) : navigating ? (
            <LiveNavigationBanner />
          ) : undefined
        }
        compass={mapArrow ? <LiveNorthArrow /> : undefined}
        map={
          <LiveRunMap
            running={running}
            navigating={navigating}
            key={mapTries}
            style={styles.map}
            start={
              // While the start is chosen on the map the pin is the
              // page's: a GPS that answers does not move the map (TASK-292).
              pickOn
                ? null
                : running
                  ? freeStart
                  : freeFinishing
                    ? (freeFinished.line[0] ?? null)
                    : theming
                      ? themed.state.status === "done"
                        ? themed.state.result.centre
                        : null
                      : exploring
                        ? explored.route.start
                        : (exploreRun?.points[0] ?? start?.point ?? null)
            }
            stops={theming ? themedStops : null}
            focus={theming ? placeFocus : null}
            route={
              finishing
                ? finished.run.route
                : running || freeFinishing
                  ? null
                  : theming
                    ? themed.state.status === "done"
                      ? themed.state.result.points
                      : null
                    : exploring
                      ? explored.status === "done"
                        ? explored.detail.points
                        : null
                      : canvasOn || pickOn
                        ? null
                        : // A shape left elsewhere stays there while it is drawn.
                          (followed?.points ?? move.left?.points ?? null)
            }
            walks={
              finishing
                ? finished.run.walks
                : running || freeFinishing || theming
                  ? null
                  : exploring
                    ? // A favorite of a word with the pen up (TASK-199).
                      explored.status === "done"
                      ? (explored.result.walks ?? null)
                      : null
                    : canvasOn || pickOn
                      ? null
                      : (followedWalks ?? move.left?.walks ?? null)
            }
            onFoot={
              finishing || running || freeFinishing || theming
                ? null
                : exploring
                  ? // A favorite of a bike route (TASK-206).
                    explored.status === "done"
                    ? (explored.result.on_foot ?? null)
                    : null
                  : canvasOn || pickOn
                    ? null
                    : (followedOnFoot ?? move.left?.onFoot ?? null)
            }
            // The shape asked for, under the route drawn, and over the map
            // while it is drawn (TASK-442).
            ghost={ghost}
            over={waitingFor && <WaitingShape request={waitingFor} />}
            // Only while choosing, a drawn route or an example of "Explore"
            // (TASK-155): running, or on a themed route, one route is the route.
            others={
              screen !== "map" || theming
                ? NO_OTHERS
                : exploring
                  ? explored.status === "done"
                    ? explored.others
                    : NO_OTHERS
                  : others
            }
            track={finishing ? finished.line : freeFinishing ? freeFinished.line : null}
            lifts={freeFinishing ? freeFinished.lifts : null}
            flightAir={freeFinishing ? flightAirOf(freeFinished.run) : null}
            liftLabels={freeFinishing ? freeFinished.liftLabels : undefined}
            // On a drawing a double tap is its super like, not a zoom (TASK-119).
            onDoubleTap={
              reviewing && drawing !== null ? drawingDoubleTapped : undefined
            }
            moving={movingShape || movingExample}
            onMoved={movingExample ? moveExample.onMoved : move.onMoved}
            // The drawing's bearing, with the route in the same draw
            // (TASK-232): the turns after it come from `MapTurnDriver`.
            bearing={bearingOf(mapRotation)}
            // «Draw on the map» (TASK-281): the figure, and the fingers.
            canvas={canvasOn ? mapDraw.canvas : null}
            onCanvas={mapDraw.onCanvas}
            anchored={canvasOn ? mapDraw.anchored : null}
            // «Choose on the map» (TASK-292): the pin in the middle.
            picking={pickOn}
            onCentre={setPickedCentre}
            onError={setMapError}
            // A run of «My activities» takes the map from whatever was on it.
            {...(reviewing ? reviewed : null)}
          />
        }
      >
        {pickOn ? (
          <PickStart centre={pickedCentre} onStart={onPicked} />
        ) : canvasOn ? (
          <DrawOnMap
            mode={mapDraw.mode}
            onMode={mapDraw.setMode}
            placed={mapDraw.placed}
            onPick={mapDraw.pick}
            onSample={mapDraw.pickSample}
            photo={mapDraw.photo}
            onPhoto={mapDraw.choosePhoto}
            onUndo={mapDraw.undo}
            canUndo={mapDraw.canUndo}
            onRedo={mapDraw.redo}
            canRedo={mapDraw.canRedo}
            onClear={mapDraw.clear}
            distanceM={mapDraw.distanceM}
            problem={mapDraw.problem}
            onDraw={mapDraw.request === null ? null : onDrawCanvas}
            onTurn={mapDraw.turnTo}
            pieces={mapDraw.pieces}
            anchoring={mapDraw.anchoring}
            guide={mapDraw.guide}
            history={mapDraw.history}
          />
        ) : reviewing && activity !== null ? (
          <ActivityCard
            // A new card for each run: «Delete» asks again.
            key={activity.id}
            activity={activity}
            onList={onActivityList}
            onDelete={() => {
              removeActivity(activity.id);
              onActivityList();
            }}
          />
        ) : reviewing && drawing !== null ? (
          <DrawingCard
            drawing={drawing}
            onBack={backFromDrawing}
            onStart={onStartDrawing}
            onDrawAgain={drawAgainOf(againOfDrawing(drawing))}
            onEditDrawing={editTrackOf(drawingTrackInPlace, drawing?.activity)}
          />
        ) : (finishing || freeFinishing) && stretchAsked ? (
          // «Stretch» opens the exercises (part B) over «Your run», where
          // they leave the runner; «Skip» goes there at once.
          <StretchReminder
            onSkip={() => setStretchAsked(false)}
            onStretch={() => {
              setStretchAsked(false);
              setStretching(true);
            }}
          />
        ) : freeFinishing ? (
          <FreeFinishCard
            key={`card-${freeFinished.key}`}
            run={freeFinished.run}
            sport={freeFinished.sport ?? freeFinished.madeWith}
            onResume={
              freeFinished.resumable
                ? () => {
                    // However long it was stopped (TASK-700).
                    goOnNextStart(freeFinished.run);
                    startAfterEnd.current = null;
                    setFreeFinished(null);
                    setScreen("run");
                  }
                : undefined
            }
            // With an account the way out is «Save» or «Discard», below.
            onDone={signedIn ? undefined : onFreeDone}
          />
        ) : running ? (
          <LiveFreeRunCard onStop={onStopFreeRun} />
        ) : theming ? (
          <ThemedCard
            state={themed.state}
            exporting={themedExporting}
            onExport={() => {
              if (themedExport !== null) {
                gpx.exportGpx(themedExport.request, themedExport.result);
              }
            }}
            onCancel={() => {
              closeExplore();
              setScreen(routeList);
            }}
            onNearMe={
              farIdea === null
                ? undefined
                : () => themed.ask(nearMeRequest(farIdea.idea, farIdea.from))
            }
            apiUrl={API_URL}
            onPlace={(point) => setPlaceFocus({ point })}
            start={startViewOf(
              startDirections.state,
              themed.state.status === "done" ? themed.state.result.points : null,
            )}
            onStart={() => {
              if (themed.state.status === "done") {
                onStartExplore(themed.state.result);
              }
            }}
            onEditDrawing={editTrackOf(themedTrack)}
          />
        ) : exploring ? (
          <ExploredCard
            explored={explored}
            exporting={exploredExport}
            onExport={() => {
              if (explored.status === "done") {
                gpx.exportGpx(explored.request, explored.result);
              }
            }}
            // The list it came from: "Explore", or the favorites.
            onList={onBack}
            start={startViewOf(
              startDirections.state,
              explored.status === "done" ? explored.result.points : null,
            )}
            onStart={() => {
              if (explored.status === "done") {
                onStartExplore(explored.result, explored.request.activity);
              }
            }}
            move={moveExample}
            onDrawAgain={
              explored.status === "done"
                ? drawAgainOf(againOfRequest(explored.request))
                : undefined
            }
            onEditDrawing={editTrackOf(exploredTrack, exploredActivity)}
          />
        ) : finishing ? (
          <FinishCard
            key={`card-${finished.key}`}
            run={finished.run}
            onDone={signedIn ? undefined : onFinishDone}
            onResume={
              finished.resumable && (exploreRun !== null || view.status === "done")
                ? () => {
                    // However long it was stopped (TASK-700), along its
                    // own route: another one on the map now would start
                    // anew and write over it.
                    goOnNextStart(finished.run);
                    startAfterEnd.current = null;
                    if (
                      followed === null ||
                      !sameLine(finished.run.route, followed.points)
                    ) {
                      setExploreRun(reopenedRoute(finished.run));
                    }
                    setFinished(null);
                    setScreen("navigate");
                  }
                : undefined
            }
            redo={redo ? { saves: signedIn, onPress: () => onRedo(redo) } : undefined}
          />
        ) : navigating ? (
          <LiveNavigationCard onStop={onEndRun} activity={followedActivity} />
        ) : movingShape ? (
          <MoveShape onCancel={move.cancel} />
        ) : (
          <RouteOutcome
            view={shown}
            planDay={planDay}
            onRecordFreely={() => recordNew()}
            onCancel={() => {
              cancel();
              setScreen(fromCanvas ? "canvas" : "choose");
            }}
            exporting={exporting}
            onExport={() => {
              if (view.status === "done" && chosen !== null) {
                gpx.exportGpx(view.request, chosen);
              }
            }}
            onTryDistance={(distance_m) => {
              // The figure on the map grows or shrinks to it (TASK-281).
              if (fromCanvas) {
                const sized = mapDraw.sizeTo(distance_m);
                if (sized) {
                  draw(sized);
                }
                return;
              }
              distance.choose(distance_m);
              if (request) {
                draw({ ...request, distance_m });
              }
            }}
            onPickShape={onPickShape}
            onRetry={retry}
            onLiftPen={() => {
              // A word in one line that did not come out (TASK-311 B): the
              // switch turns on, and the word is drawn with the pen up.
              setPenUp(true);
              if (view.status === "done" || view.status === "failed") {
                draw(withPenUp(view.request));
              }
            }}
            onSwimLaps={(laps) => {
              // «Bigger shape», «Smaller shape» (TASK-323 C2): the same swim
              // in a lap fewer or more. Its request stays the one on screen
              // (sameRequest leaves the laps out, as `near`), and «Draw
              // route» shows it again; another shape, distance or start asks
              // the engine's laps.
              if (view.status === "done") {
                draw({ ...view.request, laps });
              }
            }}
            onStart={() => {
              // An end not saved yet first (TASK-700).
              if (showWaitingEnd()) {
                return;
              }
              const notice =
                view.status === "done" ? noticeOf(view.request.activity) : null;
              if (notice !== null) {
                notice.ask(() => setScreen("navigate"));
              } else {
                setScreen("navigate");
              }
            }}
            onMove={move.available ? move.begin : undefined}
            save={
              fromEdit && fromCanvas && drawnFavorite !== null ? (
                <SaveRouteButton route={drawnFavorite} />
              ) : undefined
            }
            movedElsewhere={move.elsewhere}
            choices={choices}
            chosen={chosenIndex}
            onChoose={(index) => answer && setPicked({ of: answer, index })}
            figures={
              <>
                <FigureTiles
                  chosen={resultTile}
                  onChoose={onChangeFigure}
                  // As in «Draw»: on the water no picture, in a wheelchair
                  // its four shapes and no drawing by hand (TASK-414).
                  pictures={resultFigures.pictures}
                  shapes={resultFigures.shapes}
                  testID="result-figures"
                />
                {resultFigures.editDrawing && (
                  <EditDrawingButton onPress={editTrackOf(resultTrack)} />
                )}
              </>
            }
          />
        )}
        {/* Under the card of a run that ended: «Save» or «Discard», with an
            account (TASK-172). */}
        {(finishing || freeFinishing) && (
          <RunEnd
            key={`form-${endedHere?.key}`}
            onSave={onSaveRun}
            onDiscard={onDiscardRun}
            saveRef={endSave}
            sport={endedHere?.sport ?? endedHere?.madeWith}
            watchRun={endedHere?.sport !== undefined ? endedHere.run : undefined}
          />
        )}
        {/* The stretching, over the whole screen, until done or skipped
            (TASK-285 part B). */}
        {stretching && <StretchScreen onLeave={() => setStretching(false)} />}
      </MapScreen>
      {/* The morning routine, from its notification, over any page (TASK-466
          part D): never over a run. */}
      {ROUTES_ONLY ? (
        // MuW for routes only: no notification of what it offers no more.
        <RoutesOnlyLayer />
      ) : (
        <MorningStretchLayer
          blocked={stretching || screen === "run" || screen === "navigate"}
        />
      )}
      {/* The morning notification of «Ready today?» kept as its setting
          says (TASK-603 part B3); shows nothing. */}
      {!ROUTES_ONLY && <MorningReadyLayer />}
      {/* Over the map, opposite the way back: keep the route shown. */}
      <FavoriteHeart route={onMap} />
      {page !== -1 && (
        <TabShell
          // Built again when a mode comes or goes (TASK-429, TASK-490): other
          // tabs, whose lights start from the page on screen.
          key={mode}
          page={page}
          onPage={(index) =>
            // Nobody signed in has no messages: their tab is the way to sign in.
            showPage(
              pages[index] === "messages" && !signedIn ? "profile" : pages[index],
            )
          }
          // The sport at the right of the header (TASK-205, TASK-367); in the
          // ski and training modes «Messages» beside it, which has no tab
          // there (TASK-429, TASK-490).
          action={
            ownBar ? (
              <View style={styles.headerActions}>
                <MessagesButton
                  waiting={messagesWaiting}
                  onPress={() => {
                    messagesFrom.current = screen;
                    showPage(signedIn ? "messages" : "profile");
                  }}
                />
                <SportButton />
              </View>
            ) : (
              <SportButton />
            )
          }
          pages={shellPagesOf<ShellPage>(
            barSport,
            [
              {
                title: pageTitle("feed"),
                label: pageTitle("feed"),
                icon: "house",
                render: () => (
                  <DrawAgainContext.Provider value={drawAgainDoor}>
                    <EditRunContext.Provider value={editRunDoor}>
                      <FeedScreen
                        active={screen === "feed"}
                        onOpen={(post) => {
                          closeExplore();
                          openExplored(postRoute(post), fetchPostRoute(post));
                          setRouteList("feed");
                          setScreen("map");
                        }}
                        onOpenMuw={(route) => {
                          closeExplore();
                          openExplored(muwCardRoute(route), fetchMuwRoute(route));
                          setRouteList("feed");
                          setScreen("map");
                        }}
                        // «Record now» of the «+» (TASK-481): as «Draw»'s
                        // start without a route, for the chosen sport.
                        onRecord={
                          !mayGoWithoutRoute(sport)
                            ? undefined
                            : () => {
                                if (sport === "gym") startGymWorkout();
                                else if (sport === "stretch") startStretchSession();
                                else if (sport === "snowshoe") recordNew(snowNotice);
                                else recordNew();
                              }
                        }
                        // «Log in» of the empty «All» (TASK-509).
                        onLogIn={() => showPage("profile")}
                      />
                    </EditRunContext.Provider>
                  </DrawAgainContext.Provider>
                ),
              },
              {
                title: pageTitle("draw"),
                label: pageTitle("draw"),
                icon: "pencil",
                render: () => (
                  <ChooseScreen
                    status={startStatus(startMode, position, start)}
                    denied={startMode === "gps" && position.status === "denied"}
                    mode={startMode}
                    onMode={(mode) => {
                      setStartMode(mode);
                      if (mode === "gps") {
                        // Asked again, as the old button did: the permission may be on now.
                        refresh();
                      }
                    }}
                    searching={showsSearch(startMode, position)}
                    onPlace={(chosen) => {
                      setPlace(chosen);
                      // A small lake's shapes fit at less than 2 km (TASK-240).
                      const fits = distanceOnSpot(chosen, distanceM);
                      if (fits !== null) {
                        distance.choose(fits);
                      }
                    }}
                    near={
                      position.status === "ok" ? position.point : (place?.point ?? null)
                    }
                    // On the water the search knows the lakes and the beaches,
                    // for a swim too (TASK-323).
                    suggest={isOnWater(sportActivity) ? spotPlaces : undefined}
                    searchHint={isOnWater(sportActivity) ? SPOT_SEARCH_HINT : undefined}
                    onPickOnMap={onOpenPick}
                    mapError={mapError}
                    onMapRetry={() => {
                      setMapError(null);
                      setMapTries((tries) => tries + 1);
                    }}
                    footer={
                      <>
                        <ZoneNotice bytes={firstMaps} />
                        {/* Why the button is off (TASK-508). */}
                        <DrawHint
                          missing={drawMissing({
                            start: start !== null,
                            shape: drawn !== null || givenToDraw,
                          })}
                        />
                        <DrawButton
                          enabled={request !== null}
                          onDraw={onDraw}
                          // What it draws and how far (TASK-361).
                          label={drawLabel(drawWhat(drawn), distanceM)}
                          testID="draw-route"
                        />
                      </>
                    }
                    onRun={() => {
                      Keyboard.dismiss();
                      // A workout at the gym has its own screen (TASK-385 B).
                      if (sport === "gym") startGymWorkout();
                      // A stretching session, the routine ticked on «Draw»
                      // (TASK-475 part B).
                      else if (sport === "stretch") startStretchSession();
                      // The day on snowshoes, through the avalanche notice
                      // the first time (TASK-413 C).
                      else if (sport === "snowshoe") recordNew(snowNotice);
                      else recordNew();
                    }}
                    runLabel={withoutRouteLabel(sport)}
                    runIcon={withoutRouteIcon(sport)}
                    // What is chosen, drawn, over «1 START» (TASK-523 part D).
                    hero={
                      <DrawHero
                        kind={drawKind}
                        activity={sportActivity}
                        shape={shape}
                        wordText={wordText}
                        image={image.state}
                        distanceM={distanceM}
                      />
                    }
                  >
                    <ImageEditsContext.Provider value={imageEdits}>
                      <RouteChoice
                        kind={drawKind}
                        onKind={setKind}
                        shapeText={shapeText}
                        shape={shape}
                        onShapeText={setShapeText}
                        reading={reading}
                        onShapeDone={() => {
                          if (reading) {
                            shapeReading.read(shapeText);
                          }
                        }}
                        wordText={wordText}
                        onWordText={setWordText}
                        wordCheck={wordCheck}
                        letterStyle={letterStyle}
                        onLetterStyle={setLetterStyle}
                        penUp={penUp}
                        onPenUp={setPenUp}
                        image={image.state}
                        onChooseImage={image.choose}
                        distanceText={distance.text}
                        distanceM={distanceM}
                        onDistanceText={distance.type}
                        activity={sportActivity}
                        onFreehand={onOpenCanvas}
                        pace={pace}
                        start={start?.point ?? null}
                        surprise={surprise}
                      />
                    </ImageEditsContext.Provider>
                    {/* The shape game, right under the distance (the user's
                      choice of 2026-10-29), while the API has it. */}
                    {playOn && <PlayRow onPress={() => showPage("play")} />}
                    {/* Shapes ready to run near the phone, or in other cities
                      (TASK-306): one opens as a route of «Explore», and «←»
                      comes back here. */}
                    {sportActivity === "running" && (
                      <NearYou
                        cards={nearYou}
                        onOpen={(route) => {
                          Keyboard.dismiss();
                          closeExplore();
                          openExplored(route);
                          setRouteList("choose");
                          setScreen("map");
                        }}
                      />
                    )}
                  </ChooseScreen>
                ),
              },
              {
                title: pageTitle("messages"),
                label:
                  messagesWaiting > 0
                    ? t("Messages, {count} waiting", { count: messagesWaiting })
                    : pageTitle("messages"),
                icon: "send",
                count: messagesWaiting,
                // It asks the API for the conversations as it opens.
                lazy: true,
                render: () => <MessagesPage active={screen === "messages"} />,
              },
              {
                title: pageTitle("explore"),
                label: pageTitle("explore"),
                icon: "search",
                // It asks the API for its routes as it opens: not before.
                lazy: true,
                render: () =>
                  // On the water, the lakes and the beaches (TASK-191), a
                  // swim's too (TASK-323 C4).
                  sport === "paddle" || sport === "swim" ? (
                    <PaddleExplore
                      apiUrl={API_URL}
                      near={start?.point ?? null}
                      swim={sport === "swim"}
                      onOpen={(route) => {
                        closeExplore();
                        openExplored(route);
                        setRouteList("explore");
                        setScreen("map");
                      }}
                      onOpenExample={openFoundExample}
                    />
                  ) : (
                    <ExploreScreen
                      apiUrl={API_URL}
                      near={start?.point ?? null}
                      activity={sportActivity}
                      drawAgainDoor={drawAgainDoor}
                      onOpen={(route) => {
                        closeExplore();
                        openExplored(route);
                        setRouteList("explore");
                        setScreen("map");
                      }}
                      onOpenExample={openFoundExample}
                      city={exploreCity}
                      onCity={(city) => {
                        setExploreCity(city);
                        if (city !== null) {
                          const recent = remember(recentCities, city);
                          setRecentCities(recent);
                          saveRecentCities(recent);
                        }
                      }}
                      recent={recentCities}
                      onAsk={(request) => {
                        Keyboard.dismiss();
                        closeExplore();
                        themed.ask(request);
                        setRouteList("explore");
                        setScreen("map");
                      }}
                      onIdea={(idea) => {
                        Keyboard.dismiss();
                        closeExplore();
                        // Planned already: it opens at once, nothing asked.
                        themed.show(idea);
                        setRouteList("explore");
                        setScreen("map");
                      }}
                      // «My position» of the page with no start (TASK-509):
                      // asked as «Draw»'s own does.
                      onMyPosition={() => {
                        setStartMode("gps");
                        refresh();
                      }}
                    />
                  ),
              },
              {
                // The account's own profile (TASK-278): its picture is its tab.
                title: pageTitle("profile"),
                label: profileTab.label,
                face: (selected) => <ProfileFace selected={selected} />,
                count: profileTab.requests,
                lazy: true,
                render: () => (
                  <OwnProfile
                    active={screen === "profile"}
                    onBack={profileFrom !== null ? backFromProfile : undefined}
                    // The first step of a new profile (TASK-457); the ski
                    // mode's bar has no «Explore».
                    onExplore={ownBar ? undefined : () => showPage("explore")}
                  />
                ),
              },
            ],
            {
              // The ski mode's own pages (TASK-429 part A, ADR-0357).
              ski: {
                choose: {
                  title: t("Today"),
                  label: t("Today"),
                  face: (selected) => <SkiTabIcon name="today" selected={selected} />,
                  render: () => (
                    <SkiTodayPage
                      onRecord={() => {
                        Keyboard.dismiss();
                        recordNew();
                      }}
                    />
                  ),
                },
                skiDays: {
                  title: t("Days@@ski"),
                  label: t("Days@@ski"),
                  face: (selected) => <SkiTabIcon name="days" selected={selected} />,
                  lazy: true,
                  render: () => <SkiDaysPage onLogIn={() => showPage("profile")} />,
                },
                skiResorts: {
                  title: t("Resorts"),
                  label: t("Resorts"),
                  face: (selected) => <SkiTabIcon name="resorts" selected={selected} />,
                  lazy: true,
                  render: () => <SkiResortsPage apiUrl={API_URL} />,
                },
              },
              // The training mode's own pages (TASK-490 part A, ADR-0398).
              training: {
                choose: {
                  title: t("Today"),
                  label: t("Today"),
                  face: (selected) => (
                    <TrainingTabIcon name="today" selected={selected} />
                  ),
                  render: () => (
                    <TrainingTodayPage
                      onStart={() => {
                        Keyboard.dismiss();
                        startGymWorkout();
                      }}
                    />
                  ),
                },
                trainingWorkouts: {
                  title: t("Workouts"),
                  label: t("Workouts"),
                  face: (selected) => (
                    <TrainingTabIcon name="workouts" selected={selected} />
                  ),
                  lazy: true,
                  render: () => (
                    <TrainingWorkoutsPage onLogIn={() => showPage("profile")} />
                  ),
                },
                // «Food» (part D): the «Nutrition» page of TASK-489 as it
                // is, only while NUTRITION_ON puts it in the bar.
                trainingFood: {
                  title: t("Food"),
                  label: t("Food"),
                  face: (selected) => (
                    <TrainingTabIcon name="food" selected={selected} />
                  ),
                  lazy: true,
                  render: () => <NutritionPage onLogIn={() => showPage("profile")} />,
                },
              },
              // The «Outings» mode's own pages (TASK-526 part A, ADR-0421):
              // only while OUTINGS_ON puts a sport in it.
              outings:
                outingsActivity === null
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <SportTabIcon
                            activity={outingsActivity}
                            name="today"
                            selected={selected}
                          />
                        ),
                        render: () => (
                          <OutingsToday
                            activity={outingsActivity}
                            onRecord={() => {
                              Keyboard.dismiss();
                              recordNew();
                            }}
                          />
                        ),
                      },
                      outings: {
                        title: t("Outings"),
                        label: t("Outings"),
                        face: (selected) => (
                          <SportTabIcon
                            activity={outingsActivity}
                            name="outings"
                            selected={selected}
                          />
                        ),
                        lazy: true,
                        render: () => <OutingsPage activity={outingsActivity} />,
                      },
                      // On the water, «Spots» (TASK-533 part E): in the bar
                      // only while SPOTS_ON.
                      waterSpots: isWaterSport(outingsActivity)
                        ? {
                            title: t(SPOTS_TAB_TITLE),
                            label: t(SPOTS_TAB_TITLE),
                            face: (selected) => <SpotsTabIcon selected={selected} />,
                            lazy: true,
                            render: () => <SpotsTabPage sport={outingsActivity} />,
                          }
                        : undefined,
                    },
              // The paragliding mode's own pages (TASK-526 part C, ADR-0421):
              // only while FLIGHT_MODE_ON puts the sport in it.
              flight:
                mode !== "flight"
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <FlightTabIcon name="today" selected={selected} />
                        ),
                        render: () => (
                          <FlightToday
                            onRecord={() => {
                              Keyboard.dismiss();
                              recordNew();
                            }}
                          />
                        ),
                      },
                      takeoffs: {
                        title: t("Takeoffs"),
                        label: t("Takeoffs"),
                        face: (selected) => (
                          <FlightTabIcon name="takeoffs" selected={selected} />
                        ),
                        lazy: true,
                        render: () => <TakeoffsTabPage />,
                      },
                    },
              // The Yoga mode's own pages (TASK-531 part B3, ADR-0426): only
              // while YOGA_ON puts the sport in it.
              yoga:
                mode !== "yoga"
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <YogaTabIcon name="today" selected={selected} />
                        ),
                        render: () => <YogaToday />,
                      },
                      yogaPractice: {
                        title: t("Practice"),
                        label: t("Practice"),
                        face: (selected) => (
                          <YogaTabIcon name="practice" selected={selected} />
                        ),
                        lazy: true,
                        render: () => <YogaPractice />,
                      },
                    },
              // The Pilates mode's own pages (TASK-676 part D2, ADR-0492): only
              // while PILATES_ON puts the sport in it.
              pilates:
                mode !== "pilates"
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <PilatesTabIcon name="today" selected={selected} />
                        ),
                        render: () => <PilatesToday />,
                      },
                      pilatesSessions: {
                        title: t("Sessions"),
                        label: t("Sessions"),
                        face: (selected) => (
                          <PilatesTabIcon name="sessions" selected={selected} />
                        ),
                        lazy: true,
                        render: () => <PilatesSessions />,
                      },
                    },
              // The football and five-a-side mode's own pages (TASK-552 part
              // B4b, ADR-0436): only while MATCHES_ON puts the sport in it.
              matches: golfMode
                ? {
                    choose: {
                      title: t("Today"),
                      label: t("Today"),
                      face: (selected) => (
                        <GolfTabIcon name="today" selected={selected} />
                      ),
                      render: () => (
                        <GolfToday
                          onRecord={() => {
                            Keyboard.dismiss();
                            recordNew();
                          }}
                        />
                      ),
                    },
                    matches: {
                      title: t("Rounds"),
                      label: t("Rounds"),
                      face: (selected) => (
                        <GolfTabIcon name="rounds" selected={selected} />
                      ),
                      lazy: true,
                      render: () => <GolfPage />,
                    },
                  }
                : matchesSport === null
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <MatchesTabIcon
                            sport={matchesSport}
                            name="today"
                            selected={selected}
                          />
                        ),
                        render: () => {
                          const onRecord = () => {
                            Keyboard.dismiss();
                            recordNew();
                          };
                          return matchesSport === "basketball" ? (
                            <BasketToday onRecord={onRecord} />
                          ) : matchesSport === "tennis" || matchesSport === "padel" ? (
                            <TennisToday sport={matchesSport} onRecord={onRecord} />
                          ) : (
                            <MatchesToday sport={matchesSport} onRecord={onRecord} />
                          );
                        },
                      },
                      matches: {
                        title: t("Matches"),
                        label: t("Matches"),
                        face: (selected) => (
                          <MatchesTabIcon
                            sport={matchesSport}
                            name="matches"
                            selected={selected}
                          />
                        ),
                        lazy: true,
                        render: () =>
                          matchesSport === "basketball" ? (
                            <BasketPage />
                          ) : matchesSport === "tennis" || matchesSport === "padel" ? (
                            <TennisPage sport={matchesSport} />
                          ) : (
                            <MatchesPage sport={matchesSport} />
                          ),
                      },
                    },
              // The Stretching mode's own pages (TASK-526 part B, ADR-0421):
              // only while STRETCH_MODE_ON puts the sport in it.
              stretch:
                mode !== "stretch"
                  ? undefined
                  : {
                      choose: {
                        title: t("Today"),
                        label: t("Today"),
                        face: (selected) => (
                          <StretchTabIcon name="today" selected={selected} />
                        ),
                        render: () => <StretchToday />,
                      },
                      stretchRoutines: {
                        title: t("Routines"),
                        label: t("Routines"),
                        face: (selected) => (
                          <StretchTabIcon name="routines" selected={selected} />
                        ),
                        lazy: true,
                        render: () => <StretchRoutinesPage />,
                      },
                    },
            },
          )}
        />
      )}
      {/* «Messages» of the ski and training modes over the app (TASK-429 part A, TASK-490). */}
      {ownBar && screen === "messages" && (
        <SkiMessages onBack={() => showPage(messagesFrom.current)} />
      )}
      {/* The shape game (TASK-296, ADR-0255) over the app, opened from its
          row in «Draw»: «←» goes back there. */}
      {screen === "play" && (
        <PlayOverlay
          onBack={() => setScreen("choose")}
          onSignIn={() => showPage("profile")}
        />
      )}
      {/* Before the first «Start» on the water (TASK-191). */}
      <PaddleNotice
        visible={paddleNotice.asking}
        onAccept={paddleNotice.accept}
        onDismiss={paddleNotice.dismiss}
      />
      {/* Before the first «Start» of a swim (TASK-323 C). */}
      <SwimNotice
        visible={swimNotice.asking}
        onAccept={swimNotice.accept}
        onDismiss={swimNotice.dismiss}
      />
      {/* Before the first «Start» on snowshoes (TASK-413 B). */}
      <SnowNotice
        visible={snowNotice.asking}
        onAccept={snowNotice.accept}
        onDismiss={snowNotice.dismiss}
      />
      {/* A workout at the gym (TASK-385 B) and a swim in a pool (TASK-400
          B), over everything until saved. Out of the map's card, which has
          nothing while «Draw» shows: «Start workout» there opened nothing. */}
      <GymWorkoutHost />
      {/* That workout made small, a bar over the app (TASK-633). */}
      <WorkoutBar />
      {/* A stretching session of the sport «Stretching» (TASK-475 part B). */}
      <StretchSessionHost />
      {/* A pilates session (TASK-676 part D2). */}
      <PilatesSessionHost />
      <PoolSwimHost />
      {/* A match indoors, without the GPS (TASK-552 part B6b). */}
      <IndoorMatchHost />
      {/* «Nutrition» opened by its push where the bar has no «Food» tab
          (TASK-489 part M3c). */}
      <NutritionWindow open={nutritionWindow} onClose={nutritionShown} />
      {/* A question with more choices than Android's alert shows (TASK-720). */}
      <ChoicesHost />
    </View>
  );
}

const styles = StyleSheet.create({
  // The ski mode's «Messages» and sport, side by side (TASK-429).
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  screen: {
    flex: 1,
    backgroundColor: color.background,
  },
  map: {
    flex: 1,
    // Under the page while the WebView starts, so it never flashes white.
    backgroundColor: color.map.background,
  },
});
