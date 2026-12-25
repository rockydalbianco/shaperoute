import type { RunActivity } from "@shaperoute/shared-types";
import type { ReactNode } from "react";
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../../i18n";
import { HoldButton, ROUND_BUTTON } from "../../screens/HoldButton";
import { SPORT_ICONS } from "../../sportSigns/sportIcons";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { PLAY_ICONS } from "./playIcons";

/**
 * The playing screen of a match (TASK-552 part N): one frame for every
 * sport played against somebody. Time and heart rate on top, the sport's
 * own middle (the score in two halves to touch without looking), «Undo»
 * always there, the taps in a row of line signs, and at the foot the way
 * to pause and to stop. No pace, no kilometres and no map: they are at the
 * end of the match.
 */

/** The biggest text the frame's fixed rows take: past this they would push
 * the score off a small phone. */
export const PLAY_TEXT_GROWS = 1.3;

export function PlayFrame({
  sport,
  time,
  bpm = null,
  note,
  insets,
  children,
  foot,
}: {
  sport: RunActivity;
  time: string;
  /** The watch's heart rate; null without one. */
  bpm?: number | null;
  /** In place of the sport's name: «Paused», «Indoors». */
  note: string;
  insets: { top: number; bottom: number };
  children: ReactNode;
  foot: ReactNode;
}) {
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.sm },
      ]}
      testID="play-screen"
    >
      <View style={styles.top}>
        <Text
          style={[styles.topNumber, styles.side]}
          maxFontSizeMultiplier={PLAY_TEXT_GROWS}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityRole="timer"
          testID="play-time"
        >
          {time}
        </Text>
        <View style={styles.sport}>
          <Image
            source={SPORT_ICONS[sport]}
            style={styles.sportIcon}
            accessibilityElementsHidden
          />
          <Text
            style={styles.note}
            maxFontSizeMultiplier={PLAY_TEXT_GROWS}
            numberOfLines={1}
            testID="play-note"
          >
            {note}
          </Text>
        </View>
        <View style={[styles.side, styles.heart]}>
          {bpm !== null && (
            <Text
              style={styles.topNumber}
              maxFontSizeMultiplier={PLAY_TEXT_GROWS}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`${bpm} bpm`}
              testID="play-heart"
            >
              <Text style={styles.heartSign}>♥ </Text>
              {bpm}
            </Text>
          )}
        </View>
      </View>
      {/* It moves only where the text is so large that it does not fit: the
          foot stays under the thumb either way. */}
      <ScrollView
        style={styles.middle}
        contentContainerStyle={styles.middleIn}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {foot}
    </View>
  );
}

/** «Undo», and beside it the whistle of a sport with halves or quarters, or
 * golf's next hole. */
