import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { t, tPlural } from "../i18n";
import { useRunAwake } from "../navigation/useRunAwake";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { clockText } from "../units/duration";
import { BreathCircle } from "./BreathCircle";
import { chime, tick } from "./chime";
import { type Exercise, EXERCISES, READY_S, SWITCH_S } from "./exercises";
import { Figure } from "./Figure";
import { FigureFront } from "./FigureFront";
import { chainOf } from "./flows";
import { RoutineChooser } from "./RoutineChooser";
import { type Minutes, routineExercises, type RoutineKey } from "./routines";

/**
 * The stretching after a run (TASK-285 part B, ADR-0247; the flow of
 * TASK-466 part A, ADR-0378): exercises one after the other, each with the figure
 * doing it, a line on how, and a countdown.
 *
 * Each exercise starts with «Get ready» (`READY_S`), while the figure goes
 * down into the pose; the hold's time starts only then, with a tick. The
 * last seconds of a hold tick too, and a bell rings at its end. An
 * exercise held on each side gets a shorter «Switch sides» (`SWITCH_S`)
 * while the figure stands up, turns round and goes down again. Near the
 * end of an exercise the next one is named. «Pause» holds the time,
 * «Skip» goes on to the next exercise, «End» leaves for «Your run» at any
 * moment, and so does «Done» on the last one.
 *
 * A sequence (TASK-531 part D, `flows.ts`) has one «Get ready», on its
 * first pose: each pose after it begins at once, with a tick, and the bell
 * rings when the sequence ends. Its poses tick no last seconds; held for
 * one breath they say «Breathe in» or «Breathe out»; the second half of a
 * salutation is mirrored, and its lunge says its side. A half salutation
 * done counts as one exercise.
 *
 * Leaving the app pauses it (TASK-535 part C, O9; the user's choice of
 * 2026-12-04): the time away is a pause of the saved session, and back in
 * the app it waits, paused, for «Resume».
 */

/** The countdown's step. */
export const TICK_MS = 1000;
/** «Get ready» and «Switch sides», in seconds: kept with the exercises,
 * where a routine's length is counted. */
export { READY_S, SWITCH_S };
/** The last seconds of a hold that tick. */
export const COUNT_IN_S = 3;
/** How near the end of an exercise the next one is named, in seconds. */
export const NEXT_SHOWN_S = 5;
/** How often the time left is said to a screen reader. */
export const SAID_EVERY_S = 10;

/** The breath's circle at its largest, in points (TASK-531 part D). */
const BREATH_CIRCLE_MAX = 150;
/** The clock's line, which the circle stands in for when it shows. */
const CLOCK_LINE = fontSize.display * 1.25;

/** What a session was, told to `onDone` as it ends (TASK-475 part B,
 * ADR-0386): enough for the API to keep it as a stretching session. */
export type StretchDone = {
  /** The routine's key, or the key of the category it was made from. */
  routine: string;
  /** The length chosen; null when the exercises were given without one. */
  minutes: number | null;
  /** When the first exercise began and the session ended, in ms. */
  startedAt: number;
  endedAt: number;
  /** «Pause», in seconds since it began. */
  pauses: { from_s: number; to_s: number }[];
  /** The exercises held to their end, «Skip» left out. */
  exercises: number;
};

/** What a running session was so far: `StretchDone` but what the screen
 * knows itself. */
type Summary = () => Omit<StretchDone, "routine" | "minutes">;

type Props = {
  /** The stretching is over, skipped or done: on to «Your run». */
  onLeave: () => void;
  /** These exercises at once, without asking how long. */
  exercises?: readonly Exercise[];
  /** The routine whose length is asked first, when no exercises are given. */
  routine?: RoutineKey;
  /**
   * What the exercises given are, for whoever keeps the session (TASK-520):
   * the key of the category they were composed from and their minutes. With
   * it a session of given exercises is told to `onDone` as one of a routine
   * is; without it, as before, it has no length and is not kept.
   */
  session?: { routine: string; minutes: number };
  /** Told what the session was, just before `onLeave`, once its first
   * exercise has begun (TASK-475, the sport «Stretching»); never when the
   * length was not chosen. */
  onDone?: (done: StretchDone) => void;
};

/** "0:20", "1:05": the seconds left as a clock. */
export function clockLabel(seconds: number): string {
  return clockText(seconds, { rounding: "ceil", hours: false });
}

/** Getting into the pose, or holding it. */
type Phase = "ready" | "hold";

/** Where the routine is: which exercise, which side, what, how long still. */
type Step = { index: number; side: 0 | 1; phase: Phase; left: number };

