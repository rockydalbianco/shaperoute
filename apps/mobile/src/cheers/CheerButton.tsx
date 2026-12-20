import { LIVE_CHEERS, type LiveCheerKind } from "@shaperoute/shared-types";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { type CheersApi, sendCheer } from "./cheersApi";

/**
 * «Cheer» for somebody active (TASK-592 part E1, ADR-0456; the user's
 * choices 6 and 11): a tap opens the four ready cheers, a tap on one sends
 * it, never a text. Then «Cheer sent» and when the next one may go, as the
 * server said (one per person every 5 minutes on the same activity). When
 * the server finds nobody to cheer (the person stopped, or is no longer
 * seen) the button goes away; nothing else is said.
 */
type Props = {
  api: CheersApi;
  /** Who is cheered: a person, never a live. */
  publicId: string;
  /** For the tests: the clock. */
  now?: () => number;
};

type State =
  | { kind: "closed"; problem: string | null }
  | { kind: "open" }
  | { kind: "sending" }
  | { kind: "waiting"; sent: boolean; againAt: number }
  | { kind: "gone" };

/** What each cheer reads on its button; the two signs say themselves. */
export function cheerLabel(cheer: LiveCheerKind): string {
  switch (cheer) {
    case "bravo":
      return t("Bravo!");
    case "go":
      return t("Go!");
    case "clap":
      return "👏";
    case "fire":
      return "🔥";
  }
}

/** Whole minutes left, never less than one. */
export function minutesLeft(againAt: number, nowMs: number): number {
  return Math.max(1, Math.ceil((againAt - nowMs) / 60_000));
}

export function CheerButton({ api, publicId, now = Date.now }: Props) {
  const [state, setState] = useState<State>({ kind: "closed", problem: null });

  async function send(cheer: LiveCheerKind) {
    setState({ kind: "sending" });
    const answer = await sendCheer(api, publicId, cheer);
    if (answer.kind === "ok") {
      setState({
        kind: "waiting",
        sent: true,
        againAt: Date.parse(answer.value.again_at),
      });
    } else if (answer.kind === "api_error" && answer.retryAfterS !== null) {
      setState({
        kind: "waiting",
        sent: false,
        againAt: now() + answer.retryAfterS * 1000,
      });
    } else if (answer.kind === "api_error" && answer.code === "http_error") {
      // 404: nobody out that the sender sees; 422: oneself. Nothing to cheer.
      setState({ kind: "gone" });
    } else if (answer.kind === "unreachable") {
      setState({
        kind: "closed",
        problem: t("No connection. Try again when you are online."),
      });
    } else {
      setState({ kind: "closed", problem: null });
    }
  }

  if (state.kind === "gone") {
    return null;
  }
  if (state.kind === "waiting") {
    const minutes = minutesLeft(state.againAt, now());
    return (
      <View style={styles.done} accessibilityLiveRegion="polite" testID="cheer-waiting">
        {state.sent && <Text style={styles.sent}>{t("Cheer sent")}</Text>}
        <Text style={styles.note}>
          {t("You can cheer again in {minutes} min", { minutes })}
        </Text>
      </View>
    );
  }
  if (state.kind === "open" || state.kind === "sending") {
    return (
      <View style={styles.row} testID="cheer-choices">
        {LIVE_CHEERS.map((cheer) => (
          <Tap
            key={cheer}
            style={styles.choice}
            onPress={() => void send(cheer)}
            disabled={state.kind === "sending"}
            accessibilityRole="button"
            accessibilityState={{ disabled: state.kind === "sending" }}
            testID={`cheer-${cheer}`}
          >
            <Text style={styles.choiceText}>{cheerLabel(cheer)}</Text>
          </Tap>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.closed}>
      <Tap
        style={styles.button}
        onPress={() => setState({ kind: "open" })}
        accessibilityRole="button"
        testID="cheer"
      >
        <Text style={styles.buttonText}>{t("Cheer")}</Text>
      </Tap>
      {state.problem !== null && (
        <Text
          style={styles.note}
          accessibilityLiveRegion="polite"
          testID="cheer-problem"
        >
          {state.problem}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  closed: {
    gap: space.xs,
  },
  // Neutral, as the card's other buttons: the yellow belongs to the route.
  button: {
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
  row: {
    flexDirection: "row",
    gap: space.sm,
  },
  choice: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: space.xs,
  },
  sent: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
