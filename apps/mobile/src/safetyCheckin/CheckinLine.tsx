import type { SafetyCheckin, SafetyCheckinContact } from "@shaperoute/shared-types";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AccountOutcome } from "../api/accounts";
import { t } from "../i18n";
import { contactStyles } from "../settings/ContactField";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import { Tap } from "../ui/Tap";
import { timeOfDay } from "../units/timeOfDay";
import { armProblem, CHECKIN_TITLE, sendOrAsk, WARNED } from "./checkinAlerts";
import {
  type CheckinDraft,
  CheckinSection,
  firstDraft,
  isIncomplete,
} from "./CheckinSection";
import { armCheckin, canArm, sayArrived, sayOk, useCheckin } from "./checkinStore";
import { STATE_NOTES } from "./contactNotes";
import { type SafetyApi, stateOf } from "./safetyApi";
import { SafetyPerson } from "./SafetyPerson";

/** «+30 min». */
export const MORE_MIN = 30;

type Props = {
  api: SafetyApi;
  /** The live on now that can have a check-in: one with a map; null for none. */
  shareId: string | null;
};

/**
 * The safety check-in under «Sharing live» (TASK-597 part C2, ADR-0463; texts
 * approved by the user on 2026-12-25). None yet: «Safety check-in», which
 * opens its choices, also for a live that started by itself (the Live map,
 * a planned one) and never showed the sheet of «Share live». On: «Check-in
 * on · back by 18:30», which opens «I've arrived», «+30 min» and the
 * contacts. «Are you OK?» asked, or the contacts warned: «I'm OK» right here.
 */
export function CheckinLine({ api, shareId }: Props) {
  const shown = useCheckin();
  // The sheet open: the choices of a new check-in, or the one that is on.
  const [open, setOpen] = useState<"new" | "on" | null>(null);
  // What the sheet shows of the one that is on, also while it goes down
  // because that one is over.
  const [last, setLast] = useState(shown);
  if (shown !== null && shown !== last) {
    setLast(shown);
  }
  const over = open === "on" && shown === null;
  if (over) {
    setOpen(null);
  }
  const [sheet, setSheet] = useState<"new" | "on">("new");
  const offered = shareId !== null && canArm(shareId) ? shareId : null;

  if (shown === null && offered === null && open === null && last === null) {
    return null;
  }
  const alerted = shown?.checkin.state === "alerted";
  const asking = shown?.checkin.state === "asking";
  return (
    <View style={styles.box}>
      {(shown !== null || offered !== null) && (
        <Tap
          style={styles.line}
          onPress={() => {
            const which = shown === null ? "new" : "on";
            setSheet(which);
            setOpen(which);
          }}
          accessibilityRole="button"
          testID="checkin-line"
        >
          <Text
            style={[styles.lineText, (alerted || asking) && styles.urgent]}
            accessibilityLiveRegion="polite"
          >
            {shown === null
              ? t(CHECKIN_TITLE)
              : alerted
                ? t(WARNED)
                : onUntil(shown.checkin)}
          </Text>
        </Tap>
      )}
      {shown !== null && (alerted || asking) && (
        <Answer
          label={t("I'm OK")}
          primary
          send={() => sayOk(api, shown.shareId)}
          testID="checkin-line-ok"
        />
      )}
      <SheetModal
        visible={open !== null}
        dim
        onRequestClose={() => setOpen(null)}
        testID="checkin-sheet"
      >
        <CheckinSheet
          api={api}
          offered={sheet === "new" ? shareId : null}
          shown={sheet === "on" ? last : null}
          onClose={() => setOpen(null)}
        />
      </SheetModal>
    </View>
  );
}

function onUntil(checkin: SafetyCheckin): string {
  return t("Check-in on · back by {time}", {
    time: timeOfDay(Date.parse(checkin.back_by)),
  });
}

function CheckinSheet({
  api,
  offered,
  shown,
  onClose,
}: {
  api: SafetyApi;
  offered: string | null;
  shown: ReturnType<typeof useCheckin>;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  // The sheet in the glass look (TASK-469 A7a).
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <View style={styles.fill}>
      <Tap
        style={styles.backdrop}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
        pressScale={1}
      />
      <View
        style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.md }]}
      >
        {glassBack}
        {shown !== null ? (
          <On
            api={api}
            shareId={shown.shareId}
            checkin={shown.checkin}
            done={onClose}
          />
        ) : offered !== null ? (
          <TurnOn api={api} shareId={offered} onClose={onClose} />
        ) : null}
      </View>
    </View>
  );
}

