import type { GroupShape } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import { type Activity, fetchActivities, MAX_ACTIVITIES_PAGE } from "../api/activities";
import { startedLabel } from "../activities/activityText";
import { sportName } from "../activities/calendarText";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { distanceLabel } from "../units/format";

/** The sports one piece may be drawn with: on foot, or by bike, as the API
 * says (group_shape_rules.same_sport); any other only with itself. */
const FAMILIES: readonly (readonly string[])[] = [
  ["running", "walking", "hiking"],
  ["cycling", "gravel_biking", "e_biking", "mountain_biking"],
];

export function sameSport(shapeActivity: string, runActivity: string): boolean {
  return (
    shapeActivity === runActivity ||
    FAMILIES.some(
      (family) => family.includes(shapeActivity) && family.includes(runActivity),
    )
  );
}

/**
 * The activities that may draw a piece of `shape`, the newest first: recorded
 * with MuW, of its sport, started within its days. The API judges again;
 * this only leaves out what it would refuse anyway.
 */
export function drawingActivities(
  shape: Pick<GroupShape, "activity" | "starts_at" | "ends_at">,
  activities: readonly Activity[],
): Activity[] {
  const from = Date.parse(shape.starts_at);
  const to = Date.parse(shape.ends_at);
  return activities.filter((one) => {
    const at = Date.parse(one.started_at);
    return (
      (one.source === undefined || one.source === "muw") &&
      sameSport(shape.activity, one.activity ?? "running") &&
      at >= from &&
      at <= to
    );
  });
}

type Listed =
  { kind: "loading" } | { kind: "failed" } | { kind: "ready"; activities: Activity[] };

type Props = {
  shape: GroupShape;
  onClose: () => void;
  /** The key of the activity chosen. */
  onChosen: (key: string) => void;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Use an activity I did» (TASK-602 part B, ADR-0468): the holder of a
 * piece picks one of their saved activities, and the API says whether it
 * draws the piece. A run is never linked by itself: saving it knows
 * nothing of the shapes.
 */
export function ActivityChoice(props: Props) {
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Choice {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Choice({ shape, onClose, onChosen, fetchFn, apiKey }: Props) {
  const insets = useSafeAreaInsets();
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [listed, setListed] = useState<Listed>({ kind: "loading" });

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchActivities(apiUrl, token, null, {
      fetchFn,
      key: apiKey,
      limit: MAX_ACTIVITIES_PAGE,
    }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setListed({
          kind: "ready",
          activities: drawingActivities(shape, outcome.value.activities),
        });
        return;
      }
      if (sessionEnded(outcome)) {
        account.sessionEnded(token);
      }
      setListed({ kind: "failed" });
    });
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, fetchFn, shape, token]);

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.md },
      ]}
      testID="group-shape-activities"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Use an activity I did")}
      </Text>
      <ScrollView contentContainerStyle={styles.list}>
        {listed.kind === "loading" && <ActivityIndicator color={color.textMuted} />}
        {listed.kind === "failed" && (
          <Text style={styles.problem} accessibilityRole="alert">
            {t("Your activities could not load.")}
          </Text>
        )}
        {listed.kind === "ready" && listed.activities.length === 0 && (
          <Text style={styles.empty}>{t("No activities yet")}</Text>
        )}
        {listed.kind === "ready" &&
          listed.activities.map((one) => (
            <Tap
              key={one.id}
              style={styles.row}
              onPress={() => onChosen(one.id)}
              accessibilityRole="button"
              testID={`group-shape-activity-${one.id}`}
            >
              <Text style={styles.rowTitle} numberOfLines={1}>
                {`${sportName(one.activity ?? "running")} · ${distanceLabel(one.distance_m)}`}
              </Text>
              <Text style={styles.rowFacts} numberOfLines={1}>
                {startedLabel(one.started_at)}
              </Text>
            </Tap>
          ))}
      </ScrollView>
      <Tap style={styles.button} onPress={onClose} accessibilityRole="button">
        <Text style={styles.buttonText}>{t("Not now")}</Text>
      </Tap>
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
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  list: {
    gap: space.sm,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  empty: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  rowTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rowFacts: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
