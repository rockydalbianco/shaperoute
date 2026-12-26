import type { Drawing, FeedPost } from "@shaperoute/shared-types";
import { isPhotoPost } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { accountProblem, sessionEnded } from "../account/messages";
import { fetchOtherDrawings } from "../api/drawings";
import { type ShownPost, shownPost } from "../feed/feedPosts";
import { PhotoPostPage } from "../feed/PhotoPostPage";
import { PostPage } from "../feed/PostPage";
import { SleepPostDetailPage } from "../feed/SleepPostDetailPage";
import { isSleepPost } from "../feed/sleepPost";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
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
    void read(null).then((outcome) => {
      if (!live || outcome === null) {
        return;
      }
      setShown(
        outcome.kind === "ok"
          ? {
              kind: "ready",
              drawings: outcome.value.drawings,
              next: outcome.value.next,
            }
          : { kind: "failed", problem: accountProblem(outcome) },
      );
    });
    return () => {
      live = false;
    };
  }, [asked, read]);

  if (user === null || publicId === null || shown.kind !== "ready") {
    // While it comes, or with no network: not a row that may lead nowhere.
    return null;
  }
  if (shown.drawings.length === 0 && shown.next === null) {
    return null;
  }

  async function showMore(next: string) {
    setMore(true);
    const outcome = await read(next);
    setMore(false);
    if (outcome === null || outcome.kind !== "ok") {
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
          {shown.drawings.map((drawing) => (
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
                <Text style={styles.note}>{dayLabel(drawing.started_at)}</Text>
              </Tap>
            </View>
          ))}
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
      {page !== null &&
        (isPhotoPost(page.drawing) ? (
          <PhotoPostPage post={page} onClose={closePost} />
        ) : isSleepPost(page.drawing) ? (
          <SleepPostDetailPage post={page} onClose={closePost} />
        ) : (
          <PostPage post={page} onClose={closePost} />
        ))}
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
