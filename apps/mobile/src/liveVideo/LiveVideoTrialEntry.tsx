import { useState } from "react";
import { Modal, StyleSheet, Text } from "react-native";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";

import { color, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { isPreview } from "../updates/channel";
import { LIVE_VIDEO_TRIAL, LiveVideoTrial } from "./LiveVideoTrial";

type Props = {
  /** Whether this copy of the app is the testers'; the tests say. */
  shown?: boolean;
};

/**
 * The way into the trial of a live video (TASK-667 part A): a row under
 * «Help», on the testers' build only (`isPreview`), which opens the trial
 * over the page. On the stores' build nothing of it is drawn: `main` goes
 * to production with other work before the trial is taken out.
 */
export function LiveVideoTrialEntry({ shown = isPreview() }: Props) {
  const [open, setOpen] = useState(false);
  if (!shown) {
    return null;
  }
  return (
    <>
      <Tap
        style={styles.row}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        testID="live-video-trial-row"
      >
        <Text style={styles.rowText}>{LIVE_VIDEO_TRIAL}</Text>
        <Text style={styles.arrow}>›</Text>
      </Tap>
      <Modal
        visible={open}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        {/* Its own edges, as the pages of «Settings» opened this way. */}
        {open && (
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <LiveVideoTrial onClose={() => setOpen(false)} />
          </SafeAreaProvider>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    gap: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.heading,
  },
});
