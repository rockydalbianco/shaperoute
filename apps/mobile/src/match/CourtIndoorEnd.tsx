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
import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { Tile } from "../screens/RunPanel";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { color, space } from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { BasketFinal } from "./BasketEnd";
import { basketPointsOf, type BasketUnderWay } from "./basketState";
import { type CourtIndoor, courtIndoorWindow } from "./courtIndoor";
import { ESTIMATE } from "./IndoorMatchEnd";
import { plausibleMetres } from "./indoorMatch";
import { INDOORS } from "./MatchStart";
import { TennisFinal } from "./TennisEnd";
import type { TennisUnderWay } from "./tennisState";
import {
  changeCourtIndoor,
  endCourtIndoorMatch,
  resumeCourtIndoorMatch,
} from "./useCourtIndoor";
import type { CourtIndoorSaved } from "./useCourtIndoorOutbox";
import { useCourtIndoorReadings } from "./useCourtIndoorReadings";

/**
 * The end of a match of basketball, tennis or padel indoors (TASK-552 part
 * D1b-A), as football's (IndoorMatchEnd): the final score of its sport
 * (BasketFinal, TennisFinal), then the time and, when Health has them, the
 * metres from the steps «(estimate)» and the heart rate. No map: indoors
 * there is no track. «Save» keeps it and sends it (useCourtIndoorOutbox),
 * «Keep running» goes back to the match, «Discard» lets it go.
 */
export function CourtIndoorEnd({
  indoor,
  onSave,
  onSignIn,
  distance = matchDistanceReader(),
  heart = heartReader(),
}: {
  indoor: CourtIndoor;
  onSave: (
    indoor: CourtIndoor,
    metres: number | null,
    heart?: { avgBpm: number; maxBpm: number; shown: boolean } | null,
  ) => CourtIndoorSaved;
  /** «Sign up or log in», signed out; without it, the account's own door. */
  onSignIn?: () => void;
  /** Where Health is read; for the tests, fakes. */
  distance?: DistanceReader | null;
  heart?: HeartReader | null;
}) {
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const { signedIn, signIn } = useActivitiesDoor();
  const readings = useCourtIndoorReadings(indoor, distance, heart);
  const [discarding, setDiscarding] = useState(false);
  const [problem, setProblem] = useState(false);
  const { match } = indoor;
  const window = courtIndoorWindow(indoor);
  const seconds = window === null ? 0 : (window.endMs - window.startMs) / 1000;
  const read = readings.kind === "done" ? readings : null;
  const metres = plausibleMetres(read?.metres ?? null, seconds);
  const beats = read?.heart ?? null;
  const colour = color.accent;

  function save() {
    const saved = onSave(
      indoor,
      metres > 0 ? metres : null,
      beats === null ? null : { ...beats, shown: true },
    );
    if (saved === "kept") {
      endCourtIndoorMatch();
    } else {
      setProblem(true);
    }
  }

  return (
    <View style={gymStyles.screen} testID="court-indoor-end">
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
            testID="court-indoor-end-square"
          />
          <Text style={gymStyles.muted}>{t(INDOORS)}</Text>
        </View>
        {match.sport === "basketball" ? (
          <BasketFinal
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball"
                  ? change(before as BasketUnderWay)
                  : before,
              )
            }
          />
        ) : (
          <TennisFinal
            match={match}
            update={(change) =>
              changeCourtIndoor((before) =>
                before.sport === "basketball"
                  ? before
                  : change(before as TennisUnderWay),
              )
            }
          />
        )}
        {match.sport === "basketball" && (
          <View style={styles.tiles}>
            <Tile
              label={t("Points scored")}
              value={String(basketPointsOf(match))}
              veil={colour}
            />
          </View>
        )}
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
              onPress={endCourtIndoorMatch}
              accessibilityRole="button"
              testID="court-indoor-discard-sure"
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
              onPress={() => resumeCourtIndoorMatch()}
              accessibilityRole="button"
              testID="court-indoor-resume"
            >
              <Text style={gymStyles.buttonText}>{t("Keep running")}</Text>
            </Pressable>
            <View style={gymStyles.row}>
              <Pressable
                style={gymStyles.button}
                onPress={() => setDiscarding(true)}
                accessibilityRole="button"
                testID="court-indoor-discard"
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
                  testID="court-indoor-save"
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
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  link: {
    textDecorationLine: "underline",
  },
});
