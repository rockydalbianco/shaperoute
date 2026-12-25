import { StyleSheet, Text, View } from "react-native";

import {
  font,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  paletteIn,
  radius,
  space,
  tone,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";

/** How thick the line under the open tab is, in points. */
export const TAB_LINE = 3;

/**
 * What a row of line tabs is drawn with, from the look's colours: the words
 * of the open tab, the words of the others, and the line under the open one,
 * which is the Feed's colour — the yellow.
 */
export function tabLineColours(palette: Palette) {
  return {
    open: palette.text,
    other: palette.textMuted,
    line: palette.section.feed,
  };
}

// The look's own colours whatever the switch says (as `ui/PillButton`):
// nothing shows these tabs while the look is off.
const LOOK = tabLineColours(paletteIn(tone, true));

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * The tabs of «Feed» in the black-and-yellow look (TASK-666 part C2,
 * ADR-0485; the board of «Feed» the user approved on 2026-12-22): the names
 * side by side, straight on the page, the open one bold with a yellow line
 * under it. No track and no pill: the line is what says where one is.
 *
 * It takes what the app's `Segmented` takes and says the same to a screen
 * reader: each tab a button, the open one «selected». Touching the open tab
 * again still calls `onChange`, as there. Each tab is as wide as a finger
 * needs at least, and the line as wide as the name it is under.
 */
export function FeedTabsLine<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row} testID="feed-tabs-line">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Tap
            key={option.value}
            style={styles.tab}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            testID={`feed-tab-${option.value}`}
          >
            <View style={styles.name}>
              <Text
                style={[styles.word, selected && styles.wordOpen]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
              {selected && (
                <View
                  style={styles.line}
                  accessible={false}
                  importantForAccessibility="no"
                  testID={`feed-tab-${option.value}-line`}
                />
              )}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // It takes the bar's width, as the track did: what follows it in the bar
  // stays at the bar's end.
  row: {
    flex: 1,
    flexDirection: "row",
    gap: space.md,
  },
  tab: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    flexShrink: 1,
    alignItems: "center",
  },
  // As wide as the name and as high as the tab: the line sits at its foot.
  name: {
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  word: {
    ...font.body,
    color: LOOK.other,
    fontWeight: fontWeight.medium,
  },
  wordOpen: {
    color: LOOK.open,
    fontWeight: fontWeight.bold,
  },
  line: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: TAB_LINE,
    borderRadius: radius.pill,
    backgroundColor: LOOK.line,
  },
});
