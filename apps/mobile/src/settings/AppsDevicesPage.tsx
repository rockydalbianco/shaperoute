import { useState } from "react";
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  type NativeHeadphoneMotion,
  nativeHeadphoneMotion,
} from "../../modules/headphone-motion";
import { HeadphoneMotionTrial } from "../headphoneMotion/HeadphoneMotionTrial";
import { type HealthRoutes, healthRoutes } from "../health/workoutRoutes";
import { t } from "../i18n";
import { AddPastActivity } from "../imports/AddPastActivity";
import { filePickerAvailable, type PickFile } from "../imports/pickActivityFile";
import { StravaSetting } from "../strava/StravaSetting";
import { useStrava } from "../strava/useStrava";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";
import { isPreview } from "../updates/channel";
import { InSettingsGroup, settingsGroupFace, useSettingsGroup } from "./settingsGroup";

/** Strava's name, as its own row has it (`StravaSetting`): a name, not
 * translated. */
const STRAVA = "Strava";

/** The row of the AirPods trial (TASK-627): English, on the testers' build
 * only, so no table has it. */
const AIRPODS_TRIAL = "AirPods motion (trial)";

/** The headphones' sensors, only on the testers' build with the module in
 * it and the phone able to read them: never on the stores' build. */
function trialHeadphones(): NativeHeadphoneMotion | null {
  if (!isPreview()) {
    return null;
  }
  const motion = nativeHeadphoneMotion();
  return motion !== null && motion.isAvailable() ? motion : null;
}

export type AppsDevicesPageProps = {
  visible: boolean;
  onClose: () => void;
  /** An iPhone: Apple Health and Apple Watch are its own. The tests say. */
  ios?: boolean;
  /** The fakes of the tests, as «Add past activity» takes them. */
  available?: boolean;
  pickFile?: PickFile;
  /** The reader of Apple Health's workouts: null (HEALTH_ROUTES_ON off, or
   * no library) hides «From Apple Health». */
  routes?: HealthRoutes | null;
  fetchFn?: typeof fetch;
  /** The AirPods' sensors for the trial (TASK-627): null hides its row. */
  headphones?: NativeHeadphoneMotion | null;
};

/**
 * The page of «Apps and devices» (TASK-607, ADR-0472): Strava as in
 * «Settings» before it; on an iPhone what MuW does with Apple Health, with
 * «From Apple Health» (TASK-598 part A), and how MuW gets on the watch;
 * «From a file» for a GPX, TCX, FIT or IGC of another app (TASK-312). The
 * last two are «Add past activity», opened here: nothing of it is new.
 */
export function AppsDevicesPage({ visible, onClose, ...rest }: AppsDevicesPageProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Its own edges, as the page of «Body» (TASK-366). */}
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          {/* Opened from a row of a card: the page's groups are their own. */}
          <InSettingsGroup.Provider value={false}>
            <Page onClose={onClose} {...rest} />
          </InSettingsGroup.Provider>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

