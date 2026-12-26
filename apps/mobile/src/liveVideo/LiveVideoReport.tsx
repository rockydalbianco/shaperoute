import { REPORT_REASONS, type ReportReason } from "@shaperoute/shared-types";
import { type ReactNode, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { report } from "../api/moderation";
import { t, tLater } from "../i18n";
import { moderationProblem, REASON_TEXTS, REPORTED } from "../social/ReportMenu";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { useSheetFace } from "../ui/sheetFace";
import { Tap } from "../ui/Tap";

/** Approved by the user on 2026-12-22 (TASK-667, «Testi della parte B»,
 * text 9). In English; shown with t(). */
export const REPORT_VIDEO = tLater("Report video");

type Step =
  | { kind: "closed" }
  | { kind: "reasons" }
  | { kind: "sending" }
  | { kind: "said"; words: string };

type Props = {
  apiUrl: string;
  token: string;
  /** The live share whose video it is: a video is reported by its share. */
  shareId: string;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Report video» under the video of a live (TASK-667 part B, ADR-0486):
 * the reasons of the app's report menu (`ReportMenu`), sent as
 * `POST /reports` with the kind `live_video` and the share's id. Shown to
 * who watches, never to who shares. Its sheet comes from the bottom of the
 * screen: the button is under the player and nothing of it is over it.
 */
export function LiveVideoReport({ apiUrl, token, shareId, fetchFn, apiKey }: Props) {
  const [step, setStep] = useState<Step>({ kind: "closed" });
  // Which opening of the sheet a report was sent from: an answer that
  // comes after the sheet was closed does not open it again.
  const opening = useRef(0);
  const close = () => {
    opening.current += 1;
    setStep({ kind: "closed" });
  };

  function reportFor(reason: ReportReason) {
    const sentFrom = opening.current;
    setStep({ kind: "sending" });
    void report(apiUrl, token, "live_video", shareId, reason, {
      fetchFn,
      key: apiKey,
    }).then((outcome) => {
      if (opening.current !== sentFrom) {
        return;
      }
      setStep({
        kind: "said",
        words: outcome.kind === "ok" ? t(REPORTED) : moderationProblem(outcome),
      });
    });
  }

  return (
    <>
      <Tap
        style={styles.open}
        onPress={() => setStep({ kind: "reasons" })}
        accessibilityRole="button"
        testID="live-video-report"
      >
        <Text style={styles.openText}>{t(REPORT_VIDEO)}</Text>
      </Tap>
      <SheetModal visible={step.kind !== "closed"} onRequestClose={close}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
        />
        <Sheet>
          {step.kind === "reasons" && (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {t("Why are you reporting this?")}
              </Text>
              {REPORT_REASONS.map((reason) => (
                <Choice
                  key={reason}
                  label={t(REASON_TEXTS[reason])}
                  onPress={() => reportFor(reason)}
                />
              ))}
            </>
          )}
          {step.kind === "sending" && (
            <Text style={styles.words} accessibilityLiveRegion="polite">
              {t("Sending…")}
            </Text>
          )}
          {step.kind === "said" && (
            <Text style={styles.words} accessibilityLiveRegion="polite">
              {step.words}
            </Text>
          )}
          <Choice
            label={step.kind === "said" ? t("Close") : t("Cancel")}
            onPress={close}
          />
        </Sheet>
      </SheetModal>
    </>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const glassSheet = useSheetFace();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.sm }]}
    >
      {children}
    </View>
  );
}

function Choice({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap style={styles.choice} onPress={onPress} accessibilityRole="button">
      <Text style={styles.choiceText}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  open: {
    minHeight: MIN_TAP_SIZE,
    // Grows with a large text.
    paddingVertical: space.xs,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  openText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.sm,
    padding: space.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  title: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  words: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    // Grows with a large text.
    paddingVertical: space.xs,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
});
