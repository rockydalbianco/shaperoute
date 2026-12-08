import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { BackButton } from "../ui/BackButton";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { FeelingFaces } from "./FeelingFaces";
import type { Feeling, Readiness } from "./readinessScore";
import { easyOnlyText, fixedSentence, reasonText, wordText } from "./readinessTexts";

type Props = {
  readiness: Readiness;
  feeling: Feeling | null;
  onFeeling: (feeling: Feeling | null) => void;
  onBack: () => void;
};

/**
 * «Ready today?», the page the card opens (TASK-603 part B2, ADR-0470):
 * the score and the word, every signal that took points with how many,
 * «How do you feel?» and the fixed sentence. The session of the day comes
 * with part C, the morning notification's setting with part B3.
 */
export function ReadinessPage({ readiness, feeling, onFeeling, onBack }: Props) {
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
      <View style={styles.head}>
        <Text style={styles.score}>{readiness.score}</Text>
        <Text style={styles.word}>{wordText(readiness.word)}</Text>
      </View>
      {readiness.easyOnly !== null && (
        <Text style={styles.note}>{easyOnlyText(readiness.easyOnly)}</Text>
      )}
      <Text style={styles.section}>{t("What counts today")}</Text>
      {readiness.losses.length === 0 ? (
        <Text style={styles.note}>{t("Nothing is holding you back.")}</Text>
      ) : (
        readiness.losses.map((loss) => (
          <View key={loss.key} style={styles.row} testID={`readiness-loss-${loss.key}`}>
            <Text style={styles.reason}>{reasonText(loss.key)}</Text>
            <Text style={styles.points}>−{loss.points}</Text>
          </View>
        ))
      )}
      <FeelingFaces feeling={feeling} onFeeling={onFeeling} />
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
    ...font.title,
    color: color.text,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.md,
  },
  score: {
    color: color.text,
    fontSize: fontSize.hero,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  word: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.text,
    fontSize: fontSize.body,
  },
  section: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  reason: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  points: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontVariant: ["tabular-nums"],
  },
  fixed: {
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
});
