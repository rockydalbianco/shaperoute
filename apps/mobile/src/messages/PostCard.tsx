import type { MessagePostCard } from "@shaperoute/shared-types";
import { Image, StyleSheet, Text, View } from "react-native";

import { RouteThumb } from "../explore/RouteThumb";
import { t } from "../i18n";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { POST_GONE, postByline, postCover, postKind, postTitle } from "./messagePost";

/** The side of a post's line in a message: as a drawing's (MessageMedia). */
export const POST_SIDE = 140;

type Props = {
  /** The card the API answered for who reads; null: not theirs to open. */
  post: MessagePostCard | null;
  /** Where and as whom the cover of a recipe is read (TASK-564 part D):
   * without them the card of a recipe has no picture. */
  apiUrl?: string | null;
  token?: string | null;
  apiKey?: string | null;
};

/**
 * A post in the bubble of a message (TASK-455, ADR-0382): the line of its
 * drawing, what it is called, who published it and how long it is. A tap on
 * the bubble opens the post (ConversationScreen). A post who reads may not
 * open, or one deleted since, says so and is not a button: the API sends no
 * card for it, so nothing of it is here to show.
 *
 * A gym plan or a stretching routine posted (TASK-562) has no line: the
 * card says which it is on top, as its tile in the Feed does, then its
 * title or its name and who published it.
 *
 * A recipe a member published (TASK-564 part D) shows its cover where a
 * run has its line, then its name and «Recipe by ada».
 */
export function PostCard({ post, apiUrl, token, apiKey }: Props) {
  if (post === null) {
    return (
      <Text style={styles.gone} testID="message-post-gone">
        {t(POST_GONE)}
      </Text>
    );
  }
  const title = postTitle(post);
  const kind = postKind(post);
  const cover = postCover(post, apiUrl, token, apiKey);
  return (
    <View style={styles.post} testID="message-post">
      {kind !== null && (
        // Two lines: «PIANO DI ALLENAMENTO» is wider than the card.
        <Text style={styles.kind} numberOfLines={2} testID="message-post-kind">
          {kind.toUpperCase()}
        </Text>
      )}
      {post.preview.length >= 2 && (
        <RouteThumb line={post.preview} width={POST_SIDE} height={POST_SIDE} />
      )}
      {cover !== null && (
        <Image
          style={styles.cover}
          source={cover}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          testID="message-post-cover"
        />
      )}
      {title !== "" && (
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
      )}
      <Text style={styles.detail} numberOfLines={1}>
        {postByline(post)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  post: {
    gap: space.xs,
    maxWidth: POST_SIDE,
  },
  kind: {
    ...font.label,
    color: color.textMuted,
  },
  cover: {
    width: POST_SIDE,
    height: POST_SIDE,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  detail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  gone: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontStyle: "italic",
  },
});
