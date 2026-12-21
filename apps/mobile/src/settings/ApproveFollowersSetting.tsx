import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import { apiUrl } from "../api/apiUrl";
import { fetchApproveFollowers, saveApproveFollowers } from "../api/approveFollowers";
import { t, tLater } from "../i18n";
import { color, fontSize, radius, space } from "../theme/tokens";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";
import { RowIcon } from "../sportSigns/RowIcon";

/** The row's name, approved by the user with the texts of TASK-459
 * (2026-11-28). */
export const APPROVE_FOLLOWERS = tLater("Approve followers");

/** Approved by the user with the texts of TASK-459 (2026-11-28). */
export const APPROVE_FOLLOWERS_NOTE = tLater(
  "Off: anyone can follow you at once and see your «Followers» posts. On: you accept each request.",
);

type Props = {
  account: Pick<Account, "state" | "sessionEnded">;
  /** The API and, in the tests, its fake fetch. */
  api?: { baseUrl: string | null; fetchFn?: typeof fetch; key?: string | null };
};

/**
 * «Approve followers» in «Settings» (TASK-459 part B, ADR-0370): kept by
 * the API, off from the start. Off, whoever taps «Follow» follows at once;
 * on, a request waits for the account's yes in «Requests». Turning it off
 * accepts the requests waiting (the API does it). Only on an API that has
 * it: an older one answers 404 and the row is not there.
 */
export function ApproveFollowersSetting({
  account,
  api = { baseUrl: apiUrl() },
}: Props) {
  const group = useSettingsGroup();
  const { baseUrl, fetchFn, key } = api;
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [answer, setAnswer] = useState<{ asked: string; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = token ?? "";

  useEffect(() => {
    if (token === null || baseUrl === null) {
      return;
    }
    let live = true;
    void fetchApproveFollowers(baseUrl, token, { fetchFn, key }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setAnswer({ asked, on: outcome.value.approve_followers });
      } else if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    });
    return () => {
      live = false;
    };
  }, [asked, baseUrl, fetchFn, key, onSessionEnded, token]);

  const on = answer !== null && answer.asked === asked ? answer.on : null;
  if (on === null || token === null || baseUrl === null) {
    return null;
  }

  async function turn(next: boolean) {
    if (token === null || baseUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await saveApproveFollowers(baseUrl, token, next, { fetchFn, key });
    setBusy(false);
    if (outcome.kind === "ok") {
      setAnswer({ asked, on: outcome.value.approve_followers });
    } else if (sessionEnded(outcome)) {
      onSessionEnded(token);
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  const name = t(APPROVE_FOLLOWERS);
  const note = t(APPROVE_FOLLOWERS_NOTE);
  return (
    <View style={styles.setting}>
      <View style={[contactStyles.menu, group]}>
        <Pressable
          style={({ pressed }) => [contactStyles.row, pressed && contactStyles.pressed]}
          onPress={() => void turn(!on)}
          disabled={busy}
          accessibilityRole="switch"
          accessibilityLabel={name}
          accessibilityHint={note}
          accessibilityState={{ checked: on, busy, disabled: busy }}
          testID="approve-followers-setting"
        >
          <RowIcon name="followers" />
          <Text style={contactStyles.rowText}>{name}</Text>
          <View style={[styles.track, on && styles.trackOn]}>
            <View style={[styles.knob, on && styles.knobOn]} />
          </View>
        </Pressable>
      </View>
      <Text style={styles.note}>{note}</Text>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

// As the switch of «Links to my posts» (`./PostLinksSetting`), with its note.
const styles = StyleSheet.create({
  setting: {
    gap: space.sm,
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
