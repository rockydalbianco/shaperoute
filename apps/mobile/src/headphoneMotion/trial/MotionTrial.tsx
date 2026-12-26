import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { decimal } from "../../i18n";
import { PocketScreen } from "../../screens/PocketScreen";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { motionCsvText } from "../sports/csvSamples";
import { flowQuality } from "../sports/quality";
import { metricsOf, type Sport, SPORTS } from "../sports/report";
import type { MotionSample } from "../sports/sample";
import { KeptRecordings } from "./KeptRecordings";
import { type LiveNumbers, liveNumbers } from "./liveNumbers";
import { type Place, PLACES, recordingName } from "./recordingName";
import { phoneTrialShelf, type TrialShelf } from "./shelf";
import type { MotionSource } from "./source";
import { sportWords } from "./sportWords";
import { type VerdictWords, verdictWords } from "./verdictWords";

/** The numbers on the screen change once every this many samples. */
const SHOWN_EVERY = 5;

/** The keep-awake tag of the trial: it clears its own, as a run's does. */
export const TRIAL_AWAKE_TAG = "airpods-trial";

/** «Stop» is held this long: a phone in a pocket taps by itself. */
const HOLD_MS = 700;

/** With no sample for this many seconds the screen says so. */
const SILENT_S = 2;

export type ShareRecording = (uri: string) => Promise<void>;

/** A kept recording to the share sheet (as `shareGpx`). */
export const shareRecording: ShareRecording = async (uri) => {
  if (!(await Sharing.isAvailableAsync())) {
    return;
  }
  await Sharing.shareAsync(uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
  });
};

type Result = {
  name: string;
  /** False when the phone would not keep the file. */
  kept: boolean;
  samples: number;
  sport: Sport;
  flow: VerdictWords;
  lines: string[];
};

