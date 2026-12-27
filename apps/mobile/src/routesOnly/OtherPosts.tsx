import type { Drawing, FeedPost } from "@shaperoute/shared-types";
import { isPhotoPost, PLAN_SOURCE, ROUTINE_SOURCE } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { accountProblem, sessionEnded } from "../account/messages";
import { fetchOtherDrawings, isRunActivity } from "../api/drawings";
import { isGymPlanPosted } from "../api/planPosts";
import { isStretchRoutinePosted } from "../api/stretchRoutines";
import { type ShownPost, shownPost } from "../feed/feedPosts";
import { PhotoPostPage } from "../feed/PhotoPostPage";
import { PlanPostDetail } from "../feed/PlanPostDetail";
import { onPlanPostsSent } from "../feed/PlanPostFlow";
import { PostPage } from "../feed/PostPage";
import { RoutinePostDetail } from "../feed/RoutinePostDetail";
import { onRoutinePostsSent } from "../feed/RoutinePostFlow";
import { SleepPostDetailPage } from "../feed/SleepPostDetailPage";
import { isSleepPost } from "../feed/sleepPost";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { activityName } from "../social/PublicParts";
import { onPhotoPostsSent } from "../social/usePhotoPostOutbox";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";

type Shown =
  | { kind: "loading" }
  | { kind: "ready"; drawings: Drawing[]; next: string | null }
  | { kind: "failed"; problem: string };

/** How many times it reads on, by itself, to find the first post: somebody
 * with hundreds of runs after the last one still finds it. */
const READS_FOR_THE_FIRST = 10;

/** What a post is, over its day: its sport, or what it shows. Null for one
 * this app has no word for. */
function kindOf(drawing: Drawing): string | null {
  const source: string | undefined = drawing.source;
  if (isPhotoPost(drawing)) {
    return t("Photos only");
  }
  if (isSleepPost(drawing)) {
    return t("Sleep");
  }
  if (source === PLAN_SOURCE) {
    return t("Workout plan");
  }
  if (source === ROUTINE_SOURCE) {
    return t("Stretching routine");
  }
  return isRunActivity(drawing.activity) ? activityName(drawing.activity) : null;
}

/** The page of one of these posts, where its owner deletes it or makes it
 * private. A plan and a routine have their own: they have no run, so the
 * settings of a run's post do not know them. */
