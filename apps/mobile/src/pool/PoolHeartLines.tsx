import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { EndSquare } from "../activities/EndHero";
import { gymStyles } from "../gym/gymStyles";
import { t, tLater } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { LINE_ICONS } from "../sportSigns/lineIcons";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { springTo } from "../ui/motion";
import { inkOn } from "../ui/tint";
import { useReduceMotion } from "../ui/useReduceMotion";
import type { PoolHeart } from "./poolHeart";
import type { PoolHeartState } from "./usePoolHeart";

/** The zones as «Heart rate zones» names them (TASK-374, approved). */
const ZONE_NAMES: readonly string[] = [
  tLater("Zone 1 Recovery"),
  tLater("Zone 2 Endurance"),
  tLater("Zone 3 Tempo"),
  tLater("Zone 4 Threshold"),
  tLater("Zone 5 Max"),
];

/**
 * The heart rate at the end of a swim in a pool (TASK-409 part B), under
 * its figures: the button «Add heart rate from Apple Health» until the user
 * adds it once; then the average, the time in each zone and where they come
 * from; a line when the watch wrote nothing. Without Apple Health, nothing.
 * With `colour` (TASK-523 part G3, ADR-0417: the end of a swim in a pool,
 * in its turquoise) the heart rate is a card: the heart in a square of the
 * colour, and each zone a bar of its time in the colour, the longest the
 * whole width. Without it (the end of a workout), as before.
 */
export function PoolHeartLines({
  state,
  onAdd,
  colour,
}: {
  state: PoolHeartState;
  onAdd: () => void;
  /** The sport's colour (TASK-523 part G3); none: the lines of before. */
  colour?: string;
}) {
  if (state.kind === "absent" || state.kind === "reading") {
    return null;
  }
  if (state.kind === "ask") {
    return (
      <Pressable
        style={gymStyles.button}
        onPress={onAdd}
        accessibilityRole="button"
        testID="pool-heart-add"
      >
        <Text style={gymStyles.buttonText}>
          {t("Add heart rate from Apple Health")}
        </Text>
      </Pressable>
    );
  }
  if (state.kind === "none") {
    return (
      <Text style={gymStyles.muted} testID="pool-heart-none">
        {t("No heart rate from your watch for this swim.")}
      </Text>
    );
  }
  const { heart } = state;
  if (colour !== undefined) {
    return <HeartCard heart={heart} colour={colour} />;
  }
  return (
    <View style={styles.heart} testID="pool-heart">
      <Text style={gymStyles.text} testID="pool-heart-avg">
        {`${t("Avg heart rate")}: ${heart.avgBpm} bpm`}
      </Text>
      {heart.zoneS !== null && (
        <View style={styles.zones}>
          <Text style={gymStyles.text}>{t("Time in zones")}</Text>
          {heart.zoneS.map((seconds, i) => (
            <Text
              key={ZONE_NAMES[i]}
              style={gymStyles.muted}
              testID={`pool-zone-${i + 1}`}
            >
              {`${t(ZONE_NAMES[i])} · ${clockLabel(seconds * 1000)}`}
            </Text>
          ))}
        </View>
      )}
      <Text style={gymStyles.muted}>{t("From your watch, via Apple Health")}</Text>
    </View>
  );
}

/** The heart rate of the swim as a card in `colour` (TASK-523 part G3). */
function HeartCard({ heart, colour }: { heart: PoolHeart; colour: string }) {
  const zones = heart.zoneS;
  const longest = zones === null ? 0 : Math.max(0, ...zones);
  return (
    <View style={styles.card} testID="pool-heart">
      <View style={styles.avg}>
        <EndSquare
          colour={colour}
          source={LINE_ICONS.heart}
          testID="pool-heart-square"
        />
        <Text style={styles.avgText} testID="pool-heart-avg">
          {`${t("Avg heart rate")}: ${heart.avgBpm} bpm`}
        </Text>
      </View>
      {zones !== null && (
        <View style={styles.zones}>
          <View style={styles.caption}>
            <View
              style={[styles.dot, { backgroundColor: colour }]}
              importantForAccessibility="no"
              accessibilityElementsHidden
            />
            <Text style={[styles.captionText, { color: inkOn(colour, color.text) }]}>
              {t("Time in zones")}
            </Text>
          </View>
          {zones.map((seconds, i) => (
            <ZoneBar
              key={ZONE_NAMES[i]}
              name={t(ZONE_NAMES[i])}
              seconds={seconds}
              share={longest > 0 ? seconds / longest : 0}
              colour={colour}
              testID={`pool-zone-${i + 1}`}
            />
          ))}
        </View>
      )}
      <Text style={styles.source}>{t("From your watch, via Apple Health")}</Text>
    </View>
  );
}

/**
 * A zone: its name and its time, and under them a bar of its time in
 * `colour`, `share` of the width, that grows from the left on the spring
 * `smooth` (there at once with «Reduce Motion»). Screen readers are told
 * the zone once, as the line of before: «Zone 3 Tempo · 12:05».
 */
function ZoneBar({
  name,
  seconds,
  share,
  colour,
  testID,
}: {
  name: string;
  seconds: number;
  share: number;
  colour: string;
  testID: string;
}) {
  const still = useReduceMotion();
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      at.setValue(share);
      return;
    }
    const going = springTo(at, share, "smooth");
    going.start();
    return () => going.stop();
  }, [at, share, still]);
  const time = clockLabel(seconds * 1000);
  return (
    <View
      style={styles.zone}
      accessible
      accessibilityLabel={`${name} · ${time}`}
      testID={testID}
    >
      <View style={styles.zoneLine}>
        <Text style={styles.zoneName}>{name}</Text>
        <Text style={styles.zoneTime}>{time}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: colour, transform: [{ scaleX: at }] },
          ]}
          testID={`${testID}-bar`}
        />
      </View>
    </View>
  );
}

const BAR = space.sm;

const styles = StyleSheet.create({
  heart: {
    gap: space.xs,
  },
  zones: {
    gap: space.xs,
  },
  card: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.surface,
  },
  avg: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  avgText: {
    ...font.body,
    flex: 1,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  caption: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginBottom: space.xs,
  },
  dot: {
    width: BAR,
    height: BAR,
    borderRadius: BAR / 2,
  },
  captionText: {
    ...font.small,
    fontWeight: fontWeight.bold,
  },
  zone: {
    gap: space.xs,
  },
  zoneLine: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  zoneName: {
    ...font.small,
    flexShrink: 1,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  zoneTime: {
    ...font.small,
    color: color.textMuted,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: BAR,
    borderRadius: BAR / 2,
    overflow: "hidden",
  },
  fill: {
    height: BAR,
    borderRadius: BAR / 2,
    transformOrigin: "left center",
  },
  source: {
    ...font.small,
    color: color.textMuted,
  },
});
