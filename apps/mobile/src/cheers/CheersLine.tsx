import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { CheersDuring } from "./useCheersDuring";

/**
 * The line of the cheers on the activity's card, under «Sharing live»
 * (TASK-592 part E2): who cheered and «Mute cheers»; once muted, only
 * «Unmute cheers», so the choice can be undone. Nothing when there is
 * neither.
 */
export function CheersLine({ cheers }: { cheers: CheersDuring }) {
  const { line, mutedHere, busy, mute } = cheers;
  if (line === null && !mutedHere) {
    return null;
  }
  return (
    <View style={styles.row} testID="cheers-line">
      {line !== null && (
        <Text style={styles.line} accessibilityLiveRegion="polite" testID="cheers-text">
          {line}
        </Text>
      )}
      <Tap
        style={styles.button}
        onPress={() => mute(!mutedHere)}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        testID="cheers-mute"
      >
        <Text style={styles.buttonText}>
          {mutedHere ? t("Unmute cheers") : t("Mute cheers")}
        </Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
  },
  line: {
    flexGrow: 1,
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // Neutral, as «Cheer»: the yellow belongs to the route.
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