function OtherPostPage({
  post,
  onClose,
  onDeleted,
}: {
  post: ShownPost;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { drawing } = post;
  const source: string | undefined = drawing.source;
  if (isPhotoPost(drawing)) {
    return <PhotoPostPage post={post} onClose={onClose} onDeleted={onDeleted} />;
  }
  if (isSleepPost(drawing)) {
    return <SleepPostDetailPage post={post} onClose={onClose} onRemoved={onDeleted} />;
  }
  if (source === PLAN_SOURCE && isGymPlanPosted(drawing.plan)) {
    return (
      <PlanPostDetail
        page="plan"
        plan={drawing.plan}
        mine
        drawingId={drawing.id}
        onCopied={onClose}
        onClose={onClose}
        onDeleted={onDeleted}
      />
    );
  }
  if (source === ROUTINE_SOURCE && isStretchRoutinePosted(drawing.routine)) {
    return (
      <RoutinePostDetail
        open
        routine={drawing.routine}
        mine
        drawingId={drawing.id}
        onClose={onClose}
        onDeleted={onDeleted}
      />
    );
  }
  return <PostPage post={post} onClose={onClose} />;
}

type Props = {
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Other posts» in one's own «My activities», in MuW for routes only: the
 * posts no list shows any more (another sport's, photos, a night of sleep, a
 * plan, a recipe), which are still public for the apps of before. Their owner
 * alone finds them here and opens each on its own page, where it is made
 * private or deleted as always. Nothing when there is none, so nobody else
 * sees a row about it.
 */
export function OtherPosts({ fetchFn, apiKey }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const user = state.status === "signedIn" ? state.session.user : null;
  const token = state.status === "signedIn" ? state.session.token : null;
  const publicId = user?.public_id ?? null;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<Shown>({ kind: "loading" });
  const [more, setMore] = useState(false);
  const [page, setPage] = useState<ShownPost | null>(null);
  // Read again once a page closes: what was deleted there leaves the list.
  const [asked, setAsked] = useState(0);
  // Deleted here: out of the list at once, also while the API is yet to hear.
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);

  const read = useCallback(
    async (cursor: string | null) => {
      if (apiUrl === null || token === null || publicId === null) {
        return null;
      }
      const outcome = await fetchOtherDrawings(apiUrl, token, publicId, cursor, {
        fetchFn,
        key: apiKey,
      });
      if (outcome.kind !== "ok" && sessionEnded(outcome)) {
        onSessionEnded(token);
      }
      return outcome;
    },
    [apiKey, apiUrl, fetchFn, onSessionEnded, publicId, token],
  );

  useEffect(() => {
    let live = true;
    void (async () => {
      let cursor: string | null = null;
      for (let turn = 1; ; turn += 1) {
        const outcome = await read(cursor);
        if (!live || outcome === null) {
          return;
        }
        if (outcome.kind !== "ok") {
          // A list already here stays.
          setShown((was) =>
            was.kind === "ready"
              ? was
              : { kind: "failed", problem: accountProblem(outcome) },
          );
          return;
        }
        const { drawings, next } = outcome.value;
        if (drawings.length > 0 || next === null || turn >= READS_FOR_THE_FIRST) {
          setShown({ kind: "ready", drawings, next });
          return;
        }
        cursor = next;
      }
    })();
    return () => {
      live = false;
    };
  }, [asked, read]);

  // What was deleted has reached the API: the list as it is there now.
  useEffect(() => {
    const again = () => setAsked((n) => n + 1);
    const stop = [
      onPhotoPostsSent(again),
      onPlanPostsSent(again),
      onRoutinePostsSent(again),
    ];
    return () => stop.forEach((one) => one());
  }, []);

  if (user === null || publicId === null || shown.kind !== "ready") {
    // While it comes, or with no network: not a row that may lead nowhere.
    return null;
  }
  const drawings = shown.drawings.filter(({ id }) => !deleted.has(id));
  if (drawings.length === 0 && shown.next === null) {
    return null;
  }

  async function showMore(next: string) {
    setMore(true);
    setProblem(null);
    const outcome = await read(next);
    setMore(false);
    if (outcome === null) {
      return;
    }
    if (outcome.kind !== "ok") {
      setProblem(accountProblem(outcome));
      return;
    }
    setShown((was) => {
      if (was.kind !== "ready") {
        return was;
      }
      const seen = new Set(was.drawings.map(({ id }) => id));
      return {
        kind: "ready",
        drawings: [
          ...was.drawings,
          ...outcome.value.drawings.filter(({ id }) => !seen.has(id)),
        ],
        next: outcome.value.next,
      };
    });
  }

  function openPost(drawing: Drawing) {
    const author = { public_id: publicId ?? "", username: user?.username ?? "" };
    setPage(shownPost({ ...drawing, author } as FeedPost));
  }

  function closePost() {
    setPage(null);
    setAsked((n) => n + 1);
  }

  return (
    <View style={styles.card} testID="other-posts">
      <Tap
        style={styles.head}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        testID="other-posts-open"
      >
        <Text style={styles.title}>{t("Other posts")}</Text>
        <Text style={styles.arrow}>{open ? "⌃" : "⌄"}</Text>
      </Tap>
      {open && (
        <>
          <Text style={styles.note}>
            {t(
              "Posts the Feed no longer shows here. People with an older MuW can still see them: open one to delete it or make it private.",
            )}
          </Text>
          {drawings.map((drawing) => (
            <View key={drawing.id}>
              <Hairline />
              <Tap
                style={styles.row}
                onPress={() => openPost(drawing)}
                accessibilityRole="button"
                testID={`other-post-${drawing.id}`}
              >
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {drawing.title ?? dayLabel(drawing.started_at)}
                </Text>
                <Text style={styles.note}>
                  {[kindOf(drawing), dayLabel(drawing.started_at)]
                    .filter((part) => part !== null)
                    .join(" · ")}
                </Text>
              </Tap>
            </View>
          ))}
          {problem !== null && (
            <Text style={styles.problem} accessibilityRole="alert">
              {problem}
            </Text>
          )}
          {shown.next !== null && (
            <Tap
              style={styles.button}
              onPress={() => void showMore(shown.next ?? "")}
              disabled={more}
              accessibilityRole="button"
              accessibilityState={{ busy: more, disabled: more }}
            >
              <Text style={styles.title}>{t(more ? "Loading…" : "Show more")}</Text>
            </Tap>
          )}
        </>
      )}
      {page !== null && (
        <OtherPostPage
          post={page}
          onClose={closePost}
          onDeleted={() => setDeleted((was) => new Set(was).add(page.drawing.id))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  head: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingVertical: space.sm,
  },
  rowTitle: {
    color: color.text,
    fontSize: fontSize.body,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
