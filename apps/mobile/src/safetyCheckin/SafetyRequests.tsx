import type { SafetyRequest } from "@shaperoute/shared-types";
import { Alert, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { contactStyles } from "../settings/ContactField";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { SafetyApi } from "./safetyApi";
import { SafetyPerson } from "./SafetyPerson";

type Props = {
  api: SafetyApi;
  requests: SafetyRequest[];
  /** The line of the page with a request under way, or null. */
  busy: string | null;
  onAnswer: (id: string, answer: "accept" | "decline") => void;
};

/**
 * Who asks the account to be their safety contact (TASK-597 part C1; the
 * user's choice of 2026-12-12), with what it means before «Accept». Who
 * asked is never told of a «Decline».
 */
export function SafetyRequests({ api, requests, busy, onAnswer }: Props) {
  const waiting = busy !== null;
  return (
    <>
      {requests.map(({ id, person }) => (
        <View key={id} style={styles.request} testID={`safety-request-${id}`}>
          <SafetyPerson api={api} person={person} />
          <Text style={styles.words}>
            {t(
              "If {name} isn't back in time, MuW notifies you and shows you their last position.",
              { name: person.username },
            )}
          </Text>
          <View style={styles.answers}>
            <Tap
              style={[
                contactStyles.button,
                styles.answer,
                waiting && contactStyles.busy,
              ]}
              onPress={() => onAnswer(id, "decline")}
              disabled={waiting}
              accessibilityRole="button"
              accessibilityLabel={`${t("Decline")}, ${person.username}`}
              accessibilityState={{ disabled: waiting }}
            >
              <Text style={contactStyles.buttonText}>{t("Decline")}</Text>
            </Tap>
            <Tap
              style={[
                contactStyles.button,
                styles.answer,
                waiting && contactStyles.busy,
              ]}
              onPress={() => onAnswer(id, "accept")}
              disabled={waiting}
              accessibilityRole="button"
              accessibilityLabel={`${t("Accept")}, ${person.username}`}
              accessibilityState={{ disabled: waiting, busy: busy === id }}
            >
              <Text style={contactStyles.buttonText}>{t("Accept")}</Text>
            </Tap>
          </View>
        </View>
      ))}
    </>
  );
}

/**
 * Whose safety contact the account is, with the way out (the user's choice
 * of 2026-12-25). Who loses a contact sees it in their list, and that is
 * said before.
 */
export function SafetyContactFor({ api, requests, busy, onAnswer }: Props) {
  if (requests.length === 0) {
    return null;
  }
  const waiting = busy !== null;

  function stop({ id, person }: SafetyRequest) {
    Alert.alert(
      t("Stop being a contact"),
      t(
        "You won't be warned if {name} isn't back in time. {name} will see you're no longer a contact.",
        { name: person.username },
      ),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Stop being a contact"),
          style: "destructive",
          onPress: () => onAnswer(id, "decline"),
        },
      ],
    );
  }

  return (
    <View style={styles.accepted} testID="safety-contact-for">
      <Text style={styles.heading} accessibilityRole="header">
        {t("You're a safety contact for")}
      </Text>
      {requests.map((one) => (
        <View key={one.id}>
          <SafetyPerson api={api} person={one.person} />
          <Tap
            style={[contactStyles.quiet, waiting && contactStyles.busy]}
            onPress={() => stop(one)}
            disabled={waiting}
            accessibilityRole="button"
            accessibilityLabel={`${t("Stop being a contact")}, ${one.person.username}`}
            accessibilityState={{ disabled: waiting }}
          >
            <Text style={contactStyles.quietText}>{t("Stop being a contact")}</Text>
          </Tap>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  request: {
    gap: space.md,
  },
  words: {
    color: color.text,
    fontSize: fontSize.body,
  },
  answers: {
    flexDirection: "row",
    gap: space.md,
  },
  answer: {
    flex: 1,
    paddingHorizontal: space.md,
  },
  accepted: {
    gap: space.sm,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
});
