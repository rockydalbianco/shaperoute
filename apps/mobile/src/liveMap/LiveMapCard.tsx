import type { LiveMapDot } from "@shaperoute/shared-types";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { PersonPicture } from "../api/people";
import { clockLabel } from "../feed/postSections";
import { t } from "../i18n";
import { PersonPhoto } from "../profile/PersonPhoto";
import { activityName } from "../social/PublicParts";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Glass } from "../ui/Glass";
import { Tap } from "../ui/Tap";
import { distanceLabel } from "../units/format";
import { sportColour } from "./sportColour";

/**
 * The card of somebody on the Live map (TASK-592 part D, ADR-0456; the
 * look the user chose on 2026-12-08): glass over the map, the person and
 * what they are doing with the colour of its kind of sport, distance and
 * time in two tiles with large numbers. Somebody one follows has «Watch
 * live» (when the live may be opened), «Message» and «Profile»; anybody
 * else «Approximate position» and «Profile»; one's own card has no
 * buttons. «Cheer» (part E1) over the buttons, for anybody but oneself;
 * «Invite» (part E4b) over it, for somebody one follows and writes to.
 * A button is as wide as its word: a row that has no room for all of them
 * goes on a second line, never a word cut short («Guarda dal vivo»).
 */
type Props = {
  dot: LiveMapDot;
  /** Their picture at its address, when there is one. */
  photo: PersonPicture | null;
  /** «Watch live»: left out when the live cannot be opened. */
  onWatch?: () => void;
  /** «Message»: left out where there are no messages. */
  onMessage?: () => void;
  onProfile: () => void;
  /** «Cheer» (part E1), when there is somebody to cheer. */
  cheer?: ReactNode;
  /** «Invite» (part E4b): nothing until it is known to be possible. */
  invite?: ReactNode;
};

const PHOTO = 44;

export function LiveMapCard({
  dot,
  photo,
  onWatch,
  onMessage,
  onProfile,
  cheer,
  invite,
}: Props) {
  const colour = sportColour(color.liveMap, dot.activity);
  const sport = activityName(dot.activity);
  const state = dot.state === "paused" ? t("Paused") : null;
  const distance =
    typeof dot.distance_m === "number" ? distanceLabel(dot.distance_m) : null;
  const time = typeof dot.duration_s === "number" ? clockLabel(dot.duration_s) : null;
  return (
    <Glass corner={radius.lg} style={styles.card} testID="live-map-card">
      <View style={styles.who}>
        <PersonPhoto person={dot.person} size={PHOTO} source={photo} />
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={1} accessibilityRole="header">
            {dot.person.username}
          </Text>
          <View style={styles.sport}>
            <View
              style={[styles.kind, { backgroundColor: colour }]}
              testID="live-map-card-kind"
            />
            <Text style={styles.line} numberOfLines={1}>
              {state === null ? sport : `${sport} · ${state}`}
            </Text>
          </View>
        </View>
      </View>
      {!dot.exact && (
        <Text style={styles.approximate} testID="live-map-card-approximate">
          {t("Approximate position")}
        </Text>
      )}
      {(distance !== null || time !== null) && (
        <View style={styles.tiles}>
          {distance !== null && <Tile label={t("Distance")} value={distance} />}
          {time !== null && <Tile label={t("Time")} value={time} />}
        </View>
      )}
      {!dot.mine && dot.exact && invite}
      {!dot.mine && cheer}
      {!dot.mine && (
        <View style={styles.buttons}>
          {dot.exact && onWatch !== undefined && (
            <Button label={t("Watch live")} onPress={onWatch} testID="live-map-watch" />
          )}
          {dot.exact && onMessage !== undefined && (
            <Button
              label={t("Message")}
              onPress={onMessage}
              testID="live-map-message"
            />
          )}
          <Button label={t("Profile")} onPress={onProfile} testID="live-map-profile" />
        </View>
      )}
    </Glass>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}, ${value}`}>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Button({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={styles.button}
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Tap>
  );
}

const KIND = 10;

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.md,
  },
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  sport: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // The colour of the kind of sport, next to its name: never the only sign.
  kind: {
    width: KIND,
    height: KIND,
    borderRadius: radius.pill,
  },
  line: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  approximate: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  tile: {
    flex: 1,
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  value: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // Neutral, as «Message» on a profile: the yellow belongs to the route.
  button: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: "auto",
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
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
