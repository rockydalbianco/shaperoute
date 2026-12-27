import type { SleepSummary } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import { fetchProfileSleep, stopSharingSleep } from "../api/sleepProfile";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { SleepBox } from "./ProfileSleep";
import { measuredDay } from "./Vo2MaxRow";

type Props = {
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * What is left of «Sleep» in MuW for routes only (`ROUTES_ONLY`): a night
 * shared before is still on the profile for the apps of before, so its owner
 * keeps the way to take it off, «Stop sharing». Nothing is read from Apple
 * Health and nothing can be shared; with no night on the profile, nothing.
 */
export function SharedSleep({ fetchFn, apiKey }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const publicId =
    state.status === "signedIn" ? (state.session.user.public_id ?? null) : null;
  const [shown, setShown] = useState<{ of: string; night: SleepSummary } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (token === null || apiUrl === null || publicId === null) {
      return;
    }
    let live = true;
    void fetchProfileSleep(apiUrl, token, publicId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (live && outcome.kind === "ok") {
          setShown({ of: token, night: outcome.value });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, fetchFn, publicId, token]);

  if (token === null || apiUrl === null || shown === null || shown.of !== token) {
    return null;
  }
  const session = token;
  const url = apiUrl;

  async function stop() {
    if (busy) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await stopSharingSleep(url, session, { fetchFn, key: apiKey });
    setBusy(false);
    if (outcome.kind === "ok") {
      setShown(null);
    } else if (sessionEnded(outcome)) {
      onSessionEnded(session);
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  return (
    <SleepBox testID="shared-sleep">
      <View style={styles.row}>
        <Text style={styles.note}>
          {[t("On your profile"), measuredDay(shown.night.night)]
            .filter((part) => part !== "")
            .join(" · ")}
        </Text>
        <Tap
          style={styles.button}
          onPress={() => void stop()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: busy }}
        >
          <Text style={styles.buttonText}>{t("Stop sharing@@sleep")}</Text>
        </Tap>
      </View>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </SleepBox>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  note: {
    flex: 1,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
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
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
});
