import type { FeedPost as ApiPost, GroupDetail } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Text, useWindowDimensions } from "react-native";

import { sessionEnded } from "../account/messages";
import { FeedPost } from "../feed/FeedPost";
import { shownPost } from "../feed/feedPosts";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { color, space } from "../theme/tokens";
import { fetchGroupActivity } from "./groupsApi";
import { GroupSubPage, LineButton, subStyles, useListBottom } from "./GroupSubPage";
import { groupProblem } from "./groupText";

type Listed = { posts: ApiPost[]; next: string | null };

type Props = {
  group: GroupDetail;
  onBack: () => void;
  onOpenPost: (post: ApiPost) => void;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * All the recent activity of a group (TASK-537, O13): the group's page
 * shows the first three posts; «See all activity» opens the rest here,
 * page after page, drawn as they are seen.
 */
export function GroupActivity({ group, onBack, onOpenPost, fetchFn, apiKey }: Props) {
  const { width } = useWindowDimensions();
  const { apiUrl, account } = useFollowsDoor();
  const { state } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [listed, setListed] = useState<Listed | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const loadingMore = useRef(false);
  const listBottom = useListBottom();
  const cardWidth = width - 2 * space.lg;

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGroupActivity(apiUrl, token, group.id, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setListed(outcome.value);
          return;
        }
        if (sessionEnded(outcome)) {
          account.sessionEnded(token);
        }
        setProblem(groupProblem(outcome));
      },
    );
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, fetchFn, group.id, token]);

  async function more() {
    if (
      apiUrl === null ||
      token === null ||
      listed === null ||
      listed.next === null ||
      loadingMore.current
    ) {
      return;
    }
    loadingMore.current = true;
    const outcome = await fetchGroupActivity(
      apiUrl,
      token,
      group.id,
      { fetchFn, key: apiKey },
      { cursor: listed.next },
    );
    loadingMore.current = false;
    if (outcome.kind === "ok") {
      const seen = new Set(listed.posts.map((post) => post.id));
      setListed({
        posts: [...listed.posts, ...outcome.value.posts.filter((p) => !seen.has(p.id))],
        next: outcome.value.next,
      });
    } else {
      setProblem(groupProblem(outcome));
    }
  }

  return (
    <GroupSubPage
      title={t("Recent activity")}
      onBack={onBack}
      testID="group-activity"
      scrolls={false}
    >
      <FlatList
        data={listed?.posts ?? []}
        keyExtractor={(post) => post.id}
        contentContainerStyle={listBottom}
        onEndReached={() => void more()}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <>
            {listed === null && problem === null && (
              <ActivityIndicator color={color.textMuted} />
            )}
            {problem !== null && (
              <Text style={subStyles.problem} accessibilityRole="alert">
                {problem}
              </Text>
            )}
            {listed !== null && listed.posts.length === 0 && listed.next === null && (
              <Text style={subStyles.empty}>
                {t("No activity in the last 14 days.")}
              </Text>
            )}
          </>
        }
        renderItem={({ item }) => (
          <FeedPost
            post={shownPost(item)}
            width={cardWidth}
            onOpen={() => onOpenPost(item)}
          />
        )}
        ListFooterComponent={
          listed !== null && listed.next !== null ? (
            <LineButton
              label={t("More")}
              onPress={() => void more()}
              testID="activity-more"
            />
          ) : null
        }
      />
    </GroupSubPage>
  );
}
