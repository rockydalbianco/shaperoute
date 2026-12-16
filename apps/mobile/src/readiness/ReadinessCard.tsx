import { useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { t } from "../i18n";
import { Ring } from "../nutrition/Ring";
import { onStretchSessionStart } from "../stretchSport/StretchSessionHost";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { FeelingFaces } from "./FeelingFaces";
import { askOnFirstCard } from "./morningReady";
import {
  cardVeilOf,
  inkOf,
  signalColour,
  signalSign,
  trackOf,
  wordColour,
} from "./readinessColours";
import { ReadinessPage } from "./ReadinessPage";
import type { Feeling, Readiness } from "./readinessScore";
import {
  easyOnlyText,
  fixedSentence,
  reasonsLine,
  reasonText,
  wordText,
} from "./readinessTexts";
import { type SessionTarget, SessionTargetPage } from "./SessionOfDay";
import { useReadiness } from "./useReadiness";

type ViewProps = {
  readiness: Readiness;
  feeling: Feeling | null;
  onFeeling: (feeling: Feeling | null) => void;
  onOpen: () => void;
};

/** The ring of the card: its side and its line, in points. */
const RING = 84;
const RING_LINE = 9;

/**
 * The card on top of «Today» (TASK-603 part B2, ADR-0470; the user's
 * choices of 2026-12-09 and «più colori stile Apple», 2026-12-10): the
 * score in a ring of the word's colour on a veil of it, the word, the two
 * reasons as coloured chips, «How do you feel?» and the fixed sentence; a
 * tap opens the page.
 */
export function ReadinessCardView({
  readiness,
  feeling,
  onFeeling,
  onOpen,
}: ViewProps) {
  const word = wordText(readiness.word);
  const hue = wordColour(readiness.word);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: cardVeilOf(hue), borderColor: trackOf(hue) },
      ]}
      testID="readiness-card"
    >
      <Pressable
        style={({ pressed }) => [styles.top, pressed && styles.pressed]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${t("Ready today?")} ${word}, ${readiness.score}. ${reasonsLine(readiness.reasons)}`}
        testID="readiness-open"
      >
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
        <View style={styles.words}>
          <Text style={[styles.label, { color: inkOf(hue) }]}>{t("Ready today?")}</Text>
          <Text style={styles.word}>{word}</Text>
          {readiness.reasons.length === 0 && (
            <Text style={styles.calm}>{reasonsLine(readiness.reasons)}</Text>
          )}
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      {readiness.reasons.length > 0 && (
        <View style={styles.chips}>
          {readiness.reasons.map((key) => (
            <View
              key={key}
              style={[styles.chip, { backgroundColor: trackOf(signalColour(key)) }]}
              testID={`readiness-chip-${key}`}
            >
              <Text style={styles.chipSign}>{signalSign(key)}</Text>
              <Text style={styles.chipText} numberOfLines={1}>
                {reasonText(key)}
              </Text>
            </View>
          ))}
        </View>
      )}
      {readiness.easyOnly !== null && (
        <Text style={styles.note}>{easyOnlyText(readiness.easyOnly)}</Text>
      )}
      <FeelingFaces feeling={feeling} onFeeling={onFeeling} />
      <Text style={styles.fixed}>{fixedSentence()}</Text>
    </View>
  );
}

/** How long a sheet takes to slide away, and a little more, in ms. */
export const SHEET_GONE_MS = 600;

type CardProps = {
  /** What happens the first time the card shows; the tests put their own. */
  firstShown?: () => Promise<void>;
};

/**
 * The card with its data; nothing while «Ready today?» is off or loading.
 *
 * The stretching or the yoga of today's session (part C1) opens over
 * «Today», not over the page: iOS shows a sheet from the view that holds
 * it, and the app's root, which shows the stretching session, is already
 * showing the page. So the page goes first, and on iOS the category or
 * the practice opens once it has gone; «Start» there starts the session
 * over «Today», and closing it without starting brings the page back once
 * the category has gone too: shown while it was still going, the page
 * hung from it, and iOS never said when the page went next.
 */
export function ReadinessCard({ firstShown = askOnFirstCard }: CardProps = {}) {
  const data = useReadiness();
  const [open, setOpen] = useState(false);
  // What a row asked for while the page was going, then what is open.
  const asked = useRef<SessionTarget | null>(null);
  const [target, setTarget] = useState<SessionTarget | null>(null);
  const started = useRef(false);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (waiting.current !== null) clearTimeout(waiting.current);
    },
    [],
  );
  const shown = data.state.kind === "ready";
  // The first time the card shows, the phone is asked for the morning
  // notification, once (TASK-603 part B3); never as the app opens.
  useEffect(() => {
    if (shown) void firstShown();
  }, [shown, firstShown]);
  // While a category or a practice is open, whether «Start» was touched.
  useEffect(() => {
    if (target === null) return undefined;
    started.current = false;
    return onStretchSessionStart(() => {
      started.current = true;
    });
  }, [target]);
  if (data.state.kind !== "ready") return null;
  const { readiness } = data.state;
  /** Once a sheet has slid away; a later call takes the place of one waiting. */
  const onceGone = (then: () => void) => {
    if (waiting.current !== null) clearTimeout(waiting.current);
    waiting.current = setTimeout(() => {
      waiting.current = null;
      then();
    }, SHEET_GONE_MS);
  };
  // As iOS says the page has gone, or after the time it takes if it never
  // says so; once.
  const openAsked = () => {
    const next = asked.current;
    if (next === null) return;
    asked.current = null;
    setTarget(next);
  };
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
        onDismiss={openAsked}
      >
        {open && (
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
              <ReadinessPage
                readiness={readiness}
                feeling={data.feeling}
                onFeeling={data.setFeeling}
                onBack={() => setOpen(false)}
                session={data.session}
                onOpenSession={(next) => {
                  setOpen(false);
                  // Only iOS says when the page has gone.
                  if (Platform.OS === "ios") {
                    asked.current = next;
                    onceGone(openAsked);
                  } else {
                    setTarget(next);
                  }
                }}
              />
            </SafeAreaView>
          </SafeAreaProvider>
        )}
      </Modal>
      {target !== null && (
        <SessionTargetPage
          target={target}
          onClose={() => {
            setTarget(null);
            if (started.current) return;
            if (Platform.OS === "ios") onceGone(() => setOpen(true));
            else setOpen(true);
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  pressed: {
    opacity: 0.7,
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
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  label: {
    ...font.label,
    textTransform: "uppercase",
  },
  word: {
    ...font.title,
    color: color.text,
  },
  calm: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  chevron: {
    color: color.textFaint,
    fontSize: fontSize.heading,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    maxWidth: "100%",
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  chipSign: {
    fontSize: fontSize.small,
  },
  chipText: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  note: {
    color: color.text,
    fontSize: fontSize.small,
  },
  fixed: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
});
