import { type ReactNode } from "react";
import { Image, type ImageSourcePropType, StyleSheet, Text, View } from "react-native";

import { color, font, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import { PillButton } from "../ui/PillButton";
import { Tap } from "../ui/Tap";

/**
 * What `PostActions` gives each of its actions, and the number the look
 * writes beside the icon.
 */
type Props = {
  /** Hidden from a screen reader: the button's name says it. */
  icon: ImageSourcePropType;
  /** The icon's colour where it has one of its own; the text's if not. */
  iconColour?: string;
  /** Drawn in place of the icon, in its box: one's own reaction on «Like». */
  mark?: ReactNode;
  /** The action's word: its name for a screen reader, and on the pill. */
  label: string;
  /** What a screen reader says in place of the word; the word, without. */
  spoken?: string;
  /** And after it, as the button's value: how many there are. */
  spokenValue?: string;
  onPress: () => void;
  expanded?: boolean;
  /** What the post leads to: the row's one pill, at its end. */
  strong?: boolean;
  /** The number in bold: something of one's own is there. */
  bold?: boolean;
  /** How many there are, written beside the icon; none, or 0: no number. */
  count?: number;
  testID: string;
};

/** The side of an action's icon, in points: as `PostActions` draws its marks. */
const ICON_SIZE = 22;

/**
 * An action of a post in the black-and-yellow look (TASK-666 part C1,
 * ADR-0485; the board of «Feed» the user approved on 2026-12-22): the icon
 * with its number beside it, no word under it, so the row has room for what
 * the post leads to, «Edit & run», as the look's outlined pill at its end.
 *
 * The words are still what a screen reader hears, as before: «Like», «Your
 * reaction: Fire» with «5 reactions» as its value, «Comment», «Share». The
 * heart stays red and one's own reaction comes in its place, as before.
 */
export function LookAction({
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
  count = 0,
  testID,
}: Props) {
  if (strong) {
    return (
      <PillButton
        kind="secondary"
        label={label}
        onPress={onPress}
        style={styles.lead}
        testID={testID}
      />
    );
  }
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
          style={[styles.icon, iconColour !== undefined && { tintColor: iconColour }]}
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
      {count > 0 && (
        <Text
          style={[styles.count, bold && styles.countBold]}
          numberOfLines={1}
          testID={`${testID}-count`}
        >
          {count}
        </Text>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  // As wide as its icon and number, as high as the row was with the words.
  action: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE + space.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.md,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    tintColor: color.text,
  },
  // The icon's own box: the row is as wide with a reaction as without.
  mark: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  countBold: {
    fontWeight: fontWeight.bold,
  },
  // At the row's end, in the middle of its height, clear of the card's edge.
  lead: {
    marginLeft: "auto",
    marginRight: space.md,
    alignSelf: "center",
  },
});
