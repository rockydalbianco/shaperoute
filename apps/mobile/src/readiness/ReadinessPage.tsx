import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { Ring } from "../nutrition/Ring";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { IconSquare } from "../ui/IconSquare";
import { FeelingFaces } from "./FeelingFaces";
import { FtpSetting } from "./FtpSetting";
import { ReadyReminderSetting } from "./ReadyReminderSetting";
import { SessionOfDay, type SessionTarget } from "./SessionOfDay";
import type { SessionRow } from "./sessionRules";
import {
  cardVeilOf,
  inkOf,
  signalColour,
  signalSign,
  trackOf,
  wordColour,
} from "./readinessColours";
import {
  ACWR_MAX,
  ENERGY_MAX,
  type Feeling,
  FEELING_POINTS,
  HARD_DAYS_MAX,
  HRV_MAX,
  type Readiness,
  type ReasonKey,
  RESTING_HR_MAX,
  SLEEP_MAX,
  SLEEP_WEEK_MAX,
} from "./readinessScore";
import { easyOnlyText, fixedSentence, reasonText, wordText } from "./readinessTexts";

type Props = {
  readiness: Readiness;
  feeling: Feeling | null;
  onFeeling: (feeling: Feeling | null) => void;
  onBack: () => void;
  /** The morning notification's setting; the tests put their own. */
  reminder?: ReactNode;
  /** Today's session (part C1); none shows nothing. */
  session?: readonly SessionRow[];
  /** A touch on the stretching or the yoga of today's session. */
  onOpenSession?: (target: SessionTarget) => void;
  /** The rider's FTP, under a session with the bike (part C2); the tests
   * put their own. */
  ftp?: ReactNode;
};

/** The most each signal can take, for the length of its bar. */
const MOST: Readonly<Record<ReasonKey, number>> = {
  sleep: SLEEP_MAX,
  sleepWeek: SLEEP_WEEK_MAX,
  load: ACWR_MAX,
  hardDays: HARD_DAYS_MAX,
  energy: ENERGY_MAX,
  restingHr: RESTING_HR_MAX,
  hrv: HRV_MAX,
  feeling: FEELING_POINTS[1],
};

/** How much of its bar a signal's loss fills, 0 to 1. */
export function lossShare(key: ReasonKey, points: number): number {
  return Math.min(1, Math.max(0, points / MOST[key]));
}

/** The hero ring: its side and its line, in points. */
const RING = 208;
const RING_LINE = 18;

/**
 * «Ready today?», the page the card opens (TASK-603 part B2, ADR-0470; «più
 * colori stile Apple», 2026-12-10): the score in a large ring of the word's
 * colour, the word; every signal that took points in a row with its
 * coloured square, its bar and how many; «How do you feel?» and the fixed
 * sentence, today's session (part C1) with the rider's FTP under a bike
 * row (part C2) and the morning notification's setting (part B3).
 */
export function ReadinessPage({
  readiness,
  feeling,
  onFeeling,
  onBack,
  reminder,
  session = [],
  onOpenSession = () => {},
  ftp,
}: Props) {
  const hue = wordColour(readiness.word);
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      testID="readiness-page"
    >
      <BackButton onPress={onBack} testID="readiness-back" />
      <Text style={styles.title} accessibilityRole="header">
        {t("Ready today?")}
      </Text>
      <View style={[styles.hero, { backgroundColor: cardVeilOf(hue) }]}>
        <View style={styles.ring}>
          <Ring
            size={RING}
            stroke={RING_LINE}
            share={readiness.score / 100}
            colour={hue}
            track={trackOf(hue)}
          />
          <View style={styles.ringMiddle}>
            <Text style={styles.score}>{readiness.score}</Text>
          </View>
        </View>
        <Text style={[styles.word, { color: inkOf(hue) }]}>
          {wordText(readiness.word)}
        </Text>
        {readiness.easyOnly !== null && (
          <Text style={styles.note}>{easyOnlyText(readiness.easyOnly)}</Text>
        )}
      </View>
      <Text style={styles.section}>{t("What counts today")}</Text>
      {readiness.losses.length === 0 ? (
        <View style={styles.group}>
          <Text style={styles.calm}>{t("Nothing is holding you back.")}</Text>
        </View>
      ) : (
        <View style={styles.group}>
          {readiness.losses.map((loss, at) => {
            const tint = signalColour(loss.key);
            return (
              <View
                key={loss.key}
                style={[styles.row, at > 0 && styles.rowAfter]}
                testID={`readiness-loss-${loss.key}`}
              >
                <IconSquare colour={tint}>
                  <Text style={styles.sign}>{signalSign(loss.key)}</Text>
                </IconSquare>
                <View style={styles.rowMiddle}>
                  <Text style={styles.reason}>{reasonText(loss.key)}</Text>
                  <View style={[styles.bar, { backgroundColor: trackOf(tint) }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          backgroundColor: tint,
                          width: `${Math.round(lossShare(loss.key, loss.points) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
                <Text style={styles.points}>−{loss.points}</Text>
              </View>
            );
          })}
        </View>
      )}
      <SessionOfDay rows={session} hue={hue} onOpen={onOpenSession} />
      {session.some((row) => row.kind === "ride") && (ftp ?? <FtpSetting />)}
      <View style={styles.group}>
        <FeelingFaces feeling={feeling} onFeeling={onFeeling} />
      </View>
      {reminder ?? <ReadyReminderSetting />}
      <Text style={styles.fixed}>{fixedSentence()}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.lg,
    padding: space.lg,
    paddingBottom: space.xxl,
  },
  title: {
    ...font.display,
    color: color.text,
  },
  hero: {
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.xl,
    paddingHorizontal: space.lg,
    borderRadius: radius.card,
  },
  ring: {
    width: RING,
    height: RING,
  },
  ringMiddle: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  score: {
    color: color.text,
    fontSize: fontSize.hero,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  word: {
    ...font.title,
    textAlign: "center",
  },
  note: {
    color: color.text,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  section: {
    ...font.label,
    textTransform: "uppercase",
    color: color.textMuted,
    marginTop: space.sm,
  },
  group: {
    padding: space.lg,
    borderRadius: radius.group,
    backgroundColor: color.surface,
  },
  calm: {
    color: color.text,
    fontSize: fontSize.body,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  rowAfter: {
    marginTop: space.lg,
  },
  sign: {
    fontSize: fontSize.body,
  },
  rowMiddle: {
    flex: 1,
    gap: space.sm,
  },
  reason: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  bar: {
    height: 6,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  points: {
    minWidth: 40,
    textAlign: "right",
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  fixed: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    textAlign: "center",
  },
});
