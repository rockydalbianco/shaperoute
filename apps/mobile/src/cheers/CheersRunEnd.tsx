import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { accountProblem } from "../account/messages";
import { t, tPlural } from "../i18n";
import { LIVE_MAP_ON } from "../liveMap/liveMapOn";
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
import { type CheersApi, readCheers, sayThanks } from "./cheersApi";
import { forgetRememberedLive, rememberedLive } from "./useCheersDuring";

/**
 * At the end of an activity with its live (TASK-592 part E2, ADR-0456; the
 * user's choice 8): «{count} people cheered you on» and «Say thanks», which
 * tells each of them once with a notification; then «Thanks sent». Never
 * by itself. Muted cheers count too. Nothing when nobody cheered, when the
 * activity had no live, or while the Live map is off.
 */

type Props = {
  /** LIVE_MAP_ON; the tests turn it on. */
  enabled?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

type Seen = { shareId: string; people: number; thanked: boolean };

export function cheeredText(people: number): string {
  return tPlural(people, "1 person cheered you on", "{count} people cheered you on");
}

export function CheersRunEnd({ enabled = LIVE_MAP_ON, fetchFn, apiKey }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const api = useMemo<CheersApi | null>(
    () =>
      apiUrl === null || token === null
        ? null
        : { baseUrl: apiUrl, token, fetchFn, key: apiKey },
    [apiKey, apiUrl, fetchFn, token],
  );
  // Read once: the activity's live, kept by its screen.
  const [shareId] = useState(rememberedLive);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The next activity starts without this one's live.
  useEffect(() => () => forgetRememberedLive(), []);

  useEffect(() => {
    if (!enabled || api === null || shareId === null) {
      return;
    }
    let live = true;
    void readCheers(api, shareId, null).then((answer) => {
      if (live && answer.kind === "ok") {
        setSeen({
          shareId,
          people: answer.value.people,
          thanked: answer.value.thanked,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [api, enabled, shareId]);

  if (!enabled || seen === null || seen.people === 0) {
    return null;
  }

  const thank = async () => {
    if (api === null || busy) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const answer = await sayThanks(api, seen.shareId);
    setBusy(false);
    if (answer.kind === "ok") {
      setSeen({ ...seen, thanked: true });
    } else {
      setProblem(accountProblem(answer));
    }
  };

  return (
    <View style={styles.box} testID="cheers-run-end">
      <Text style={styles.count}>{cheeredText(seen.people)}</Text>
      {seen.thanked ? (
        <Text
          style={styles.note}
          accessibilityLiveRegion="polite"
          testID="cheers-thanked"
        >
          {t("Thanks sent")}
        </Text>
      ) : (
        <Tap
          style={styles.button}
          onPress={() => void thank()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          testID="cheers-thanks"
        >
          <Text style={styles.buttonText}>{t("Say thanks")}</Text>
        </Tap>
      )}
      {problem !== null && (
        <Text
          style={styles.note}
          accessibilityLiveRegion="polite"
          testID="cheers-problem"
        >
          {problem}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  count: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  // Neutral, as «Cheer»: the yellow belongs to the route.
  button: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
