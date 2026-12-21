import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SIGN_IN_TO_KEEP_RUNS, useActivitiesDoor } from "../activities/activitiesDoor";
import { EndSquare } from "../activities/EndHero";
import { gymStyles } from "../gym/gymStyles";
import type { DistanceReader } from "../health/distanceReader";
import { heartReader } from "../health/heartModules";
import type { HeartReader } from "../health/heartSamples";
import { matchDistanceReader } from "../health/matchDistanceOn";
import { t, tLater } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { Tile } from "../screens/RunPanel";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { type IndoorMatch, indoorWindow, plausibleMetres } from "./indoorMatch";
import { Counter, RESULT_LABELS, Score, Taps } from "./MatchEnd";
import { INDOORS } from "./MatchStart";
import {
  changeScore,
  EVENT_KINDS,
  leastScore,
  type MatchUnderWay,
  resultOf,
} from "./matchState";
import { changeIndoorMatch, endIndoorMatch, resumeIndoorMatch } from "./useIndoorMatch";
import type { IndoorSaved } from "./useIndoorOutbox";
import { useIndoorReadings } from "./useIndoorReadings";

/** The distance of a match indoors: estimated from the steps (part 0
 * choice 3, «Km stimati dai passi»). */
export const ESTIMATE = tLater("{distance} (estimate)");

/**
 * The end of a match indoors (TASK-552 part B6b): the final score, the four
 * counts with + / −, the taps with their minute, then the time and, when
 * Health has them, the metres from the steps «(estimate)» and the heart
 * rate. No pitch and no map: indoors there is no track. «Save» keeps it
 * and sends it (useIndoorOutbox), «Keep going» goes back to the match,
 * «Discard» lets it go.
 */
export function IndoorMatchEnd({
  indoor,
  onSave,
  onSignIn,
  distance = matchDistanceReader(),
  heart = heartReader(),
}: {
  indoor: IndoorMatch;
  onSave: (
    indoor: IndoorMatch,
    metres: number | null,
    heart?: { avgBpm: number; maxBpm: number; shown: boolean } | null,
  ) => IndoorSaved;
  /** «Sign up or log in», signed out; without it, the account's own door. */
  onSignIn?: () => void;
  /** Where Health is read; for the tests, fakes. */
  distance?: DistanceReader | null;
  heart?: HeartReader | null;
}) {
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const { signedIn, signIn } = useActivitiesDoor();
  const readings = useIndoorReadings(indoor, distance, heart);
  const [discarding, setDiscarding] = useState(false);
  const [problem, setProblem] = useState(false);
  const { match } = indoor;
  const window = indoorWindow(indoor);
  const seconds = window === null ? 0 : (window.endMs - window.startMs) / 1000;
  const read = readings.kind === "done" ? readings : null;
  const metres = plausibleMetres(read?.metres ?? null, seconds);
  const beats = read?.heart ?? null;
  const update = (change: (before: MatchUnderWay) => MatchUnderWay) => {
    changeIndoorMatch((before) => change(before));
  };
  const colour = color.accent;

  function save() {
    const saved = onSave(
      indoor,
      metres > 0 ? metres : null,
      beats === null ? null : { ...beats, shown: true },
    );
    if (saved === "kept") {
      endIndoorMatch();
    } else {
      setProblem(true);
    }
  }

  return (
    <View style={gymStyles.screen} testID="indoor-end">
      <ScrollView
        contentContainerStyle={[
          gymStyles.content,
          {
            paddingTop: insets.top + space.lg,
            paddingBottom: insets.bottom + space.xl,
          },
        ]}
      >
        <View style={styles.sport}>
          <EndSquare
            colour={colour}
            source={SPORT_ICONS[match.sport]}
            testID="indoor-end-square"
          />
          <Text style={gymStyles.muted}>{t(INDOORS)}</Text>
        </View>
        <Text style={gymStyles.title} accessibilityRole="header">
          {t("Final score")}
        </Text>
        <View style={styles.score}>
          <Score
            label={t("Us")}
            value={match.scoreUs}
            less={match.scoreUs > leastScore(match)}
            onChange={(delta) => update((before) => changeScore(before, "us", delta))}
          />
          <Text style={styles.dash}>–</Text>
          <Score
            label={t("Them")}
            value={match.scoreThem}
            less={match.scoreThem > 0}
            onChange={(delta) => update((before) => changeScore(before, "them", delta))}
          />
        </View>
        <Text style={styles.result} testID="indoor-result">
          {t(RESULT_LABELS[resultOf(match)])}
        </Text>
        {EVENT_KINDS.map((kind) => (
          <Counter key={kind} match={match} kind={kind} update={update} />
        ))}
        <Taps match={match} />
        <View style={styles.tiles}>
          <Tile label={t("Time")} value={clockLabel(seconds * 1000)} veil={colour} />
          {metres > 0 && (
            <Tile
              label={t("Distance")}
              value={t(ESTIMATE, { distance: runDistanceLabel(metres, units) })}
              veil={colour}
            />
          )}
        </View>
        {beats !== null && (
          <View style={styles.tiles}>
            <Tile
              label={t("Avg heart rate")}
              value={String(beats.avgBpm)}
              unit="bpm"
              veil={colour}
            />
            {/* «Max» beside «Avg heart rate»: the long name is cut in the
                tile («Frequenza cardiaca massima»). */}
            <Tile
              label={t("Max")}
              value={String(beats.maxBpm)}
              unit="bpm"
              veil={colour}
            />
          </View>
        )}
        {problem && (
          <Text style={[gymStyles.muted, gymStyles.danger]}>
            {t("This run could not be kept on the phone. Try again.")}
          </Text>
        )}
        {!signedIn && (
          <Pressable onPress={onSignIn ?? signIn} accessibilityRole="button">
            <Text style={[gymStyles.text, styles.link]}>{t(SIGN_IN_TO_KEEP_RUNS)}</Text>
          </Pressable>
        )}
        {discarding ? (
          <View style={gymStyles.row}>
            <Pressable
              style={gymStyles.button}
              onPress={() => setDiscarding(false)}
              accessibilityRole="button"
            >
              <Text style={gymStyles.buttonText}>{t("Keep it")}</Text>
            </Pressable>
            <Pressable
              style={gymStyles.button}
              onPress={endIndoorMatch}
              accessibilityRole="button"
              testID="indoor-discard-sure"
            >
              <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                {t("Discard")}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable
              style={gymStyles.button}
              onPress={() => resumeIndoorMatch()}
              accessibilityRole="button"
              testID="indoor-resume"
            >
              <Text style={gymStyles.buttonText}>{t("Keep running")}</Text>
            </Pressable>
            <View style={gymStyles.row}>
              <Pressable
                style={gymStyles.button}
                onPress={() => setDiscarding(true)}
                accessibilityRole="button"
                testID="indoor-discard"
              >
                <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                  {t("Discard")}
                </Text>
              </Pressable>
              {signedIn && (
                <Pressable
                  style={[
                    gymStyles.button,
                    gymStyles.primary,
                    readings.kind === "reading" && gymStyles.disabled,
                  ]}
                  disabled={readings.kind === "reading"}
                  onPress={save}
                  accessibilityRole="button"
                  accessibilityLabel={t("Save to My activities")}
                  testID="indoor-save"
                >
                  <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                    {t("Save")}
                  </Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sport: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: space.sm,
  },
  score: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  dash: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  result: {
    alignSelf: "center",
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  link: {
    textDecorationLine: "underline",
  },
});
