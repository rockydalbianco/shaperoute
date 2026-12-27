import {
  type Drawing,
  isPhotoPost,
  PLAN_SOURCE,
  PREVENTION_SOURCE,
  RECIPE_SOURCE,
  ROUTINE_SOURCE,
} from "@shaperoute/shared-types";
import { memo, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem } from "../account/messages";
import { dayLabel } from "../activities/activityText";
import { RUN_DRAWING_PAD, RunDrawing } from "../activities/RunDrawing";
import { isTrackless } from "../activities/snow";
import { isGymPlanPosted } from "../api/planPosts";
import { isStretchRoutinePosted } from "../api/stretchRoutines";
import { CardMapsCredit } from "../explore/RouteCard";
import { useFeedMap } from "../feed/FeedMaps";
import { preventionOfPost } from "../feed/PreventionPost";
import { postedRecipeOf } from "../feed/RecipePost";
import { isSleepPost } from "../feed/sleepPost";
import { SleepTile } from "../feed/SleepTile";
import { GymTile } from "../gym/GymTile";
import { isPoolLine, PoolTile } from "../pool/PoolTile";
import { t } from "../i18n";
import { postLine } from "../prevention/texts";
import { bearingOf } from "../map/turnedMap";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useDrawingsDoor } from "./drawingsDoor";
import { useFollowsDoor } from "./followsDoor";
import { PlanGridTile } from "./PlanGridTile";
import { PreventionGridTile } from "./PreventionGridTile";
import { RecipeGridTile } from "./RecipeGridTile";
import { RoutineGridTile } from "./RoutineGridTile";
import { useSeen } from "./scrollSight";
import { ThumbPhoto } from "./ThumbPhoto";

/** Three drawings a row, as a profile shows its pictures. */
const COLUMNS = 3;
/** The side of a drawing before the grid knows its width. */
const FIRST_CELL = 96;

/** What the grid has of the profile's drawings. */
type Shown =
  | { kind: "loading" }
  | { kind: "ready"; drawings: Drawing[]; next: string | null }
  | { kind: "failed"; problem: string };

const LOADING: Shown = { kind: "loading" };

/** The words a drawing is read with: its title, or the day it was run. */
export function drawingName(drawing: {
  title: string | null;
  started_at: string;
}): string {
  return drawing.title ?? dayLabel(drawing.started_at);
}

type Props = {
  /** The profile's `public_id`; null from an API older than profiles. */
  publicId: string | null;
  /** The account's own profile: its empty grid says how to fill it. */
  own: boolean;
  /** «Drawings» over the grid; left out, it is. Under the tabs of a
   * profile (TASK-324) the tab says it. */
  titled?: boolean;
};

/**
 * «Drawings» in a profile (TASK-117, ADR-0159): the runs it made public,
 * the latest first, three a row, a page at a time. Each is the run as the
 * others see it, small and whole (ADR-0330), on the map
 * of where it was run (TASK-332); a tap opens it on the map. Never its
 * score (TASK-241).
 */
