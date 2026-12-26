import {
  isPhotoPost,
  PREVENTION_SOURCE,
  RECIPE_SOURCE,
} from "@shaperoute/shared-types";

import { isTrackless } from "../activities/snow";
import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t, tPlural } from "../i18n";
import { postOfFeed } from "../messages/messagePost";
import type { PostRun } from "../share/postRun";
import { CommentsSheet } from "../social/DrawingComments";
import { ReactionMark } from "../social/DrawingReactions";
import { reactionName } from "../social/reactionKinds";
import { useDrawingComments } from "../social/useDrawingComments";
import { useDrawingReactions } from "../social/useDrawingReactions";
import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useReduceMotion } from "../ui/useReduceMotion";
import type { ShownPost } from "./feedPosts";
import { LookAction } from "./PostActionsLook";
import { PostReactions, type PostReactionsHandle, type RowBox } from "./PostReactions";
import { usePostLink } from "./postLink";
import { PostShareSheet, usePostReader, usePostSendable } from "./PostShareSheet";
import { isSleepPost } from "./sleepPost";

/** A member's recipe posted (TASK-564 part C2): «Share» only sends it to a
 * friend. The shared type of a post's `source` names only a run's. */
function isRecipePost(post: { source?: string | null }): boolean {
  return post.source === RECIPE_SOURCE;
}

/** A «Prevention» routine done (TASK-634 part D), by its source alone: one
 * whose content this version cannot read is not shared either. */
function isPreventionPost(post: { source?: string | null }): boolean {
  return post.source === PREVENTION_SOURCE;
}

/** The actions' icons, from Lucide (ISC, assets/ui/icons/LICENSE-lucide.txt)
 * as the bar's are (TASK-444): white, coloured by `tintColor`. Emoji in
 * colours stood here, beside the bar's thin lines. */
const ICONS = {
  like: require("../../assets/ui/icons/heart.png"),
  comment: require("../../assets/ui/icons/message-circle.png"),
  share: require("../../assets/ui/icons/share.png"),
  editRun: require("../../assets/ui/icons/pencil.png"),
} satisfies Record<string, ImageSourcePropType>;

/**
 * A member's drawing as its post shows it. What the card has is already cut
 * (ADR-0114), and the post cuts it again: nothing but less leaves the phone.
 * No key: this picture is not kept as the post of a run of the account.
 */
export function postOfDrawing({ drawing }: Pick<ShownPost, "drawing">): PostRun {
  return {
    key: null,
    // A swim in a pool reads its lengths by it (TASK-400 part C).
    drawingId: drawing.id,
    title: drawing.title,
    // Its day, under the title on the poster (TASK-450).
    startedAt: drawing.started_at,
    track: drawing.track_preview,
    distanceM: drawing.distance_m,
    durationMs: drawing.duration_s * 1000,
    ...(drawing.activity === undefined ? {} : { activity: drawing.activity }),
    ...(drawing.rotation_deg == null ? {} : { rotationDeg: drawing.rotation_deg }),
  };
}

/** What «Photo with track» needs from a post (TASK-525, ADR-0422): who ran
 * it, written on the photo, and the run, made when it is touched. */
export type TrackPhotoOf = { username: string; run: () => PostRun };

/**
 * Whether «Share» offers «Photo with track» on `post`, and for whom: a post
 * with a line, one's own always; another's only while its owner leaves
 * «Photos of my activities» on (`track_photo`, the user's choices of
 * 2026-11-29: «Everyone» and «Followers» posts alike). Who sees the post at
 * all is already the Feed's rule. The run is made only when it is touched.
 */
export function trackPhotoOf(post: ShownPost, mine: boolean): TrackPhotoOf | null {
  const { drawing } = post;
  if (drawing.track_preview.length < 2 || isTrackless(drawing.activity)) {
    return null;
  }
  if (!mine && drawing.track_photo !== true) {
    return null;
  }
  return { username: drawing.author.username, run: () => postOfDrawing(post) };
}

type Props = {
  post: ShownPost;
  /** One's own post: «Share» has «Poster and video» too. A drawing of
   * somebody else leaves the app as a picture only with a consent nobody
   * has asked for (TASK-355, the user's choice): it is sent to a friend, as
   * a pointer (TASK-455). */
  mine: boolean;
  /** «Edit & run»; none, no button (on the snow, at the gym, no line). */
  onEditRun?: () => void;
  /** For the picture of the post, drawn by who draws this row: two taps on
   * it are the super like (TASK-454 part B). */
  reactionsHandle?: Ref<PostReactionsHandle>;
};

