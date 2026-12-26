import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { formatName, type ShareFormat } from "./shareEditor";

/** How far the names grow with the phone's text size: side by side, larger
 * ones were cut to a letter. */
const WORDS_GROW = 1.3;

type Props = {
  formats: readonly ShareFormat[];
  format: ShareFormat;
  onChange: (format: ShareFormat) => void;
};

/**
 * The formats at the top of the share page (TASK-529, ADR-0425): one
 * segmented control, as Apple's, the chosen one raised.
 */
export function FormatTabs({ formats, format, onChange }: Props) {
  return (
    <View style={styles.track} accessibilityRole="tablist" testID="share-formats">
      {formats.map((one) => {
        const on = one === format;
        return (
          <Pressable
            key={one}
            style={[styles.segment, on && styles.segmentOn]}
            onPress={() => onChange(one)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            testID={`share-format-${one}`}
          >
            <Text
              style={[styles.text, on && styles.textOn]}
              numberOfLines={1}
              maxFontSizeMultiplier={WORDS_GROW}
            >
              {formatName(one)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: 2,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  segment: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
    borderRadius: radius.md - 2,
  },
  segmentOn: {
    backgroundColor: color.surfaceRaised,
  },
  text: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  textOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
