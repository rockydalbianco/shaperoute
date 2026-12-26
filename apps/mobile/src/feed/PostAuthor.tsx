import type { FeedAuthor } from "@shaperoute/shared-types";
import { Image, StyleSheet, Text, View } from "react-native";

import { authHeaders } from "../api/accounts";
import { keyHeaders } from "../api/apiUrl";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";

/** The side of the author's picture on a card of «Feed». */
const CARD_FACE = MIN_TAP_SIZE - space.sm;
/** And on the page of a post: `AUTHOR_SIDE` of `PostPage`. */
const PAGE_FACE = 40;

type FaceProps = {
  author: FeedAuthor;
  size?: number;
};

/**
 * The picture of who posted, at its own address on the API (TASK-355 part B),
 * read with the token and the key as the photos are; the initial without one.
 */
export function AuthorFace({ author, size = CARD_FACE }: FaceProps) {
  const { apiUrl, account } = useFollowsDoor();
  const { state } = account;
  const face =
    author.photo != null && apiUrl !== null && state.status === "signedIn"
      ? {
          uri: `${apiUrl}${author.photo}`,
          headers: { ...keyHeaders(), ...authHeaders(state.session.token) },
        }
      : null;
  const side = { width: size, height: size };
  return (
    <View style={[styles.avatar, side]}>
      {face === null ? (
        <Text style={styles.initial}>{author.username.charAt(0).toUpperCase()}</Text>
      ) : (
        <Image
          source={face}
          style={[styles.face, side]}
          accessibilityIgnoresInvertColors
          testID="feed-author-photo"
        />
      )}
    </View>
  );
}

type Props = {
  author: FeedAuthor;
  /** Under the name: when, or where. */
  line: string;
  /** Closes the page this is on. */
  onLeave: () => void;
};

/**
 * Who posted, at the top of the page of a post (TASK-679): the picture and
 * the name of its card, and their profile at a tap, as on the card. Somebody
 * else's opens over the page, which stays under it; one's own is a page of
 * the app, under this one, which goes first.
 */
export function PostAuthor({ author, line, onLeave }: Props) {
  const { account, openProfile } = useFollowsDoor();
  const { state } = account;
  const mine =
    state.status === "signedIn" && state.session.user.public_id === author.public_id;
  function onPress() {
    if (mine) {
      onLeave();
    }
    openProfile({
      public_id: author.public_id,
      username: author.username,
      photo: null,
    });
  }
  return (
    <Tap
      style={styles.who}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("{name}'s profile", { name: author.username })}
      testID="post-author"
    >
      <AuthorFace author={author} size={PAGE_FACE} />
      <View style={styles.names}>
        <Text style={styles.user}>{author.username}</Text>
        <Text style={styles.line} numberOfLines={1}>
          {line}
        </Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  face: {
    borderRadius: radius.pill,
  },
  initial: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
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
  line: {
    ...font.detail,
    color: color.textMuted,
  },
});