/** The start of exercise `index`: «Get ready» on its first side. */
function start(index: number): Step {
  return { index, side: 0, phase: "ready", left: READY_S };
}

/** Whether exercise `index` goes on from a step of the same sequence. */
function chainedOn(exercises: readonly Exercise[], index: number): boolean {
  return (
    index > 0 &&
    chainOf(exercises[index]) !== undefined &&
    chainOf(exercises[index - 1]) !== undefined
  );
}

/** Where exercise `index` begins: «Get ready», or in a sequence its hold. */
function entry(exercises: readonly Exercise[], index: number): Step {
  return chainedOn(exercises, index)
    ? { index, side: 0, phase: "hold", left: exercises[index].seconds }
    : start(index);
}

/** How long the phase of `step` lasts in all. */
function phaseSeconds(step: Step, exercise: Exercise): number {
  if (step.phase === "hold") {
    return exercise.seconds;
  }
  return step.side === 1 ? SWITCH_S : READY_S;
}

/**
 * The stretching over the app. Given its exercises it starts them at once;
 * otherwise it first asks how long (`RoutineChooser`, TASK-466 part B) and
 * runs the routine's exercises for that length.
 */
export function StretchScreen({
  onLeave,
  exercises,
  routine = "afterRun",
  session,
  onDone,
}: Props) {
  const [chosen, setChosen] = useState<readonly Exercise[] | undefined>(exercises);
  const [minutes, setMinutes] = useState<Minutes | null>(null);
  // What the running session was, asked as it ends (TASK-475): none before
  // its first exercise.
  const summary = useRef<Summary | null>(null);
  const register = useCallback((summarize: Summary | null) => {
    summary.current = summarize;
  }, []);
  const told = useRef(false);
  const leave = useCallback(() => {
    const done = summary.current?.() ?? null;
    if (done !== null && onDone !== undefined && !told.current) {
      told.current = true;
      onDone({
        routine: session?.routine ?? routine,
        minutes: session?.minutes ?? minutes,
        ...done,
      });
    }
    onLeave();
  }, [minutes, onDone, onLeave, routine, session]);
  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      // Android's back button leaves, as «End» does.
      onRequestClose={leave}
    >
      <StatusBar hidden />
      {chosen === undefined ? (
        <RoutineChooser
          routine={routine}
          onChoose={(length) => {
            setMinutes(length);
            setChosen(routineExercises(routine, length));
          }}
          onLeave={leave}
        />
      ) : (
        <StretchRun onLeave={leave} exercises={chosen} register={register} />
      )}
    </Modal>
  );
}

