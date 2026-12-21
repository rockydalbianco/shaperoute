import { Pressable, StyleSheet, Text } from "react-native";

import { t } from "../i18n";
import { color, fontSize, MIN_TAP_SIZE } from "../theme/tokens";
import {
  type MyTakeoff,
  pressStar,
  type StarOutcome,
  useMyTakeoff,
} from "./myTakeoffs";

/** A star as text, not as an emoji, as the heart of the favorites: the app
 * has no icons for it. */
export const STAR_KEPT = "★︎";
export const STAR_EMPTY = "☆︎";

type Props = {
  /** The takeoff the card shows: its id, name and point as read now. */
  site: MyTakeoff;
  /** What the star did, for the card: «full» shows the limit's line. */
  onPress?: (outcome: StarOutcome) => void;
  testID?: string;
};

/**
 * The star on a takeoff's card (TASK-639 part A): full when the takeoff is
 * among «My takeoffs», empty when not; a press adds or removes it. Only a
 * fact of the pilot's own («it's mine»), never a judgement of the site.
 */
export function MyTakeoffStar({ site, onPress, testID = "my-takeoff-star" }: Props) {
  const kept = useMyTakeoff(site.id) !== null;
  return (
    <Pressable
      style={styles.button}
      onPress={() => {
        const outcome = pressStar(site);
        onPress?.(outcome);
      }}
      accessibilityRole="button"
      accessibilityLabel={t(kept ? "Remove from my takeoffs" : "Add to my takeoffs")}
      accessibilityState={{ selected: kept }}
      hitSlop={4}
      testID={testID}
    >
      <Text style={styles.star}>{kept ? STAR_KEPT : STAR_EMPTY}</Text>
    </Pressable>
  );
}

/** The line under the card's title when the list is full: the number
 * written out, as the user approved it; MY_TAKEOFFS_MAX is 10 (its test). */
export function fullText(): string {
  return t("You can keep up to 10 takeoffs.");
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  star: {
    color: color.text,
    fontSize: fontSize.title,
  },
});
