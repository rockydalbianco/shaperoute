import {
  type FeedFilter,
  isPhotoPost,
  type MuwRoute,
  type StylePost as StylePostBody,
} from "@shaperoute/shared-types";
import { type ReactElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewToken,
} from "react-native";
import type { NativeAd } from "react-native-google-mobile-ads";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { feedAds } from "../ads/admob";
import type { FeedAds } from "../ads/feedAds";
import { useFeedAds } from "../ads/useFeedAds";
import { FeedContest } from "../contest/FeedContest";
import { useContest } from "../contest/useContest";
import { AddToFeed } from "../feed/AddToFeed";
import { onPlanPostsSent, usePlanPostOutbox } from "../feed/PlanPostFlow";
import { useRoutinePostsInFeed } from "../feed/RoutinePostFlow";
import { FeedAd } from "../feed/FeedAd";
import { FeedMapShooter } from "../feed/FeedMaps";
import { drawingHeight, FeedPost } from "../feed/FeedPost";
import { isShown, type ShownPost, shownPost } from "../feed/feedPosts";
import { PhotoFeedPost } from "../feed/PhotoFeedPost";
import { PhotoPostPage } from "../feed/PhotoPostPage";
import { PostPage } from "../feed/PostPage";
import { SleepFeedPost } from "../feed/SleepFeedPost";
import { isSleepPost } from "../feed/sleepPost";
import { SleepPostDetailPage } from "../feed/SleepPostDetailPage";
import { loadFeedTab, saveFeedTab } from "../feed/feedTabChoice";
import { type FeedTab, feedTabName, FeedTabs } from "../feed/FeedTabs";
import { FeedSkeleton } from "../feed/FeedSkeleton";
import type { SamplePost } from "../feed/sampleFeed";
import { type FeedItem, feedWithAds } from "../feed/feedWithAds";
import { type Feed, type FeedShown, useFeed } from "../feed/useFeed";
// MuW Style (TASK-384, ADR-0326): its posts in «All» and its lens.
import { feedWithStyle, type StyleItem } from "../feed/feedWithStyle";
import { useStyleInFeed } from "../feed/styleInFeedChoice";
import { StyleLens } from "../feed/StyleLens";
import { StylePost } from "../feed/StylePost";
import { useStylePosts } from "../feed/useStylePosts";
// The routes MuW drew (TASK-365, ADR-0310): in «All», one row in 6 at most.
import { feedWithMuw, type MuwItem } from "../feed/feedWithMuw";
import { MuwPost } from "../feed/MuwPost";
import { MUW_ROUTES_IN_FEED } from "../feed/muwInFeed";
import { useMuwRoutes } from "../feed/useMuwRoutes";
import { GroupRunsRow, useGroupRuns } from "../groupRuns/GroupRunsRow";
import { t } from "../i18n";
import { LivesRow } from "../liveShare/LivesRow";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { usePeopleDoor } from "../social/peopleDoor";
import { onPhotoPostsSent, usePhotoPostOutbox } from "../social/usePhotoPostOutbox";
import { color, font, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { EmptyState } from "../ui/EmptyState";
import { HEART } from "../ui/outlines";
import { Tap } from "../ui/Tap";
import { useHeaderScroll } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { useScrollToTopOnReselect } from "../tabs/tabReselect";

type Props = {
  /** An example drawing was tapped: its route goes on the map. */
  onOpen: (post: SamplePost) => void;
  /** A route MuW drew was tapped: it goes on the map, as one of «Explore». */
  onOpenMuw?: (route: MuwRoute) => void;
  /** «Record now» of the «+» (TASK-481): a recording starts, as from
   * «Draw»; without it the «+» has no «Record now». */
  onRecord?: () => void;
  /** «Log in» of the empty «All» without an account (TASK-509): the
   * profile's page opens, where one logs in; without it, no button. */
  onLogIn?: () => void;
  /** «Feed» is the page on the screen. Built behind «Draw» at the start, it
   * asks for no ad (and no consent), and no drawings, until it is
   * (TASK-235, TASK-118). */
  active?: boolean;
  /** The ad network: AdMob in a build of the app, none in Expo Go. */
  ads?: FeedAds;
};

/** A row of the list: a member's drawing, or an example. */
type Post = SamplePost | ShownPost;
type Item = FeedItem<Post, NativeAd> | StyleItem | MuwItem;

/** How far from the end of the list, in screens, the next page is asked. */
const MORE_AT_SCREENS = 1;

/** The rows of a tab: only the members' real drawings. The made-up examples
 * of ADR-0127 are gone (the user's choice, 2026-11-22): without an account,
 * or while nobody has published anything, the tab says so instead. */
function postsOf(shown: FeedShown): readonly Post[] {
  return shown.kind === "ready" ? shown.posts.map(shownPost) : NO_POSTS;
}

const NO_POSTS: readonly Post[] = [];

/**
 * «Feed», the page at the left of «Draw» (TASK-154): the drawings the
 * members publish (TASK-118, ADR-0227), in two tabs (TASK-362, ADR-0308):
 * «All», what everyone may see, and «Following», the account's own and those
 * of the people it follows, the last published first in both. Each tab keeps
 * its own list, read and place: both stay built, and the one not on the
 * screen is only hidden. The last tab chosen opens again. A pull reads the
 * open tab again, the end of its list reads more. Without an account there
 * are no tabs, only «All». While nobody has published anything the account
 * may see, «All» says so, and without an account it asks to log in: the
 * made-up examples of TASK-156 (ADR-0127) are no longer shown (the user's
 * choice, 2026-11-22). Under each line is the map of
 * its streets (TASK-162): a picture, taken by a map page that the list
 * covers. A tap on a member's drawing opens it whole on the map, with its
 * reactions and comments, as from a profile (TASK-117). The search that was its lens is at the top
 * of «Explore» since TASK-367 part B; above the drawings of «All»,
 * while the API has a contest, its card (TASK-299, docs/CONCORSI.md §7),
 * asked with the feed and with each pull; under the «Live» row, with an
 * account, the row «Group runs» (TASK-309 part B2, docs/EVENTI.md §5),
 * only with one to show and asked again with each pull. Between the drawings, one ad every
 * 5 (TASK-235, ADR-0198). While the API has MuW Style posts (TASK-384,
 * ADR-0326), one row in 8 of «All» at most is one of them, unless «Settings»
 * turned them off, and a third tab, «Style», has them all; without an
 * account the tabs are then «All» and «Style». While the API has routes MuW
 * drew (TASK-365, ADR-0310), one row in 6 of «All» at most is one of them;
 * a tap opens it on the map. At the right of the
 * bar, with an account, a «+» lists what can be added (TASK-481): a
 * recording started now, an activity from a file (TASK-476) or a
 * post of photos only (TASK-312 part C), whose card and page are their own
 * (PhotoFeedPost, PhotoPostPage); once one reaches the API, the open tabs
 * read again.
 */
export function FeedScreen({
  onOpen,
  onOpenMuw,
  onRecord,
  onLogIn,
  active = true,
  ads = feedAds(),
}: Props) {
  const insets = useSafeAreaInsets();
  // The lists go on under the tab bar: its room at their end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const { width } = useWindowDimensions();
  const cardWidth = width - 2 * space.lg;
  const [chosen, setChosen] = useState(loadFeedTab);
  // Built the first time it is opened, and kept from then on.
  const [opened, setOpened] = useState(chosen === "following");
  // An API before the tabs ignores `filter` (TASK-362): the app shows the feed
  // it sends, as before, without tabs, until the server is updated. «All»
  // then reads in place of «Following», even when that was the choice.
  const following = useFeed(active && chosen === "following", "following");
  const olderApi = (shown: FeedShown) =>
    shown.kind === "ready" && shown.filtered === false;
  // MuW Style: the lens only while the API has a post (TASK-384).
  const stylePosts = useStylePosts(active);
  const withStyle = stylePosts.length > 0;
  const styleInFeed = useStyleInFeed();
  // The routes MuW drew: none while they are off (TASK-430), not even asked.
  const fetchedMuw = useMuwRoutes(active && MUW_ROUTES_IN_FEED);
  const muwRoutes = MUW_ROUTES_IN_FEED ? fetchedMuw : NO_MUW;
  const [styleOpened, setStyleOpened] = useState(chosen === "style");
  const all = useFeed(
    active &&
      (chosen === "all" ||
        (chosen === "style" && !withStyle) ||
        olderApi(following.shown)),
    "all",
  );
  const tabsKnown = !olderApi(following.shown) && !olderApi(all.shown);
  const signedIn = all.signedIn;
  const withFollowing = signedIn && tabsKnown;
  const withTabs = withFollowing || withStyle;
  // The «+» of the bar: an account. «Photos only» needs no file picker.
  const withAdd = signedIn;
  // The posts of photos only and the gym plans posted (TASK-485) left on
  // the phone go from here, the page always built; once one reaches the
  // API the tabs read again.
  usePhotoPostOutbox();
  usePlanPostOutbox();
  const refreshAll = all.refresh;
  const refreshFollowing = following.refresh;
  useEffect(
    () =>
      onPhotoPostsSent(() => {
        refreshAll();
        refreshFollowing();
      }),
    [refreshAll, refreshFollowing],
  );
  useEffect(
    () =>
      onPlanPostsSent(() => {
        refreshAll();
        refreshFollowing();
      }),
    [refreshAll, refreshFollowing],
  );
  // The stretching routines posted (TASK-466 part EB), the same way.
  useRoutinePostsInFeed(refreshAll, refreshFollowing);
  // Without an account there is no «Following»; the choice waits for the next one.
  const tab: FeedTab =
    (chosen === "following" && !withFollowing) || (chosen === "style" && !withStyle)
      ? "all"
      : chosen;
  const { open, openProblem } = useDrawingsDoor();
  const { open: findPeople } = usePeopleDoor();
  const contest = useContest(active);
  // The row «Group runs» (TASK-309 part B2): with an account only.
  const groupRuns = useGroupRuns(active && signedIn);
  const onChoose = useCallback((next: FeedTab) => {
    setChosen(next);
    saveFeedTab(next);
    if (next === "following") {
      setOpened(true);
    }
    if (next === "style") {
      setStyleOpened(true);
    }
  }, []);
  const onRefreshAll = useCallback(() => {
    all.refresh();
    contest.refresh();
    groupRuns.refresh();
  }, [all, contest, groupRuns]);
  const problem =
    openProblem !== null ? (
      <Text style={styles.problem} accessibilityRole="alert">
        {openProblem}
      </Text>
    ) : null;
  // The page of a member's post, over the feed (TASK-410, ADR-0340).
  const [page, setPage] = useState<ShownPost | null>(null);
  const shared = {
    active,
    ads,
    cardWidth,
    insetBottom: insets.bottom + barRoom,
    openPost: setPage,
    onOpen,
  };
  return (
    <View style={StyleSheet.absoluteFill}>
      <FeedMapShooter width={cardWidth} height={drawingHeight(cardWidth)} />
      <View style={[StyleSheet.absoluteFill, styles.screen]}>
        {/* The tabs, with an account (TASK-362). */}
        {(withTabs || withAdd) && (
          <View style={[styles.bar, { paddingTop: insets.top + space.lg }]}>
            {withTabs ? (
              <FeedTabs
                tab={tab}
                onChoose={onChoose}
                following={withFollowing}
                style={withStyle}
              />
            ) : (
              <View style={styles.barSpace} />
            )}
            {/* «Add to Feed», with an account (TASK-476, TASK-481). */}
            {withAdd && (
              <AddToFeed
                onRecord={onRecord}
                onSleepPost={() => {
                  refreshAll();
                  refreshFollowing();
                }}
                onActivityPosted={() => {
                  refreshAll();
                  refreshFollowing();
                }}
              />
            )}
          </View>
        )}
        <FeedList
          {...shared}
          tab="all"
          feed={all}
          visible={tab === "all"}
          stylePosts={styleInFeed ? stylePosts : NO_STYLE}
          muwRoutes={muwRoutes}
          onOpenMuw={onOpenMuw}
          onRefresh={onRefreshAll}
          header={
            <View style={styles.header}>
              {/* The blocks of the head come in one after the other
                  (TASK-523 F2, `ui/Cascade`); a block that is not there
                  leaves no room. */}
              {contest.contest !== null && (
                <Cascade index={0}>
                  <FeedContest
                    contest={contest.contest}
                    mine={contest.mine}
                    width={cardWidth}
                    onOpen={signedIn ? open : undefined}
                  />
                </Cascade>
              )}
              {/* The «Live» row (TASK-468 part B2a): one's own and the
                  followed accounts' lives. */}
              {signedIn && (
                <Cascade index={1}>
                  <LivesRow active={active} />
                </Cascade>
              )}
              {/* Under «Live» (TASK-309 part B2, the user's choice 1). */}
              {signedIn && groupRuns.runs.length > 0 && (
                <Cascade index={2}>
                  <GroupRunsRow runs={groupRuns.runs} />
                </Cascade>
              )}
              {problem}
            </View>
          }
          empty={
            !signedIn ? (
              <EmptyState
                outline={HEART}
                title={feedTabName("all")}
                message={t("Log in from Profile to see the activities.")}
                action={onLogIn && { label: t("Log in"), onPress: onLogIn }}
                testID="feed-log-in"
              />
            ) : all.shown.kind === "ready" ? (
              <EmptyState
                outline={HEART}
                title={feedTabName("all")}
                message={t("Nobody has published anything yet.")}
                // The first thing to do about it (TASK-509): as the «+»'s.
                action={onRecord && { label: t("Record now"), onPress: onRecord }}
                testID="feed-no-posts-all"
              />
            ) : null
          }
        />
        {withFollowing && opened && (
          <FeedList
            {...shared}
            tab="following"
            feed={following}
            visible={tab === "following"}
            onRefresh={following.refresh}
            header={
              <View style={styles.header}>
                {following.shown.kind === "ready" &&
                  following.shown.followsAnyone === false &&
                  following.shown.posts.length > 0 && (
                    <View style={styles.nudge} testID="feed-follow-nudge">
                      <Text style={styles.nudgeText}>
                        {t("Follow people to see their drawings here.")}
                      </Text>
                      <Tap
                        style={styles.quietButton}
                        onPress={findPeople}
                        accessibilityRole="button"
                      >
                        <Text style={styles.quietButtonText}>
                          {t("Find people to follow")}
                        </Text>
                      </Tap>
                    </View>
                  )}
                {problem}
              </View>
            }
            empty={
              following.shown.kind === "ready" ? (
                following.shown.followsAnyone === false ? (
                  <EmptyState
                    outline={HEART}
                    title={feedTabName("following")}
                    message={t("Follow people to see their drawings here.")}
                    action={{ label: t("Find people to follow"), onPress: findPeople }}
                    testID="feed-no-follows"
                  />
                ) : (
                  <EmptyState
                    outline={HEART}
                    title={feedTabName("following")}
                    message={t(
                      "The people you follow have not published anything yet.",
                    )}
                    testID="feed-no-posts"
                  />
                )
              ) : null
            }
          />
        )}
        {withStyle && styleOpened && (
          <StyleLens
            visible={tab === "style"}
            cardWidth={cardWidth}
            insetBottom={insets.bottom + barRoom}
          />
        )}
      </View>
      {page !== null && isPhotoPost(page.drawing) && (
        <PhotoPostPage post={page} onClose={() => setPage(null)} />
      )}
      {/* The post of a night of sleep has its own page too (TASK-467 part
          E); taken off the Feed there, the open tabs read again. */}
      {page !== null && isSleepPost(page.drawing) && (
        <SleepPostDetailPage
          post={page}
          onClose={() => setPage(null)}
          onRemoved={() => {
            refreshAll();
            refreshFollowing();
          }}
        />
      )}
      {page !== null && !isPhotoPost(page.drawing) && !isSleepPost(page.drawing) && (
        <PostPage
          post={page}
          onClose={() => setPage(null)}
          onMap={() => {
            setPage(null);
            open(page.drawing);
          }}
        />
      )}
    </View>
  );
}

const NO_STYLE: readonly StylePostBody[] = [];
const NO_MUW: readonly MuwRoute[] = [];

type ListProps = {
  tab: FeedFilter;
  feed: Feed;
  /** This tab is the one on the screen: hidden, the list keeps its place. */
  visible: boolean;
  active: boolean;
  ads: FeedAds;
  cardWidth: number;
  insetBottom: number;
  header: ReactElement;
  /** What a tab shows when it has read that it has nothing. */
  empty: ReactElement | null;
  /** The MuW Style posts to put between the drawings: only in «All». */
  stylePosts?: readonly StylePostBody[];
  /** The routes MuW drew, to put between the drawings: only in «All». */
  muwRoutes?: readonly MuwRoute[];
  onOpenMuw?: (route: MuwRoute) => void;
  onRefresh: () => void;
  /** Opens the page of a member's post (TASK-410). */
  openPost: (post: ShownPost) => void;
  onOpen: (post: SamplePost) => void;
};

/** The list of one tab, with its own ads. */
function FeedList({
  tab,
  feed,
  visible,
  active,
  ads,
  cardWidth,
  insetBottom,
  header,
  empty,
  stylePosts = NO_STYLE,
  muwRoutes = NO_MUW,
  onOpenMuw,
  onRefresh,
  openPost,
  onOpen,
}: ListProps) {
  const { shown, signedIn, refreshing, refresh, more } = feed;
  const posts = useMemo(() => postsOf(shown), [shown]);
  const { ads: placed, see } = useFeedAds(posts.length, active && visible, ads);
  const items = useMemo<Item[]>(
    () => feedWithMuw(feedWithStyle(feedWithAds(posts, placed), stylePosts), muwRoutes),
    [posts, placed, stylePosts, muwRoutes],
  );
  // The posts that have been on the screen: an ad never goes where the user
  // is looking.
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<Item>[] }) => {
      for (const { item } of viewableItems) {
        if (item.kind === "post") {
          see(item.index);
        }
      }
    },
    [see],
  );
  // Its tab touched again: back to the newest drawings (TASK-367).
  const scroll = useScrollToTopOnReselect<FlatList<Item>>(visible);
  // The header turns to glass as the list scrolls (TASK-469 A5c-2).
  const headerScroll = useHeaderScroll(visible);
  return (
    <View style={visible ? styles.list : styles.hidden}>
      <FlatList<Item>
        ref={scroll}
        {...headerScroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insetBottom + space.xl },
        ]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          shown.kind === "loading" ? (
            // The shape of the cards to come (TASK-355 part B), not a spinner.
            <FeedSkeleton />
          ) : shown.kind === "failed" ? (
            <EmptyState
              outline={HEART}
              title={feedTabName(tab)}
              message={t("Couldn't load the Feed.")}
              action={{ label: t("Try again"), onPress: refresh }}
              testID="feed-failed"
            />
          ) : (
            empty
          )
        }
        ListFooterComponent={
          shown.kind === "ready" && shown.moreFailed === true ? (
            <View style={styles.moreFailed} testID="feed-more-failed">
              <Text style={styles.nudgeText}>{t("Couldn't load the Feed.")}</Text>
              <Tap style={styles.quietButton} onPress={more} accessibilityRole="button">
                <Text style={styles.quietButtonText}>{t("Try again")}</Text>
              </Tap>
            </View>
          ) : null
        }
        refreshControl={
          signedIn ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={color.textMuted}
            />
          ) : undefined
        }
        onEndReached={visible ? more : undefined}
        onEndReachedThreshold={MORE_AT_SCREENS}
        data={items}
        keyExtractor={(item) =>
          item.kind === "post"
            ? item.post.id
            : item.kind === "style"
              ? `style-${item.style.id}`
              : item.kind === "muw"
                ? `muw-${item.route.id}`
                : `ad-${item.slot}`
        }
        renderItem={({ item }) =>
          item.kind === "style" ? (
            <StylePost post={item.style} width={cardWidth} />
          ) : item.kind === "muw" ? (
            <MuwPost
              route={item.route}
              width={cardWidth}
              onOpen={(route) => onOpenMuw?.(route)}
            />
          ) : item.kind === "post" &&
            isShown(item.post) &&
            isPhotoPost(item.post.drawing) ? (
            <PhotoFeedPost
              post={item.post}
              width={cardWidth}
              onOpen={() => isShown(item.post) && openPost(item.post)}
            />
          ) : item.kind === "post" &&
            isShown(item.post) &&
            isSleepPost(item.post.drawing) ? (
            <SleepFeedPost
              post={item.post}
              onOpen={() => isShown(item.post) && openPost(item.post)}
            />
          ) : item.kind === "post" ? (
            <FeedPost
              post={item.post}
              width={cardWidth}
              onOpen={() =>
                isShown(item.post) ? openPost(item.post) : onOpen(item.post)
              }
            />
          ) : ads.views === null ? null : (
            <FeedAd ad={item.ad} views={ads.views} width={cardWidth} />
          )
        }
        onViewableItemsChanged={onViewableItemsChanged}
        testID={tab === "all" ? "feed-list" : "feed-list-following"}
        // A drawing is a hundred views: a few at a time, the others as they come.
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  barSpace: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  hidden: {
    display: "none",
  },
  header: {
    gap: space.md,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  nudge: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  nudgeText: {
    ...font.body,
    color: color.textMuted,
  },
  moreFailed: {
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.lg,
  },
  quietButton: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  quietButtonText: {
    ...font.label,
    color: color.text,
  },
});
