import { mayBeFollowed } from "../routesOnly/followedAs";
import {
  type DrawingDetail,
  type DrawingPhoto,
  isPhotoPost,
  PLAN_SOURCE,
  ROUTINE_SOURCE,
} from "@shaperoute/shared-types";
import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { isOnSnow, isTrackless } from "../activities/snow";
import { isGymPlanPosted } from "../api/planPosts";
import { isStretchRoutinePosted } from "../api/stretchRoutines";
import { useWinnerDrawingId } from "../contest/contestKept";
import { EnterOnPost } from "../contest/EnterOnPost";
import { WinnerBadge } from "../contest/WinnerBadge";
import { ExploreStart } from "../explore/ExploreStart";
import { PlanPost } from "../feed/PlanPostTile";
import { PreventionPost, preventionOfPost } from "../feed/PreventionPost";
import { RecipePost, recipeOfPost } from "../feed/RecipePost";
import { RoutinePost } from "../feed/RoutinePostDetail";
import { SleepPostCard } from "../feed/SleepPostCard";
import { isSleepPost } from "../feed/sleepPost";
import { GymDetail } from "../gym/GymDetail";
import { PoolFigures } from "../pool/PoolFigures";
import { isPoolLine } from "../pool/PoolTile";
import type { StartView } from "../explore/useStartDirections";
import { t } from "../i18n";
import { ImportedMark } from "../imports/ImportedMark";
import { drawingOfDrawing } from "../messages/messageDrawing";
import { postOfDrawing } from "../messages/messagePost";
import { useMessagesDoor } from "../messages/messagesDoor";
import { SendDrawingButton } from "../messages/SendDrawingButton";
import { SkiDayLine } from "../ski/SkiDayLine";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { minutesText } from "../units/duration";
import { runDistanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { DrawingComments } from "./DrawingComments";
import { DrawingReactions } from "./DrawingReactions";
import { followable, runnable } from "./drawingRoute";
import { useDrawingsDoor } from "./drawingsDoor";
import { useFollowsDoor } from "./followsDoor";
import { OutfitTagLayer, OutfitTotals } from "./outfit/OutfitTagLayer";
import { activityName } from "./PublicParts";
import { SkiNamesList } from "./SkiNamesList";
import { useDrawingGpx } from "./useDrawingGpx";

type Props = {
  drawing: DrawingDetail;
  /** Back to «Profile», where it was opened. */
  onBack: () => void;
  /** Runs its track (TASK-307); without it there is no «Start». */
  onStart?: () => void;
  /** «Draw it near me» (TASK-313): its shape or word chosen in «Draw»;
   * without it, a drawing «Draw» cannot choose, there is no button. */
  onDrawAgain?: () => void;
  /** «Edit the drawing» (TASK-320): its figure on the map of «Draw on the
   * map» (TASK-331); without it, an emoji or a drawing that gives no
   * figure, there is no button. */
  onEditDrawing?: () => void;
};

/**
 * Whether «Send to a friend» copies this drawing into a message: only one's
 * own. The copy carries the whole track, and whoever receives it keeps it
 * (ADR-0289). Somebody else's drawing is never copied (TASK-455, ADR-0382,
 * the user's choices 3 and 4): it goes as a post, a pointer that opens only
 * for who may see the drawing, so one for its owner's followers too.
 */
export function copySendable(
  drawing: Pick<DrawingDetail, "author">,
  me: string | null,
): boolean {
  return me !== null && drawing.author.public_id === me;
}

/** «Start» on a drawing asks for nothing first: it is never loading. */
const READY: StartView = { status: "idle" };

/** The height of the photos under the map; the width follows each. */
export const PHOTO_HEIGHT = 160;

/**
 * A drawing on the map (TASK-117), under it: its title (without one, the
 * day it was run), the day, what it was and the km (the miles with
 * «Miles», TASK-182); then its photos, to scroll sideways, how it went,
 * and the names tagged, each of which opens its profile (TASK-208); a day
 * of skiing, its lifts and pistes by name (TASK-375 part D). Never
 * the score (TASK-241, the user's choice), nor the time of day: the
 * others see the drawing, not when somebody runs. Its comments open from
 * a button (TASK-120), and next to it are its reactions (TASK-119). Under
 * them «Start», to run the track as the map shows it, without turn
 * directions, and «Export GPX», the same track as a file (TASK-307);
 * after them «Draw it near me», its shape or word in «Draw» (TASK-313),
 * and «Edit the drawing», its figure on the map (TASK-320, TASK-331).
 * The drawing that won the contest kept on the phone has the «Winner» band
 * on top (TASK-299); one's own post published during a challenge has
 * «Enter “{theme}”» before the reactions (TASK-343 part B). An activity added from a file of another app says
 * «Imported» under its facts (TASK-312). A gym plan posted (TASK-485 part
 * C), opened from a profile, a notification, a link or a chat, shows its
 * tile as in the Feed, opened whole by a tap, with «Use this plan» on
 * somebody else's; it was never run, so nothing of a run. A stretching
 * routine posted the same (TASK-466 parts EB and EC), with «Save to my
 * routines». A member's recipe posted (TASK-564 part C2) shows the card of
 * the Feed, opened whole by a tap. The title is the card's, medium
 * and not bold, the reactions and the buttons come after a hairline and
 * answer the finger through `Tap` (TASK-339, ADR-0293).
 */
export function DrawingCard({
  drawing,
  onBack,
  onStart,
  onDrawAgain,
  onEditDrawing,
}: Props) {
  const day = dayLabel(drawing.started_at);
  const units = useUnits();
  const { photoSource } = useDrawingsDoor();
  const { openProfile } = useFollowsDoor();
  const { account } = useMessagesDoor();
  // An account of an API before the profiles has no public_id: nobody's.
  const me =
    account.state.status === "signedIn"
      ? (account.state.session.user.public_id ?? null)
      : null;
  const { exporting, exportGpx } = useDrawingGpx();
  const exported = exporting(drawing.id);
  const won = useWinnerDrawingId() === drawing.id;
  // A super like goes with a comment: the comments are asked for again.
  const [superLikes, setSuperLikes] = useState(0);
  const photos = drawing.photos ?? [];
  const tags = drawing.tags ?? [];
  // A workout at the gym has no distance: its time (TASK-385 B0).
  const gym = isTrackless(drawing.activity);
  // A swim in a pool: no line to draw again nor edit (TASK-400 part C).
  const pool = isPoolLine(drawing.activity, drawing.track);
  // A post of photos only (TASK-312 part C) has no run: no numbers, no
  // line, and it is not sent in a chat.
  const photosOnly = isPhotoPost(drawing);
  // The post of a night of sleep (TASK-467 part E) the same: its night
  // where a run has its numbers.
  const night = isSleepPost(drawing);
  // A gym plan posted (TASK-485 part C): its tile where a run has its
  // numbers. The shared type of a post's `source` names only a run's.
  const source: string | undefined = drawing.source;
  const plan =
    source === PLAN_SOURCE && isGymPlanPosted(drawing.plan) ? drawing.plan : null;
  // A stretching routine posted (TASK-466 part EB) the same, with its own
  // tile; opened from its cell of a profile's grid too (part EC).
  const routine =
    source === ROUTINE_SOURCE && isStretchRoutinePosted(drawing.routine)
      ? drawing.routine
      : null;
  // A member's recipe posted (TASK-564 part C2): the card of the Feed, the
  // cover with its numbers, in place of the strip of photos; never run, and
  // not sent to a friend from here.
  const recipe = recipeOfPost(drawing);
  // A post that is a copy of something, not a run: its line is in its tile.
  // A «Prevention» routine done (TASK-634 part D): its tile, the same.
  const prevention = preventionOfPost(drawing);
  const posted =
    plan !== null || routine !== null || recipe !== null || prevention !== null;
  const runless = photosOnly || night || posted;
  // The tile's width is the card's, known once it is laid out.
  const [planWidth, setPlanWidth] = useState(0);
  const facts = [
    ...(drawing.activity === undefined ? [] : [activityName(drawing.activity)]),
    gym ? minutesText(drawing.duration_s) : runDistanceLabel(drawing.distance_m, units),
  ].join(" · ");
  return (
    <View style={styles.card}>
      {won && <WinnerBadge band />}
      <View style={styles.row}>
        <View style={styles.words}>
          <Text style={styles.title}>{drawing.title ?? day}</Text>
          {drawing.title !== null && <Text style={styles.message}>{day}</Text>}
          {!runless && <Text style={styles.facts}>{facts}</Text>}
          {drawing.source !== undefined &&
            drawing.source !== "muw" &&
            !night &&
            !posted && <ImportedMark />}
        </View>
      </View>
      {photos.length > 0 && recipe === null && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photos}
        >
          {photos.map((photo) => (
            <Photo
              key={photo.n}
              photo={photo}
              source={photoSource(photo)}
              author={drawing.author}
            />
          ))}
        </ScrollView>
      )}
      <OutfitTotals photos={photos} />
      {night && <SleepPostCard sleep={drawing.sleep} detail />}
      {plan !== null && (
        <View
          onLayout={(event) => setPlanWidth(event.nativeEvent.layout.width)}
          testID="drawing-plan"
        >
          {planWidth > 0 && (
            <PlanPost
              plan={plan}
              description={drawing.description ?? null}
              mine={copySendable(drawing, me)}
              drawingId={drawing.id}
              width={planWidth}
            />
          )}
        </View>
      )}
      {routine !== null && (
        <View
          onLayout={(event) => setPlanWidth(event.nativeEvent.layout.width)}
          testID="drawing-routine"
        >
          {planWidth > 0 && (
            <RoutinePost
              routine={routine}
              description={drawing.description ?? null}
              mine={copySendable(drawing, me)}
              drawingId={drawing.id}
              width={planWidth}
            />
          )}
        </View>
      )}
      {prevention !== null && (
        <View
          onLayout={(event) => setPlanWidth(event.nativeEvent.layout.width)}
          testID="drawing-prevention"
        >
          {planWidth > 0 && (
            <PreventionPost
              done={prevention}
              description={drawing.description ?? null}
              width={planWidth}
            />
          )}
        </View>
      )}
      {recipe !== null && (
        <View
          onLayout={(event) => setPlanWidth(event.nativeEvent.layout.width)}
          testID="drawing-recipe"
        >
          {planWidth > 0 && (
            <RecipePost
              recipe={recipe}
              cover={photos[0] === undefined ? null : photoSource(photos[0])}
              width={planWidth}
            />
          )}
        </View>
      )}
      {/* A plan's or a routine's line is in its tile, above it. */}
      {!posted && drawing.description != null && drawing.description !== "" && (
        <Text style={styles.description}>{drawing.description}</Text>
      )}
      {tags.length > 0 && (
        <View style={styles.tags} accessibilityLabel={t("Tagged")}>
          {tags.map((tag) => (
            <Tap
              key={tag.public_id}
              style={styles.tag}
              onPress={() =>
                openProfile({
                  public_id: tag.public_id,
                  username: tag.username,
                  photo: null,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t("{name}'s profile", { name: tag.username })}
            >
              <Text style={styles.tagText}>{tag.username}</Text>
            </Tap>
          ))}
        </View>
      )}
      {/* The lifts and pistes of a day of skiing (TASK-375 part D). */}
      {drawing.activity === "skiing" && <SkiNamesList drawingId={drawing.id} />}
      {/* Its resort, snow and gear (TASK-406 part D2). */}
      {drawing.activity === "skiing" && <SkiDayLine drawingId={drawing.id} />}
      {/* The exercises of a workout at the gym (TASK-385 B0). */}
      {gym && <GymDetail drawingId={drawing.id} />}
      {/* The lengths, the pool and the pace of a swim in a pool (TASK-400 C). */}
      {pool && (
        <PoolFigures
          drawingId={drawing.id}
          metres={drawing.distance_m}
          durationS={drawing.duration_s}
        />
      )}
      {/* «Enter “{theme}”» on one's own post published during the
          challenge (TASK-343 part B); nothing on any other. */}
      <EnterOnPost drawing={drawing} />
      {/* The reactions and the actions, after a hairline. */}
      <Hairline />
      <DrawingReactions
        drawingId={drawing.id}
        onSuperLiked={() => setSuperLikes((count) => count + 1)}
        beside={<DrawingComments key={superLikes} drawingId={drawing.id} />}
      />
      {runnable(drawing) &&
        mayBeFollowed(drawing.activity) &&
        onStart !== undefined && (
          <>
            <ExploreStart start={READY} onStart={onStart} />
            <Text style={styles.message}>
              {t("This route has no turn directions: follow the line on the map.")}
            </Text>
          </>
        )}
      {followable(drawing) && (
        <Tap
          style={styles.button}
          onPress={() => exportGpx(drawing)}
          disabled={exported === "preparing"}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>
            {exported === "preparing" ? t("Preparing GPX…") : t("Export GPX")}
          </Text>
        </Tap>
      )}
      {exported === "failed" && (
        <Text style={styles.error}>{t("The GPX could not be made. Try again.")}</Text>
      )}
      {/* «Send to a friend»: one's own track as the map shows it, copied
          into a message (TASK-333); somebody else's drawing as a post, a
          pointer (TASK-455). */}
      {runless ? null : copySendable(drawing, me) ? (
        runnable(drawing) && (
          <SendDrawingButton
            drawing={() => drawingOfDrawing(drawing)}
            style={styles.button}
            textStyle={styles.buttonText}
          />
        )
      ) : (
        <SendDrawingButton
          post={postOfDrawing(drawing)}
          style={styles.button}
          textStyle={styles.buttonText}
        />
      )}
      {onDrawAgain !== undefined &&
        !isOnSnow(drawing.activity) &&
        !gym &&
        !pool &&
        !posted && (
          <Tap style={styles.button} onPress={onDrawAgain} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Draw it near me")}</Text>
          </Tap>
        )}
      {onEditDrawing !== undefined &&
        !isOnSnow(drawing.activity) &&
        !gym &&
        !pool &&
        !posted && (
          <Tap style={styles.button} onPress={onEditDrawing} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Edit the drawing")}</Text>
          </Tap>
        )}
      <Tap style={styles.button} onPress={onBack} accessibilityRole="button">
        <Text style={styles.buttonText}>{t("Back to the profile")}</Text>
      </Tap>
    </View>
  );
}

function Photo({
  photo,
  source,
  author,
}: {
  photo: DrawingPhoto;
  source: { uri: string; headers?: Record<string, string> } | null;
  author: { public_id: string; username: string } | null;
}) {
  if (source === null) {
    return null;
  }
  const width = Math.round((PHOTO_HEIGHT * photo.width) / Math.max(photo.height, 1));
  return (
    <View style={[styles.photo, { width }]}>
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        accessibilityLabel={t("Photo {n}", { n: photo.n })}
      />
      {/* The items worn: a tap on the photo shows them (TASK-394 part B). */}
      <OutfitTagLayer photo={photo} fit="contain" toggle="photo" author={author} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  // The card's title, medium and not bold (ADR-0293).
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  message: {
    ...font.small,
    color: color.textMuted,
  },
  error: {
    ...font.small,
    color: color.error,
  },
  facts: {
    ...font.body,
    color: color.text,
  },
  photos: {
    gap: space.sm,
  },
  photo: {
    height: PHOTO_HEIGHT,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  description: {
    ...font.body,
    color: color.text,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  tag: {
    minHeight: MIN_TAP_SIZE - space.sm,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  // A name is medium, not bold.
  tagText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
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
