import type { LiveCheerPref } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { type CheersApi, readCheerPref, saveCheerPref } from "./cheersApi";

/** Approved by the user (TASK-592, «Testi della parte E»). */
export const MUTE_CHEERS = tLater("Mute cheers");
export const MUTE_CHEERS_NOTE = tLater(
  "No alerts while you are active. At the end you see how many cheered you on.",
);

type Props = {
  api: CheersApi;
  onSessionEnded: (token: string) => void;
};

/**
 * «Mute cheers» under the choices of «Live map» (TASK-592 part E2; the
 * user's choice 7): the cheers silent for every activity, with what it
 * means under it. Off until chosen. The server still counts them, for the
 * thanks at the end. Not there before the API answers.
 */
export function CheersMuteSetting({ api, onSessionEnded }: Props) {
  const [pref, setPref] = useState<LiveCheerPref | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void readCheerPref(api).then((answer) => {
      if (!live) {
        return;
      }
      if (answer.kind === "ok") {
        setPref(answer.value);
      } else if (sessionEnded(answer)) {
        onSessionEnded(api.token);
      }
    });
    return () => {
      live = false;
    };
  }, [api, onSessionEnded]);

  if (pref === null) {
    return null;
  }

  const turn = async (muted: boolean) => {
    setBusy(true);
    setProblem(null);
    const answer = await saveCheerPref(api, muted);
    setBusy(false);
    if (answer.kind === "ok") {
      setPref(answer.value);
    } else if (sessionEnded(answer)) {
      onSessionEnded(api.token);
    } else {
      setProblem(accountProblem(answer));
    }
  };

  const on = pref.muted;
  const name = t(MUTE_CHEERS);
  const note = t(MUTE_CHEERS_NOTE);
  return (
    <View style={styles.setting}>
      <Pressable
        style={styles.row}
        onPress={() => void turn(!on)}
        disabled={busy}
        accessibilityRole="switch"
        accessibilityLabel={name}
        accessibilityHint={note}
        accessibilityState={{ checked: on, busy, disabled: busy }}
        testID="cheers-mute-setting"
      >
        <Text style={styles.name}>{name}</Text>
        <View style={[styles.track, on && styles.trackOn]}>
          <View style={[styles.knob, on && styles.knobOn]} />
        </View>
      </Pressable>
      <Text style={styles.note}>{note}</Text>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

// As the switch of «Approve followers» (`../settings/ApproveFollowersSetting`).
const styles = StyleSheet.create({
  setting: {
    gap: space.xs,
    paddingBottom: space.sm,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
  },
  name: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  track: {
    width: 40,
    height: 24,
    justifyContent: "center",
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  trackOn: {
    backgroundColor: color.text,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: color.textMuted,
  },
  knobOn: {
    alignSelf: "flex-end",
    backgroundColor: color.background,
  },
  note: {
    paddingHorizontal: space.md,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    paddingHorizontal: space.md,
    color: color.error,
    fontSize: fontSize.small,
  },
});
