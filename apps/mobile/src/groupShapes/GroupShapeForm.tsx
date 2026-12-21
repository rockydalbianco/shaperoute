import {
  GROUP_SHAPE_DAYS_DEFAULT,
  GROUP_SHAPE_DAYS_MAX,
  GROUP_SHAPE_DAYS_MIN,
  GROUP_SHAPE_PIECES_MAX,
  GROUP_SHAPE_PIECES_MIN,
  GROUP_SHAPE_TITLE_MAX,
  type GroupShape,
  type GroupShapeRequest,
  type RunActivity,
} from "@shaperoute/shared-types";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import { favoriteTitle, type Keepable } from "../favorites/favoriteRoute";
import { FavoritePicker } from "../groups/GroupOutings";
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
import { createGroupShape } from "./groupShapesApi";

/** The most pieces a group of `members` may cut a shape into: one each,
 * 20 at most (the user's choice 2). */
export function maxPieces(members: number): number {
  return Math.min(Math.max(members, GROUP_SHAPE_PIECES_MIN), GROUP_SHAPE_PIECES_MAX);
}

/** What POST /groups/{id}/shapes takes: the favorite's route as kept, with
 * the shape's title, pieces and days. The walks of a word with the pen up
 * go too: the API says no to them. */
export function shapeRequest(
  route: Keepable,
  title: string,
  pieces: number,
  days: number,
): GroupShapeRequest & { walks?: unknown } {
  const kept = route.request;
  return {
    city: kept.city,
    shape: kept.shape,
    word: kept.word,
    style: kept.style,
    distance_m: kept.distance_m,
    route_m: kept.route_m,
    similarity: kept.similarity,
    points: kept.points,
    ...(kept.walks !== undefined && kept.walks.length > 0 ? { walks: kept.walks } : {}),
    ...(kept.on_foot !== undefined && kept.on_foot.length > 0
      ? { on_foot: kept.on_foot }
      : {}),
    ...(kept.activity === undefined ? {} : { activity: kept.activity as RunActivity }),
    ...(kept.rotation_deg != null ? { rotation_deg: kept.rotation_deg } : {}),
    title: title.trim(),
    pieces,
    days,
  };
}

type Props = {
  groupId: string;
  /** How many members the group has: as many pieces at most. */
  members: number;
  onClose: () => void;
  onDone: (shape: GroupShape) => void;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «New group shape» (TASK-602 part B, ADR-0468): «Pick a route from your
 * favorites», then its title, how many pieces (from 2 to one per member)
 * and how many days (1 to 30, 7 if left). Any member starts one; the API
 * says no when the group has one going.
 */
export function GroupShapeForm(props: Props) {
  const [route, setRoute] = useState<Keepable | null>(null);
  if (route === null) {
    return (
      <FavoritePicker
        onClose={props.onClose}
        onChosen={setRoute}
        fetchFn={props.fetchFn}
        apiKey={props.apiKey}
      />
    );
  }
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Form {...props} route={route} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Form({
  groupId,
  members,
  route,
  onClose,
  onDone,
  fetchFn,
  apiKey,
}: Props & { route: Keepable }) {
  const insets = useSafeAreaInsets();
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const most = maxPieces(members);
  const [title, setTitle] = useState(
    favoriteTitle(route.request).slice(0, GROUP_SHAPE_TITLE_MAX),
  );
  const [pieces, setPieces] = useState(most);
  const [days, setDays] = useState(GROUP_SHAPE_DAYS_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = title.trim().length > 0 && !busy;

  async function create() {
    if (apiUrl === null || token === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await createGroupShape(
      apiUrl,
      token,
      groupId,
      shapeRequest(route, title, pieces, days),
      { fetchFn, key: apiKey },
    );
    setBusy(false);
    if (outcome.kind === "ok") {
      onDone(outcome.value);
      return;
    }
    if (sessionEnded(outcome)) {
      account.sessionEnded(token);
    }
    setProblem(
      outcome.kind === "api_error" &&
        outcome.message === "The group has a shape going already: wait for it to end."
        ? t("The group has a shape going already: wait for it to end.")
        : t("Something went wrong."),
    );
  }

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.md },
      ]}
      testID="group-shape-form"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title} accessibilityRole="header">
          {t("New group shape")}
        </Text>
        <Text style={styles.hint}>
          {t("Draw one big shape together: each member runs one piece.")}
        </Text>
        <Text style={styles.route}>
          {`${favoriteTitle(route.request)} · ${distanceLabel(route.request.route_m)}`}
        </Text>
        <Text style={styles.label}>{t("Title")}</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          maxLength={GROUP_SHAPE_TITLE_MAX}
          accessibilityLabel={t("Title")}
          testID="group-shape-title"
        />
        <Count
          label={t("Pieces")}
          value={pieces}
          min={GROUP_SHAPE_PIECES_MIN}
          max={most}
          onChange={setPieces}
          testID="group-shape-pieces"
        />
        <Count
          label={t("Days")}
          value={days}
          min={GROUP_SHAPE_DAYS_MIN}
          max={GROUP_SHAPE_DAYS_MAX}
          onChange={setDays}
          testID="group-shape-days"
        />
        {problem !== null && (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        )}
      </ScrollView>
      <View style={styles.buttons}>
        <Tap style={styles.button} onPress={onClose} accessibilityRole="button">
          <Text style={styles.buttonText}>{t("Not now")}</Text>
        </Tap>
        <Tap
          style={[styles.button, styles.primary, !ready && styles.off]}
          onPress={() => void create()}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          testID="group-shape-create"
        >
          <Text style={[styles.buttonText, styles.primaryText]}>{t("Create")}</Text>
        </Tap>
      </View>
    </View>
  );
}

/** A number with «−» and «+», read out as an adjustable value. */
function Count({
  label,
  value,
  min,
  max,
  onChange,
  testID,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  testID: string;
}) {
  return (
    <View
      style={styles.count}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "increment") {
          onChange(Math.min(max, value + 1));
        } else if (event.nativeEvent.actionName === "decrement") {
          onChange(Math.max(min, value - 1));
        }
      }}
      testID={testID}
    >
      <Text style={styles.countLabel}>{label}</Text>
      <Tap
        style={[styles.step, value <= min && styles.off]}
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        testID={`${testID}-less`}
      >
        <Text style={styles.stepText}>−</Text>
      </Tap>
      <Text style={styles.countValue} testID={`${testID}-value`}>
        {value}
      </Text>
      <Tap
        style={[styles.step, value >= max && styles.off]}
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        testID={`${testID}-more`}
      >
        <Text style={styles.stepText}>+</Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: space.lg,
    backgroundColor: color.background,
  },
  content: {
    gap: space.md,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  route: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  count: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  countLabel: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  countValue: {
    minWidth: MIN_TAP_SIZE,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.title,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
    paddingTop: space.md,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  primary: {
    backgroundColor: color.accent,
    borderColor: color.accent,
  },
  off: {
    opacity: 0.5,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.onAccent,
  },
});
