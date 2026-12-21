import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type {
  HeadphoneSample,
  NativeHeadphoneMotion,
} from "../../modules/headphone-motion";
import { decimal } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { csvFileName, motionCsv, type TrialPlace } from "./csv";
import { reportLines, sportReport } from "./sports/report";
import { type MotionSummary, summaryOf } from "./summary";

/** The numbers on the screen change once every this many samples. */
const SHOWN_EVERY = 5;

const PLACES: readonly TrialPlace[] = ["ear", "pocket", "boot"];

export type ShareCsv = (text: string, fileName: string) => Promise<void>;

/** The CSV in the cache folder, then the share sheet (as `shareGpx`). */
export const shareCsv: ShareCsv = async (text, fileName) => {
  if (!(await Sharing.isAvailableAsync())) {
    return;
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
  });
};

export type HeadphoneMotionTrialProps = {
  motion: NativeHeadphoneMotion;
  /** The fakes of the tests. */
  share?: ShareCsv;
  now?: () => Date;
};

/**
 * The trial of the AirPods' motion sensors (TASK-627), on the testers'
 * build only: records what iOS gives with the headphone in the ear, in a
 * pocket or in a ski boot, says how steady the flow was and shares the
 * samples as CSV. Its texts are English and written here: a tool for the
 * trial, not a part of the app, so no table has them.
 */
export function HeadphoneMotionTrial({
  motion,
  share = shareCsv,
  now = () => new Date(),
}: HeadphoneMotionTrialProps) {
  const [place, setPlace] = useState<TrialPlace>("ear");
  const [recording, setRecording] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [refused, setRefused] = useState(false);
  const [live, setLive] = useState<{ count: number; last: HeadphoneSample } | null>(
    null,
  );
  const [summary, setSummary] = useState<MotionSummary | null>(null);
  // What each sport's calculation says of the recording (part B): its
  // thresholds are provisional, so the numbers are here to be compared
  // with what was really done.
  const [sports, setSports] = useState<readonly string[]>([]);
  const samples = useRef<HeadphoneSample[]>([]);
  const startedAt = useRef<Date>(now());

  useEffect(() => {
    const onSample = motion.addListener("onSample", (sample) => {
      samples.current.push(sample);
      if (samples.current.length % SHOWN_EVERY === 1) {
        setLive({ count: samples.current.length, last: sample });
      }
    });
    const onConnection = motion.addListener("onConnection", (change) => {
      setConnected(change.connected);
    });
    return () => {
      onSample.remove();
      onConnection.remove();
      motion.stop();
    };
  }, [motion]);

  const start = () => {
    samples.current = [];
    startedAt.current = now();
    setSummary(null);
    setSports([]);
    setLive(null);
    const started = motion.start();
    setRefused(!started);
    setRecording(started);
  };
  const stop = () => {
    motion.stop();
    setRecording(false);
    setSummary(summaryOf(samples.current));
    // Without the flow's line: the summary above has it.
    setSports(reportLines(sportReport(samples.current)).slice(1));
  };

  const permission = motion.permission();
  return (
    <View style={styles.trial} testID="headphone-motion-trial">
      <Text style={styles.name} accessibilityRole="header">
        AirPods motion (trial)
      </Text>
      <Text style={styles.note}>
        Put one AirPod where you want to test it, pick the place, start, move for a few
        minutes, stop, then share the file.
      </Text>
      <Text style={styles.words} testID="headphone-motion-state">
        {`Permission: ${permission} · Headphones: ${
          connected === null ? "no news yet" : connected ? "connected" : "disconnected"
        }`}
      </Text>
      <View style={styles.places}>
        {PLACES.map((one) => (
          <Tap
            key={one}
            style={[styles.place, one === place && styles.placeChosen]}
            onPress={() => setPlace(one)}
            disabled={recording}
            accessibilityRole="button"
            accessibilityState={{ selected: one === place }}
          >
            <Text style={[styles.placeText, one === place && styles.placeTextChosen]}>
              {one}
            </Text>
          </Tap>
        ))}
      </View>
      <Tap
        style={styles.main}
        onPress={recording ? stop : start}
        accessibilityRole="button"
      >
        <Text style={styles.mainText}>{recording ? "Stop" : "Start"}</Text>
      </Tap>
      {refused && (
        <Text style={styles.words}>
          Not available: this build or this phone cannot read the headphones.
        </Text>
      )}
      {recording && (
        <Text style={styles.words} testID="headphone-motion-live">
          {live === null
            ? "Waiting for the first sample…"
            : `${live.count} samples · ${live.last.side} · roll ${decimal(live.last.rollDeg)}° · pitch ${decimal(live.last.pitchDeg)}°`}
        </Text>
      )}
      {summary !== null && (
        <View style={styles.summary} testID="headphone-motion-summary">
          <Text style={styles.words}>
            {`${summary.count} samples in ${decimal(summary.durationS)} s · ${decimal(summary.rateHz)} a second`}
          </Text>
          <Text style={styles.words}>
            {`Holes: ${summary.gaps} · longest ${decimal(summary.longestGapS)} s`}
          </Text>
          <Text style={styles.words}>
            {`Lean: left ${decimal(summary.maxLeanLeftDeg)}° · right ${decimal(summary.maxLeanRightDeg)}° · ${summary.leans} changes of side`}
          </Text>
          <Text style={styles.words}>
            {`Peak ${decimal(summary.peakG)} g · read from: ${summary.sides.join(", ") || "none"}`}
          </Text>
          {summary.count > 0 && (
            <View style={styles.summary} testID="headphone-motion-sports">
              <Text style={styles.note}>By sport (provisional thresholds):</Text>
              {sports.map((line) => (
                <Text key={line} style={styles.note}>
                  {line}
                </Text>
              ))}
            </View>
          )}
          {summary.count > 0 && (
            <Tap
              style={styles.main}
              onPress={() => {
                void share(
                  motionCsv(samples.current),
                  csvFileName(place, startedAt.current),
                );
              }}
              accessibilityRole="button"
            >
              <Text style={styles.mainText}>Share CSV</Text>
            </Tap>
          )}
        </View>
      )}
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
  places: {
    flexDirection: "row",
    gap: space.sm,
  },
  place: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  placeChosen: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  placeText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  placeTextChosen: {
    color: color.onAccent,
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
  summary: {
    gap: space.sm,
  },
});
