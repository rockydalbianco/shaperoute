import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { Track } from "../navigation/trackRecorder";
import { OpenSettings } from "../permissions/OpenSettings";
import { color, fontSize, space } from "../theme/tokens";

/**
 * On the playing screen, over the hole, until the recording has a line
 * (TASK-552 part C11): a round can be saved only with one, and nothing said
 * that the signal was missing before «Stop». With «Precise Location» off
 * every fix is kilometres wide and none is kept: that is said instead, with
 * the way to turn it on.
 */
export function GolfSignal({ track }: { track: Track }) {
  return track.fixes.length > 1 ? null : <Missing />;
}

function Missing() {
  const precise = usePreciseLocation();
  return (
    <View style={styles.box} testID="golf-signal">
      <Text style={styles.text}>
        {precise
          ? t("Finding your position…")
          : t(
              "Precise Location is off. Turn it on for MuW in Settings to record your round.",
            )}
      </Text>
      {!precise && <OpenSettings />}
    </View>
  );
}

/** Whether the phone gives MuW its exact position: read now and each time
 * the app comes back in front. True until the phone says otherwise. */
function usePreciseLocation(): boolean {
  const [precise, setPrecise] = useState(true);
  useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const { granted, ios, android } =
          await Location.getForegroundPermissionsAsync();
        if (live) {
          setPrecise(
            !granted || (ios?.accuracy !== "reduced" && android?.accuracy !== "coarse"),
          );
        }
      } catch {
        // The phone does not say: «Finding your position…» stays.
      }
    };
    void read();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void read();
      }
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return precise;
}

const styles = StyleSheet.create({
  box: {
    gap: space.xs,
  },
  text: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