/** No check-in on this live yet. */
function TurnOn({
  api,
  shareId,
  onClose,
}: {
  api: SafetyApi;
  shareId: string;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<CheckinDraft>(() => firstDraft(true));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    (next: (was: CheckinDraft) => CheckinDraft) => setDraft(next),
    [],
  );
  const off = busy || isIncomplete(draft);

  async function arm() {
    setBusy(true);
    setProblem(null);
    const outcome = await armCheckin(api, shareId, draft);
    setBusy(false);
    if (outcome.kind === "ok") {
      onClose();
    } else {
      setProblem(armProblem(outcome));
    }
  }

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <CheckinSection
          fixed
          draft={draft}
          onChange={change}
          disabled={busy}
          fetchFn={api.fetchFn}
          apiKey={api.key}
        />
      </ScrollView>
      {problem !== null && (
        <Text style={contactStyles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <View style={styles.buttons}>
        <Button label={t("Not now")} onPress={onClose} disabled={busy} />
        <Button
          label={t("Done")}
          primary
          onPress={() => void arm()}
          disabled={off}
          busy={busy}
          testID="checkin-arm"
        />
      </View>
    </>
  );
}

/** The check-in on: when, who, and what can be said. */
function On({
  api,
  shareId,
  checkin,
  done,
}: {
  api: SafetyApi;
  shareId: string;
  checkin: SafetyCheckin;
  done: () => void;
}) {
  const alerted = checkin.state === "alerted";
  return (
    <>
      <Text style={styles.title} accessibilityRole="header">
        {t(CHECKIN_TITLE)}
      </Text>
      <Text style={[styles.lineText, alerted && styles.urgent]}>
        {alerted ? t(WARNED) : onUntil(checkin)}
      </Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {checkin.contacts.map((contact) => (
          <SafetyPerson
            key={contact.id}
            api={api}
            person={contact.person}
            email={contact.email}
            note={noteOf(contact, alerted)}
            dim={stateOf(contact) !== "ok"}
          />
        ))}
        <Text style={contactStyles.note}>
          {t(
            "MuW is not an emergency service. If you're in danger, call your local emergency number.",
          )}
        </Text>
      </ScrollView>
      <View style={styles.buttons}>
        <Answer
          label={t("I've arrived")}
          send={() => sayArrived(api, shareId)}
          done={done}
          testID="checkin-arrived"
        />
        {checkin.state === "armed" ? (
          <Answer
            label={t("+30 min")}
            primary
            send={() => sayOk(api, shareId, MORE_MIN)}
            done={done}
            testID="checkin-more"
          />
        ) : (
          <Answer
            label={t("I'm OK")}
            primary
            send={() => sayOk(api, shareId)}
            done={done}
            testID="checkin-ok"
          />
        )}
      </View>
    </>
  );
}

/** Whether the warning reached them, once it left; before, how they stand. */
function noteOf(contact: SafetyCheckinContact, alerted: boolean): string | null {
  if (contact.told) {
    return t("Warning sent");
  }
  const standing = STATE_NOTES[stateOf(contact)];
  if (standing !== null) {
    return t(standing);
  }
  return alerted ? t("Warning not sent yet: we keep trying") : null;
}

/** A button that sends an answer, and asks again when it does not go. */
function Answer({
  label,
  send,
  done,
  primary,
  testID,
}: {
  label: string;
  send: () => Promise<AccountOutcome<unknown>>;
  done?: () => void;
  primary?: boolean;
  testID: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      label={label}
      primary={primary}
      busy={busy}
      disabled={busy}
      onPress={() => {
        setBusy(true);
        void sendOrAsk(send).then((went) => {
          setBusy(false);
          if (went) {
            done?.();
          }
        });
      }}
      testID={testID}
    />
  );
}

function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
  busy = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}) {
  return (
    <Tap
      style={[styles.button, primary && styles.primary, disabled && styles.off]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      testID={testID}
    >
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    gap: space.xs,
  },
  line: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  lineText: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  urgent: {
    color: color.warning,
    fontWeight: fontWeight.semibold,
  },
  fill: {
    flex: 1,
  },
  backdrop: {
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
  },
  sheet: {
    flexShrink: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    flexGrow: 1,
    flexBasis: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  primary: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  off: {
    opacity: 0.5,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.background,
  },
});