export function PlayUndo({
  onPress,
  disabled,
  whistle,
}: {
  onPress: () => void;
  disabled: boolean;
  whistle?: {
    label: string;
    /** Another sign than the whistle, after the words: the next hole. */
    icon?: ImageSourcePropType;
    /** It starts a half: yellow, the one thing to touch. */
    starts: boolean;
    disabled: boolean;
    onPress: () => void;
  };
}) {
  const undo = (
    <Pressable
      style={({ pressed }) => [
        styles.undo,
        whistle !== undefined && styles.beside,
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={t("Undo")}
    >
      <Image source={PLAY_ICONS.undo} style={styles.icon} />
      <Text style={styles.undoText} maxFontSizeMultiplier={PLAY_TEXT_GROWS}>
        {t("Undo")}
      </Text>
    </Pressable>
  );
  if (whistle === undefined) {
    return undo;
  }
  const ink = whistle.starts && { color: color.onAccent };
  return (
    <View style={styles.pair}>
      {undo}
      <Pressable
        style={({ pressed }) => [
          styles.undo,
          styles.beside,
          whistle.starts && styles.starts,
          whistle.icon !== undefined && styles.signAfter,
          whistle.disabled && styles.off,
          pressed && styles.pressed,
        ]}
        onPress={whistle.onPress}
        disabled={whistle.disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: whistle.disabled }}
        accessibilityLabel={whistle.label}
      >
        <Image
          source={whistle.icon ?? PLAY_ICONS.whistle}
          style={[styles.icon, whistle.starts && { tintColor: color.onAccent }]}
        />
        <Text
          style={[styles.undoText, styles.whistleText, ink]}
          maxFontSizeMultiplier={PLAY_TEXT_GROWS}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {whistle.label}
        </Text>
      </Pressable>
    </View>
  );
}

export type PlayTap = {
  key: string;
  label: string;
  /** What a screen reader says, where the label is short. */
  spoken?: string;
  /** A line sign, or without one a few characters: «+2». */
  icon?: ImageSourcePropType;
  sign?: string;
  count: number;
  /** A colour of its own: the cards. */
  tint?: string;
  /** No more of these in a match. */
  full?: boolean;
  onPress: () => void;
};

/** The sport's own taps, small and in a row, a thumb high and more. */
export function PlayTaps({ taps, disabled }: { taps: PlayTap[]; disabled: boolean }) {
  return (
    <View style={styles.taps}>
      {taps.map((tap, index) => {
        const off = disabled || tap.full === true;
        return (
          <Pressable
            key={tap.key}
            style={({ pressed }) => [
              styles.tap,
              index > 0 && styles.tapLine,
              off && styles.off,
              pressed && styles.pressed,
            ]}
            onPress={tap.onPress}
            disabled={off}
            accessibilityRole="button"
            accessibilityLabel={`${tap.spoken ?? tap.label}: ${tap.count}`}
            accessibilityState={{ disabled: off }}
          >
            {tap.icon === undefined ? (
              <Text style={styles.tapSign} allowFontScaling={false}>
                {tap.sign}
              </Text>
            ) : (
              <Image
                source={tap.icon}
                style={[styles.icon, tap.tint !== undefined && { tintColor: tap.tint }]}
              />
            )}
            <Text
              style={styles.tapText}
              maxFontSizeMultiplier={PLAY_TEXT_GROWS}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {tap.label}
            </Text>
            <Text style={styles.tapCount} maxFontSizeMultiplier={PLAY_TEXT_GROWS}>
              {tap.count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function RoundKey({
  label,
  icon,
  onPress,
  look,
  a11yLabel = label,
  a11yHint,
}: {
  label: string;
  icon: ImageSourcePropType;
  onPress: () => void;
  look: "side" | "pause" | "resume";
  a11yLabel?: string;
  a11yHint?: string;
}) {
  return (
    <View style={styles.key}>
      <Pressable
        style={({ pressed }) => [
          styles.circle,
          look === "side" && styles.sideCircle,
          look === "pause" && styles.pause,
          look === "resume" && styles.resume,
          pressed && styles.pressed,
        ]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityHint={a11yHint}
      >
        <Image
          source={icon}
          style={[
            styles.icon,
            look === "pause" && styles.pauseIcon,
            look === "resume" && styles.resumeIcon,
          ]}
        />
      </Pressable>
      <Text
        style={styles.keyText}
        maxFontSizeMultiplier={PLAY_TEXT_GROWS}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/** The foot of a match recorded: «Pocket», «Pause» and «Music»; paused,
 * «Stop» to hold and «Resume». «Stop» is always held, never touched. */
export function PlayFoot({
  paused,
  live,
  onPocket,
  onPause,
  onResume,
  onMusic,
  onStop,
}: {
  paused: boolean;
  /** The recording goes on: without it there is only «Stop». */
  live: boolean;
  onPocket: () => void;
  onPause: () => void;
  onResume: () => void;
  onMusic: () => void;
  onStop: () => void;
}) {
  if (!live) {
    return (
      <View style={styles.foot}>
        <HoldButton onHeld={onStop} />
      </View>
    );
  }
  if (paused) {
    return (
      <View style={styles.foot}>
        <HoldButton onHeld={onStop} />
        <RoundKey
          label={t("Resume")}
          icon={PLAY_ICONS.play}
          onPress={onResume}
          look="resume"
        />
      </View>
    );
  }
  return (
    <View style={styles.foot}>
      <RoundKey
        label={t("Pocket")}
        a11yLabel={t("Pocket mode")}
        icon={PLAY_ICONS.phone}
        onPress={onPocket}
        look="side"
      />
      <RoundKey
        label={t("Pause")}
        icon={PLAY_ICONS.pause}
        onPress={onPause}
        look="pause"
      />
      <RoundKey
        label={t("Music")}
        a11yHint={t("Opens Spotify")}
        icon={PLAY_ICONS.music}
        onPress={onMusic}
        look="side"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  middle: {
    flex: 1,
  },
  middleIn: {
    flexGrow: 1,
    gap: space.md,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  side: {
    flex: 1,
  },
  topNumber: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  heart: {
    alignItems: "flex-end",
  },
  heartSign: {
    color: color.hue.red,
  },
  sport: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  sportIcon: {
    width: fontSize.heading,
    height: fontSize.heading,
    tintColor: color.textMuted,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  undo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE + space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  pair: {
    flexDirection: "row",
    gap: space.sm,
  },
  beside: {
    flex: 1,
    paddingHorizontal: space.md,
  },
  signAfter: {
    flexDirection: "row-reverse",
  },
  starts: {
    backgroundColor: color.accent,
  },
  whistleText: {
    flexShrink: 1,
  },
  undoText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  icon: {
    width: fontSize.heading,
    height: fontSize.heading,
    tintColor: color.text,
  },
  taps: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  tap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs / 2,
    minHeight: MIN_TAP_SIZE + space.xl,
    paddingHorizontal: space.xs,
    paddingVertical: space.sm,
  },
  tapLine: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: color.border,
  },
  tapSign: {
    height: fontSize.heading,
    lineHeight: fontSize.heading,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  tapText: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  tapCount: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  key: {
    minWidth: ROUND_BUTTON,
    alignItems: "center",
    gap: space.xs,
  },
  circle: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  sideCircle: {
    width: MIN_TAP_SIZE + space.md,
    height: MIN_TAP_SIZE + space.md,
    backgroundColor: color.surfaceRaised,
  },
  // Light on dark and dark on light: pausing is not the point's yellow.
  pause: {
    backgroundColor: color.text,
  },
  pauseIcon: {
    width: fontSize.title,
    height: fontSize.title,
    tintColor: color.background,
  },
  resume: {
    backgroundColor: color.accent,
  },
  resumeIcon: {
    width: fontSize.title,
    height: fontSize.title,
    tintColor: color.onAccent,
  },
  keyText: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  off: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
