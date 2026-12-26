import type { LiveMapDot } from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useRef } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";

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
  /** Opened from the list: a screen reader goes on from the name, since the
   * row it was on is gone. */
  fromList?: boolean;
};

const PHOTO = 44;

/**
 * What is said of somebody on the Live map, in their card and in the list:
 * the rule is here alone. Who one follows, and oneself, with the distance
 * and the time of now, and the pause; anybody else with «Approximate
 * position» and nothing of how they are doing (the user's choice 18),
 * whatever comes.
 */
export function shownOf(dot: LiveMapDot): {
  sport: string;
  paused: string | null;
  distance: string | null;
  time: string | null;
  approximate: string | null;
} {
  const { exact, distance_m: metres, duration_s: seconds } = dot;
  return {
    sport: activityName(dot.activity),
    paused: exact && dot.state === "paused" ? t("Paused") : null,
    distance: exact && typeof metres === "number" ? distanceLabel(metres) : null,
    time: exact && typeof seconds === "number" ? clockLabel(seconds) : null,
    approximate: exact ? null : t("Approximate position"),
  };
}

export function LiveMapCard({
  dot,
  photo,
  onWatch,
  onMessage,
  onProfile,
  cheer,
  invite,
  fromList = false,
}: Props) {
  const name = useRef<Text>(null);
  useEffect(() => {
    if (!fromList) {
      return;
    }
    // In a turn of its own: sent from here it would leave before the card is
    // on the screen, and find no name there.
    const turn = setTimeout(() => {
      if (name.current !== null) {
        AccessibilityInfo.sendAccessibilityEvent(name.current, "focus");
      }
    }, 0);
    return () => clearTimeout(turn);
  }, [fromList]);
  const colour = sportColour(color.liveMap, dot.activity);
  const { sport, paused, distance, time, approximate } = shownOf(dot);
  return (
    <Glass corner={radius.lg} style={styles.card} testID="live-map-card">
      <View style={styles.who}>
        <PersonPhoto person={dot.person} size={PHOTO} source={photo} />
        <View style={styles.words}>
          <Text
            ref={name}
            style={styles.name}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {dot.person.username}
          </Text>
          <View style={styles.sport}>
            <View
              style={[styles.kind, { backgroundColor: colour }]}
              testID="live-map-card-kind"
            />
            <Text style={styles.line} numberOfLines={1}>
              {paused === null ? sport : `${sport} · ${paused}`}
            </Text>
          </View>
        </View>
      </View>
      {approximate !== null && (
        <Text style={styles.approximate} testID="live-map-card-approximate">
          {approximate}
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
