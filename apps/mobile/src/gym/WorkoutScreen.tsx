import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { BodyProfile } from "../body/bodyProfile";
import { useBody } from "../body/useBody";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { LiveShareButton } from "../liveShare/LiveShareButton";
import { useLiveShareNumbers } from "../liveShare/useLiveShareNumbers";
import { clockLabel } from "../navigation/freeRun";
import { useRunAwake } from "../navigation/useRunAwake";
import { HoldButton, RING_SIZE, ROUND_BUTTON } from "../screens/HoldButton";
import { SportLine } from "../sportSigns/SportIcon";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { GlassDock } from "../ui/GlassDock";
import { glassDockOn } from "../ui/glassDockOn";
import { litGlass } from "../ui/litGlass";
import { useGlassMode } from "../ui/useGlassMode";
import { useUnits } from "../units/useUnits";
import { exerciseName, gymExercise } from "./catalog";
import { ExerciseFigure } from "./ExerciseFigure";
import { GuideButton } from "./ExerciseGrid";
import { ExerciseGuide } from "./ExerciseGuide";
import { ExerciseHistory } from "./ExerciseHistoryPage";
import { historyKey, lastTime, lastValues } from "./exerciseHistory";
import { planItemLine } from "./GymDrawGuide";
import { ExerciseList } from "./ExerciseList";
import { ExerciseSetupLine } from "./ExerciseSetupLine";
import { ExercisePicker } from "./ExercisePicker";
import { gymKcal, gymKcalLabel } from "./gymKcal";
import { gymLiveStats } from "./gymLive";
import { gymStyles } from "./gymStyles";
import { LastTime } from "./LastTime";
import { moveOf } from "./moves";
import { MuscleMap } from "./MuscleMap";
import { musclesOf } from "./muscles";
import { useRestAlert } from "./restAlert";
import { RestPanel } from "./RestPanel";
import { type Rest, restOver } from "./restTimer";
import { SetFields, type SetTexts, textsOf, valuesOfTexts } from "./SetFields";
import { type Entry, fieldsOf, sameEntry, type SetValues, setOf } from "./setKinds";
import { StillTraining } from "./StillTraining";
import { useExerciseHistory } from "./useExerciseHistory";
import { useNow } from "./useNow";
import { changeWorkout } from "./useWorkout";
import { minimizeWorkout, typedBefore, workoutGoesOn } from "./useWorkoutMinimized";
import {
  activeMs,
  chooseExercise,
  finishWorkout,
  isPaused,
  logSet,
  nextSetNumber,
  pauseWorkout,
  planProgress,
  planStep,
  planTarget,
  restNow,
  resumeWorkout,
  sameAgainValues,
  setsOf,
  shiftWorkoutRest,
  skipRest,
  stillAsking,
  stillTraining,
  waitingForFirst,
  type Workout,
} from "./workout";

/** The name of what `entry` is, in the app's language. */
export function entryName(entry: Entry): string {
  return exerciseName(
    "exercise" in entry ? { exercise: entry.exercise } : { name: entry.name },
    appLanguage(),
  );
}

/** «Next: {exercise} · set {n}», for the rest and its notification. */
export function nextLabel(workout: Workout): string | null {
  return workout.current === null
    ? null
    : t("Next: {exercise} · set {n}", {
        exercise: entryName(workout.current),
        n: String(nextSetNumber(workout)),
      });
}

/**
 * The clock and the energy so far, the only lines of the head that move
 * each second (TASK-535 part D). The energy is the user's «Stima MET
 * sempre» (part C); a free workout stays at 0:00 until its first exercise
 * (TASK-511). It stops ticking once the workout has ended.
 */
function WorkoutClock({
  workout,
  body,
  fixed,
}: {
  workout: Workout;
  body: BodyProfile;
  fixed?: number;
}) {
  const waiting = waitingForFirst(workout);
  const nowMs = useNow(!waiting && workout.endedMs === null, fixed);
  const timeMs = waiting ? 0 : activeMs(workout, nowMs);
  const kcal = waiting
    ? null
    : gymKcalLabel(
        gymKcal(
          workout.sets,
          timeMs / 1000,
          body,
          new Date(workout.startedMs).getFullYear(),
        ),
      );
  return (
    <>
      <Text style={styles.clock} accessibilityRole="timer" testID="gym-clock">
        {clockLabel(timeMs)}
      </Text>
      {kcal !== null && (
        <Text style={[gymStyles.muted, styles.energy]} testID="gym-kcal">
          {kcal}
        </Text>
      )}
    </>
  );
}

