import {
  type GroupMessage,
  type GroupRole,
  type ReportReason,
  REPORT_REASONS,
} from "@shaperoute/shared-types";
import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { report } from "../api/moderation";
import { t } from "../i18n";
import { moderationProblem, REASON_TEXTS, REPORTED } from "../social/ReportMenu";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { sayInIsland } from "../ui/IslandLayer";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import { Tap } from "../ui/Tap";
import { deleteGroupMessage } from "./groupChatApi";
import { mayDelete } from "./groupChatReading";

/** What the sheet shows. */
type Step =
  | { kind: "first" }
  | { kind: "reasons" }
  | { kind: "sending" }
  | { kind: "said"; words: string };

type Props = {
  apiUrl: string;
  token: string;
  message: GroupMessage;
  /** Who holds the chat: an admin or a co-admin deletes anyone's. */
  role: GroupRole;
  /** The message is deleted: the chat shows it no more. */
  onDeleted: (message: GroupMessage) => void;
  onClose: () => void;
  onSessionEnded: (token: string) => void;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * A message of a group's chat touched long (TASK-495 part E, GRUPPI.md
 * §15), as the sheet of a conversation (MessageSheet.tsx): one's own is
 * deleted for everybody; another's is reported, with the reasons of the
 * posts, and the admin and the co-admins may delete it too.
 */
export function GroupMessageSheet({
  apiUrl,
  token,
  message,
  role,
  onDeleted,
  onClose,
  onSessionEnded,
  fetchFn,
  apiKey,
}: Props) {
  const [step, setStep] = useState<Step>({ kind: "first" });
  // Down on its spring first; then `onClose` takes it away.
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  const options = { fetchFn, key: apiKey };

  function sent(outcome: AccountOutcome<null>, done: () => void) {
    if (outcome.kind === "ok") {
      done();
      return;
    }
    setStep({ kind: "said", words: moderationProblem(outcome) });
    if (sessionEnded(outcome)) {
      onSessionEnded(token);
    }
  }

  function remove() {
    setStep({ kind: "sending" });
    void deleteGroupMessage(apiUrl, token, message.id, options).then((outcome) =>
      sent(outcome, () => {
        onDeleted(message);
        close();
      }),
    );
  }

  function reportFor(reason: ReportReason) {
    setStep({ kind: "sending" });
    void report(apiUrl, token, "group_message", message.id, reason, options).then(
      (outcome) =>
        sent(outcome, () => {
          close();
          sayInIsland(t(REPORTED));
        }),
    );
  }

  return (
    <SheetModal visible={open} onRequestClose={close} onHidden={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={close}
        accessible={false}
        importantForAccessibility="no"
        testID="group-message-sheet-backdrop"
      />
      <Sheet>
        {step.kind === "first" && mayDelete(role, message) && (
          <>
            <Text style={styles.title} accessibilityRole="header">
              {t("Delete this message for everyone?")}
            </Text>
            <Choice label={t("Delete")} onPress={remove} danger />
          </>
        )}
        {step.kind === "first" && !message.mine && (
          <Choice
            label={t("Report this message")}
            onPress={() => setStep({ kind: "reasons" })}
          />
        )}
        {step.kind === "reasons" && (
          <>
            <Text style={styles.title} accessibilityRole="header">
              {t("Why are you reporting this?")}
            </Text>
            {REPORT_REASONS.map((reason) => (
              <Choice
                key={reason}
                label={t(REASON_TEXTS[reason])}
                onPress={() => reportFor(reason)}
              />
            ))}
          </>
        )}
        {step.kind === "sending" && (
          <Text style={styles.words} accessibilityLiveRegion="polite">
            {t("Sending…")}
          </Text>
        )}
        {step.kind === "said" && (
          <Text style={styles.words} accessibilityLiveRegion="polite">
            {step.words}
          </Text>
        )}
        <Choice
          label={step.kind === "said" ? t("Close") : t("Cancel")}
          onPress={close}
        />
      </Sheet>
    </SheetModal>
  );
}

/** The sheet at the foot of the screen, over the phone's home bar. */
function Sheet({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.sm }]}
    >
      {glassBack}
      {children}
    </View>
  );
}

function Choice({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Tap style={styles.choice} onPress={onPress} accessibilityRole="button">
      <Text style={[styles.choiceText, danger && styles.danger]}>{label}</Text>
    </Tap>
  );
}

// As the sheet of MessageSheet.tsx.
const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.sm,
    padding: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  words: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  danger: {
    color: color.error,
  },
});
