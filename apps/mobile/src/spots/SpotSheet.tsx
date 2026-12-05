import type { WaterSportSpotDetail } from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { fetchWaterSportSpot } from "../api/waterSportSpots";
import { t } from "../i18n";
import { color, fontSize, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { spotLine, spotName } from "./spotText";

/**
 * The card of a spot on the map of spots (TASK-533 part E, ADR-0428
 * clarification E, the approved sketch): its name, the line under it (its
 * sports, or «Sailing club» / «Marina», and the place when OpenStreetMap
 * gives one), the forecast wind of part D when `windOf` gives it, and
 * «Your outings here» when signed in: how many of one's own outings started
 * there, counted by the server from one's runs alone. Only facts: nothing
 * says whether to go out. OpenStreetMap is credited.
 */

type Props = {
  spotId: number;
  baseUrl: string;
  /** The session's token: without it, no «Your outings here». */
  token: string | null;
  /** Closes the card, back to the map. */
  onDismiss: () => void;
  fetchFn?: typeof fetch;
  /** The forecast wind at the spot (part D2); nothing while absent. */
  windOf?: (lat: number, lon: number) => ReactNode;
};

type Loaded =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ok"; detail: WaterSportSpotDetail };

export function SpotSheet({
  spotId,
  baseUrl,
  token,
  onDismiss,
  fetchFn,
  windOf,
}: Props) {
  const [asked, setAsked] = useState(0);
  const [shown, setShown] = useState<{ key: string; loaded: Loaded } | null>(null);
  const key = `${spotId}-${asked}-${token ?? ""}`;
  const loaded: Loaded = shown?.key === key ? shown.loaded : { kind: "loading" };

  useEffect(() => {
    let alive = true;
    void fetchWaterSportSpot(baseUrl, spotId, { fetchFn, token }).then((answer) => {
      if (alive) {
        setShown({
          key,
          loaded:
            answer.kind === "ok"
              ? { kind: "ok", detail: answer.value }
              : { kind: "failed" },
        });
      }
    });
    return () => {
      alive = false;
    };
  }, [baseUrl, spotId, fetchFn, token, key]);

  if (loaded.kind === "loading") {
    return <View style={styles.sheet} testID="spot-sheet-loading" />;
  }
  if (loaded.kind === "failed") {
    return (
      <View style={[styles.sheet, styles.body]} testID="spot-sheet">
        <View style={styles.header}>
          <Text style={styles.muted}>{t("The spots could not be loaded.")}</Text>
          <CloseButton onPress={onDismiss} testID="spot-dismiss" />
        </View>
        <Pressable
          style={styles.button}
          onPress={() => setAsked((n) => n + 1)}
          accessibilityRole="button"
          testID="spot-retry"
        >
          <Text style={styles.buttonText}>{t("Try again")}</Text>
        </Pressable>
      </View>
    );
  }

  const { spot, outings_here: here, attribution } = loaded.detail;
  return (
    <ScrollView
      style={styles.sheet}
      contentContainerStyle={styles.body}
      testID="spot-sheet"
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {spotName(spot)}
        </Text>
        <CloseButton onPress={onDismiss} testID="spot-dismiss" />
      </View>
      <Text style={styles.muted} testID="spot-line">
        {spotLine(spot)}
      </Text>
      {windOf?.(spot.lat, spot.lon)}
      {here !== null && (
        <Text style={styles.value} testID="spot-outings-here">
          {t("Your outings here: {count}", { count: here })}
        </Text>
      )}
      <Text style={styles.credit}>{attribution}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexGrow: 0,
  },
  body: {
    gap: space.sm,
    padding: space.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  value: {
    color: color.text,
    fontSize: fontSize.body,
  },
  muted: {
    flexShrink: 1,
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  credit: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
