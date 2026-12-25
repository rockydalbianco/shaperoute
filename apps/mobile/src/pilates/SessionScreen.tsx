import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../i18n";
import { useRunAwake } from "../navigation/useRunAwake";
import { chime, tick } from "../stretch/chime";
import type { StretchDone } from "../stretch/StretchScreen";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { CloseButton } from "../ui/CloseButton";
import { clockText } from "../units/duration";
import { SessionDone } from "./SessionDone";
import { SessionExercise } from "./SessionExercise";
import { SessionPrepare } from "./SessionPrepare";
import {
  advance,
  doneOf,
  finish,
  newRun,
  next,
  pause,
  previous,
  repNow,
  resume,
  type SessionRun,
  sessionSeconds,
  start,
  stepsOf,
  totalsOf,
} from "./sessionRun";
import { type PilatesSession, planOf, type SessionStep } from "./sessions";
import { exerciseName, SCREEN } from "./texts";

/** How often the screen looks at the time. It is drawn again only when what
 * it says changes: a second, a repetition or a breath. */
export const LOOK_MS = 100;

/** What the screen says at `now`, to know whether to draw it again. */
function faceOf(run: SessionRun, steps: readonly SessionStep[], now: number): string {
  const second = Math.floor(sessionSeconds(run, now));
  const step = steps[run.index];
  return run.phase === "move" && step !== undefined
    ? `${second} ${repNow(run, step.exercise, step.reps, now).breath.key}`
    : String(second);
}

/**
 * A pilates session over the app (TASK-676 part D1, ADR-0492): exercise
 * after exercise, each one started by a touch; then its numbers and «Save»
 * or «Discard». What counts and what comes next is `sessionRun.ts`; here is
 * the time, the sounds and the screen.
 *
 * Leaving the app pauses it, as the stretching (TASK-535 part C): an
 * exercise waits, paused, for «Resume». The ✕ and Android's back button end
 * it: with something begun they show the numbers, so that nothing done is
 * lost by a touch; with nothing begun they leave.
 */
