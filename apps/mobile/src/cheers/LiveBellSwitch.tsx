import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import { t, tLater } from "../i18n";
import { LIVE_MAP_ON } from "../liveMap/liveMapOn";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { CheersApi } from "./cheersApi";
import { readLiveBell, turnLiveBell } from "./liveBellApi";

/** Approved by the user (TASK-592, «Testi della parte E»). */
export const LIVE_BELL = tLater("Notify me when they go live");

type Props = {
  apiUrl: string;
  token: string;
  /** Whose profile: somebody the account follows. */
  publicId: string;
  onSessionEnded: (token: string) => void;
  /** LIVE_MAP_ON; the tests turn it on. */
  enabled?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Notify me when they go live» on the profile of somebody followed
 * (TASK-592 part E3, ADR-0456; the user's choice 9): off at first, person
 * by person. The server tells at most once a day, only while that person
 * lets followers see them. Not there before the API answers, nor while the
 * Live map is off.
 */
export function LiveBellSwitch({
  apiUrl,
  token,
  publicId,
  onSessionEnded,
  enabled = LIVE_MAP_ON,
  fetchFn,
  apiKey,
}: Props) {
  const api = useMemo<CheersApi>(
    () => ({ baseUrl: apiUrl, token, fetchFn, key: apiKey }),
    [apiKey, apiUrl, fetchFn, token],
  );
  const asked = `${token} ${publicId}`;
  const [bell, setBell] = useState<{ asked: string; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let live = true;
    void readLiveBell(api, publicId).then((answer) => {
      if (!live) {
        return;
      }
      if (answer.kind === "ok") {
        setBell({ asked, on: answer.value.on });
      } else if (sessionEnded(answer)) {
        onSessionEnded(api.token);
      }
    });
    return () => {
      live = false;
    };
  }, [api, asked, enabled, onSessionEnded, publicId]);

  const on = bell !== null && bell.asked === asked ? bell.on : null;
  if (!enabled || on === null) {
    return null;
  }

  const turn = async (next: boolean) => {
    setBusy(true);
    setProblem(null);
    const answer = await turnLiveBell(api, publicId, next);
    setBusy(false);
    if (answer.kind === "ok") {
      setBell({ asked, on: next });
    } else if (sessionEnded(answer)) {
      onSessionEnded(api.token);
    } else {
      setProblem(accountProblem(answer));
    }
  };

  const name = t(LIVE_BELL);
  return (
    <View style={styles.setting}>
      <Pressable
        style={styles.row}
        onPress={() => void turn(!on)}
        disabled={busy}
        accessibilityRole="switch"
        accessibilityLabel={name}
        accessibilityState={{ checked: on, busy, disabled: busy }}
        testID="live-bell"
      >
        <Text style={styles.name}>{name}</Text>
        <View style={[styles.track, on && styles.trackOn]}>
          <View style={[styles.knob, on && styles.knobOn]} />
        </View>
      </Pressable>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

// As the switch of «Approve followers» (`../settings/ApproveFollowersSetting`).
const styles = StyleSheet.create({
  setting: {
    alignSelf: "stretch",
    gap: space.xs,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  name: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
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
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
});
