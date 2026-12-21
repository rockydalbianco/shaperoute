import { isPhotoPost, type MuwRoute } from "@shaperoute/shared-types";
import { memo } from "react";
import type { NativeAd } from "react-native-google-mobile-ads";

import type { AdViews } from "../ads/feedAds";
import { FeedAd } from "./FeedAd";
import { FeedPost } from "./FeedPost";
import type { FeedItem } from "./feedWithAds";
import type { MuwItem } from "./feedWithMuw";
import type { StyleItem } from "./feedWithStyle";
import { isShown, type ShownPost } from "./feedPosts";
import { MuwPost } from "./MuwPost";
import { PhotoFeedPost } from "./PhotoFeedPost";
import type { SamplePost } from "./sampleFeed";
import { SleepFeedPost } from "./SleepFeedPost";
import { isSleepPost } from "./sleepPost";
import { StylePost } from "./StylePost";

/** A row of «Feed»: a member's drawing, or an example. */
export type FeedRowPost = SamplePost | ShownPost;
export type FeedRowItem = FeedItem<FeedRowPost, NativeAd> | StyleItem | MuwItem;

type Props = {
  item: FeedRowItem;
  width: number;
  /** The ad network's views: null where there is none. */
  adViews: AdViews | null;
  /** A post was tapped: a member's opens its page, an example its route. */
  openPost: (post: FeedRowPost) => void;
  openMuw: (route: MuwRoute) => void;
};

/**
 * One row of «Feed», drawn again only when its own item, the width or the
 * list's handlers change (TASK-557 part C): a post newly scrolled into view
 * leaves the cards already built as they are.
 */
export const FeedRow = memo(function FeedRow({
  item,
  width,
  adViews,
  openPost,
  openMuw,
}: Props) {
  if (item.kind === "style") {
    return <StylePost post={item.style} width={width} />;
  }
  if (item.kind === "muw") {
    return <MuwPost route={item.route} width={width} onOpen={openMuw} />;
  }
  if (item.kind === "ad") {
    return adViews === null ? null : (
      <FeedAd ad={item.ad} views={adViews} width={width} />
    );
  }
  const { post } = item;
  if (isShown(post) && isPhotoPost(post.drawing)) {
    return <PhotoFeedPost post={post} width={width} onOpen={() => openPost(post)} />;
  }
  if (isShown(post) && isSleepPost(post.drawing)) {
    return <SleepFeedPost post={post} onOpen={() => openPost(post)} />;
  }
  return <FeedPost post={post} width={width} onOpen={() => openPost(post)} />;
});

/** The key of a row, the same for the same item. */
export function feedRowKey(item: FeedRowItem): string {
  return item.kind === "post"
    ? item.post.id
    : item.kind === "style"
      ? `style-${item.style.id}`
      : item.kind === "muw"
        ? `muw-${item.route.id}`
        : `ad-${item.slot}`;
}