/**
 * The four actions of a post (TASK-410, ADR-0340), the same in the card of
 * «Feed» (part F) and at the foot of its page (part B): «Like» opens the
 * six reactions in a bar that hangs over the row and moves nothing (there
 * is no 👍 among them: the user's choice, 2026-11-08), «Comment» the
 * comments with how many there are, «Share» a small sheet (TASK-455, the
 * user's choice of 2026-11-12: «Send to a friend», and on one's own post
 * «Poster and video»), «Edit & run» its line to change and run, in yellow:
 * what the post leads to. Beside the card's button and not inside it, or a
 * screen reader would never reach them.
 *
 * «Like» says what is there (TASK-454, the user's choices of 2026-11-11):
 * one's own reaction in place of the heart, its word in bold, and how many
 * reactions the post has, as «Comment» does. A super like's comment is one
 * of the post's comments, so they are read again once it went.
 */
export function PostActions({ post, mine, onEditRun, reactionsHandle }: Props) {
  const [reacting, setReacting] = useState(false);
  // Where the row is on the screen, asked at each «Like»: the bar hangs
  // over it, in a Modal of its own.
  const row = useRef<View>(null);
  const [rowBox, setRowBox] = useState<RowBox | null>(null);
  const [commenting, setCommenting] = useState(false);
  // The comments' sheet is made at the first «Comment», and kept: a card in
  // «Feed» does not carry one it never opens.
  const [commented, setCommented] = useState(false);
  // The sheet of «Share» is made at the first «Share», and kept, as the
  // comments' is. On somebody else's post it has only «Send to a friend»:
  // without the messages there would be nothing in it, so no «Share».
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const sendable = usePostSendable();
  const recipe = isRecipePost(post.drawing);
  const trackPhoto = trackPhotoOf(post, mine);
  // «Share link» (TASK-455 part E): only on a post the API says has a link,
  // and on none of one's own once «Links to my posts» is off.
  const link = usePostLink(post.drawing, mine, usePostReader());
  // What the page of the Feed already counts (TASK-355 part B): the card
  // asks nothing more until its comments open or a super like goes; an API
  // of before, the search and the contests say nothing, and it asks as before.
  const told = post.drawing.comments;
  const [superLiked, setSuperLiked] = useState(false);
  const comments = useDrawingComments(
    post.drawing.id,
    told !== undefined && !commented && !superLiked,
  );
  const commentTotal = comments.status === "ready" ? comments.total : (told ?? 0);
  const commentCount = commentTotal > 0 ? ` · ${commentTotal}` : "";
  const reactions = useDrawingReactions(post.drawing.id, post.drawing.reactions);
  const reactionsReady = reactions.status === "ready";
  const reaction = reactionsReady ? reactions.mine : null;
  const reactionCount = reactionsReady ? reactions.total : 0;
  const beat = useReactionBeat(reaction, reactionsReady);

  function onLike() {
    // Nobody signed in, an API without reactions, no answer yet: no bar.
    if (!reactionsReady) {
      return;
    }
    // Asked again each time: the card has scrolled since the last.
    setRowBox(null);
    row.current?.measureInWindow((x, y, width) => setRowBox({ x, y, width }));
    setReacting(true);
  }

  return (
    <>
      <View ref={row} style={styles.actions} collapsable={false} testID="feed-actions">
        <Action
          icon={ICONS.like}
          // The heart in red on every post (TASK-523 F2, the user's choice
          // of 2026-12-02); one's own reaction comes in its place with a beat.
          iconColour={color.hue.red}
          mark={
            reaction === null ? undefined : (
              <Animated.View
                style={{ transform: [{ scale: beat }] }}
                testID="post-like-beat"
              >
                <ReactionMark kind={reaction} side={ICON_SIZE} />
              </Animated.View>
            )
          }
          label={`${t("Like")}${reactionCount > 0 ? ` · ${reactionCount}` : ""}`}
          // The word and the number are for the eye; a screen reader hears
          // which reaction is one's own, and how many there are.
          spoken={
            reaction === null
              ? t("Like")
              : t("Your reaction: {name}", { name: reactionName(reaction) })
          }
          spokenValue={
            reactionCount > 0
              ? tPlural(reactionCount, "{count} reaction", "{count} reactions")
              : undefined
          }
          onPress={onLike}
          expanded={reacting}
          bold={reaction !== null}
          count={reactionCount}
          testID="post-like"
        />
        {comments.status !== "off" && (
          <Action
            icon={ICONS.comment}
            label={`${t("Comment")}${commentCount}`}
            count={commentTotal}
            onPress={() => {
              setCommented(true);
              setCommenting(true);
            }}
            testID="post-comment"
          />
        )}
        {/* A post of photos only (TASK-312 part C) has no line for a poster or
            a link, and is not sent in a chat: no «Share». The post of a night
            of sleep the same (TASK-467 part E), and a «Prevention» routine
            done (TASK-634 part D): in a chat it would be an empty tile. */}
        {!isPhotoPost(post.drawing) &&
          !isSleepPost(post.drawing) &&
          !isPreventionPost(post.drawing) &&
          // A member's recipe is only sent to a friend (TASK-564, the user's
          // choice 4): it has no line for a poster, a link or a photo, so
          // without the messages there is no «Share», on one's own too.
          (recipe
            ? sendable
            : mine || sendable || link !== null || trackPhoto !== null) && (
            <Action
              icon={ICONS.share}
              label={t("Share")}
              onPress={() => {
                setShared(true);
                setSharing(true);
              }}
              testID="post-share"
            />
          )}
        {onEditRun !== undefined && (
          <Action
            icon={ICONS.editRun}
            label={t("Edit & run")}
            onPress={onEditRun}
            strong
            testID="post-edit-run"
          />
        )}
      </View>
      {reactions.problem !== null && (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          {reactions.problem}
        </Text>
      )}
      <PostReactions
        reactions={reactions}
        open={reacting}
        row={rowBox}
        onClose={() => setReacting(false)}
        onSuperLiked={() => {
          // Its comment is one of the post's: read them, now or again.
          setSuperLiked(true);
          comments.reload();
        }}
        handle={reactionsHandle}
      />
      {commented && (
        <CommentsSheet
          visible={commenting}
          comments={comments}
          onClose={() => setCommenting(false)}
        />
      )}
      {shared && (
        <PostShareSheet
          visible={sharing}
          post={postOfFeed(post.drawing)}
          poster={mine && !recipe ? () => postOfDrawing(post) : undefined}
          link={recipe ? null : link}
          trackPhoto={recipe ? null : trackPhoto}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
}

/** How much the reaction grows on its beat, and how long each half lasts. */
export const BEAT_SCALE = 1.18;
export const BEAT_MS = 160;

/**
 * The beat of one's own reaction when it changes (TASK-523 F2): it grows and
 * goes back, as a heart beats. Not when the card's reactions come with one
 * already left (`ready`: they have been read), and never with «Reduce
 * Motion».
 */
function useReactionBeat(kind: string | null, ready: boolean): Animated.Value {
  const still = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  // What was read first, then each one left; undefined until read.
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    if (seen.current === undefined || seen.current === kind) {
      seen.current = kind;
      return undefined;
    }
    seen.current = kind;
    if (kind === null || still) {
      scale.setValue(1);
      return undefined;
    }
    const beating = Animated.sequence([
      Animated.timing(scale, {
        toValue: BEAT_SCALE,
        duration: BEAT_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: BEAT_MS,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    beating.start();
    return () => beating.stop();
  }, [kind, ready, scale, still]);
  return scale;
}

type ActionProps = {
  /** Drawn over the word, hidden from a screen reader: the word says it. */
  icon: ImageSourcePropType;
  /** The icon's colour where it has one of its own; the text's if not. */
  iconColour?: string;
  /** Drawn in place of the icon, in its box: one's own reaction on «Like». */
  mark?: ReactNode;
  label: string;
  /** What a screen reader says in place of the word; the word, without. */
  spoken?: string;
  /** And after it, as the button's value: how many there are. */
  spokenValue?: string;
  onPress: () => void;
  expanded?: boolean;
  /** The row's one yellow word: what the post leads to. */
  strong?: boolean;
  /** The word in bold, in its own colour: something of one's own is there. */
  bold?: boolean;
  /** How many there are: the black-and-yellow look writes it by the icon. */
  count?: number;
  testID: string;
};

function Action(props: ActionProps) {
  // The black-and-yellow look has its own (TASK-666 part C1, ADR-0485).
  return BLACK_YELLOW_ON ? <LookAction {...props} /> : <PlainAction {...props} />;
}

function PlainAction({
  icon,
  iconColour,
  mark,
  label,
  spoken = label,
  spokenValue,
  onPress,
  expanded,
  strong = false,
  bold = false,
  testID,
}: ActionProps) {
  return (
    <Tap
      style={styles.action}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      {...(spokenValue === undefined
        ? {}
        : { accessibilityValue: { text: spokenValue } })}
      {...(expanded === undefined ? {} : { accessibilityState: { expanded } })}
      testID={testID}
    >
      {mark === undefined ? (
        <Image
          source={icon}
          style={[
            styles.icon,
            iconColour !== undefined && { tintColor: iconColour },
            strong && styles.iconStrong,
          ]}
          accessible={false}
          importantForAccessibility="no"
          testID={`${testID}-icon`}
        />
      ) : (
        <View
          style={styles.mark}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          testID={`${testID}-mark`}
        >
          {mark}
        </View>
      )}
      <Text
        style={[styles.label, strong && styles.labelStrong, bold && styles.labelBold]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Tap>
  );
}

/** The side of an action's icon, in points: the size its PNG is drawn at. */
const ICON_SIZE = 22;

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
  },
  problem: {
    paddingBottom: space.sm,
    color: color.error,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  action: {
    flex: 1,
    minHeight: MIN_TAP_SIZE + space.md,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    tintColor: color.text,
  },
  iconStrong: {
    tintColor: color.accent,
  },
  // The icon's own box: the row is as tall with a reaction as without.
  mark: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...font.detail,
    color: color.text,
  },
  labelStrong: {
    color: color.accent,
    fontWeight: fontWeight.semibold,
  },
  labelBold: {
    fontWeight: fontWeight.semibold,
  },
});
