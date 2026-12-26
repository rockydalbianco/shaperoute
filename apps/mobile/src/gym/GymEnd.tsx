import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { type GymPlanFeel, SLEEP_SHOWN_DEFAULT } from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SIGN_IN_TO_KEEP_RUNS, useActivitiesDoor } from "../activities/activitiesDoor";
import { keepSleepFor } from "../activities/sleepOut";
import { isSeen } from "../api/drawings";
import { heartKcal } from "../body/heartKcal";
import { apiFetchers, type CoachFetchers } from "../coach/coachData";
import { nextTimeText } from "../coach/nextTime";
import { useGymWeeks, useNextTime } from "../coach/useNextTime";
import { useBody } from "../body/useBody";
import { heartReader } from "../health/heartModules";
import type { HeartReader } from "../health/heartSamples";
import { healthPhone } from "../health/healthModules";
import type { HealthPhone } from "../health/healthPhone";
import { HealthRunEnd } from "../health/HealthRunEnd";
import { sleepReader } from "../health/sleepModules";
import { SleepRunEnd } from "../health/SleepRunEnd";
import type { SleepReader } from "../health/sleepSamples";
import { useLastNight } from "../health/useLastNight";
import { useHealth } from "../health/useHealth";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { clockLabel } from "../navigation/freeRun";
import { NutritionInvite } from "../nutrition/NutritionInvite";
import { PoolHeartLines } from "../pool/PoolHeartLines";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import { useUnits } from "../units/useUnits";
import { adaptDayOf, answered } from "./adapt";
import { AdaptQuestion } from "./AdaptQuestion";
import { restsLabel } from "./ExerciseList";
import { ExercisePicker } from "./ExercisePicker";
import { GymEndSummary } from "./GymEndSummary";
import { type GymPost, GymPostForm, newGymPost } from "./GymPostForm";
import { saveGymToHealth } from "./gymHealth";
import { gymKcal, gymKcalLabel } from "./gymKcal";
import { gymToSend } from "./gymOutbox";
import { gymStyles } from "./gymStyles";
import { NewBestCard } from "./NewBestCard";
import { NEW_BEST_ON } from "./newBestOn";
import { SetFields, type SetTexts, textsOf, valuesOfTexts } from "./SetFields";
import type { PickPhoto } from "../social/PublicParts";
import { entryOf, type Entry, setOf, valuesOf } from "./setKinds";
import { keepPlan, useKeptPlans } from "./plans";
import { SAVE_AS_PLAN_ON } from "./saveAsPlanOn";
import { SaveAsPlanRow } from "./SaveAsPlanRow";
import type { GymSaved } from "./useGymOutbox";
import { useGymHeart } from "./useGymHeart";
import { changeWorkout, endGymWorkout } from "./useWorkout";
import { pastOf, versusLast } from "./versusLast";
import {
  activeMs,
  chooseExercise,
  deleteSet,
  editSet,
  logSet,
  savable,
  type LoggedSet,
  type Workout,
} from "./workout";
import { entryName } from "./WorkoutScreen";

type Editing = { kind: "set"; n: number; entry: Entry } | { kind: "new"; entry: Entry };

/**
 * The workout ended (TASK-385 part B): its time, its exercises and sets and
 * its rests; every set can be corrected or taken away, and one forgotten
 * added, before «Save» (the user's «Sì, così»); a set added now is not
 * «live». Under them the form of its post (TASK-385 part D, the user's
 * «Sì, anche alla fine»), as at the end of a run. «Save» keeps it on the
 * phone and sends it, its post after it, and writes it to Apple Health or
 * Health Connect after the user's yes (part C); «Discard» asks first.
 * Over «Save», «Sleep last night» as at the end of a run (TASK-467 part
 * B2b): nothing in any build until part C, where the phone has no reader.
 * Signed out, it says to sign in, as the end of a run does: `onSignIn` is
 * the way there of what shows it over the app (TASK-453). Its energy
 * under its time (part C, the user's «Stima MET sempre»). Its heart rate
 * from the watch under its figures (part G, the user's «Un sì per tutti»):
 * the swim's button and lines, one consent for both; with it, its energy
 * from the heart rate (Keytel) when the body has a sex, a weight and a
 * year of birth, and «Show heart rate» in the form of its post. Over its
 * summary the records it beat, and in it how it went against the last one of
 * its plan (TASK-664, behind NEW_BEST_ON).
 */
