import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { loadOutbox } from "../activities/outbox";
import {
  keptHere,
  loadNotNow,
  newWorkouts,
  notNowMark,
  saveNotNow,
  type Span,
  spanOfWaiting,
} from "../health/newWorkouts";
import {
  type HealthRoutes,
  healthRoutes,
  type RouteWorkout,
} from "../health/workoutRoutes";
import { t, tPlural } from "../i18n";
import type { PickPhoto } from "../social/PublicParts";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { CloseButton } from "../ui/CloseButton";
import { useGlassSheet } from "../ui/SheetGlass";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";
import { AddPastActivity } from "./AddPastActivity";

const NONE: RouteWorkout[] = [];

type Shown = {
  /** The new workouts; empty: no card. */
  shown: RouteWorkout[];
  /** Looks again: after the list of «From Apple Health» closes. */
  look: () => void;
  /** «Not now»: no card until a workout that started later. */
  putOff: () => void;
};

/**
 * The new workouts of other apps in Apple Health (`health/newWorkouts.ts`),
 * looked for while «Feed» is on the screen (`active`) and each time the app
 * comes back to the front. Nothing without a reader of routes, and nothing
 * until the account's list of runs has come (the review of #2270, S1):
 * before it, every workout would look new. It looks again when the list
 * comes and when the account changes.
 */
export function useNewWorkouts(
  active: boolean,
  routes: HealthRoutes | null,
  now: () => number,
): Shown {
  // What the phone holds of the account: never the API (TASK-598 part F),
  // so nothing of a workout leaves the phone until it is added.
  const { list, owner, status, more } = useActivitiesDoor();
  const ready = status === "ready";
  // The latest, without looking again each time the list of runs moves.
  const held = useRef({ list, owner, more });
  useEffect(() => {
    held.current = { list, owner, more };
  });
  // The keys and the times of the runs seen waiting while the app is open,
  // for the account: no track. A run sent since is in neither the outbox
  // nor, until the list comes again, the list (N5).
  const seen = useRef<{ owner: number | null; runs: Map<string, Span | null> }>({
    owner: null,
    runs: new Map(),
  });
  // What a look found, and for which account: another account's, or any
  // while the list is not there, is not shown.
  const [found, setFound] = useState<{
    owner: number | null;
    workouts: RouteWorkout[];
  }>({ owner: null, workouts: NONE });
  const shown = ready && found.owner === owner ? found.workouts : NONE;
  const latest = useRef(0);
  const look = useCallback(() => {
    if (routes === null) {
      return;
    }
    const request = ++latest.current;
    const { list: listed, owner: account, more: older } = held.current;
    if (seen.current.owner !== account) {
      seen.current = { owner: account, runs: new Map() };
    }
    const waiting = loadOutbox().filter((run) => run.owner === account);
    for (const run of waiting) {
      seen.current.runs.set(run.id, spanOfWaiting(run));
    }
    void newWorkouts({
      routes,
      nowMs: now(),
      notNowMs: loadNotNow(),
      kept: keptHere(listed, waiting, older, seen.current.runs),
    }).then((workouts) => {
      if (request === latest.current) {
        setFound({ owner: account, workouts });
      }
    });
  }, [now, routes]);
  useEffect(() => {
    if (!ready) {
      // A look on its way is dropped.
      latest.current += 1;
    }
    if (!active || routes === null || !ready) {
      return;
    }
    look();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        look();
      }
    });
    return () => subscription.remove();
  }, [active, look, routes, ready, owner]);
  const putOff = useCallback(() => {
    const mark = notNowMark(shown);
    if (mark !== null) {
      saveNotNow(mark);
    }
    // A look still on its way would bring the card back.
    latest.current += 1;
    setFound({ owner, workouts: NONE });
  }, [owner, shown]);
  return { shown, look, putOff };
}

type Props = {
  /** «Feed» is the page on the screen. */
  active: boolean;
  /** The reader of Apple Health's workouts and routes; null (the switch
   * off, Android, Expo Go): no card. The tests give a fake. */
  routes?: HealthRoutes | null;
  /** The clock: the tests give a fixed one. */
  now?: () => number;
  /** A workout was added, or the list closed: the Feed asks again. */
  onAdded?: () => void;
  /** What AddPastActivity takes, for the tests. */
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
};

/**
 * «New from your watch» at the top of the Feed (TASK-598 part B, ADR-0464;
 * the texts the user approved on 2026-12-08): how many workouts with a
 * route other apps saved in Apple Health since the last look, not yet in
 * MuW. «Add» opens the list of «From Apple Health», as the Feed's «+» does;
 * «Not now» hides the card until a newer workout comes.
 */
export function NewWorkoutsCard({
  active,
  routes = healthRoutes(),
  now = Date.now,
  onAdded,
  pick,
  fetchFn,
}: Props) {
  const { shown, look, putOff } = useNewWorkouts(active, routes, now);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  const close = () => {
    setOpen(false);
    look();
    onAdded?.();
  };
  if (routes === null) {
    return null;
  }
  const count = shown.length;
  return (
    <>
      {/* In the Feed's head after «Group runs», coming in as its blocks
          do (`ui/Cascade`); with nothing new, no block and no room. */}
      {count > 0 && (
        <Cascade index={3}>
          <View style={styles.card} testID="new-workouts-card">
            <Text style={styles.title} accessibilityRole="header">
              {t("New from your watch")}
            </Text>
            <Text style={styles.line}>
              {tPlural(
                count,
                "{count} workout with a route in Apple Health. Add it to MuW?",
                "{count} workouts with a route in Apple Health. Add them to MuW?",
              )}
            </Text>
            <View style={styles.buttons}>
              <Tap
                style={[styles.button, styles.primary]}
                onPress={() => setOpen(true)}
                accessibilityRole="button"
                testID="new-workouts-add"
              >
                <Text style={[styles.buttonText, styles.primaryText]}>{t("Add")}</Text>
              </Tap>
              <Tap
                style={styles.button}
                onPress={putOff}
                accessibilityRole="button"
                testID="new-workouts-not-now"
              >
                <Text style={styles.buttonText}>{t("Not now")}</Text>
              </Tap>
            </View>
          </View>
        </Cascade>
      )}
      <SheetModal visible={open} onRequestClose={close} dim testID="new-workouts-sheet">
        <Pressable
          style={[styles.backdrop, { minHeight: insets.top + space.xl }]}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
        />
        <View
          style={[
            styles.sheet,
            glassSheet,
            { paddingBottom: insets.bottom + space.lg },
          ]}
        >
          {glassBack}
          <View style={styles.head}>
            <Text
              style={styles.sheetTitle}
              accessibilityRole="header"
              numberOfLines={1}
            >
              {t("From Apple Health")}
            </Text>
            <CloseButton onPress={close} testID="new-workouts-close" />
          </View>
          <View style={styles.content}>
            {open && (
              <AddPastActivity
                opened
                healthAtOnce
                onDone={close}
                routes={routes}
                pick={pick}
                fetchFn={fetchFn}
              />
            )}
          </View>
        </View>
      </SheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  // As a card of the head of «Feed»: the surface, the Feed's sand on its
  // edge.
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.section.feed,
    backgroundColor: color.surface,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primary: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  primaryText: {
    color: color.onAccent,
  },
  backdrop: {
    flexGrow: 1,
  },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: space.sm,
  },
  sheetTitle: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
  },
  content: {
    flexShrink: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
});
