import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { inkOnFilled } from "../route/DrawKinds";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { preflightRowText, usePreflight } from "./preflight";
import { PreflightSheet } from "./PreflightSheet";

const MARK = 20;

/**
 * «Pre-flight check · 2/6» at the bottom of «Ready to fly» (TASK-628 part
 * A, the user's answer 5 of 2026-12-21): a touch opens the pilot's list.
 * All ticked, a ✓ in the air's indigo; otherwise only the count, never a
 * warning.
 */
export function PreflightRow({ now = Date.now }: { now?: () => number }) {
  const view = usePreflight(now);
  const [open, setOpen] = useState(false);
  const all = view.total > 0 && view.done === view.total;
  const text = preflightRowText(view);
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={text}
        testID="ready-preflight"
      >
        <View
          style={[styles.mark, all && styles.markAll]}
          importantForAccessibility="no"
          testID="ready-preflight-mark"
        >
          {all && <Text style={styles.tick}>✓</Text>}
        </View>
        <Text style={styles.line}>{text}</Text>
        <Text style={styles.chevron} importantForAccessibility="no">
          ›
        </Text>
      </Pressable>
      <PreflightSheet visible={open} onClose={() => setOpen(false)} now={now} />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.textFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  markAll: {
    borderColor: color.sport.air,
    backgroundColor: color.sport.air,
  },
  tick: {
    color: inkOnFilled(color.sport.air),
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
  },
  line: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  chevron: {
    color: color.textMuted,
    fontSize: fontSize.heading,
  },
});
