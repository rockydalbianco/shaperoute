import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { loadOutbox } from "../activities/outbox";
import { keepFlight } from "../air/flightArchive";
import { t, tPlural } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  type FlightsEnd,
  type FlightsProgress,
  importFlights,
  type NotReadReason,
} from "./flightQueue";
import { importProblemText } from "./importFile";
import { type PickFlightFiles, pickFlightFiles } from "./pickFlightFiles";

/**
 * «Import several flights» (TASK-642, docs/IMPORTAZIONI.md §3 bis): «Files»
 * opens at once for up to 100 IGC files; then the flights go one at a time
 * (flightQueue.ts), «Importing 12 of 50…» with «Stop», and at the end «34
 * flights added · 3 already in My activities · 1 file not read» with the
 * files not read, by name and why. Every flight is «Only me»: none goes to
 * the Feed, nobody is told. Behind SEVERAL_FLIGHTS_ON.
 */

type Stage =
  | { kind: "picking" }
  | { kind: "problem"; text: string }
  | { kind: "running"; progress: FlightsProgress }
  | { kind: "ended"; summary: FlightsEnd };

type Props = {
  /** Back to the choices of «Add past activity». */
  onClose: () => void;
  /** The fakes of the tests. */
  pickFiles?: PickFlightFiles;
  sleep?: (ms: number) => Promise<void>;
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Why a file was not read, in the app's language. */
function reasonText(reason: NotReadReason): string {
  switch (reason) {
    case "not_igc":
      return t("This is not an IGC file.");
    case "unreadable":
    case "not_kept":
      return t("Something went wrong.");
    default:
      return importProblemText(reason);
  }
}

/** «34 flights added · 3 already in My activities · 1 file not read»: the
 * flights added always, the other two when there are some. */
export function summaryLine(
  summary: Pick<FlightsEnd, "added" | "same" | "notRead">,
): string {
  const parts = [
    tPlural(summary.added, "{count} flight added", "{count} flights added"),
  ];
  if (summary.same > 0) {
    parts.push(t("{count} already in My activities", { count: summary.same }));
  }
  if (summary.notRead.length > 0) {
    parts.push(
      tPlural(
        summary.notRead.length,
        "{count} file not read",
        "{count} files not read",
      ),
    );
  }
  return parts.join(" · ");
}

export function ImportSeveralFlights({
  onClose,
  pickFiles = pickFlightFiles,
  sleep = wait,
}: Props) {
  const door = useActivitiesDoor();
  // The door of now, for the queue that outlives a render.
  const doorNow = useRef(door);
  useEffect(() => {
    doorNow.current = door;
  });
  const [stage, setStage] = useState<Stage>({ kind: "picking" });
  const stop = useRef(false);
  const live = useRef(true);
  const started = useRef(false);

  const show = (next: Stage) => {
    if (live.current) {
      setStage(next);
    }
  };

  async function run() {
    const picked = await pickFiles();
    if (picked.kind === "canceled") {
      if (live.current) {
        onClose();
      }
      return;
    }
    if (picked.kind === "too_many") {
      show({ kind: "problem", text: t("Choose up to 100 files at once.") });
      return;
    }
    if (picked.kind === "unreadable") {
      show({ kind: "problem", text: t("Something went wrong.") });
      return;
    }
    const summary = await importFlights(picked.files, {
      alreadyKept: (id) => doorNow.current.alreadyKept(id),
      waiting: () => {
        const { owner } = doorNow.current;
        return owner === null
          ? null
          : loadOutbox().filter((item) => item.owner === owner).length;
      },
      keep: (flight) => {
        const now = doorNow.current;
        // Nothing of a form left from before goes with it: no drawing
        // (so «Only me»), no photos, no Strava, no gear.
        now.toDrawing(null);
        now.toPhotos([]);
        now.toOrder(null);
        now.toStrava(null);
        now.toOutfit?.([]);
        now.toSleep?.(null);
        now.toGear?.([]);
        const kept = now.recordImported(flight);
        if (kept && flight.flight !== null) {
          // The whole flight, for its analysis (TASK-479 part F1).
          keepFlight("igc", flight.flight);
        }
        return kept;
      },
      sleep,
      stopped: () => stop.current,
      onProgress: (progress) => show({ kind: "running", progress }),
    });
    show({ kind: "ended", summary });
  }

  useEffect(() => {
    live.current = true;
    // Back after strict mode's cleanup: not a «Stop».
    stop.current = false;
    // Once, on the first render: a second effect run (strict mode) would
    // open «Files» twice.
    if (!started.current) {
      started.current = true;
      void run();
    }
    return () => {
      // Left mid-way: the queue stops after the flight under way.
      live.current = false;
      stop.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (stage.kind === "picking") {
    return (
      <View style={styles.card} testID="several-flights">
        <Text style={styles.detail}>{t("Loading…")}</Text>
      </View>
    );
  }

  if (stage.kind === "problem") {
    return (
      <View style={styles.card} testID="several-flights">
        <Text style={styles.problem} accessibilityRole="alert">
          {stage.text}
        </Text>
        <Tap style={styles.button} onPress={onClose} accessibilityRole="button">
          <Text style={styles.buttonText}>{t("OK")}</Text>
        </Tap>
      </View>
    );
  }

  if (stage.kind === "running") {
    const { progress } = stage;
    const at = Math.min(progress.at + 1, progress.total);
    return (
      <View style={styles.card} testID="several-flights">
        <Text style={styles.title} accessibilityLiveRegion="polite">
          {t("Importing {done} of {total}…", { done: at, total: progress.total })}
        </Text>
        {progress.waiting && (
          <Text style={styles.detail}>{t("Waiting for a connection…")}</Text>
        )}
        <Tap
          style={styles.button}
          onPress={() => {
            stop.current = true;
          }}
          accessibilityRole="button"
          testID="several-flights-stop"
        >
          <Text style={styles.buttonText}>{t("Stop")}</Text>
        </Tap>
      </View>
    );
  }

  const { summary } = stage;
  return (
    <View style={styles.card} testID="several-flights">
      {summary.end === "stopped" && (
        <Text style={styles.title}>{t("Import stopped")}</Text>
      )}
      <Text style={styles.title} accessibilityRole="summary">
        {summaryLine(summary)}
      </Text>
      {summary.notRead.length > 0 && (
        <View style={styles.list}>
          <Text style={styles.detailTitle}>{t("Files not read")}</Text>
          {summary.notRead.map((file, index) => (
            <Text key={`${index}-${file.name}`} style={styles.detail}>
              {`${file.name}: ${reasonText(file.reason)}`}
            </Text>
          ))}
        </View>
      )}
      <Tap style={styles.button} onPress={onClose} accessibilityRole="button">
        <Text style={styles.buttonText}>{t("OK")}</Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  list: {
    gap: 2,
  },
  detailTitle: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  detail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  // Neutral, as every button of «My activities».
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
});
