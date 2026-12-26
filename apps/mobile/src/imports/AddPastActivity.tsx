import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { startedLabel } from "../activities/activityText";
import { RUN_DRAWING_PAD, RunDrawing } from "../activities/RunDrawing";
import { RunEnd } from "../activities/RunEnd";
import { keepFlight } from "../air/flightArchive";
import { CardMapsCredit } from "../explore/RouteCard";
import { useFeedMap } from "../feed/FeedMaps";
import { HEALTH_TRACKLESS_ON } from "../health/tracklessWorkouts";
import {
  type HealthRoutes,
  healthRoutes,
  type RouteWorkout,
} from "../health/workoutRoutes";
import { t } from "../i18n";
import type { PickPhoto } from "../social/PublicParts";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { FileTrack } from "./fileTrack";
import { HealthWorkoutList } from "./HealthWorkoutList";
import { ImportSeveralFlights } from "./ImportSeveralFlights";
import { IMPORT_FORM_MAP_ON } from "./importFormMapOn";
import {
  type ImportedRun,
  importedRun,
  importedTrack,
  type ImportOutcome,
  type ImportProblem,
  importProblemText,
} from "./importFile";
import {
  filePickerAvailable,
  type PickFile,
  pickActivityFile,
} from "./pickActivityFile";
import { PhotoPostForm } from "./PhotoPostForm";
import { SEVERAL_FLIGHTS_ON } from "./severalFlightsSwitch";
import { TracklessImport } from "./TracklessImport";

/** The side of the drawing of the file's track over the form. */
const DRAWING = 160;

/** No line: no picture of the map is asked for. */
const NO_LINE: ImportedRun["line"] = [];

type Stage =
  | { kind: "closed" }
  | { kind: "choosing"; problem: string | null }
  | { kind: "reading" }
  | { kind: "health" }
  | { kind: "form"; imported: ImportedRun }
  | { kind: "trackless"; workout: RouteWorkout }
  | { kind: "photos" }
  | { kind: "flights" };