export type MotionTrialProps = {
  motion: MotionSource;
  /** The fakes of the tests. */
  shelf?: TrialShelf;
  share?: ShareRecording;
  now?: () => Date;
};

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * The trial of the AirPods' motion sensors (TASK-627), on the testers'
 * build only. Pick the sport and where the headphone is, record, and
 * read at once whether the flow held and what the sport's calculation
 * makes of it. While it records the screen stays on (a phone that locks
 * stops the app, and the hole would be the phone's, not the
 * headphone's); «Pocket» covers it with the black screen of a run's pocket
 * mode, which ignores touches, for a phone that goes in a jacket; every
 * recording is kept on the phone, to be shared later. Its texts are
 * English and written here: a tool for the trial, not a part of the app,
 * so no table has them.
 */
export function MotionTrial({
  motion,
  shelf = phoneTrialShelf,
  share = shareRecording,
  now = () => new Date(),
}: MotionTrialProps) {
  const [sport, setSport] = useState<Sport>("ski");
  const [place, setPlace] = useState<Place>("boot");
  const [recording, setRecording] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [refused, setRefused] = useState(false);
  const [live, setLive] = useState<LiveNumbers | null>(null);
  const [silentS, setSilentS] = useState(0);
  const [holdHint, setHoldHint] = useState(false);
  // The black screen that ignores touches, for a phone in a pocket.
  const [covered, setCovered] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [kept, setKept] = useState<string[]>(() => shelf.list());
  const samples = useRef<MotionSample[]>([]);
  const startedAt = useRef<Date>(now());
  const lastSampleMs = useRef(0);
  // What the recording under way is of, for the moment it ends: also when
  // the screen is left without «Stop».
  const under = useRef<{ sport: Sport; place: Place } | null>(null);
  const tools = useRef({ shelf, now });
  useEffect(() => {
    tools.current = { shelf, now };
  }, [shelf, now]);

  /** Stops the sensors, keeps the recording and says what it was. Null
   * when nothing is being recorded. */
  const finish = useCallback((): Result | null => {
    const what = under.current;
    if (what === null) {
      return null;
    }
    under.current = null;
    motion.stop();
    const all = samples.current;
    const name = recordingName(what.sport, what.place, startedAt.current);
    return {
      name,
      kept: all.length > 0 && tools.current.shelf.write(name, motionCsvText(all)),
      samples: all.length,
      sport: what.sport,
      flow: verdictWords(flowQuality(all)),
      lines: all.length > 0 ? sportWords(what.sport, metricsOf(what.sport, all)) : [],
    };
  }, [motion]);

  useEffect(() => {
    const onSample = motion.addListener("onSample", (sample) => {
      if (under.current === null) {
        return;
      }
      samples.current.push(sample);
      lastSampleMs.current = tools.current.now().getTime();
      if (samples.current.length % SHOWN_EVERY === 1) {
        setLive(liveNumbers(samples.current));
      }
    });
    const onConnection = motion.addListener("onConnection", (change) => {
      setConnected(change.connected);
    });
    return () => {
      onSample.remove();
      onConnection.remove();
      // Left while recording: what was recorded is kept all the same.
      finish();
      motion.stop();
    };
  }, [motion, finish]);

  useEffect(() => {
    if (!recording) {
      return;
    }
    activateKeepAwakeAsync(TRIAL_AWAKE_TAG).catch(() => {});
    // The numbers only move when a sample comes: a flow that stops would
    // leave the last ones standing, as if all were well.
    const ticking = setInterval(() => {
      const quietS = (tools.current.now().getTime() - lastSampleMs.current) / 1000;
      setSilentS(quietS >= SILENT_S ? Math.floor(quietS) : 0);
    }, 1000);
    return () => {
      clearInterval(ticking);
      deactivateKeepAwake(TRIAL_AWAKE_TAG).catch(() => {});
    };
  }, [recording]);

  const start = () => {
    samples.current = [];
    startedAt.current = now();
    lastSampleMs.current = startedAt.current.getTime();
    setResult(null);
    setLive(null);
    setSilentS(0);
    setHoldHint(false);
    setCovered(false);
    const started = motion.start();
    under.current = started ? { sport, place } : null;
    setRefused(!started);
    setRecording(started);
  };
  const stop = () => {
    const done = finish();
    setRecording(false);
    setCovered(false);
    setResult(done);
    setKept(shelf.list());
  };

  const permission = motion.permission();
  return (
    <View style={styles.trial} testID="motion-trial">
      <Text style={styles.name} accessibilityRole="header">
        AirPods motion (trial)
      </Text>
      <Text style={styles.note}>
        Put one AirPod where you want to test it and leave the other in its case. Pick
        the sport and the place, start, move, then hold Stop. Keep this screen open: it
        stays on while it records.
      </Text>
      <Text style={styles.words} testID="motion-trial-state">
        {`Permission: ${permission} · Headphones: ${
          connected === null ? "no news yet" : connected ? "connected" : "disconnected"
        }`}
      </Text>
      <Choice
        label="Sport"
        options={SPORTS}
        chosen={sport}
        onChoose={setSport}
        disabled={recording}
      />
      <Choice
        label="Where the AirPod is"
        options={PLACES}
        chosen={place}
        onChoose={setPlace}
        disabled={recording}
      />
      {recording ? (
        <Tap
          style={styles.main}
          onPress={() => setHoldHint(true)}
          onLongPress={stop}
          delayLongPress={HOLD_MS}
          accessibilityRole="button"
          accessibilityLabel="Hold to stop"
        >
          <Text style={styles.mainText}>Hold to stop</Text>
        </Tap>
      ) : (
        <Tap style={styles.main} onPress={start} accessibilityRole="button">
          <Text style={styles.mainText}>Start</Text>
        </Tap>
      )}
      {recording && holdHint && (
        <Text style={styles.note}>Keep your finger on it for a second to stop.</Text>
      )}
      {recording && (
        <>
          <Tap
            style={styles.second}
            onPress={() => setCovered(true)}
            accessibilityRole="button"
          >
            <Text style={styles.secondText}>Pocket</Text>
          </Tap>
          <Text style={styles.note}>
            Pocket: a black screen that ignores touches, for a phone in a pocket. The
            recording goes on under it. Do not press the side button: a locked phone
            stops the app. Hold the black screen for 2 seconds to come back.
          </Text>
        </>
      )}
      {refused && (
        <Text style={styles.words}>
          Not available: this build or this phone cannot read the headphones.
        </Text>
      )}
      {recording && (
        <View style={styles.block} testID="motion-trial-live">
          {live === null ? (
            <Text style={styles.words}>Waiting for the first sample…</Text>
          ) : (
            <>
              <Text style={styles.big}>{clock(live.elapsedS)}</Text>
              <Text style={styles.words}>
                {`${live.count} samples · ${live.lastSecond} in the last second · ${live.side}`}
              </Text>
              <Text style={styles.words}>
                {`Tilt from the start ${decimal(live.tiltDeg)}° · turning ${decimal(Math.abs(live.turnDps))}°/s ${live.turnDps < 0 ? "left" : "right"} · ${decimal(live.loadG)} g`}
              </Text>
            </>
          )}
          {silentS > 0 && (
            <Text style={styles.alarm} testID="motion-trial-silent">
              {live === null
                ? `Nothing after ${silentS} s: is an AirPod connected and out of its case?`
                : `No samples for ${silentS} s: the headphone stopped sending.`}
            </Text>
          )}
        </View>
      )}
      {result !== null && (
        <View style={styles.block} testID="motion-trial-result">
          <Text
            style={[
              styles.verdict,
              result.flow.verdict === "good" && styles.good,
              result.flow.verdict === "holes" && styles.holes,
              (result.flow.verdict === "broken" || result.flow.verdict === "empty") &&
                styles.broken,
            ]}
          >
            {result.flow.title}
          </Text>
          {result.flow.lines.map((line) => (
            <Text key={line} style={styles.words}>
              {line}
            </Text>
          ))}
          {result.lines.length > 0 && (
            <View style={styles.block} testID="motion-trial-sport">
              <Text style={styles.note}>
                {`Read as ${result.sport} (provisional thresholds):`}
              </Text>
              {result.lines.map((line) => (
                <Text key={line} style={styles.words}>
                  {line}
                </Text>
              ))}
            </View>
          )}
          {result.samples > 0 && (
            <Text style={styles.note}>
              {result.kept
                ? `Kept on this phone as ${result.name}`
                : "This phone would not keep the file: the recording is lost."}
            </Text>
          )}
          {result.kept && (
            <Tap
              style={styles.main}
              onPress={() => {
                void share(shelf.uriOf(result.name));
              }}
              accessibilityRole="button"
            >
              <Text style={styles.mainText}>Share CSV</Text>
            </Tap>
          )}
        </View>
      )}
      <PocketScreen on={recording && covered} onExit={() => setCovered(false)} />
      <KeptRecordings
        names={kept}
        disabled={recording}
        onShare={(name) => {
          void share(shelf.uriOf(name));
        }}
        onDelete={(name) => {
          shelf.remove(name);
          setKept(shelf.list());
          if (result?.name === name) {
            setResult({ ...result, kept: false, samples: 0 });
          }
        }}
      />
    </View>
  );
}

function Choice<T extends string>({
  label,
  options,
  chosen,
  onChoose,
  disabled,
}: {
  label: string;
  options: readonly T[];
  chosen: T;
  onChoose: (one: T) => void;
  disabled: boolean;
}) {
  return (
    <View style={styles.choice}>
      <Text style={styles.note}>{label}</Text>
      <View style={styles.options}>
        {options.map((one) => (
          <Tap
            key={one}
            style={[
              styles.option,
              one === chosen && styles.optionChosen,
              disabled && styles.off,
            ]}
            onPress={() => onChoose(one)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: one === chosen, disabled }}
          >
            <Text
              style={[styles.optionText, one === chosen && styles.optionTextChosen]}
            >
              {one}
            </Text>
          </Tap>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trial: {
    gap: space.md,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  words: {
    color: color.text,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  big: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  alarm: {
    color: color.error,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  choice: {
    gap: space.xs,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  option: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  optionChosen: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  optionText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  optionTextChosen: {
    color: color.onAccent,
  },
  off: {
    opacity: 0.5,
  },
  main: {
    minHeight: MIN_TAP_SIZE + space.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    backgroundColor: color.accent,
  },
  mainText: {
    color: color.onAccent,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  second: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  secondText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  block: {
    gap: space.sm,
  },
  verdict: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
    paddingLeft: space.sm,
    borderLeftWidth: space.xs,
    borderLeftColor: color.border,
  },
  good: {
    borderLeftColor: color.accent,
  },
  holes: {
    borderLeftColor: color.warning,
  },
  broken: {
    borderLeftColor: color.error,
  },
});