/** «Still training?», when nothing has been logged for a while. */
function StillAsking({ workout, fixed }: { workout: Workout; fixed?: number }) {
  const nowMs = useNow(workout.endedMs === null, fixed);
  if (!stillAsking(workout, nowMs)) {
    return null;
  }
  return (
    <StillTraining
      onYes={() => changeWorkout((going, at) => stillTraining(going, at))}
      onFinish={() => changeWorkout((going, at) => finishWorkout(going, at))}
    />
  );
}

/** The rest's panel, counting down on its own and gone at its end. */
function RestBox({
  rest,
  next,
  fixed,
}: {
  rest: Rest;
  next: string | null;
  fixed?: number;
}) {
  const nowMs = useNow(true, fixed);
  if (restOver(rest, nowMs)) {
    return null;
  }
  return (
    <RestPanel
      rest={rest}
      nowMs={nowMs}
      next={next}
      onShift={(delta) =>
        changeWorkout((going, at) => shiftWorkoutRest(going, delta, at))
      }
      onSkip={() => changeWorkout((going, at) => skipRest(going, at))}
      onChoose={(seconds) => changeWorkout((going, at) => restNow(going, seconds, at))}
    />
  );
}

/**
 * A workout at the gym while it lasts (TASK-385 part B, the user's choices
 * of 2026-11-04): the time without the pauses, the exercise being done
 * with the boxes of its next set, «Log set» and «Same again», «+ Exercise»,
 * the rest after each set, the sets so far, «Pause» and «Stop» to hold.
 * A set or a rest ends a «Pause»; the clock runs through the rests. The
 * screen stays on while a rest counts down. «Share live» (TASK-424 part
 * B2): the link shows the time, the exercise in progress and the calories,
 * with no map.
 */
