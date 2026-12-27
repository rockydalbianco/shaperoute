import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { type ReactNode, useMemo, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  type GymExercises,
  PLAN_SOURCE,
  ROUTINE_SOURCE,
} from "@shaperoute/shared-types";

import { sportPaceLabel } from "../activities/activityText";
import { isOnSnow, isTrackless } from "../activities/snow";
import { authHeaders } from "../api/accounts";
import { keyHeaders } from "../api/apiUrl";
import { drawingPhotoSource } from "../api/drawings";
import { GALLERY_ON } from "../api/gallery";
import { isGymPlanPosted } from "../api/planPosts";
import { isStretchRoutinePosted } from "../api/stretchRoutines";
import { cityName } from "../explore/recommendedRoutes";
import { RouteThumb } from "../explore/RouteThumb";
import { rowsOf } from "../gym/ExerciseList";
import {
  GymFeedSummary,
  gymPageHeight,
  gymPhotoHeight,
  moreLabel,
  SUMMARY_EXERCISES,
} from "../gym/GymFeedSummary";
import { useOpenExercises } from "../gym/openExercises";
import { useGymExercises } from "../gym/useGymExercises";
import { isPoolLine, PoolTile } from "../pool/PoolTile";
import { usePoolFigures } from "../pool/usePoolFigures";
import { SleepLine } from "../health/SleepLine";
import { CourtMatchPostTile } from "../match/CourtMatchPostTile";
import { IndoorTile } from "../match/IndoorTile";
import { MatchPostTile } from "../match/MatchPostTile";
import { isMatchSport } from "../match/matchSport";
import { isCourtMatchSport } from "../match/useActivityCourtMatch";
import { useCourtMatchPost } from "../match/useCourtMatchPost";
import { useMatchPost } from "../match/useMatchPost";
import { t } from "../i18n";
import { shapeName } from "../i18n/shapeNames";
import { useLanguage } from "../i18n/useLanguage";
import { bearingOf } from "../map/turnedMap";
import { segmentTrackFace } from "../screens/Segmented";
import { useBlockedNow } from "../social/blockedNow";
import { itemsOf } from "../social/composer/postOrder";
import { useFollowsDoor } from "../social/followsDoor";
import { agoLabel } from "../social/commentText";
import { OutfitTagLayer, OutfitTotals } from "../social/outfit/OutfitTagLayer";
import { ReportMenu, taggedIn } from "../social/ReportMenu";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { DEFAULT_ACTIVITY, findProfile } from "../sports";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";
import { minutesText } from "../units/duration";
import { distanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { useEditRunDoor } from "./editRunDoor";
import { postSplit, postSplitLine } from "../air/flightSplit";
import { defaultFlightUnits } from "../air/flightUnits";
import { feedFlightNumbers, flightRows, xcNote } from "../air/postFlightNumbers";
import { isImportedPost, isShown } from "./feedPosts";
import { OwnPostMenu } from "./OwnPostMenu";
import { PhotoViewer } from "./PhotoViewer";
import { PostViewer, type PostViewerPage } from "./PostViewer";
import { postViewerOn } from "./postViewerOn";
import { PlanPost } from "./PlanPostTile";
import { PostActions } from "./PostActions";
import { PreventionPost, preventionOfPost } from "./PreventionPost";
import { RecipePost, recipeOfPost } from "./RecipePost";
import { RoutinePost } from "./RoutinePostDetail";
import type { PostReactionsHandle } from "./PostReactions";
import { gymPostEnergy, postEnergy } from "./postEnergy";
import { FactsText, factsEnergy } from "./FactsText";
import { summaryRows } from "./postSections";
import { drawingHeight, RouteMap } from "./RouteMap";
import { SummaryBoxes } from "./SummaryBoxes";
import type { SamplePost } from "./sampleFeed";
import { turnedLine } from "./turnedLine";
import { useDoubleTap } from "./useDoubleTap";

export { drawingHeight, MAP_CREDIT } from "./RouteMap";

/** How far a finger may move, in points, and still have tapped. */
const TAP_SLOP = 12;
/** The side of a dot under the photos. */
const DOT = 6;
/** The side of the figure in the corner of a photo (TASK-355). */
const THUMB = 56;

/** The key of the card's action for a screen reader, never shown. */
const EXERCISES_ACTION = "exercises";
/** A screen reader's own two taps on what it has found. */
const ACTIVATE_ACTION = "activate";

type Props = {
  post: SamplePost;
  /** How wide the card is: the drawing fills it. */
  width: number;
  /** Opens its route on the map; without it the card is not a button. */
  onOpen?: () => void;
};

/** "dog_head" → "Dog head", in the app's language. */
export function shapeLabel(shape: string): string {
  return shapeName(shape);
}

function sameWords(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * "Moon · 4.9 km · 27 min · 5:32 /km": what was drawn, how far, how long,
 * the average pace (TASK-326). A drawing on the water says so first, and
 * its pace is a paddler's, "Paddle · Moon · 2.0 km · 24 min · 6:00 /500 m"
 * (TASK-228); one on a bike "Bike · …" (TASK-118), its pace a kilometre's
 * as in «My activities». In the app's units (TASK-182): "Moon · 3.0 mi ·
 * 27 min · 8:54 /mi". A member's drawing says what it draws in its own
 * words, a word or a route's title, and a run without a route says only
 * how far, how long and how fast. A run too short has no pace. An activity
 * added from a file of another app says so before all, "Imported · 4.9 km ·
 * 27 min" (TASK-312). A run ends with its energy, "· 355 kcal" (TASK-345).
 * What the title of the card already says is not said twice (TASK-355).
 * A workout at the gym counts its energy from its `exercises`: its sets
 * (TASK-385 C) and its heart rate (part G).
 */
export function postFacts(post: SamplePost, exercises?: GymExercises | null): string {
  const named = post.what === undefined ? shapeLabel(post.shape) : post.what;
  const what = named !== null && sameWords(named, post.title) ? null : named;
  // A member's drawing has the seconds; an example only its minutes.
  const ms = isShown(post) ? post.drawing.duration_s * 1000 : post.minutes * 60_000;
  // A workout at the gym has no distance nor pace: its time (TASK-385 B0).
  const gym = isTrackless(post.activity);
  const facts = [
    what,
    gym ? null : distanceLabel(post.route_m),
    minutesText(post.minutes * 60),
    gym ? null : sportPaceLabel(post.activity, post.route_m, ms),
    gym ? gymPostEnergy(post, exercises) : postEnergy(post),
  ]
    .filter((fact): fact is string => fact !== null)
    .join(" · ");
  // The sport's name, as its button says it (src/sports), shown with
  // `t(name)` in the app's language («Pagaia», «Bici»; TASK-210, part H);
  // a run says none.
  const profile = findProfile(post.activity);
  const sport =
    profile === undefined || profile.activity === DEFAULT_ACTIVITY
      ? null
      : profile.name;
  const withSport = sport === null ? facts : `${t(sport)} · ${facts}`;
  return isImportedPost(post) ? `${t("Imported")} · ${withSport}` : withSport;
}

/**
 * The sport of a post, for its emoji beside the author's name (TASK-550):
 * what was done is seen at a glance, a run too, which the facts do not
 * name. The emoji is the sport's own (src/sports), its name what a screen
 * reader says. Null for a sport newer than the app.
 */
export function postSport(post: SamplePost): { emoji: string; name: string } | null {
  const profile = findProfile(post.activity ?? DEFAULT_ACTIVITY);
  return profile === undefined ? null : { emoji: profile.emoji, name: profile.name };
}

/**
 * A drawing in «Feed» (TASK-156): who ran it and where, the line, its
 * title. The line is yellow, the route's colour. Nothing is written over the
 * drawing but the map's credit: its score is neither shown nor read out
 * (TASK-241). Under
 * the line, once its picture is taken, the map of where it was run
 * (TASK-162). With `onOpen` a tap opens its route on the map, to keep among
 * the favorites or to run (TASK-188). A drawing on the water is drawn the
 * same, in pieces when its shape is (TASK-228). A figure the engine turned
 * is drawn turned back, line and map, so it reads upright (TASK-232). A
 * drawing a member published is shown the same (TASK-118): its tap opens
 * it whole, with its reactions and comments, as from a profile. On a
 * member's drawing, but not on one's own, a «…» reports the drawing or
 * blocks its author (TASK-121): once blocked, the card goes away at once.
 * A drawing with photos shows them in the card, one whole width each, to
 * swipe sideways, in the post's order with the drawing among them (TASK-348;
 * the drawing first when never ordered), a dot for each under them with
 * the one shown lit (TASK-315), and over them which of how many it is. The card has the large radius and no
 * border, and answers the finger through `Tap` (TASK-339, ADR-0293): under
 * the drawing its words stay below it, so as not to cover the figure; on a
 * photo they lie over it, light on the dark that rises from its foot, with
 * the figure small in a corner. A member's drawing says when it was run, as
 * a comment says when it was written, and has its actions under the card
 * (`PostActions`, TASK-410 F); the «…» and the actions stay outside the card's
 * button, where a screen reader reaches them. So does its author's name with
 * the initial: a tap on them opens the author's profile, as a tagged name
 * does (TASK-399). A tap on a photo opens it on the whole screen, where
 * «Save» keeps it on the phone; a tap on the drawing opens its route.
 */
export function FeedPost({ post, width, onOpen }: Props) {
  const mode = useGlassMode();
  // The line of facts is written again when «Settings» changes the units
  // (TASK-182).
  const units = useUnits();
  const { apiUrl, account, openProfile } = useFollowsDoor();
  const editRun = useEditRunDoor();
  // Which of the drawing (0) and its photos is shown, and the furthest
  // reached: the photos up to the one after it are loaded, and stay.
  const [page, setPage] = useState(0);
  const [reached, setReached] = useState(0);
  // The photo shown on the whole screen, by its place; null when none.
  const [viewing, setViewing] = useState<number | null>(null);
  // The post on the whole screen, opened on its activity (TASK-671).
  const [viewingActivity, setViewingActivity] = useState(false);
  const author = isShown(post) ? post.drawing.author : null;
  const blocked = useBlockedNow(author === null ? null : author.public_id);
  const bearing = bearingOf(post.rotation_deg);
  const upright = useMemo(() => turnedLine(post.line, bearing), [post.line, bearing]);
  const city = cityName(post.city);
  const ago = isShown(post) ? agoLabel(post.drawing.started_at) : "";
  // A member's workout at the gym names its main exercises on its tile,
  // unless its owner hides them (TASK-385 part D).
  const language = useLanguage();
  const exercises = useGymExercises(isShown(post) ? post.drawing.id : post.id, {
    on: isShown(post) && isTrackless(post.activity),
  });
  // Its exercises after the fifth, opened in the card (TASK-620 part D).
  const [allExercises, toggleExercises] = useOpenExercises(post.id);
  // A swim in a pool: its lengths and pool on its tile (TASK-400 part C).
  const pool = isPoolLine(post.activity, post.line);
  const figures = usePoolFigures(isShown(post) ? post.drawing.id : post.id, {
    on: isShown(post) && pool,
  });
  // A match of football or five-a-side: its score, teams and goals on its
  // tile, in place of the line (TASK-552 part G1); one indoors has no line.
  const matchSport = isMatchSport(post.activity ?? "");
  // Of basketball, tennis or padel, its own (TASK-552 part L).
  const courtSport = isCourtMatchSport(post.activity);
  const indoorMatch = (matchSport || courtSport) && post.line.length < 2;
  const match = useMatchPost(isShown(post) ? post.drawing.id : post.id, {
    on: isShown(post) && matchSport,
  });
  const courtMatch = useCourtMatchPost(isShown(post) ? post.drawing.id : post.id, {
    on: isShown(post) && courtSport,
  });
  // Where the finger came down. «Feed» is the first page: a swipe towards
  // it moves nothing, so nothing takes the touch away, and it would end as
  // a tap on the card it crossed.
  const down = useRef<{ x: number; y: number } | null>(null);
  function onPressIn({ nativeEvent }: GestureResponderEvent) {
    down.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
  }
  // A tap, not the end of a swipe, does what it is for.
  function tapped(action: () => void) {
    return ({ nativeEvent }: GestureResponderEvent) => {
      const from = down.current;
      down.current = null;
      const moved =
        from === null
          ? 0
          : Math.hypot(nativeEvent.pageX - from.x, nativeEvent.pageY - from.y);
      if (moved <= TAP_SLOP) {
        action();
      }
    };
  }
  // Two taps on the picture are the post's super like (TASK-454 part B):
  // asked of the reactions its row of actions reads. One tap waits to know
  // it is alone, only where the row is: an example opens at once.
  const reactions = useRef<PostReactionsHandle>(null);
  const tap = useDoubleTap(
    onOpen !== undefined && isShown(post)
      ? () => reactions.current?.superLike()
      : undefined,
  );
  const onPress = tapped(() => tap(() => onOpen?.()));
  // Among the photos the activity opens the post on the whole screen, on
  // its own page (TASK-671): only a post with photos has pages.
  const viewerOn = postViewerOn();
  const onActivityPress = viewerOn
    ? tapped(() => tap(() => setViewingActivity(true)))
    : onPress;
  if (blocked) {
    return null;
  }
  const { state } = account;
  const signedIn =
    isShown(post) && author !== null && apiUrl !== null && state.status === "signedIn";
  const menu = !signedIn ? null : state.session.user.public_id !== author.public_id ? (
    <ReportMenu
      apiUrl={apiUrl}
      token={state.session.token}
      target={{ kind: "drawing", id: post.drawing.id }}
      person={author}
      myTagIn={taggedIn(post.drawing, state.session.user.public_id)}
      onSessionEnded={account.sessionEnded}
    />
  ) : GALLERY_ON ? (
    // One's own post: the gallery's «…» (TASK-596 part C), only while
    // «Public gallery» is on.
    <OwnPostMenu
      apiUrl={apiUrl}
      token={state.session.token}
      drawingId={post.drawing.id}
      onSessionEnded={account.sessionEnded}
    />
  ) : null;
  // A member's photos, read with the token; an example has none.
  const photos =
    isShown(post) && apiUrl !== null && state.status === "signedIn"
      ? (post.drawing.photos ?? []).map((photo) => ({
          n: photo.n,
          source: drawingPhotoSource(apiUrl, state.session.token, photo),
          drawn: photo,
        }))
      : [];
  // A workout at the gym has no line: its tile in place of the map, and
  // never ordered, its first photo first (the user's choice, TASK-385).
  const gym = isTrackless(post.activity);
  // The pages in the post's order, the map among the photos (TASK-348,
  // ADR-0301); never ordered, the map first.
  const order = isShown(post) ? post.drawing.order : null;
  const ordered = itemsOf(
    order,
    photos.map((photo) => photo.n),
  );
  const pages =
    photos.length === 0
      ? []
      : (gym || pool || indoorMatch) && (order === null || order === undefined)
        ? [
            ...ordered.filter((item) => item.kind !== "drawing"),
            { kind: "drawing" as const },
          ]
        : ordered;
  // A photo's page is the one shown, a whole width each: the tap opens it.
  const onPhotoPress = tapped(() => {
    // The photo that was tapped, whatever is shown once the wait is over.
    const item = pages[page];
    tap(() => {
      if (item !== undefined && item.kind === "photo") {
        setViewing(item.n);
      }
    });
  });
  // Each page of the photos takes a tap itself (TASK-330): were the card
  // the one touched, iOS would not let the photos scroll inside it, and the
  // swipe would turn the app's page to «Draw» instead. A page is as wide as
  // the card and as tall as the tallest, the drawing with its words.
  // A photo's page opens the photo on the whole screen, to look at and to
  // save; the drawing's opens its route, as the card does.
  function tappable(key: string | number, shown: ReactNode, isPhoto = false) {
    if (onOpen === undefined) {
      return (
        <View key={key} style={{ width }}>
          {shown}
        </View>
      );
    }
    return (
      <Tap
        key={key}
        style={{ width }}
        onPressIn={onPressIn}
        onPress={isPhoto ? onPhotoPress : onActivityPress}
        accessible={false}
        testID="feed-page-tap"
      >
        {shown}
      </Tap>
    );
  }
  // At the gym the pages are as tall as the one shown (TASK-620 part C, the
  // user's «la foto è troppo grande», 2026-12-22): a photo's page as tall
  // as its photo, at most 4:5, never as tall as the list of exercises.
  const shownPage = pages[page];
  const shownPhoto =
    gym && shownPage !== undefined && shownPage.kind !== "drawing"
      ? photos.find((one) => one.n === shownPage.n)
      : undefined;
  const pagesHeight =
    shownPhoto === undefined
      ? undefined
      : gymPhotoHeight(width, shownPhoto.drawn.width, shownPhoto.drawn.height);
  function onPaged({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const shown = Math.round(nativeEvent.contentOffset.x / width);
    setPage(shown);
    setReached((was) => Math.max(was, shown));
  }
  // A race on foot and in the air (TASK-305 part R6b): its two times.
  const split = postSplit(post);
  const splitText = split === null ? null : postSplitLine(split);
  const facts = postFacts(post, exercises);
  // A flight's numbers in its post (TASK-479 part F4b): boxes under the card
  // as its distance and time, in the viewer's units, the XC score always
  // with the line that says whose it is; the line takes the vario's colours
  // and a dot for each thermal.
  const flight = isShown(post) ? feedFlightNumbers(post.drawing) : null;
  const flightBoxes =
    flight === null ? [] : flightRows(flight, defaultFlightUnits(units));
  const flightNote = flight?.xc ? xcNote(flight.xc) : null;
  const flightTexts = [
    ...flightBoxes.map((row) => `${row.label} ${row.value}`),
    ...(flightNote === null ? [] : [flightNote]),
  ];
  const withSplit = [facts, splitText, ...flightTexts]
    .filter((text): text is string => text !== null)
    .join(" · ");
  const heard = ago === "" ? withSplit : `${ago} · ${withSplit}`;
  // A member's run may have no place found (TASK-118): then none is read.
  const label =
    city === ""
      ? t("{user}: {title}. {facts}.", {
          user: post.user,
          title: post.title,
          facts: heard,
        })
      : t("{user} in {city}: {title}. {facts}.", {
          user: post.user,
          city,
          title: post.title,
          facts: heard,
        });
  const drawing = pool ? (
    <PoolTile
      width={width}
      height={drawingHeight(width)}
      durationS={isShown(post) ? post.drawing.duration_s : post.minutes * 60}
      metres={post.route_m}
      figures={figures}
    />
  ) : matchSport && match !== null ? (
    <MatchPostTile
      width={width}
      height={drawingHeight(width)}
      match={match}
      durationS={isShown(post) ? post.drawing.duration_s : post.minutes * 60}
      metres={post.route_m}
      units={units}
    />
  ) : courtSport && courtMatch !== null ? (
    <CourtMatchPostTile
      width={width}
      height={drawingHeight(width)}
      match={courtMatch}
      durationS={isShown(post) ? post.drawing.duration_s : post.minutes * 60}
      metres={post.route_m}
      units={units}
    />
  ) : indoorMatch ? (
    <IndoorTile activity={post.activity} width={width} height={drawingHeight(width)} />
  ) : gym ? (
    <GymFeedSummary
      width={width}
      minHeight={photos.length === 0 ? drawingHeight(width) : gymPageHeight(width)}
      paged={photos.length > 0}
      durationS={isShown(post) ? post.drawing.duration_s : post.minutes * 60}
      exercises={exercises}
      kcal={gymPostEnergy(post, exercises)}
      heartBpm={exercises?.heart_avg_bpm ?? null}
      language={language}
      open={allExercises}
      onToggle={onOpen === undefined ? undefined : toggleExercises}
    />
  ) : (
    <RouteMap
      id={post.id}
      line={post.line}
      gaps={post.gaps}
      rotationDeg={post.rotation_deg}
      width={width}
      marks={isShown(post)}
      vario={flight?.vario ?? null}
    />
  );
  // Under the drawing, so as not to cover the figure.
  // A member's post has its numbers in boxes under the card, as its page
  // (TASK-410 part F); an example its line of facts.
  const shown = isShown(post);
  const words = (
    <View style={styles.words}>
      <Text style={styles.title}>{post.title}</Text>
      {splitText !== null && (
        <Text style={styles.facts} testID="feed-flight-split">
          {splitText}
        </Text>
      )}
      {!shown && (
        <FactsText
          style={styles.facts}
          facts={postFacts(post, exercises)}
          kcal={factsEnergy(post, exercises)}
        />
      )}
    </View>
  );
  // Over a photo, on a capsule of glass laid inside it, 8 pt from its edges
  // (TASK-469 A4c, ADR-0383, «Capsula»; before, light words on `Scrim`).
  // The same words as under the drawing: a screen reader hears the card as
  // one thing, so these are hidden from it.
  const wordsOnPhoto = (
    <>
      {/* No figure in the corner of a workout at the gym: it has none. */}
      {!gym && !pool && !indoorMatch && (
        <View
          style={styles.thumb}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="feed-photo-thumb"
        >
          <RouteThumb line={upright} width={THUMB} height={THUMB} />
        </View>
      )}
      <View
        style={[styles.wordsOnPhoto, segmentTrackFace(mode)]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="feed-photo-words"
      >
        <Text style={styles.titleOnPhoto}>{post.title}</Text>
        {splitText !== null && <Text style={styles.factsOnPhoto}>{splitText}</Text>}
        {!shown && (
          <FactsText
            style={styles.factsOnPhoto}
            facts={postFacts(post, exercises)}
            kcal={factsEnergy(post, exercises)}
          />
        )}
      </View>
    </>
  );
  // The author's picture at its own address on the API (TASK-355 part B),
  // read with the token and the key as the photos are; the initial without.
  const face =
    author?.photo != null && apiUrl !== null && state.status === "signedIn"
      ? {
          uri: `${apiUrl}${author.photo}`,
          headers: { ...keyHeaders(), ...authHeaders(state.session.token) },
        }
      : null;
  // A recipe posted was never a sport: no emoji beside who wrote it
  // (TASK-564 part C2; the API sends it with no activity).
  // Nor was a «Prevention» routine done (TASK-634 part D).
  const sport =
    isShown(post) &&
    (recipeOfPost(post.drawing) !== null || preventionOfPost(post.drawing) !== null)
      ? null
      : postSport(post);
  const whoBody = (
    <>
      <View style={styles.avatar}>
        {face === null ? (
          <Text style={styles.initial}>{post.user.charAt(0).toUpperCase()}</Text>
        ) : (
          <Image
            source={face}
            style={styles.face}
            accessibilityIgnoresInvertColors
            testID="feed-author-photo"
          />
        )}
      </View>
      <View style={styles.names}>
        <View style={styles.nameLine}>
          <Text style={[styles.user, styles.nameFirst]}>{post.user}</Text>
          {sport !== null && (
            <Text
              style={styles.sport}
              accessibilityLabel={t(sport.name)}
              testID="feed-author-sport"
            >
              {sport.emoji}
            </Text>
          )}
        </View>
        {(city !== "" || ago !== "") && (
          <View style={styles.whereWhen}>
            {city !== "" && (
              <Text style={styles.city} numberOfLines={1}>
                {city}
              </Text>
            )}
            {ago !== "" && (
              <Text style={styles.when}>{city === "" ? ago : `· ${ago}`}</Text>
            )}
          </View>
        )}
      </View>
    </>
  );
  // A member's name opens their profile (TASK-399): a button of its own,
  // outside the card's, or the tap would open the route. An example's
  // name is only words.
  const who =
    author === null ? (
      <View style={styles.who}>{whoBody}</View>
    ) : (
      <Tap
        style={styles.who}
        onPressIn={onPressIn}
        onPress={tapped(() =>
          openProfile({
            public_id: author.public_id,
            username: author.username,
            photo: null,
          }),
        )}
        accessibilityRole="button"
        accessibilityLabel={t("{name}'s profile", { name: author.username })}
        testID="feed-author"
      >
        {whoBody}
      </Tap>
    );
  const body = (
    <>
      {author === null && who}
      {photos.length === 0 ? (
        <>
          {drawing}
          {words}
        </>
      ) : (
        <>
          {/* It bounces at its ends, as by default: a swipe past the last
              photo stays here and never turns the app's page. */}
          <View>
            <ScrollView
              style={{ width, height: pagesHeight }}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onPaged}
              testID="feed-pages"
            >
              {pages.map((item, i) => {
                if (item.kind === "drawing") {
                  return tappable(
                    "drawing",
                    <>
                      {drawing}
                      {words}
                    </>,
                  );
                }
                const photo = photos.find((one) => one.n === item.n);
                return tappable(
                  item.n,
                  // Loaded once the page before it was shown, never further
                  // on (the phone's data is the runner's).
                  photo !== undefined && i <= reached + 1 ? (
                    <>
                      <Image
                        testID="feed-photo"
                        style={[
                          StyleSheet.absoluteFill,
                          styles.photo,
                          gym && styles.photoWhole,
                        ]}
                        source={photo.source}
                        // At the gym the whole photo on a 4:5 page, never
                        // cut (TASK-620, ADR-0474).
                        resizeMode={gym ? "contain" : "cover"}
                        accessible={false}
                      />
                      {wordsOnPhoto}
                      {/* The items worn, under the page counter (TASK-394). */}
                      <OutfitTagLayer
                        photo={photo.drawn}
                        fit={gym ? "contain" : "cover"}
                        toggle="hanger"
                        author={author}
                        hangerStyle={{ top: space.xxl + space.sm, left: space.md }}
                      />
                    </>
                  ) : (
                    <View
                      testID="feed-photo-later"
                      style={[StyleSheet.absoluteFill, styles.photo]}
                    />
                  ),
                  photo !== undefined,
                );
              })}
            </ScrollView>
            {/* Which page of how many, over the page's top left corner: the
                figure is in the other. */}
            <View
              style={[styles.counter, segmentTrackFace(mode)]}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="feed-counter"
            >
              <Text style={styles.counterText}>{`${page + 1}/${pages.length}`}</Text>
            </View>
          </View>
          <View style={styles.dots} testID="feed-dots">
            {pages.map((item, i) => (
              <View
                key={item.kind === "drawing" ? "drawing" : item.n}
                testID={i === page ? "feed-dot-on" : "feed-dot"}
                style={[styles.dot, i === page && styles.dotOn]}
              />
            ))}
          </View>
          {isShown(post) && <OutfitTotals photos={post.drawing.photos ?? []} />}
        </>
      )}
    </>
  );
  // The card is one thing to a screen reader, so «+ N more» inside it is
  // one of its actions, on the page where it is; opened, the card says the
  // exercises too (TASK-620 part D).
  const exerciseRows =
    gym && shownPhoto === undefined ? rowsOf(exercises?.sets ?? [], language) : [];
  const more = exerciseRows.length - SUMMARY_EXERCISES;
  const moreAction =
    more > 0
      ? {
          accessibilityActions: [
            {
              name: EXERCISES_ACTION,
              label: allExercises ? t("Close") : moreLabel(more),
            },
          ],
          onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
            if (nativeEvent.actionName === EXERCISES_ACTION) {
              toggleExercises();
            }
          },
        }
      : {};
  const spoken =
    more > 0 && allExercises
      ? `${label} ${exerciseRows.map((row) => row.name).join(", ")}.`
      : label;
  const card =
    onOpen === undefined ? (
      <View
        style={[styles.card, author !== null && styles.under]}
        testID="feed-post"
        accessible
        accessibilityLabel={label}
      >
        {body}
      </View>
    ) : (
      <Tap
        style={[styles.card, author !== null && styles.under]}
        onPressIn={onPressIn}
        onPress={onPress}
        testID="feed-post"
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t("Opens the route on the map")}
        {...moreAction}
      >
        {body}
      </Tap>
    );
  const whole = photos.find((photo) => photo.n === viewing);
  // From the viewer to the post's page: the viewer goes first.
  const toPost = () => {
    setViewing(null);
    setViewingActivity(false);
    onOpen?.();
  };
  // The post's pages in a row on the whole screen (TASK-671), from the post
  // this card already shows: opened on the page that was tapped.
  const viewerPages: PostViewerPage[] =
    viewerOn && (whole !== undefined || viewingActivity)
      ? pages.flatMap((item): PostViewerPage[] => {
          if (item.kind === "drawing") {
            return [
              {
                kind: "activity",
                node:
                  onOpen === undefined ? (
                    <View style={{ width, alignSelf: "center" }}>
                      {drawing}
                      {words}
                    </View>
                  ) : (
                    // A tap on it is the way to the post's page, which the
                    // card's own tap no longer is among photos: the viewer
                    // goes first, then the page opens. Not one thing to a
                    // screen reader: its pieces are read one by one, and a
                    // button inside keeps its own tap.
                    <Pressable
                      style={{ width, alignSelf: "center" }}
                      onPressIn={onPressIn}
                      onPress={tapped(toPost)}
                      accessible={false}
                      testID="post-viewer-activity-tap"
                    >
                      {drawing}
                      {/* For a screen reader the way to the page is the
                          words, a button by the card's own name: the tap
                          above is not one it can find. */}
                      <View
                        accessible
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        accessibilityHint={t("Opens the route on the map")}
                        accessibilityActions={[{ name: ACTIVATE_ACTION }]}
                        onAccessibilityAction={({ nativeEvent }) => {
                          if (nativeEvent.actionName === ACTIVATE_ACTION) {
                            toPost();
                          }
                        }}
                        testID="post-viewer-open-post"
                      >
                        {words}
                      </View>
                    </Pressable>
                  ),
              },
            ];
          }
          const one = photos.find((photo) => photo.n === item.n);
          return one === undefined
            ? []
            : [{ kind: "photo", n: one.n, source: one.source }];
        })
      : [];
  const viewer = !isShown(post) ? null : viewerPages.length > 0 ? (
    <PostViewer
      pages={viewerPages}
      start={Math.max(
        0,
        viewerPages.findIndex((item) =>
          whole === undefined
            ? item.kind === "activity"
            : item.kind === "photo" && item.n === whole.n,
        ),
      )}
      drawingId={post.drawing.id}
      title={post.title}
      onClose={() => {
        setViewing(null);
        setViewingActivity(false);
      }}
      onSuperLike={() => reactions.current?.superLike()}
    />
  ) : whole === undefined ? null : (
    <PhotoViewer
      source={whole.source}
      drawingId={post.drawing.id}
      n={whole.n}
      onClose={() => setViewing(null)}
    />
  );
  if (!isShown(post)) {
    return card;
  }
  const mine =
    state.status === "signedIn" &&
    state.session.user.public_id === post.drawing.author.public_id;
  // A gym plan posted (TASK-485 part B): its tile in place of the drawing,
  // opened whole by a tap; no numbers, it was never run.
  // The shared type of a post's `source` names only a run's.
  const source: string | undefined = post.drawing.source;
  const plan = source === PLAN_SOURCE ? post.drawing.plan : null;
  if (isGymPlanPosted(plan)) {
    return (
      <View style={styles.card} testID="feed-plan-post">
        {who}
        <PlanPost
          plan={plan}
          description={post.drawing.description ?? null}
          mine={mine}
          drawingId={post.drawing.id}
          width={width}
        />
        {menu !== null && <View style={styles.menu}>{menu}</View>}
        {onOpen !== undefined && (
          <>
            <Hairline />
            <PostActions post={post} mine={mine} reactionsHandle={reactions} />
          </>
        )}
      </View>
    );
  }
  // A stretching routine posted (TASK-466 part EB): its tile in the same
  // way, opened whole by a tap.
  const routine = source === ROUTINE_SOURCE ? post.drawing.routine : null;
  if (isStretchRoutinePosted(routine)) {
    return (
      <View style={styles.card} testID="feed-routine-post">
        {who}
        <RoutinePost
          routine={routine}
          description={post.drawing.description ?? null}
          mine={mine}
          drawingId={post.drawing.id}
          width={width}
        />
        {menu !== null && <View style={styles.menu}>{menu}</View>}
        {onOpen !== undefined && (
          <>
            <Hairline />
            <PostActions post={post} mine={mine} reactionsHandle={reactions} />
          </>
        )}
      </View>
    );
  }
  // A member's recipe posted (TASK-564 part C2): its cover and its numbers
  // in place of the drawing, the recipe whole at a tap; it was never run.
  const recipe = recipeOfPost(post.drawing);
  if (recipe !== null) {
    return (
      <View style={styles.card} testID="feed-recipe-post">
        {who}
        <RecipePost recipe={recipe} cover={photos[0]?.source ?? null} width={width} />
        {menu !== null && <View style={styles.menu}>{menu}</View>}
        {onOpen !== undefined && (
          <>
            <Hairline />
            <PostActions post={post} mine={mine} reactionsHandle={reactions} />
          </>
        )}
      </View>
    );
  }
  // A «Prevention» routine done (TASK-634 part D): the zone, the minutes
  // and the exercises in place of the drawing; it was never run.
  const prevention = preventionOfPost(post.drawing);
  if (prevention !== null) {
    return (
      <View style={styles.card} testID="feed-prevention-post">
        {who}
        <PreventionPost
          done={prevention}
          description={post.drawing.description ?? null}
          width={width}
        />
        {menu !== null && <View style={styles.menu}>{menu}</View>}
        {onOpen !== undefined && (
          <>
            <Hairline />
            <PostActions post={post} mine={mine} reactionsHandle={reactions} />
          </>
        )}
      </View>
    );
  }
  // «Edit & run» where there is a line to run: not on the snow, at the gym
  // nor in a pool, nor of a match indoors (TASK-552 part G1).
  const onEditRun =
    gym || pool || indoorMatch || isOnSnow(post.drawing.activity)
      ? undefined
      : editRun(post.line, post.drawing.activity);
  return (
    <View style={styles.card}>
      {who}
      {card}
      <SummaryBoxes rows={summaryRows(post, units, exercises)} />
      {flightBoxes.length > 0 && (
        <View testID="feed-flight-numbers">
          <SummaryBoxes rows={flightBoxes} />
        </View>
      )}
      {flightNote !== null && (
        <Text style={styles.note} testID="feed-flight-xc-note">
          {flightNote}
        </Text>
      )}
      {!ROUTES_ONLY && (
        <SleepLine drawingId={post.drawing.id} sleep={post.drawing.sleep} />
      )}
      {menu !== null && <View style={styles.menu}>{menu}</View>}
      {onOpen !== undefined && (
        <>
          <Hairline />
          <PostActions
            post={post}
            mine={mine}
            onEditRun={onEditRun}
            reactionsHandle={reactions}
          />
        </>
      )}
      {viewer}
    </View>
  );
}

const styles = StyleSheet.create({
  // A drawing or a photo at its face, no border (TASK-339); the radius of
  // the glass look's cards (TASK-469 A4c).
  card: {
    borderRadius: radius.card,
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  // Under the author's name: the corners above are the post's.
  under: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    // Where the «…» lies over the row.
    paddingRight: MIN_TAP_SIZE + space.md,
  },
  menu: {
    position: "absolute",
    top: space.sm,
    right: space.sm,
  },
  avatar: {
    width: MIN_TAP_SIZE - space.sm,
    height: MIN_TAP_SIZE - space.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  face: {
    width: MIN_TAP_SIZE - space.sm,
    height: MIN_TAP_SIZE - space.sm,
    borderRadius: radius.pill,
  },
  // Names are medium, not bold: the weight is the yellow controls' (ADR-0293).
  initial: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  names: {
    flex: 1,
    gap: 2,
  },
  user: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.medium,
  },
  // The name, then its sport's emoji (TASK-550): a long name gives way.
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  nameFirst: {
    flexShrink: 1,
  },
  sport: {
    ...font.body,
  },
  whereWhen: {
    flexDirection: "row",
    gap: space.xs,
  },
  // The place gives way to the date, on a long name.
  city: {
    ...font.detail,
    flexShrink: 1,
    color: color.textMuted,
  },
  when: {
    ...font.detail,
    color: color.textMuted,
  },
  photo: {
    backgroundColor: color.surfaceRaised,
  },
  // Round a whole photo at the gym, the dark of a photo's frame.
  photoWhole: {
    backgroundColor: color.scrim,
  },
  // A capsule of glass laid on the photo (TASK-469 A4c): `segmentTrackFace`.
  counter: {
    position: "absolute",
    top: space.md,
    left: space.md,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  counterText: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space.xs,
    paddingBottom: space.md,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: color.borderStrong,
  },
  dotOn: {
    backgroundColor: color.text,
  },
  words: {
    gap: 2,
    padding: space.md,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  facts: {
    ...font.small,
    color: color.textMuted,
  },
  note: {
    ...font.small,
    color: color.textFaint,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  },
  thumb: {
    position: "absolute",
    top: space.md,
    right: space.md,
  },
  // A capsule of glass inside the photo, 8 pt from its edges, its short
  // sides fully round as the tab bar's (the user's choice, 2026-11-21); the
  // words in the text's colours, which keep 4.5:1 on the glass over any
  // photo (theme/glass.test.ts). The round ends want more room on the sides.
  wordsOnPhoto: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    bottom: space.sm,
    gap: space.xs,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
  },
  titleOnPhoto: {
    ...font.heading,
    color: color.text,
  },
  factsOnPhoto: {
    ...font.small,
    color: color.textMuted,
  },
});