function Page({
  onClose,
  ios = Platform.OS === "ios",
  available = filePickerAvailable(),
  pickFile,
  routes = healthRoutes(),
  fetchFn,
  headphones = trialHeadphones(),
}: Omit<AppsDevicesPageProps, "visible">) {
  const insets = useSafeAreaInsets();
  const group = useSettingsGroup();
  // The card of Strava's rows, as a group of «Settings» (`settingsGroupFace`).
  const stravaCard = settingsGroupFace(useGlassMode());
  const strava = useStrava();
  // What of «Add past activity» is open over the entries.
  const [adding, setAdding] = useState<"health" | "file" | "airpods" | null>(null);
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <BackButton onPress={adding === null ? onClose : () => setAdding(null)} />
        <Text style={styles.title} accessibilityRole="header">
          {t("Apps and devices")}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {adding === "health" && (
          <AddPastActivity
            opened
            healthAtOnce
            onDone={() => setAdding(null)}
            available={available}
            pickFile={pickFile}
            routes={routes}
            fetchFn={fetchFn}
          />
        )}
        {adding === "file" && (
          <AddPastActivity
            opened
            fileAtOnce
            onDone={() => setAdding(null)}
            available={available}
            pickFile={pickFile}
            fetchFn={fetchFn}
          />
        )}
        {adding === "airpods" && headphones !== null && (
          <HeadphoneMotionTrial motion={headphones} />
        )}
        {adding === null && (
          <>
            {/* A title as the others' (the user's «Sì, uniformalo», 2026-12-12),
                its rows in a card as in «Settings»: StravaSetting in a card
                has no label of its own. Nothing when the API has no Strava. */}
            {strava.status.available && (
              <View style={styles.entry} testID="apps-devices-strava">
                <Text style={styles.name} accessibilityRole="header">
                  {STRAVA}
                </Text>
                <View style={stravaCard}>
                  <View style={styles.cardRows}>
                    <View style={styles.firstLineHidden}>
                      <InSettingsGroup.Provider value={true}>
                        <StravaSetting />
                      </InSettingsGroup.Provider>
                    </View>
                  </View>
                </View>
                {/* How a Strava activity gets into MuW (TASK-607, B7): through
                    Apple Health, so on an iPhone that has «From Apple Health».
                    Texts approved by the user on 2026-12-22, after the trial
                    on the phone (the activity arrives with its route). */}
                {ios && routes !== null && (
                  <View style={styles.steps} testID="apps-devices-strava-health">
                    <Text style={styles.words}>
                      {t("Bring your Strava activities to MuW")}
                    </Text>
                    <Text style={styles.note}>
                      {t("1. In Strava, turn on Apple Health in the settings.")}
                    </Text>
                    <Text style={styles.note}>
                      {t(
                        "2. In MuW, open «Add past activity», then «From Apple Health».",
                      )}
                    </Text>
                  </View>
                )}
              </View>
            )}
            {ios && (
              <View style={styles.entry} testID="apps-devices-health">
                <Text style={styles.name} accessibilityRole="header">
                  {t("Apple Health")}
                </Text>
                <Text style={styles.words}>
                  {t(
                    "MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep.",
                  )}
                </Text>
                {routes !== null && (
                  <View style={[styles.menu, group]}>
                    <Tap
                      style={styles.row}
                      onPress={() => setAdding("health")}
                      accessibilityRole="button"
                    >
                      <Text style={styles.rowText}>{t("From Apple Health")}</Text>
                    </Tap>
                  </View>
                )}
                <Text style={styles.note}>
                  {t("Change what MuW can read in the iPhone's Settings.")}
                </Text>
              </View>
            )}
            {ios && (
              <View style={styles.entry} testID="apps-devices-watch">
                <Text style={styles.name} accessibilityRole="header">
                  {t("Apple Watch")}
                </Text>
                <Text style={styles.words}>
                  {t("Install MuW from the Watch app on your iPhone.")}
                </Text>
              </View>
            )}
            {available && (
              <View style={styles.entry} testID="apps-devices-file">
                <View style={[styles.menu, group]}>
                  <Tap
                    style={styles.row}
                    onPress={() => setAdding("file")}
                    accessibilityRole="button"
                  >
                    <Text style={styles.rowText}>{t("From a file")}</Text>
                  </Tap>
                </View>
                <Text style={styles.note}>
                  {t("GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…")}
                </Text>
              </View>
            )}
            {headphones !== null && (
              <View style={styles.entry} testID="apps-devices-airpods-trial">
                <View style={[styles.menu, group]}>
                  <Tap
                    style={styles.row}
                    onPress={() => setAdding("airpods")}
                    accessibilityRole="button"
                  >
                    <Text style={styles.rowText}>{AIRPODS_TRIAL}</Text>
                  </Tap>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  content: {
    gap: space.lg,
    padding: space.md,
  },
  entry: {
    gap: space.sm,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  words: {
    color: color.text,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  steps: {
    gap: space.xs,
  },
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  menu: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
});