export function WorkoutScreen({
  workout,
  nowMs,
  fetchFn,
  apiKey,
  historyFetchFn,
}: {
  workout: Workout;
  /** For the tests: the time held still. Without it the clock, the rest
   * and «Still training?» follow the time on their own (`useNow`), and the
   * rest of the screen is drawn again only when the workout changes
   * (TASK-535 part D). */
  nowMs?: number;
  /** For the tests: the fetch and the API key of «Share live». */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** For the tests: the fetch of the exercise's history (TASK-483 B). */
  historyFetchFn?: typeof fetch;
}) {
  const insets = useSafeAreaInsets();
  // The buttons in glass (TASK-690); as they were with the switch off.
  const glassMode = useGlassMode();
  const plain = glassDockOn() && litGlass(glassMode, "plain");
  const round = glassDockOn() && litGlass(glassMode, "round");
  const primary = glassDockOn() && litGlass(glassMode, "primary");
  const units = useUnits();
  const body = useBody();
  const [picking, setPicking] = useState(workout.current === null);
  // The guide of the exercise under way, in place of the workout (part E).
  const [guiding, setGuiding] = useState(false);
  // Its history, in place of the workout too (TASK-483 part B).
  const [historyOpen, setHistoryOpen] = useState(false);
  // The history's time, fixed when it opens: its chart is not drawn again
  // each second.
  const [historyAt, setHistoryAt] = useState(() => Date.now());
  const history = useExerciseHistory(workout.current, historyFetchFn);
  const last = history.history === null ? null : lastTime(history.history);
  // What the boxes of a set hold first: the last set of the exercise, or
  // what the plan aims at (TASK-411 C) with last time's first set for the
  // fields the plan leaves empty (TASK-483 B), or nothing.
  function startTexts(going: Workout, entry: Entry): SetTexts {
    const done = setsOf(going, entry).at(-1);
    if (done !== undefined) {
      return textsOf(entry, done, units);
    }
    const target = planTarget(going, entry);
    const before =
      last !== null && going.current !== null && sameEntry(going.current, entry)
        ? lastValues(last)
        : null;
    if (target === null && before === null) {
      // Nothing to start from: 10 reps, the weight left to choose (TASK-511).
      return fieldsOf(entry).includes("reps") ? { reps: String(FIRST_REPS) } : {};
    }
    return textsOf(entry, { ...before, ...target }, units);
  }
  // What is typed; null until something is, and the boxes hold startTexts
  // (so last time fills them when the history comes after the exercise).
  const [typed, setTyped] = useState<SetTexts | null>(() => typedBefore(workout));
  const texts =
    typed ?? (workout.current === null ? {} : startTexts(workout, workout.current));

  // A set logged; when the plan moves on to its next exercise, its boxes
  // hold what the plan aims at.
  function log(values: SetValues) {
    const moved: { to: Workout | null } = { to: null };
    changeWorkout((going, at) => {
      const after = logSet(going, values, at);
      if (
        after?.current != null &&
        going.current !== null &&
        !sameEntry(after.current, going.current)
      ) {
        moved.to = after;
      }
      return after;
    });
    if (moved.to?.current != null) {
      setTyped(null);
      setHistoryOpen(false);
    }
  }
  const paused = isPaused(workout);
  // The rest under way: the workout's own tick (useWorkout) counts it a
  // second after its end; its panel hides at the end itself (RestBox).
  const rest =
    workout.rest !== null && (nowMs === undefined || !restOver(workout.rest, nowMs))
      ? workout.rest
      : null;
  const next = nextLabel(workout);
  useRestAlert(rest, next);
  useRunAwake(rest !== null);
  // No watch follows a workout at the gym yet: no live heart rate to send.
  const liveNumbers = useCallback(
    (atMs: number) => gymLiveStats(workout, atMs, body, entryName, null),
    [workout, body],
  );
  // Made small or whole again (TASK-633), the link goes on.
  useLiveShareNumbers("gym", liveNumbers, paused, workoutGoesOn);

  const current = workout.current;
  const whole =
    current === null
      ? null
      : setOf(current, valuesOfTexts(current, texts, units), 0, true);
  const again = sameAgainValues(workout);

  function pick(entry: Entry) {
    changeWorkout((going, at) => chooseExercise(going, entry, at));
    setTyped(null);
    setHistoryOpen(false);
    setPicking(false);
  }

  if (picking) {
    return (
      <View style={[gymStyles.screen, { paddingTop: insets.top + space.lg }]}>
        <ExercisePicker onPick={pick} onClose={() => setPicking(false)} />
      </View>
    );
  }

  const language = appLanguage();
  const guided =
    current !== null && "exercise" in current
      ? gymExercise(current.exercise)
      : undefined;
  const move = guided === undefined ? null : moveOf(guided.key);
  const worked = guided === undefined ? null : musclesOf(guided.key);
  if (guiding && guided !== undefined) {
    return (
      <View style={[gymStyles.screen, { paddingTop: insets.top + space.lg }]}>
        <View style={[gymStyles.content, styles.guide]}>
          <ExerciseGuide
            exercise={guided}
            language={language}
            onBack={() => setGuiding(false)}
          />
        </View>
      </View>
    );
  }

  if (historyOpen && current !== null) {
    return (
      <View style={[gymStyles.screen, { paddingTop: insets.top + space.lg }]}>
        <View style={[gymStyles.content, styles.guide]}>
          <ExerciseHistory
            title={entryName(current)}
            state={history}
            units={units}
            nowMs={nowMs ?? historyAt}
            onBack={() => setHistoryOpen(false)}
          />
        </View>
      </View>
    );
  }

  const done = workout.sets.length > 0;
  const progress = planProgress(workout);
  const step = planStep(workout);
  const waiting = waitingForFirst(workout);
  // Beside «Same again» with an exercise under way and the glass on.
  const addExercise = (
    <Pressable
      style={[
        gymStyles.button,
        current === null ? [gymStyles.primary, primary] : plain,
        glassDockOn() && current !== null && styles.paired,
      ]}
      onPress={() => setPicking(true)}
      accessibilityRole="button"
      testID="add-exercise"
    >
      <Text style={[gymStyles.buttonText, current === null && gymStyles.primaryText]}>
        {t("+ Exercise")}
      </Text>
    </Pressable>
  );
  const sameAgain = (
    <Pressable
      style={[
        gymStyles.button,
        plain,
        glassDockOn() && styles.paired,
        again === null && gymStyles.disabled,
      ]}
      disabled={again === null}
      onPress={() => {
        if (current !== null && again !== null) {
          setTyped(textsOf(current, again, units));
          log(again);
        }
      }}
      accessibilityRole="button"
      testID="same-again"
    >
      <Text style={gymStyles.buttonText}>{t("Same again")}</Text>
    </Pressable>
  );
  const pauseOrResume = () =>
    changeWorkout((going, at) =>
      paused ? resumeWorkout(going, at) : pauseWorkout(going, at),
    );
  const stop = () => changeWorkout((going, at) => finishWorkout(going, at));
  return (
    <View style={gymStyles.screen} testID="gym-workout">
      <ScrollView
        contentContainerStyle={[
          gymStyles.content,
          { paddingTop: insets.top + space.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.head}>
          {/* The workout made small: the app under it, its bar over it
              (TASK-633). */}
          <Pressable
            style={[styles.minimize, glassDockOn() && [styles.minimizeRound, round]]}
            onPress={() => minimizeWorkout(workout, typed)}
            hitSlop={space.sm}
            accessibilityRole="button"
            accessibilityLabel={t("Minimize workout")}
            testID="gym-minimize"
          >
            {glassDockOn() ? (
              <View style={styles.minimizeChevron} />
            ) : (
              <Text style={styles.minimizeSign}>⌄</Text>
            )}
          </Pressable>
          <SportLine
            activity="gym"
            size={fontSize.small}
            tint={color.textMuted}
            textStyle={gymStyles.muted}
          >
            {t("Gym")}
          </SportLine>
          <WorkoutClock workout={workout} body={body} fixed={nowMs} />
          {waiting && (
            <Text style={gymStyles.muted} testID="gym-waiting">
              {t("Starts with the first exercise")}
            </Text>
          )}
          {progress !== null && (
            <View style={styles.bar} importantForAccessibility="no-hide-descendants">
              <View
                style={[
                  styles.barDone,
                  {
                    width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                  },
                ]}
              />
            </View>
          )}
          {progress !== null && (
            <Text style={gymStyles.muted} testID="plan-progress">
              {`${workout.plan?.name ?? ""} · ${t("Plan: {done}/{total} sets", {
                done: String(progress.done),
                total: String(progress.total),
              })}`}
            </Text>
          )}
          {paused && <Text style={gymStyles.muted}>{t("Paused")}</Text>}
          <LiveShareButton
            canStart={workout.endedMs === null}
            trackless={{ activity: "gym" }}
            fetchFn={fetchFn}
            apiKey={apiKey}
          />
        </View>
        <StillAsking workout={workout} fixed={nowMs} />
        {rest !== null && <RestBox rest={rest} next={next} fixed={nowMs} />}
        {current !== null && (
          <View style={styles.set} testID="gym-set">
            <View style={styles.name}>
              {move !== null && <ExerciseFigure move={move} size={NAME_FIGURE} />}
              {worked !== null && (
                <MuscleMap
                  worked={worked}
                  height={NAME_FIGURE}
                  language={language}
                  testID="set-muscles"
                />
              )}
              <Text style={[gymStyles.title, styles.nameText]}>
                {entryName(current)}
              </Text>
              {guided !== undefined && (
                <GuideButton
                  exercise={guided}
                  language={language}
                  onGuide={() => setGuiding(true)}
                />
              )}
            </View>
            {/* «My setup» (TASK-630 part B): the seat and the pins, before the
                set. Keyed, so its sheet closes with its exercise. */}
            <ExerciseSetupLine
              key={historyKey(current)}
              setupKey={historyKey(current)}
            />
            {history.history !== null && last !== null && (
              <LastTime
                history={history.history}
                target={planTarget(workout, current)}
                units={units}
                onHistory={() => {
                  setHistoryAt(Date.now());
                  setHistoryOpen(true);
                }}
              />
            )}
            {step === null ? (
              <Text style={gymStyles.muted}>
                {t("Set {n}", { n: String(nextSetNumber(workout)) })}
              </Text>
            ) : (
              <View style={styles.step} testID="plan-step">
                <Text style={gymStyles.muted}>
                  {t("Set {n} of {total}", {
                    n: String(step.set),
                    total: String(step.sets),
                  })}
                </Text>
                <View
                  style={styles.dots}
                  importantForAccessibility="no-hide-descendants"
                >
                  {Array.from({ length: step.sets }, (_, i) => (
                    <View
                      key={i}
                      style={[styles.dot, i < step.set - 1 && styles.dotDone]}
                    />
                  ))}
                </View>
              </View>
            )}
            <SetFields
              entry={current}
              texts={texts}
              units={units}
              onChange={setTyped}
            />
            <Pressable
              style={[
                gymStyles.button,
                gymStyles.primary,
                primary,
                styles.log,
                whole === null && gymStyles.disabled,
              ]}
              disabled={whole === null}
              onPress={() => log(valuesOfTexts(current, texts, units))}
              accessibilityRole="button"
              testID="log-set"
            >
              <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                {`✓ ${t("Log set")}`}
              </Text>
            </Pressable>
            {glassDockOn() ? (
              <View style={styles.pair}>
                {sameAgain}
                {addExercise}
              </View>
            ) : (
              sameAgain
            )}
          </View>
        )}
        {step?.then != null && (
          <Text style={gymStyles.muted} testID="plan-then">
            {t("Then: {exercise}", {
              exercise: planItemLine(step.then, language),
            })}
          </Text>
        )}
        {(!glassDockOn() || current === null) && addExercise}
        {done && (
          <ExerciseList
            exercises={{
              rests: workout.rests,
              rest_s: workout.restS,
              sets: workout.sets,
            }}
          />
        )}
      </ScrollView>
      {glassDockOn() ? (
        <GlassDock
          style={[styles.dock, { marginBottom: insets.bottom + space.sm }]}
          testID="gym-dock"
        >
          <View style={styles.dockSide}>
            <View style={styles.dockRound}>
              <Pressable
                style={[styles.pause, paused ? [styles.resume, primary] : round]}
                onPress={pauseOrResume}
                accessibilityRole="button"
                accessibilityLabel={paused ? t("Resume") : t("Pause")}
                testID="gym-pause"
              >
                {paused ? (
                  <View style={styles.play} />
                ) : (
                  <View style={styles.pauseBars}>
                    <View style={styles.pauseBar} />
                    <View style={styles.pauseBar} />
                  </View>
                )}
              </Pressable>
            </View>
            <Text
              style={styles.dockLabel}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {paused ? t("Resume") : t("Pause")}
            </Text>
          </View>
          <HoldButton docked onHeld={stop} />
        </GlassDock>
      ) : (
        <View style={[styles.foot, { paddingBottom: insets.bottom + space.md }]}>
          <Pressable
            style={gymStyles.button}
            onPress={pauseOrResume}
            accessibilityRole="button"
            testID="gym-pause"
          >
            <Text style={gymStyles.buttonText}>
              {paused ? t("Resume") : t("Pause")}
            </Text>
          </Pressable>
          <HoldButton onHeld={stop} />
        </View>
      )}
    </View>
  );
}

/** The reps in the boxes of an exercise done for the first time, with no
 * plan (TASK-511): a usual set, moved with − and +. */
const FIRST_REPS = 10;
/** The side of the figure beside the exercise under way. */
const NAME_FIGURE = 48;
/** The dots of the plan's sets and the bar of its progress (part F). */
const DOT = 10;
const BAR = 6;

const styles = StyleSheet.create({
  // The calories, in red wherever they are (TASK-424 part C3).
  energy: {
    color: color.energy,
  },
  guide: {
    flex: 1,
  },
  name: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  nameText: {
    flex: 1,
  },
  step: {
    gap: space.xs,
  },
  dots: {
    flexDirection: "row",
    gap: space.xs,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: color.surfaceRaised,
  },
  dotDone: {
    backgroundColor: color.accent,
  },
  log: {
    minHeight: MIN_TAP_SIZE + space.md,
  },
  bar: {
    alignSelf: "stretch",
    height: BAR,
    borderRadius: BAR / 2,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  barDone: {
    height: BAR,
    backgroundColor: color.accent,
  },
  head: {
    alignItems: "center",
    gap: space.xs,
  },
  minimize: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 1,
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  minimizeSign: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
  },
  clock: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  set: {
    gap: space.md,
  },
  minimizeRound: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  // A chevron pointing down, drawn: the letter's own sits low in a circle.
  minimizeChevron: {
    width: space.md,
    height: space.md,
    marginTop: -space.xs,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: color.text,
    transform: [{ rotate: "45deg" }],
  },
  // Two buttons on a line, or one under the other when the words are long.
  pair: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  paired: {
    flexBasis: "auto",
  },
  dock: {
    marginHorizontal: space.lg,
    marginTop: space.sm,
  },
  dockSide: {
    alignItems: "center",
    gap: space.xs,
  },
  // As tall as «Stop» with its ring: the two names line up.
  dockRound: {
    height: RING_SIZE,
    justifyContent: "center",
  },
  pause: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  resume: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  // A triangle pointing right, of borders, as on the run's screen.
  play: {
    width: 0,
    height: 0,
    marginLeft: space.xs,
    borderTopWidth: space.md,
    borderBottomWidth: space.md,
    borderLeftWidth: space.xl - space.xs,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
    borderLeftColor: color.onAccent,
  },
  pauseBars: {
    flexDirection: "row",
    gap: space.sm,
  },
  pauseBar: {
    width: space.sm,
    height: space.xl,
    borderRadius: 2,
    backgroundColor: color.text,
  },
  dockLabel: {
    color: color.text,
    fontSize: fontSize.small,
    lineHeight: Math.round(fontSize.small * 1.3),
    fontWeight: fontWeight.semibold,
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
});