type Props = {
  /** The fakes of the tests: whether the app was built with the file
   * picker, the picker, and what RunEnd takes. */
  available?: boolean;
  pickFile?: PickFile;
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** Opened from elsewhere (the Feed's «+», TASK-476): no button of its
   * own, the choices from the start, and `onDone` once the run is kept or
   * the form discarded. */
  opened?: boolean;
  onDone?: () => void;
  /** With `opened`, «From a file» alone (the Feed's «+» list, TASK-481):
   * «Files» opens at once, and the choice is there again after a cancel or
   * a problem; «Photos only» is the list's own entry. */
  fileAtOnce?: boolean;
  /** The reader of Apple Health's workouts and routes (TASK-598 part A):
   * null hides «From Apple Health». The tests give a fake. */
  routes?: HealthRoutes | null;
  /** With `opened`, «From Apple Health» alone (its entry in the Feed's «+»):
   * the list opens at once. */
  healthAtOnce?: boolean;
  /** Whether a workout of Apple Health with no route can be added
   * (TASK-672 part A2): off until its switch. The tests turn it on. */
  trackless?: boolean;
};

/**
 * «Add past activity» at the top of «My activities» (TASK-312, ADR-0272;
 * docs/IMPORTAZIONI.md §2–3): «From a file» opens «Files» for a GPX, TCX, FIT or
 * IGC of another app. The file is read on the phone; a file that is not an
 * activity says why, and one already kept says so. Then the form of the end
 * of a run, under the drawing of its track, marked «Imported»: nothing
 * leaves the phone before «Save», and the file never. «Photos only»
 * (part C) opens the form of a post of photos without a run
 * (PhotoPostForm). In an app built without the picker «From a file» is not
 * there, «Photos only» is. Opened from the Feed's «+» (TASK-476), it has no
 * button and starts at the choices; from its list (TASK-481) it is «From a
 * file» alone, with «Files» opened at once. «From Apple Health» (TASK-598
 * part A, ex TASK-312 D; ADR-0464) lists the workouts other apps saved in
 * Apple Health; one with a route goes to the same form as a file. The
 * track over the form lies on the map of where it was run (TASK-668). One
 * with no route that MuW can add goes to a form without a map (TASK-672
 * part A2, behind `HEALTH_TRACKLESS_ON`).
 */
export function AddPastActivity({
  available = filePickerAvailable(),
  pickFile = pickActivityFile,
  pick,
  fetchFn,
  apiKey,
  opened = false,
  onDone,
  fileAtOnce = false,
  routes = healthRoutes(),
  healthAtOnce = false,
  trackless = HEALTH_TRACKLESS_ON,
}: Props) {
  const { recordImported, alreadyKept, list } = useActivitiesDoor();
  const fromHealthAtOnce = opened && healthAtOnce && routes !== null;
  const [stage, setStage] = useState<Stage>(
    fromHealthAtOnce
      ? { kind: "health" }
      : opened
        ? { kind: "choosing", problem: null }
        : { kind: "closed" },
  );
  // Kept or discarded: closed in «My activities», back to the opener else.
  const finish = () => {
    setStage(opened ? { kind: "choosing", problem: null } : { kind: "closed" });
    onDone?.();
  };
  // Once, on the first render: a second effect run (strict mode) would open
  // «Files» twice.
  const pickedAtOnce = useRef(false);
  useEffect(() => {
    if (opened && fileAtOnce && available && !pickedAtOnce.current) {
      pickedAtOnce.current = true;
      void fromFile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const problem = (kind: ImportProblem | "unreadable") =>
    setStage({
      kind: "choosing",
      problem:
        kind === "unreadable" ? t("Something went wrong.") : importProblemText(kind),
    });

  /** The run read, to the form; or why not, and a run kept already. */
  async function toForm(outcome: ImportOutcome) {
    if (outcome.kind === "problem") {
      problem(outcome.problem);
      return;
    }
    // Before the form: a run kept already would only have its drawing
    // written over by «Save».
    if (await alreadyKept(outcome.imported.id)) {
      problem("already_saved");
      return;
    }
    setStage({ kind: "form", imported: outcome.imported });
  }

  async function fromHealth(track: FileTrack) {
    setStage({ kind: "reading" });
    await toForm(importedTrack(track));
  }

  async function fromFile() {
    setStage({ kind: "reading" });
    const picked = await pickFile();
    if (picked.kind === "canceled") {
      setStage({ kind: "choosing", problem: null });
      return;
    }
    if (picked.kind !== "picked") {
      problem(picked.kind);
      return;
    }
    await toForm(importedRun(picked.bytes));
  }

  if (stage.kind === "photos") {
    return (
      <View style={styles.card}>
        <PhotoPostForm
          onPosted={finish}
          onCancel={() => setStage({ kind: "choosing", problem: null })}
          pick={pick}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      </View>
    );
  }

  // Many IGC files at once (TASK-642): back to the choices at the end.
  if (stage.kind === "flights") {
    return (
      <ImportSeveralFlights
        onClose={() => setStage({ kind: "choosing", problem: null })}
      />
    );
  }

  if (stage.kind === "health" && routes !== null) {
    return (
      <View style={styles.add}>
        <HealthWorkoutList
          routes={routes}
          onPick={(track) => void fromHealth(track)}
          trackless={
            trackless
              ? {
                  added: (key) => list.some((activity) => activity.id === key),
                  alreadyKept,
                  onPick: (workout) => setStage({ kind: "trackless", workout }),
                }
              : undefined
          }
        />
        {!fromHealthAtOnce && (
          <Tap
            style={styles.choice}
            onPress={() => setStage({ kind: "choosing", problem: null })}
            accessibilityRole="button"
          >
            <Text style={styles.choiceTitle}>{t("Back to the list")}</Text>
          </Tap>
        )}
      </View>
    );
  }

  // A workout with no route (TASK-672 part A2): its own form, without a map.
  if (stage.kind === "trackless") {
    return (
      <TracklessImport
        workout={stage.workout}
        // From the Feed's «+», «Everyone», as every import (TASK-476).
        visibility={opened ? "everyone" : undefined}
        onDone={finish}
        onCancel={() => setStage({ kind: "health" })}
        pick={pick}
        fetchFn={fetchFn}
        apiKey={apiKey}
      />
    );
  }

  if (stage.kind === "form") {
    const { imported } = stage;
    const started = new Date(imported.request.track[0].time_ms).toISOString();
    return (
      <View style={styles.card} testID="imported-form">
        <Text style={styles.when}>{startedLabel(started)}</Text>
        <ImportedDrawing imported={imported} />
        <RunEnd
          // From the Feed's «+», «Everyone» (TASK-476, the user's choice).
          imported={{
            sport: imported.sport,
            visibility: opened ? "everyone" : undefined,
          }}
          onSave={() => {
            const kept = recordImported(imported);
            if (kept) {
              // An IGC's flight whole, for its analysis (TASK-479 part F1).
              if (imported.flight !== null) {
                keepFlight("igc", imported.flight);
              }
              finish();
            }
            return kept;
          }}
          onDiscard={finish}
          pick={pick}
          fetchFn={fetchFn}
          apiKey={apiKey}
          health={null}
        />
      </View>
    );
  }

  const open = stage.kind !== "closed";
  const reading = stage.kind === "reading";
  return (
    <View style={styles.add}>
      {!opened && (
        <Pressable
          style={styles.button}
          onPress={() =>
            setStage(open ? { kind: "closed" } : { kind: "choosing", problem: null })
          }
          disabled={reading}
          accessibilityRole="button"
          accessibilityState={{ expanded: open, disabled: reading }}
        >
          <Text style={styles.buttonText}>{t("Add past activity")}</Text>
        </Pressable>
      )}
      {open && (
        <>
          {available && (
            <>
              <Tap
                style={[styles.choice, reading && styles.dim]}
                onPress={() => void fromFile()}
                disabled={reading}
                accessibilityRole="button"
                accessibilityState={{ disabled: reading, busy: reading }}
              >
                <Text style={styles.choiceTitle}>
                  {reading ? t("Loading…") : t("From a file")}
                </Text>
                <Text style={styles.choiceDetail}>
                  {t("GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…")}
                </Text>
              </Tap>
              <Text style={styles.help}>
                {t(
                  "Export the activity as a file from the other app or its website, save it in Files, then pick it here.",
                )}
              </Text>
              {SEVERAL_FLIGHTS_ON && (
                <Tap
                  style={[styles.choice, reading && styles.dim]}
                  onPress={() => setStage({ kind: "flights" })}
                  disabled={reading}
                  accessibilityRole="button"
                  testID="add-several-flights"
                >
                  <Text style={styles.choiceTitle}>{t("Import several flights")}</Text>
                  <Text style={styles.choiceDetail}>
                    {t(
                      "Up to 100 IGC files at once. They are added as Only me and stay out of the Feed.",
                    )}
                  </Text>
                </Tap>
              )}
            </>
          )}
          {routes !== null && !fileAtOnce && (
            <Tap
              style={[styles.choice, reading && styles.dim]}
              onPress={() => setStage({ kind: "health" })}
              disabled={reading}
              accessibilityRole="button"
              testID="add-from-health"
            >
              <Text style={styles.choiceTitle}>{t("From Apple Health")}</Text>
              <Text style={styles.choiceDetail}>
                {t("Workouts with a route from your watch and other apps")}
              </Text>
            </Tap>
          )}
          {!fileAtOnce && (
            <Tap
              style={[styles.choice, reading && styles.dim]}
              onPress={() => setStage({ kind: "photos" })}
              disabled={reading}
              accessibilityRole="button"
              testID="add-photos-only"
            >
              <Text style={styles.choiceTitle}>{t("Photos only")}</Text>
              <Text style={styles.choiceDetail}>
                {t("Up to 10 photos, also from Instagram")}
              </Text>
            </Tap>
          )}
          {stage.kind === "choosing" && stage.problem !== null && (
            <Text style={styles.problem} accessibilityRole="alert">
              {stage.problem}
            </Text>
          )}
        </>
      )}
    </View>
  );
}

/**
 * The track of the file or of the workout over the form, on a picture of
 * the map of where it was run, as a drawing of «Feed» (TASK-668; TASK-332,
 * ADR-0131): until the picture comes, and without one, the line on the
 * dark. With the map, its credit under it. Off (`IMPORT_FORM_MAP_ON`), no
 * picture is asked for.
 */
function ImportedDrawing({ imported }: { imported: ImportedRun }) {
  const map = useFeedMap(
    `import:${imported.id}`,
    IMPORT_FORM_MAP_ON ? imported.line : NO_LINE,
    DRAWING,
    DRAWING,
    RUN_DRAWING_PAD,
  );
  return (
    <View style={styles.drawing}>
      <RunDrawing
        route={null}
        track={imported.line}
        width={DRAWING}
        height={DRAWING}
        map={map}
      />
      {map !== null && <CardMapsCredit />}
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    gap: space.sm,
  },
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  when: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  drawing: {
    alignItems: "center",
  },
  // Neutral, as every button of «My activities»: the yellow is the route's.
  button: {
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: 2,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  dim: {
    opacity: 0.6,
  },
  choiceTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  choiceDetail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  help: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
});
