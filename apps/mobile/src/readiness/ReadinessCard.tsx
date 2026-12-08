import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { FeelingFaces } from "./FeelingFaces";
import { ReadinessPage } from "./ReadinessPage";
import type { Feeling, Readiness } from "./readinessScore";
import { easyOnlyText, fixedSentence, reasonsLine, wordText } from "./readinessTexts";
import { useReadiness } from "./useReadiness";

type ViewProps = {
  readiness: Readiness;
  feeling: Feeling | null;
  onFeeling: (feeling: Feeling | null) => void;
  onOpen: () => void;
};

/**
 * The card on top of «Today» (TASK-603 part B2, ADR-0470; the user's
 * choices of 2026-12-09): the word, the score 0–100 and the two reasons,
 * the fixed sentence, «How do you feel?»; a tap opens the page.
 */
export function ReadinessCardView({
  readiness,
  feeling,
  onFeeling,
  onOpen,
}: ViewProps) {
  const word = wordText(readiness.word);
  return (
    <View style={styles.card} testID="readiness-card">
      <Pressable
        style={({ pressed }) => [styles.top, pressed && styles.pressed]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${t("Ready today?")} ${word}, ${readiness.score}. ${reasonsLine(readiness.reasons)}`}
        testID="readiness-open"
      >
        <Text style={styles.score}>{readiness.score}</Text>
        <View style={styles.words}>
          <Text style={styles.word}>{word}</Text>
          <Text style={styles.reasons} numberOfLines={2}>
            {reasonsLine(readiness.reasons)}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      {readiness.easyOnly !== null && (
        <Text style={styles.note}>{easyOnlyText(readiness.easyOnly)}</Text>
      )}
      <FeelingFaces feeling={feeling} onFeeling={onFeeling} />
      <Text style={styles.fixed}>{fixedSentence()}</Text>
    </View>
  );
}

/** The card with its data; nothing while «Ready today?» is off or loading. */
export function ReadinessCard() {
  const data = useReadiness();
  const [open, setOpen] = useState(false);
  if (data.state.kind !== "ready") return null;
  const { readiness } = data.state;
  return (
    <>
      <ReadinessCardView
        readiness={readiness}
        feeling={data.feeling}
        onFeeling={data.setFeeling}
        onOpen={() => setOpen(true)}
      />
      <Modal
        visible={open}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        {open && (
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
              <ReadinessPage
                readiness={readiness}
                feeling={data.feeling}
                onFeeling={data.setFeeling}
                onBack={() => setOpen(false)}
              />
            </SafeAreaView>
          </SafeAreaProvider>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  pressed: {
    opacity: 0.7,
  },
  score: {
    minWidth: 64,
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  word: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  reasons: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  chevron: {
    color: color.textFaint,
    fontSize: fontSize.heading,
  },
  note: {
    color: color.text,
    fontSize: fontSize.small,
  },
  fixed: {
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
});