export function SessionScreen({
  session,
  onSave,
  onLeave,
}: {
  session: PilatesSession;
  /** «Save»: told just before `onLeave`. */
  onSave: (done: StretchDone) => void;
  onLeave: () => void;
}) {
  const steps = useMemo(() => stepsOf(planOf(session)), [session]);
  const [run, setRun] = useState(() => newRun(steps));
  const [now, setNow] = useState(() => Date.now());
  // Where it is, for the timer and the touches: two may come before React
  // has drawn the first.
  const current = useRef(run);
  const face = useRef("");
  const over = useRef(false);

  /** On to `after`, whatever brought it, with its sound and its words. */
  const go = useCallback(
    (after: SessionRun, at: number) => {
      const before = current.current;
      if (after === before) {
        return;
      }
      current.current = after;
      setRun(after);
      setNow(at);
      if (after.phase === "prepare" && after.index !== before.index) {
        const name = exerciseName(steps[after.index].exercise.key);
        AccessibilityInfo.announceForAccessibility(name ?? "");
      } else if (after.phase === "turn" && before.phase !== "turn") {
        AccessibilityInfo.announceForAccessibility(t("Switch sides"));
      } else if (after.phase === "done") {
        AccessibilityInfo.announceForAccessibility(t(SCREEN.done));
      }
    },
    [steps],
  );

  useRunAwake(run.phase !== "done");

  const ticking = run.phase !== "done" && run.pausedAt === null;
  useEffect(() => {
    if (!ticking) {
      return;
    }
    const timer = setInterval(() => {
      const at = Date.now();
      const before = current.current;
      const after = advance(before, steps, at);
      if (after !== before) {
        // A bell when a side or an exercise ends, a tick as one goes on.
        if (after.phase === "move") {
          tick();
        } else {
          chime();
        }
        go(after, at);
        return;
      }
      const seen = faceOf(before, steps, at);
      if (seen !== face.current) {
        face.current = seen;
        setNow(at);
      }
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [ticking, steps, go]);

  useEffect(() => {
    const listening = AppState.addEventListener("change", (state) => {
      const at = Date.now();
      const { phase } = current.current;
      if (state !== "active") {
        go(pause(current.current, at), at);
      } else if (phase === "prepare") {
        // Nothing moves here and there is no «Resume» to touch.
        go(resume(current.current, at), at);
      }
    });
    return () => listening.remove();
  }, [go]);

  /** A touch: what it does to the session, now. */
  const act = (
    change: (run: SessionRun, steps: readonly SessionStep[], now: number) => SessionRun,
  ) => {
    const at = Date.now();
    go(change(current.current, steps, at), at);
  };

  const close = () => {
    if (current.current.startedAt === null) {
      leave(null);
    } else {
      act(finish);
    }
  };

  const step = steps[run.index];
  return run.phase === "move" && step !== undefined
    ? `${second} ${repNow(run, step.exercise, step.reps, now).breath.key}`
    : String(second);
}

/**
 * A pilates session over the app (TASK-676 part D1, ADR-0492): exercise
 * after exercise, each one started by a touch; then its numbers and «Save»
 * or «Discard». What counts and what comes next is `sessionRun.ts`; here is
 * the time, the sounds and the screen.
 *
 * Leaving the app pauses it, as the stretching (TASK-535 part C): an
 * exercise waits, paused, for «Resume». The ✕ and Android's back button end
 * it: with something begun they show the numbers, so that nothing done is
 * lost by a touch; with nothing begun they leave.
 */
export function SessionScreen({
  session,
  onSave,
  onLeave,
}: {
  session: PilatesSession;
  /** «Save»: told just before `onLeave`. */
  onSave: (done: StretchDone) => void;
  onLeave: () => void;
}) {
  const steps = useMemo(() => stepsOf(planOf(session)), [session]);
  const [run, setRun] = useState(() => newRun(steps));
  const [now, setNow] = useState(() => Date.now());
  // Where it is, for the timer and the touches: two may come before React
  // has drawn the first.
  const current = useRef(run);
  const face = useRef("");
  const over = useRef(false);

  /** On to `after`, whatever brought it, with its sound and its words. */
  const go = useCallback(
    (after: SessionRun, at: number) => {
      const before = current.current;
      if (after === before) {
        return;
      }
      current.current = after;
      setRun(after);
      setNow(at);
      if (after.phase === "prepare" && after.index !== before.index) {
        const name = exerciseName(steps[after.index].exercise.key);
        AccessibilityInfo.announceForAccessibility(name ?? "");
      } else if (after.phase === "turn" && before.phase !== "turn") {
        AccessibilityInfo.announceForAccessibility(t("Switch sides"));
      } else if (after.phase === "done") {
        AccessibilityInfo.announceForAccessibility(t(SCREEN.done));
      }
    },
    [steps],
  );

  useRunAwake(run.phase !== "done");

  const ticking = run.phase !== "done" && run.pausedAt === null;
  useEffect(() => {
    if (!ticking) {
      return;
    }
    const timer = setInterval(() => {
      const at = Date.now();
      const before = current.current;
      const after = advance(before, steps, at);
      if (after !== before) {
        // A bell when a side or an exercise ends, a tick as one goes on.
        if (after.phase === "move") {
          tick();
        } else {
          chime();
        }
        go(after, at);
        return;
      }
      const seen = faceOf(before, steps, at);
      if (seen !== face.current) {
        face.current = seen;
        setNow(at);
      }
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [ticking, steps, go]);

  useEffect(() => {
    const listening = AppState.addEventListener("change", (state) => {
      const at = Date.now();
      const { phase } = current.current;
      if (state !== "active") {
        go(pause(current.current, at), at);
      } else if (phase === "prepare") {
        // Nothing moves here and there is no «Resume» to touch.
        go(resume(current.current, at), at);
      }
    });
    return () => listening.remove();
  }, [go]);

  /** A touch: what it does to the session, now. */
  const act = (
    change: (run: SessionRun, steps: readonly SessionStep[], now: number) => SessionRun,
  ) => {
    const at = Date.now();
    go(change(current.current, steps, at), at);
  };

  const close = () => {
    if (current.current.startedAt === null) {
      leave(null);
    } else {
      act(finish);
    }
  };
  /** Out of the screen, once, with what is to be kept. */
  const leave = (kept: StretchDone | null) => {
    if (over.current) {
      return;
    }
    over.current = true;
    if (kept !== null) {
      onSave(kept);
    }
    onLeave();
  };

  const step = steps[run.index];
  const done = run.phase === "done";
  const paused = run.pausedAt !== null;
  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      // At the end only «Save» or «Discard» say what becomes of it.
      onRequestClose={() => !done && close()}
    >
      <StatusBar hidden />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.screen}
        bounces={false}
        testID="pilates-session"
      >
        <View style={styles.top}>
          {done ? (
            <View style={styles.corner} />
          ) : (
            <CloseButton onPress={close} testID="pilates-close" />
          )}
          <Text style={styles.where}>
            {done
              ? t(SCREEN.title)
              : t("{index} of {total}", { index: run.index + 1, total: steps.length })}
          </Text>
          <Text style={[styles.where, styles.corner, styles.clock]}>
            {done ? "" : clockText(sessionSeconds(run, now), { rounding: "floor" })}
          </Text>
        </View>
        {!done && (
          <View style={styles.bar} accessible={false}>
            {steps.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.part,
                  i < run.index && styles.partDone,
                  i === run.index && styles.partNow,
                ]}
              />
            ))}
          </View>
        )}
        {done ? (
          <SessionDone
            session={session}
            figureKey={step.exercise.key}
            seconds={sessionSeconds(run, now)}
            {...totalsOf(run)}
            onSave={() => leave(doneOf(current.current, session))}
            onDiscard={() => leave(null)}
          />
        ) : run.phase === "prepare" ? (
          <SessionPrepare
            // The next exercise's figure begins at its own beginning.
            key={run.index}
            step={step}
            onStart={() => {
              tick();
              act((was, _, at) => start(was, at));
            }}
            onSkip={() => act(next)}
          />
        ) : (
          <SessionExercise
            key={run.index}
            step={step}
            side={run.side}
            turning={run.phase === "turn"}
            paused={paused}
            // Turning, the count is already the other side's.
            {...(run.phase === "turn"
              ? repNow({ ...run, spent: 0, since: null }, step.exercise, step.reps, now)
              : repNow(run, step.exercise, step.reps, now))}
            nextKey={steps[run.index + 1]?.exercise.key ?? null}
            onPrevious={() => act(previous)}
            onPauseOrResume={() =>
              act((was, _, at) =>
                was.pausedAt === null ? pause(was, at) : resume(was, at),
              )
            }
            onNext={() => act(next)}
          />
        )}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: color.background,
  },
  // It scrolls when the phone's text is large, as the stretching.
  screen: {
    flexGrow: 1,
    justifyContent: "space-between",
    gap: space.md,
    paddingTop: space.xxl * 2,
    paddingBottom: space.xxl,
    paddingHorizontal: space.xl,
    backgroundColor: color.background,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  corner: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
  },
  where: {
    ...font.body,
    color: color.textMuted,
    fontVariant: ["tabular-nums"],
  },
  clock: {
    textAlign: "right",
    lineHeight: MIN_TAP_SIZE,
  },
  bar: {
    flexDirection: "row",
    gap: space.xs,
  },
  part: {
    flex: 1,
    height: space.xs,
    borderRadius: space.xs / 2,
    backgroundColor: color.surfaceRaised,
  },
  partDone: {
    backgroundColor: color.text,
  },
  partNow: {
    backgroundColor: color.textMuted,
  },
});
