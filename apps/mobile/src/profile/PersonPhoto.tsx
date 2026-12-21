import type { Person } from "@shaperoute/shared-types";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";

import { type PersonPicture, personPhotoUri } from "../api/people";
import { color, radius } from "../theme/tokens";
import { Avatar } from "./Avatar";

type Props = {
  /** Who it is: the first letter, or the picture in base64, stands for them. */
  person: Person;
  /** The side of the circle. */
  size: number;
  /**
   * Their picture at its own address (TASK-556, ADR-0440), from
   * personPhotoSource; null without one, or from a server from before.
   */
  source: PersonPicture | null;
};

/**
 * A member in a circle, in a list or over a conversation. Under: the letter,
 * or the picture in base64 when the server still sends it, as before
 * TASK-556. Over: the picture at its address, when there is one; while it
 * is read, and when it does not come (no network, a block since), what is
 * under shows, as CommentAvatar does for a comment.
 */
export function PersonPhoto({ person, size, source }: Props) {
  // The address that did not answer: another address is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  const shown = source !== null && source.uri !== failed ? source : null;
  return (
    <View style={{ width: size, height: size }}>
      <Avatar name={person.username} size={size} photo={personPhotoUri(person)} />
      {shown !== null && (
        <Image
          source={shown}
          style={[styles.over, { width: size, height: size }]}
          onError={() => setFailed(shown.uri)}
          testID="person-photo"
          // A photo keeps its colours when the phone inverts the screen.
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The circle of `Avatar`, without a ground of its own: what is under shows
  // through until the picture is there.
  over: {
    position: "absolute",
    top: 0,
    left: 0,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.borderStrong,
  },
});