export function DrawingsGrid({ publicId, own, titled = true }: Props) {
  const { pageOf, open, opening, openProblem } = useDrawingsDoor();
  // The answer for one profile: another's is not this one's.
  const [answer, setAnswer] = useState<{ asked: string; shown: Shown } | null>(null);
  // «Try again» asks once more.
  const [tries, setTries] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (publicId === null) {
      return;
    }
    let live = true;
    void pageOf(publicId, null).then((outcome) => {
      if (!live || outcome === null) {
        return;
      }
      setAnswer({
        asked: publicId,
        shown:
          outcome.kind === "ok"
            ? {
                kind: "ready",
                drawings: outcome.value.drawings,
                next: outcome.value.next,
              }
            : { kind: "failed", problem: accountProblem(outcome) },
      });
    });
    return () => {
      live = false;
    };
  }, [pageOf, publicId, tries]);

  if (publicId === null) {
    return null;
  }
  const shown: Shown =
    answer !== null && answer.asked === publicId ? answer.shown : LOADING;

  function tryAgain() {
    setAnswer(null);
    setTries((n) => n + 1);
  }

  function loadMore() {
    if (shown.kind !== "ready" || shown.next === null || publicId === null) {
      return;
    }
    const asked = publicId;
    setLoadingMore(true);
    void pageOf(asked, shown.next).then((outcome) => {
      setLoadingMore(false);
      if (outcome === null || outcome.kind !== "ok") {
        return;
      }
      setAnswer((was) => {
        if (was === null || was.asked !== asked || was.shown.kind !== "ready") {
          return was;
        }
        // A drawing already shown is not shown twice.
        const seen = new Set(was.shown.drawings.map((d) => d.id));
        return {
          asked,
          shown: {
            kind: "ready",
            drawings: [
              ...was.shown.drawings,
              ...outcome.value.drawings.filter((d) => !seen.has(d.id)),
            ],
            next: outcome.value.next,
          },
        };
      });
    });
  }

  const cell =
    width > 0 ? Math.floor((width - space.sm * (COLUMNS - 1)) / COLUMNS) : FIRST_CELL;
  return (
    <View style={styles.section} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {titled && (
        <Text style={styles.title} accessibilityRole="header">
          {t("Drawings")}
        </Text>
      )}
      {openProblem !== null && (
        <Text style={styles.problem} accessibilityRole="alert">
          {openProblem}
        </Text>
      )}
      {shown.kind === "failed" ? (
        <>
          <Text style={styles.problem}>{shown.problem}</Text>
          <Pressable
            style={styles.button}
            onPress={tryAgain}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Try again")}</Text>
          </Pressable>
        </>
      ) : shown.kind === "ready" &&
        shown.drawings.length === 0 &&
        shown.next === null ? (
        <Text style={styles.message}>
          {t(
            own
              ? "No public drawings yet. Make a run public in My activities."
              : "No drawings yet.",
          )}
        </Text>
      ) : shown.kind === "ready" ? (
        <>
          <View style={styles.grid}>
            {/* A stretching routine posted has its cell (TASK-466 part
                EC); one that does not read is left out, never shown as an
                empty line. */}
            {shown.drawings
              .filter(
                (drawing) =>
                  !unreadRoutine(drawing) &&
                  !unreadRecipe(drawing) &&
                  !unreadPrevention(drawing),
              )
              .map((drawing) => (
                <DrawingCell
                  key={drawing.id}
                  drawing={drawing}
                  size={cell}
                  opening={opening === drawing.id}
                  disabled={opening !== null}
                  onOpen={open}
                />
              ))}
          </View>
          <CardMapsCredit />
          {shown.next !== null && (
            <Pressable
              style={[styles.button, loadingMore && styles.busy]}
              onPress={loadMore}
              disabled={loadingMore}
              accessibilityRole="button"
              accessibilityState={{ disabled: loadingMore, busy: loadingMore }}
            >
              <Text style={styles.buttonText}>
                {t(loadingMore ? "Loading…" : "Show more")}
              </Text>
            </Pressable>
          )}
        </>
      ) : null}
    </View>
  );
}

/** A stretching routine posted whose routine this version cannot read: it
 * has no line to draw either, so it has no cell. The shared type of a
 * post's `source` names only a run's. */
function unreadRoutine(drawing: Drawing): boolean {
  const source: string | undefined = drawing.source;
  return source === ROUTINE_SOURCE && !isStretchRoutinePosted(drawing.routine);
}

/** A member's recipe posted (TASK-564 part C2) whose recipe this version
 * cannot read, or does not show yet: no cell, the same. */
function unreadRecipe(drawing: Drawing): boolean {
  const source: string | undefined = drawing.source;
  return source === RECIPE_SOURCE && postedRecipeOf(drawing) === null;
}

/** A «Prevention» routine posted (TASK-634 part D) that this version
 * cannot read: no cell, the same. */
function unreadPrevention(drawing: Drawing): boolean {
  const source: string | undefined = drawing.source;
  return source === PREVENTION_SOURCE && preventionOfPost(drawing) === null;
}

/** A drawing is one line: the run, drawn in the route's yellow as in «Feed». */
const NO_TRACK: Drawing["track_preview"] = [];

type CellProps = {
  drawing: Drawing;
  /** The side of the square. */
  size: number;
  /** This one is being opened. */
  opening: boolean;
  disabled: boolean;
  /** Opens a drawing: the same for every cell, so a cell with nothing new
   * is not drawn again (TASK-503). */
  onOpen: (drawing: Drawing) => void;
};