function StretchRun({
  onLeave,
  exercises = EXERCISES,
  register,
}: {
  onLeave: () => void;
  exercises?: readonly Exercise[];
  /** Given how to say what it was so far (TASK-475); null as it goes. */
  register?: (summarize: Summary | null) => void;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const [step, setStep] = useState<Step>(() => start(0));
  const [paused, setPaused] = useState(false);
  // The session as it goes (TASK-475): when it began, its pauses, the
  // exercises held to their end.
  const began = useRef<number | null>(null);
  const pauses = useRef<{ from_s: number; to_s: number }[]>([]);
  const pausedAt = useRef<number | null>(null);
  const held = useRef(0);
  useEffect(() => {
    began.current = Date.now();
  }, []);
  useEffect(() => {
    if (register === undefined) {
      return;
    }
    register(() => {
      const endedAt = Date.now();
      const startedAt = began.current ?? endedAt;
      const since = (ms: number) => Math.max(0, (ms - startedAt) / 1000);
      const open =
        pausedAt.current === null
          ? []
          : [{ from_s: since(pausedAt.current), to_s: since(endedAt) }];
      return {
        startedAt,
        endedAt,
        pauses: [...pauses.current, ...open],
        exercises: held.current,
      };
    });
    return () => register(null);
  }, [register]);
  useEffect(() => {
    if (paused) {
      // Leaving the app has noted when already: the effect may run only once
      // the app is back.
      if (pausedAt.current === null) {
        pausedAt.current = Date.now();
      }
    } else if (pausedAt.current !== null) {
      const startedAt = began.current ?? pausedAt.current ?? Date.now();
      const since = (ms: number) => Math.max(0, (ms - startedAt) / 1000);
      pauses.current.push({ from_s: since(pausedAt.current), to_s: since(Date.now()) });
      pausedAt.current = null;
    }
  }, [paused]);
  // Out of the app (a call, another app, the phone locked): paused from
  // that moment, and so when back (TASK-535 C).
  useEffect(() => {
    const listening = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        return;
      }
      if (pausedAt.current === null) {
        pausedAt.current = Date.now();
      }
      setPaused(true);
    });
    return () => listening.remove();
  }, []);
  const exercise = exercises[step.index];
  const next = exercises[step.index + 1];
  const last = next === undefined;

  // Where the timer is, kept by the timer itself: two ticks may fire before
  // React has drawn the first (under jest they do), and the second must
  // count from the first. The screen follows it through `step`.
  const now = useRef(step);
  const leave = useRef(onLeave);
  useEffect(() => {
    leave.current = onLeave;
  }, [onLeave]);

  useRunAwake(true);

  /** The timer moves on: what it reads next, and what the screen shows. */
  const go = useCallback((to: Step) => {
    now.current = to;
    setStep(to);
  }, []);

  /** The phase is over: the hold, the other side, the next exercise, or the end. */
  const advance = useCallback(
    (from: Step) => {
      const done = exercises[from.index];
      if (from.phase === "ready") {
        tick();
        go({ ...from, phase: "hold", left: done.seconds });
        return;
      }
      // On to the next pose of a sequence with a tick; the bell at its end.
      if (chainedOn(exercises, from.index + 1)) {
        tick();
      } else {
        chime();
      }
      if (done.sides && from.side === 0) {
        go({ index: from.index, side: 1, phase: "ready", left: SWITCH_S });
        AccessibilityInfo.announceForAccessibility(t("Switch sides"));
        return;
      }
      // Held to its end, its last side too (TASK-475); in a sequence, a half
      // salutation ended.
      const chain = chainOf(done);
      if (chain === undefined || chain.ends) {
        held.current += 1;
      }
      if (from.index + 1 < exercises.length) {
        go(entry(exercises, from.index + 1));
        AccessibilityInfo.announceForAccessibility(t(exercises[from.index + 1].name));
        return;
      }
      go({ ...from, left: 0 });
      leave.current();
    },
    [exercises, go],
  );

  // The countdown: one second at a time while not paused.
  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = setInterval(() => {
      const at = now.current;
      if (at.left > 1) {
        go({ ...at, left: at.left - 1 });
        if (
          at.phase === "hold" &&
          at.left - 1 <= COUNT_IN_S &&
          chainOf(exercises[at.index]) === undefined
        ) {
          tick();
        }
      } else if (at.left === 1) {
        advance(at);
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [paused, advance, go, exercises]);

  // The time left, now and then, for a screen reader.
  useEffect(() => {
    if (
      step.phase === "hold" &&
      step.left > 0 &&
      step.left % SAID_EVERY_S === 0 &&
      step.left < exercise.seconds
    ) {
      AccessibilityInfo.announceForAccessibility(
        tPlural(step.left, "{count} second left", "{count} seconds left"),
      );
    }
  }, [step.phase, step.left, exercise.seconds]);

  /** «Skip»: straight to the next exercise's «Get ready», or in a
   * sequence to its next pose. */
  const skip = useCallback(() => {
    if (next === undefined) {
      return;
    }
    go(entry(exercises, step.index + 1));
    AccessibilityInfo.announceForAccessibility(t(next.name));
  }, [exercises, go, next, step.index]);

  const chain = chainOf(exercise);
  const side = exercise.sides ? step.side : chain?.sided ? chain.side : null;
  const sideLabel =
    side === null ? null : side === 0 ? t("Right side") : t("Left side");
  const mirrored = step.side === 1 || chain?.side === 1;
  const holding = step.phase === "hold";
  const phaseLabel = holding
    ? null
    : step.side === 1
      ? t("Switch sides")
      : t("Get ready");
  // The next exercise, named in the last seconds of this one's last side.
  const lastSide = !exercise.sides || step.side === 1;
  const nextLabel =
    holding && lastSide && next !== undefined && step.left <= NEXT_SHOWN_S
      ? t("Next: {exercise}", { exercise: t(next.name) })
      : null;
  const breathLabel =
    holding && chain?.breath === "in"
      ? t("Breathe in")
      : holding && chain?.breath === "out"
        ? t("Breathe out")
        : null;
  const total = phaseSeconds(step, exercise);
  // The breath's circle behind the clock, in a sequence held a breath a pose:
  // the figure gives up the height the circle takes over the clock's line,
  // so the screen still fits.
  const breath = chain?.breath ?? null;
  const circle = Math.min(BREATH_CIRCLE_MAX, windowHeight * 0.18);
  const figureHeight =
    Math.min(360, windowHeight * 0.4) - (breath !== null ? circle - CLOCK_LINE : 0);

  return (
    // It scrolls when the phone's text is large (TASK-540, O26): the clock,
    // the figure and the buttons stay reachable, never cut at the bottom.
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.screen}
      bounces={false}
      testID="stretch-screen"
    >
      <View style={styles.top}>
        <Text style={styles.count}>
          {t("{index} of {total}", {
            index: step.index + 1,
            total: exercises.length,
          })}
        </Text>
        <Text style={styles.name} accessibilityRole="header">
          {t(exercise.name)}
        </Text>
        <Text style={styles.howTo}>{t(exercise.howTo)}</Text>
        {sideLabel !== null && <Text style={styles.side}>{sideLabel}</Text>}
      </View>
      {exercise.front !== undefined ? (
        <FigureFront
          pose={exercise.front}
          look={exercise.look}
          mat={exercise.look === "full" && exercise.position === "floor"}
          breath={exercise.frontBreath}
          breathing={holding && !paused}
          breathMs={exercise.tempoMs}
          height={figureHeight}
          mirrored={mirrored}
          testID="stretch-figure"
        />
      ) : (
        <Figure
          pose={exercise.pose}
          look={exercise.look}
          mat={exercise.look === "full" && exercise.position === "floor"}
          breath={exercise.breath}
          breathing={holding && !paused}
          breathMs={exercise.tempoMs}
          height={figureHeight}
          mirrored={mirrored}
          testID="stretch-figure"
        />
      )}
      <View style={styles.bottom}>
        <Text
          style={[
            styles.phase,
            phaseLabel === null && breathLabel !== null && styles.phaseBreath,
          ]}
        >
          {phaseLabel ?? breathLabel ?? nextLabel ?? " "}
        </Text>
        <View
          style={[
            styles.clockBox,
            breath !== null && { width: circle, height: circle },
          ]}
        >
          {breath !== null && holding && (
            <BreathCircle
              breath={breath}
              breathKey={step.index}
              running={!paused}
              secondsLeft={step.left}
              size={circle}
            />
          )}
          <Text
            style={[styles.clock, !holding && styles.clockReady]}
            accessibilityRole="timer"
            accessibilityLabel={tPlural(
              step.left,
              "{count} second left",
              "{count} seconds left",
            )}
          >
            {clockLabel(step.left)}
          </Text>
        </View>
        <View style={styles.bar} accessible={false}>
          <View
            style={[styles.barLeft, !holding && styles.barReady, { flex: step.left }]}
          />
          <View style={{ flex: total - step.left }} />
        </View>
        <View style={styles.buttons}>
          <Pressable
            style={[styles.button, styles.buttonMain]}
            onPress={() => setPaused((p) => !p)}
            accessibilityRole="button"
          >
            <Text style={[styles.buttonText, styles.buttonMainText]}>
              {paused ? t("Resume") : t("Pause")}
            </Text>
          </Pressable>
          {!last && (
            <Pressable style={styles.button} onPress={skip} accessibilityRole="button">
              <Text style={styles.buttonText}>{t("Skip")}</Text>
            </Pressable>
          )}
          <Pressable style={styles.button} onPress={onLeave} accessibilityRole="button">
            <Text style={styles.buttonText}>{last ? t("Done") : t("End")}</Text>
          </Pressable>
        </View>
        <Text style={styles.care}>{t("Stop if it hurts.")}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: color.background,
  },
  screen: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingTop: space.xxl * 2,
    paddingBottom: space.xxl,
    paddingHorizontal: space.xl,
    backgroundColor: color.background,
  },
  top: {
    gap: space.sm,
  },
  count: {
    ...font.label,
    color: color.textMuted,
    textTransform: "uppercase",
  },
  name: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  howTo: {
    color: color.textMuted,
    fontSize: fontSize.body,
    lineHeight: fontSize.body * 1.4,
  },
  side: {
    color: color.accent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  bottom: {
    gap: space.md,
    alignItems: "center",
  },
  phase: {
    color: color.accent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  // «Breathe in», «Breathe out»: read at a glance, from the mat.
  phaseBreath: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  clockBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  clock: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  clockReady: {
    color: color.textMuted,
  },
  bar: {
    alignSelf: "stretch",
    flexDirection: "row",
    height: space.xs,
    borderRadius: space.xs / 2,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  barLeft: {
    backgroundColor: color.accent,
  },
  barReady: {
    backgroundColor: color.textFaint,
  },
  buttons: {
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "center",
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
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // «Pause» is the one most pressed: filled, the others around it.
  buttonMain: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  buttonMainText: {
    color: color.onAccent,
  },
  care: {
    color: color.textFaint,
    fontSize: fontSize.small,
  },
});
