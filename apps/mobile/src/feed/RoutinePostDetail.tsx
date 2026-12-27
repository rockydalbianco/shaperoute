import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import type {
  StretchRoutineItem,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { useRef, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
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

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { routinePostKeyOf } from "../api/routinePosts";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { exerciseByKey } from "../stretch/allExercises";
import { PoseFigure } from "../stretch/CategoryTile";
import { MY_ROUTINE_KEY } from "../stretch/MyRoutines";
import { routineExercises, routineMinutes } from "../stretch/routineItems";
import { hasRoomFor, keepRoutine, syncRoutines } from "../stretch/routineStore";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { useOpenOver } from "../ui/openOver";
import { useRoutinePostOutbox } from "./RoutinePostFlow";
import { routineLine, RoutinePostTile } from "./RoutinePostTile";

const FIGURE = 40;

/** «Quad stretch · 30 s each side», «Neck tilt · 20 s»: an exercise of the
 * routine with its hold; null for a key this version does not know. */
export function routineItemText(item: StretchRoutineItem): string | null {
  const exercise = exerciseByKey(item.exercise);
  if (exercise === undefined) {
    return null;
  }
  const hold = exercise.sides
    ? t("{seconds} s each side", { seconds: item.seconds })
    : t("{seconds} s", { seconds: item.seconds });
  return `${t(exercise.name)} · ${hold}`;
}

/**
 * The post in the Feed (TASK-466 part EB, ADR-0378): the tile, the routine
 * whole when tapped. «Do this routine» closes the sheet and starts the
 * routine on the stretching screen, saved as a stretching session; on iOS
 * only once the sheet is gone, as one sheet opened while another closes
 * leaves a black screen. «Save to my routines» keeps a copy among one's
 * own, then «Added to your routines» under the tile; with 20 already it
 * says so and keeps nothing.
 */
export function RoutinePost({
  routine,
  description,
  mine,
  drawingId,
  width,
  fetchFn,
}: {
  routine: StretchRoutinePosted;
  description: string | null;
  /** One's own: no «Save to my routines». */
  mine: boolean;
  /** What the others open it with: one's own is deleted by it. */
  drawingId: string;
  width: number;
  /** The tests' fake network. */
  fetchFn?: typeof fetch;
}) {
  const owner = useActivitiesDoor().owner ?? null;
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  // «Do this routine» waiting for the sheet to go (iOS).
  const pending = useRef<(() => void) | null>(null);
  const { exercises } = routineExercises(routine.items);

  function onStart() {
    const go = () =>
      startCategorySession(MY_ROUTINE_KEY, routineMinutes(exercises), exercises);
    setOpen(false);
    if (Platform.OS === "ios") {
      pending.current = go;
    } else {
      go();
    }
  }
  function onDismiss() {
    const go = pending.current;
    pending.current = null;
    go?.();
  }
  function onSave() {
    if (owner === null) {
      return;
    }
    if (!hasRoomFor(owner)) {
      Alert.alert(t("You already have 20 routines: delete one to add this."));
      return;
    }
    if (keepRoutine(owner, null, routine) === "full") {
      return;
    }
    if (apiUrl !== null && token !== null) {
      void syncRoutines(apiUrl, token, owner, fetchFn);
    }
    setOpen(false);
    setAdded(true);
  }

  return (
    <>
      <RoutinePostTile
        routine={routine}
        description={description}
        width={width}
        onOpen={() => setOpen(true)}
      />
      {added && (
        <Text style={gymStyles.muted} accessibilityRole="alert" testID="routine-added">
          {t("Added to your routines")}
        </Text>
      )}
      <RoutinePostDetail
        open={open}
        routine={routine}
        mine={mine}
        drawingId={drawingId}
        // MuW for routes only has no routines of one's own nor a place to do
        // them: it is read.
        onStart={exercises.length > 0 && !ROUTES_ONLY ? onStart : undefined}
        onSave={mine || owner === null || ROUTES_ONLY ? undefined : onSave}
        onClose={() => setOpen(false)}
        onDismiss={onDismiss}
      />
    </>
  );
}

/**
 * A stretching routine posted, opened whole (TASK-466 part EB, ADR-0378,
 * the user's «Sì, così» of 2026-11-26): its exercises in order, each with
 * its figure and hold, «Quad stretch · 30 s each side»; «Do this routine»
 * starts it on the stretching screen, saved as a stretching session; «Save
 * to my routines» copies it among one's own, but not on one's own post:
 * there, «Delete post», when this phone posted it. An exercise from a newer
 * app is left out, with the line that says to update.
 */
export function RoutinePostDetail({
  open,
  routine,
  mine,
  drawingId,
  onStart,
  onSave,
  onClose,
  onDeleted,
  onDismiss,
}: {
  open: boolean;
  routine: StretchRoutinePosted;
  mine: boolean;
  drawingId: string;
  /** «Do this routine»; absent when none of its exercises is known here. */
  onStart?: () => void;
  /** «Save to my routines»; absent on one's own post and signed out. */
  onSave?: () => void;
  onClose: () => void;
  /** One's own post was deleted here, before the page closes. */
  onDeleted?: () => void;
  /** The sheet is gone from the screen (iOS): the stretching may open. */
  onDismiss?: () => void;
}) {
  useOpenOver(open);
  return (
    <Modal
      visible={open}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {open && (
          <DetailPage
            routine={routine}
            mine={mine}
            drawingId={drawingId}
            onStart={onStart}
            onSave={onSave}
            onClose={onClose}
            onDeleted={onDeleted}
          />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function DetailPage({
  routine,
  mine,
  drawingId,
  onStart,
  onSave,
  onClose,
  onDeleted,
}: {
  routine: StretchRoutinePosted;
  mine: boolean;
  drawingId: string;
  onStart?: () => void;
  onSave?: () => void;
  onClose: () => void;
  /** One's own post was deleted here, before the page closes. */
  onDeleted?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const outbox = useRoutinePostOutbox();
  // The phone would not write the deletion: the post is still there.
  const [failed, setFailed] = useState(false);
  const { unknown } = routineExercises(routine.items);
  // One's own post is deleted by its key, which only the phone that posted
  // it has.
  const key =
    mine && outbox.owner !== null ? routinePostKeyOf(outbox.owner, drawingId) : null;
  function onDelete() {
    if (key === null) {
      return;
    }
    Alert.alert(
      t("Delete this post?"),
      t("Copies already made stay with whoever made them."),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Delete"),
          style: "destructive",
          onPress: () => {
            if (outbox.remove(key) !== "kept") {
              setFailed(true);
              return;
            }
            onDeleted?.();
            onClose();
          },
        },
      ],
    );
  }
  return (
    <View
      style={[
        gymStyles.screen,
        { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
      ]}
      testID="routine-detail"
    >
      <View style={styles.top}>
        <Text style={styles.kind}>{t("Stretching routine").toUpperCase()}</Text>
        <CloseButton onPress={onClose} testID="routine-detail-close" />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={gymStyles.title} accessibilityRole="header">
          {routine.name}
        </Text>
        <Text style={gymStyles.muted}>{routineLine(routine)}</Text>
        {unknown > 0 && (
          <Text style={gymStyles.muted} testID="routine-detail-newer">
            {t("Some exercises are from a newer MuW: update the app.")}
          </Text>
        )}
        {routine.items.map((item, i) => {
          const text = routineItemText(item);
          const exercise = exerciseByKey(item.exercise);
          if (text === null || exercise === undefined) {
            return null;
          }
          return (
            <View key={i} style={styles.item} testID="routine-detail-item">
              <View
                style={styles.figure}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <PoseFigure exercise={exercise} height={FIGURE} />
              </View>
              <Text style={[gymStyles.text, styles.itemText]}>{text}</Text>
            </View>
          );
        })}
      </ScrollView>
      {onStart !== undefined && (
        <Pressable
          style={({ pressed }) => [
            gymStyles.button,
            gymStyles.primary,
            styles.foot,
            pressed && styles.pressed,
          ]}
          onPress={onStart}
          accessibilityRole="button"
          testID="routine-detail-start"
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("Do this routine")}
          </Text>
        </Pressable>
      )}
      {onSave !== undefined && (
        <Pressable
          style={({ pressed }) => [
            gymStyles.button,
            styles.foot,
            styles.second,
            pressed && styles.pressed,
          ]}
          onPress={onSave}
          accessibilityRole="button"
          testID="routine-detail-save"
        >
          <Text style={gymStyles.buttonText}>{t("Save to my routines")}</Text>
        </Pressable>
      )}
      {ROUTES_ONLY && mine && key === null && (
        // Its key is on the phone that posted it, and nowhere else.
        <Text style={gymStyles.muted} testID="routine-detail-elsewhere">
          {t("Only the phone that published this post can delete it.")}
        </Text>
      )}
      {failed && (
        <Text style={[gymStyles.text, gymStyles.danger]} accessibilityRole="alert">
          {t("Something went wrong.")}
        </Text>
      )}
      {key !== null && (
        <Pressable
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          onPress={onDelete}
          accessibilityRole="button"
          testID="routine-detail-delete"
        >
          <Text style={[gymStyles.text, gymStyles.danger]}>{t("Delete post")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  kind: {
    ...font.label,
    color: color.textMuted,
  },
  content: {
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    gap: space.sm,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
  },
  figure: {
    width: FIGURE,
    height: FIGURE,
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: {
    flex: 1,
  },
  foot: {
    flex: 0,
    marginHorizontal: space.lg,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  second: {
    marginTop: space.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
