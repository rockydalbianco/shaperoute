import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { color, radius, space } from "../theme/tokens";
import { NativeGlass } from "./NativeGlass";

/**
 * The dock of what is being recorded (TASK-690, ADR-0441): the round
 * buttons that pause and stop, on one piece of glass at the foot of the
 * screen. It takes its own room under the page and never lies over it, so
 * a set or the rest's time is not hidden by it. Under the glass there is an
 * opaque `surface`: where the glass is only a veil (Android, an iPhone
 * before iOS 26) or none («Reduce Transparency», «Increase Contrast»), what
 * stands on it is read on a full ground. Words on it take the full text
 * colour, as on every piece of real glass (`NativeGlass`).
 */
export function GlassDock({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  /** Its place on the screen: the margins. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View style={[styles.ground, style]} testID={testID}>
      <NativeGlass corner={radius.card} style={styles.glass}>
        {children}
      </NativeGlass>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: {
    borderRadius: radius.card,
    backgroundColor: color.surface,
  },
  glass: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-evenly",
    paddingHorizontal: space.md,
    // «Stop» keeps two lines for its words: the second is the air below.
    paddingTop: space.md,
    paddingBottom: space.xs,
  },
});
