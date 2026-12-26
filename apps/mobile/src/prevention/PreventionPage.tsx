import type { PreventionDone as Done } from "@shaperoute/shared-types";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { SafeTop, StretchModal } from "../stretch/ExercisePage";
import { StretchScreen } from "../stretch/StretchScreen";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { saveDone, useLastDone } from "./lastDone";
import { doneOf, usePreventionPostOutbox } from "./postOutbox";
import { PreventionDone } from "./PreventionDone";
import { routineMinutes, routineOf } from "./routines";
import {
  doneLine,
  PREVENTION_LINE,
  PREVENTION_TITLE,
  routineLine,
  TIPS,
  TIPS_NOTE,
  TIPS_TITLE,
  ZONE_NAMES,
} from "./texts";
import { daysSince, type Zone, ZONES } from "./zones";

type Props = {
  onClose: () => void;
  /** The time it is, for the tests. */
  now?: () => number;
  /** The tests' fake network. */
  fetchFn?: typeof fetch;
};

/**
 * «Prevention» (TASK-634 part B, ADR-0481): the five zones, each with its
 * routine of six on the stretching screen, and the tips to avoid injuries
 * with the line that sends to a doctor. A routine done to the end of at
 * least one exercise is remembered on this phone, for «Done 3 days ago».
 * One done whole ends on «Routine done» (part D): with «Post to Feed»
 * left on it goes to the Feed, off it stays on this phone only. Nothing
 * here asks about pain.
 */
export function PreventionPage({ onClose, now = Date.now, fetchFn }: Props) {
  const done = useLastDone();
  const [running, setRunning] = useState<Zone | null>(null);
  // A routine done whole, until «Done» of «Routine done».
  const [finished, setFinished] = useState<Done | null>(null);
  const outbox = usePreventionPostOutbox(fetchFn);

  return (
    <StretchModal onClose={onClose}>
      <View style={styles.page}>
        <SafeTop style={styles.bar}>
          <CloseButton onPress={onClose} testID="prevention-close" />
        </SafeTop>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            {t(PREVENTION_TITLE)}
          </Text>
          <Text style={styles.line}>{t(PREVENTION_LINE)}</Text>
          <View style={styles.card}>
            {ZONES.map((zone, index) => {
              const at = done[zone];
              return (
                <View key={zone}>
                  {index > 0 && <Hairline style={styles.inset} />}
                  <Tap
                    style={styles.row}
                    onPress={() => setRunning(zone)}
                    accessibilityRole="button"
                    testID={`prevention-zone-${zone}`}
                  >
                    <Text style={styles.name}>{t(ZONE_NAMES[zone])}</Text>
                    <Text style={styles.small}>
                      {routineLine(routineOf(zone).length, routineMinutes(zone))}
                    </Text>
                    <Text style={styles.small}>
                      {doneLine(at === undefined ? null : daysSince(at, now()))}
                    </Text>
                  </Tap>
                </View>
              );
            })}
          </View>

          <Text style={styles.label} accessibilityRole="header">
            {t(TIPS_TITLE)}
          </Text>
          <View style={[styles.card, styles.tips]}>
            {TIPS.map((tip) => (
              <Text key={tip} style={styles.name}>
                {t(tip)}
              </Text>
            ))}
          </View>
          <Text style={styles.small} testID="prevention-note">
            {t(TIPS_NOTE)}
          </Text>
        </ScrollView>
        {running !== null && (
          <View style={StyleSheet.absoluteFill}>
            <StretchScreen
              exercises={routineOf(running)}
              session={{
                routine: `prevention:${running}`,
                minutes: routineMinutes(running),
              }}
              onDone={(session) => {
                if (session.exercises > 0) {
                  saveDone(running, now());
                }
                setFinished(doneOf(running, session));
              }}
              onLeave={() => setRunning(null)}
            />
          </View>
        )}
        {running === null && finished !== null && (
          <PreventionDone
            done={finished}
            canPost={outbox.signedIn}
            onClose={(post) => {
              if (post) {
                outbox.post(finished);
              }
              setFinished(null);
            }}
          />
        )}
      </View>
    </StretchModal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    alignItems: "flex-end",
    paddingHorizontal: space.md,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xxl,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  line: {
    ...font.body,
    color: color.textMuted,
  },
  label: {
    ...font.label,
    color: color.textMuted,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  tips: {
    gap: space.md,
    padding: space.md,
  },
  inset: {
    marginHorizontal: space.md,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.md,
    justifyContent: "center",
    gap: space.xs / 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  name: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
});