/**
 * One drawing of the grid, on a picture of the map of where it was run, as
 * in «Feed» (TASK-332, ADR-0131). The picture is asked for once the
 * drawing has come on screen: a long grid does not ask for all of its
 * maps at once. Until it comes, the line on the dark.
 */
const DrawingCell = memo(function DrawingCell({
  drawing,
  size,
  opening,
  disabled,
  onOpen,
}: CellProps) {
  const place = useRef<View>(null);
  const { seen, look } = useSeen(place);
  const map = useFeedMap(
    drawing.id,
    seen ? drawing.track_preview : NO_TRACK,
    size,
    size,
    RUN_DRAWING_PAD,
    bearingOf(drawing.rotation_deg),
  );
  // The shared type of a post's `source` names only a run's.
  const source: string | undefined = drawing.source;
  const plan =
    source === PLAN_SOURCE && isGymPlanPosted(drawing.plan) ? drawing.plan : null;
  const routine =
    source === ROUTINE_SOURCE && isStretchRoutinePosted(drawing.routine)
      ? drawing.routine
      : null;
  // A member's recipe posted (TASK-564 part C2): read by its name.
  const recipe = postedRecipeOf(drawing);
  // A «Prevention» routine done (TASK-634 part D): read by its line.
  const prevention = preventionOfPost(drawing);
  return (
    <Tap
      ref={place}
      onLayout={look}
      style={[styles.cell, { width: size }, opening && styles.dim]}
      onPress={() => onOpen(drawing)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t("{title}, open on the map", {
        title:
          recipe?.name ??
          (prevention === null
            ? drawingName(drawing)
            : postLine(prevention.zone, prevention.minutes)),
      })}
      testID="drawing-cell"
    >
      {/* A post of photos only has no line: its first photo (TASK-312 C). */}
      {isPhotoPost(drawing) ? (
        <FirstPhoto drawing={drawing} size={size} />
      ) : /* The post of a night of sleep: its score (TASK-467 part E). */
      isSleepPost(drawing) ? (
        <SleepTile sleep={drawing.sleep} size={size} />
      ) : /* A gym plan posted: its name and week (TASK-485 part C). */
      plan !== null ? (
        <PlanGridTile plan={plan} size={size} />
      ) : /* A stretching routine posted: its name and first exercises
         (TASK-466 part EC). */
      routine !== null ? (
        <RoutineGridTile routine={routine} size={size} />
      ) : /* A member's recipe posted: its cover and its name (TASK-564
         part C2). */
      recipe !== null ? (
        <RecipeGridTile recipe={recipe} cover={drawing.photos?.[0]} size={size} />
      ) : /* A «Prevention» routine done: its zone (TASK-634 part D). */
      prevention !== null ? (
        <PreventionGridTile done={prevention} size={size} />
      ) : /* A workout at the gym has no line: its tile (TASK-385 B0). */
      isTrackless(drawing.activity) ? (
        <GymTile width={size} height={size} />
      ) : isPoolLine(drawing.activity, drawing.track_preview) ? (
        // A swim in a pool, the same (TASK-400 part C).
        <PoolTile width={size} height={size} />
      ) : (
        <RunDrawing
          route={drawing.track_preview}
          track={NO_TRACK}
          width={size}
          height={size}
          rotationDeg={drawing.rotation_deg}
          map={map}
        />
      )}
    </Tap>
  );
});

/** The first photo of a post of photos only, in its order, read with the
 * token; the dark while it cannot be read. */
function FirstPhoto({ drawing, size }: { drawing: Drawing; size: number }) {
  const { apiUrl, account } = useFollowsDoor();
  const photos = drawing.photos ?? [];
  const first =
    photos.find((photo) => drawing.order?.[0] === `photo:${photo.n}`) ?? photos[0];
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  if (first === undefined || apiUrl === null || token === null) {
    return <View style={[styles.photo, { width: size, height: size }]} />;
  }
  return (
    <ThumbPhoto
      apiUrl={apiUrl}
      token={token}
      photo={first}
      style={[styles.photo, { width: size, height: size }]}
      accessible={false}
      testID="drawing-cell-photo"
    />
  );
}

const styles = StyleSheet.create({
  photo: {
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  section: {
    gap: space.md,
  },
  title: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  cell: {
    gap: space.xs,
  },
  dim: {
    opacity: 0.6,
  },
  message: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  busy: {
    opacity: 0.6,
  },
});