export function GymEnd({
  workout,
  onSave,
  onSignIn,
  pick,
  fetchFn,
  apiKey,
  health: phone = healthPhone(),
  sleep: sleepPhone = sleepReader(),
  heart: reader = heartReader(),
  coach = apiFetchers,
}: {
  workout: Workout;
  onSave: (workout: Workout, post?: GymPost) => GymSaved;
  /** «Sign up or log in», signed out; without it, the account's own door. */
  onSignIn?: () => void;
  /** The fakes of the tests: the photo picker, the fetch of the tag search. */
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** The phone's health data; for the tests, a fake. */
  health?: HealthPhone | null;
  /** The phone's reader of the sleep (TASK-467): none until part C. */
  sleep?: SleepReader | null;
  /** Where the heart rate is read (TASK-385 part G); for the tests, a fake. */
  heart?: HeartReader | null;
  /** Where «Next time» reads the account's workouts (TASK-491 part C); for
   * the tests, a fake. */
  coach?: (apiUrl: string, token: string) => CoachFetchers;
}) {
  const insets = useSafeAreaInsets();
  const units = useUnits();
  const { signedIn, signIn, owner } = useActivitiesDoor();
  const [post, setPost] = useState<GymPost>(() => newGymPost(owner));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [texts, setTexts] = useState<SetTexts>({});
  const [picking, setPicking] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [problem, setProblem] = useState(false);
  const healthState = useHealth(phone);
  const body = useBody();
  const { state: heartState, add: addHeart } = useGymHeart(reader, workout);
  const heart = heartState.kind === "heart" ? heartState.heart : null;
  // «Sleep last night» (TASK-467 part B2b), as at the end of a run: the
  // night before the workout began, on until turned off, shown and sent
  // only with a post others see.
  const lastNight = useLastNight(sleepPhone, workout.startedMs);
  const [sleepShown, setSleepShown] = useState(SLEEP_SHOWN_DEFAULT);
  const night = signedIn && isSeen(post.choice.visibility) ? lastNight : null;
  // «How did it go?» for the day of the plan it followed (TASK-488), kept
  // with «Save».
  const plans = useKeptPlans();
  const [adaptDay] = useState(() =>
    workout.plan == null
      ? null
      : adaptDayOf(plans, new Date(workout.startedMs), "gym", workout.plan.key),
  );
  const [feel, setFeel] = useState<GymPlanFeel | null>(null);
  // «Next time: Bench press 62.5 kg» (TASK-491 part C): all the reps at
  // the same weight twice in a row, this workout the second.
  const weeks = useGymWeeks(coach);
  const nextTime = useNextTime(workout, weeks);
  // Against the last one of its plan (TASK-664), which may be still on the
  // phone. With one of the last weeks missing nobody knows which was the last.
  const waiting = useMemo(
    () => (NEW_BEST_ON && owner !== null ? gymToSend(owner).map(pastOf) : []),
    [owner],
  );
  const versus =
    NEW_BEST_ON && signedIn && weeks !== null && weeks.gaps !== true
      ? versusLast(workout, [...weeks.sessions, ...waiting], units)
      : null;

  function edit(set: LoggedSet) {
    const entry = entryOf(set);
    setEditing({ kind: "set", n: set.n, entry });
    setTexts(textsOf(entry, valuesOf(set), units));
  }

  function done() {
    if (editing === null) {
      return;
    }
    const values = valuesOfTexts(editing.entry, texts, units);
    const changed =
      editing.kind === "set"
        ? changeWorkout((going) => editSet(going, editing.n, values))
        : changeWorkout((going, at) =>
            logSet(chooseExercise(going, editing.entry, at), values, at),
          );
    if (changed) {
      setEditing(null);
    }
  }

  function save() {
    // Its heart rate goes with it, shown in the post unless turned off.
    const saved = onSave(
      heart === null
        ? workout
        : {
            ...workout,
            heart: {
              avgBpm: heart.avgBpm,
              maxBpm: heart.maxBpm,
              shown: post.showHeart ?? true,
            },
          },
      post,
    );
    if (saved === "kept") {
      // The night goes only when the post shows it; otherwise nothing of
      // it leaves the phone.
      if (owner !== null && night !== null && sleepShown) {
        keepSleepFor(owner, workout.key, { ...night, shown: true });
      }
      if (owner !== null && adaptDay !== null && feel !== null) {
        // Sent with the plans' next sync (the gym's page, «My plans»).
        const { plan, program, session } = adaptDay;
        keepPlan(owner, plan.key, {
          name: plan.name,
          days: plan.days,
          items: plan.items,
          program: answered(program, session, feel),
        });
      }
      // Written there, on the phone, with no network; never fails «Save».
      void saveGymToHealth(phone, workout);
      endGymWorkout();
    } else {
      setProblem(true);
    }
  }

  if (picking) {
    return (
      <View style={[gymStyles.screen, { paddingTop: insets.top + space.lg }]}>
        <ExercisePicker
          onPick={(entry) => {
            setPicking(false);
            setEditing({ kind: "new", entry });
            setTexts({});
          }}
          onClose={() => setPicking(false)}
        />
      </View>
    );
  }

  const rests = restsLabel({
    rests: workout.rests,
    rest_s: workout.restS,
    sets: workout.sets,
  });
  const typed =
    editing === null
      ? null
      : setOf(editing.entry, valuesOfTexts(editing.entry, texts, units), 0, true);
  const timeMs = activeMs(workout, workout.endedMs ?? workout.startedMs);
  // No set logged: «Save» keeps the time alone, not yellow (TASK-511).
  const noSets = workout.sets.length === 0;
  const year = new Date(workout.startedMs).getFullYear();
  const energy =
    (heart === null ? null : heartKcal(heart.avgBpm, timeMs / 1000, body, year)) ??
    gymKcal(workout.sets, timeMs / 1000, body, year);
  const kcal = gymKcalLabel(energy);

  return (
    <View style={gymStyles.screen} testID="gym-end">
      <ScrollView
        contentContainerStyle={[
          gymStyles.content,
          {
            paddingTop: insets.top + space.lg,
            paddingBottom: insets.bottom + space.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.head}>
          <Text style={gymStyles.muted}>{`🏋️ ${t("Gym")}`}</Text>
          <Text style={styles.clock} testID="gym-end-time">
            {clockLabel(timeMs)}
          </Text>
          {kcal !== null && (
            <Text style={[gymStyles.muted, styles.energy]} testID="gym-end-kcal">
              {kcal}
            </Text>
          )}
        </View>
        {rests !== null && <Text style={gymStyles.muted}>{rests}</Text>}
        {signedIn && nextTime !== null && (
          <Text style={styles.nextTime} testID="gym-end-next-time">
            {nextTimeText(nextTime, appLanguage())}
          </Text>
        )}
        {/* The swim's «No heart rate from your watch for this swim.» does
            not fit a workout: with no readings, nothing. */}
        {heartState.kind !== "none" && (
          <PoolHeartLines state={heartState} onAdd={addHeart} />
        )}
        {editing !== null ? (
          <View style={styles.edit} testID="gym-edit">
            <Text style={gymStyles.title}>{entryName(editing.entry)}</Text>
            <SetFields
              entry={editing.entry}
              texts={texts}
              units={units}
              onChange={setTexts}
            />
            <View style={gymStyles.row}>
              {editing.kind === "set" && (
                <Pressable
                  style={gymStyles.button}
                  onPress={() => {
                    changeWorkout((going) => deleteSet(going, editing.n));
                    setEditing(null);
                  }}
                  accessibilityRole="button"
                  testID="delete-set"
                >
                  <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                    {t("Delete")}
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={[
                  gymStyles.button,
                  gymStyles.primary,
                  typed === null && gymStyles.disabled,
                ]}
                disabled={typed === null}
                onPress={done}
                accessibilityRole="button"
                testID="edit-done"
              >
                <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                  {t("Done")}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            {NEW_BEST_ON && signedIn && owner !== null && (
              <NewBestCard owner={owner} workout={workout} units={units} />
            )}
            <GymEndSummary
              sets={workout.sets}
              units={units}
              versus={versus}
              onSet={edit}
            />
            {/* With no set, adding the ones done is the way on (TASK-511). */}
            <Pressable
              style={[gymStyles.button, noSets && gymStyles.primary]}
              onPress={() => setPicking(true)}
              accessibilityRole="button"
              testID="gym-end-add"
            >
              <Text style={[gymStyles.buttonText, noSets && gymStyles.primaryText]}>
                {t("+ Exercise")}
              </Text>
            </Pressable>
            {signedIn && adaptDay !== null && !ROUTES_ONLY && (
              <AdaptQuestion
                program={adaptDay.program}
                session={adaptDay.session}
                date={new Date(workout.startedMs)}
                feel={feel}
                onFeel={setFeel}
              />
            )}
            {signedIn && (
              <GymPostForm
                post={post}
                onPost={setPost}
                heart={heart !== null}
                pick={pick}
                fetchFn={fetchFn}
                apiKey={apiKey}
              />
            )}
            {phone !== null && signedIn && (
              <HealthRunEnd store={phone.store} health={healthState} />
            )}
            {/* A workout left open by the update ends as before, with no way
                into what MuW for routes only has no more. */}
            {!ROUTES_ONLY && (
              <>
                <SleepRunEnd night={night} shown={sleepShown} onShown={setSleepShown} />
                <NutritionInvite kcal={energy} />
              </>
            )}
            {/* «Save as plan» over «Discard / Save», a free workout only
                (TASK-638). */}
            {SAVE_AS_PLAN_ON &&
              !ROUTES_ONLY &&
              signedIn &&
              owner !== null &&
              workout.plan == null && (
                <SaveAsPlanRow
                  owner={owner}
                  sets={workout.sets}
                  startedMs={workout.startedMs}
                />
              )}
          </>
        )}
        {problem && (
          <Text style={[gymStyles.muted, gymStyles.danger]}>
            {t("This activity could not be kept on the phone. Try again.")}
          </Text>
        )}
        {!signedIn && (
          <Pressable onPress={onSignIn ?? signIn} accessibilityRole="button">
            <Text style={[gymStyles.text, styles.link]}>{t(SIGN_IN_TO_KEEP_RUNS)}</Text>
          </Pressable>
        )}
        {editing === null &&
          (discarding ? (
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
                onPress={endGymWorkout}
                accessibilityRole="button"
                testID="gym-discard-sure"
              >
                <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                  {t("Discard")}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={gymStyles.row}>
              <Pressable
                style={gymStyles.button}
                onPress={() => setDiscarding(true)}
                accessibilityRole="button"
                testID="gym-discard"
              >
                <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                  {t("Discard")}
                </Text>
              </Pressable>
              {signedIn && (
                <Pressable
                  style={[
                    gymStyles.button,
                    !noSets && gymStyles.primary,
                    !savable(workout) && gymStyles.disabled,
                  ]}
                  disabled={!savable(workout)}
                  onPress={save}
                  accessibilityRole="button"
                  accessibilityLabel={t("Save to My activities")}
                  testID="gym-save"
                >
                  <Text
                    style={[gymStyles.buttonText, !noSets && gymStyles.primaryText]}
                  >
                    {t("Save")}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // The calories, in red wherever they are (TASK-424 part C3).
  energy: {
    color: color.energy,
  },
  nextTime: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  head: {
    alignItems: "center",
    gap: space.xs,
  },
  clock: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  edit: {
    gap: space.md,
  },
  link: {
    textDecorationLine: "underline",
  },
});
