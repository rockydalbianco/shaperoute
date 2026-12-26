import type { SafetyCheckin, SafetyCheckinContact } from "@shaperoute/shared-types";
import { useCallback, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AccountOutcome } from "../api/accounts";
import { t } from "../i18n";
import { liveExpiresMs } from "../liveShare/liveShareStore";
import { contactStyles } from "../settings/ContactField";
import { useFollowsDoor } from "../social/followsDoor";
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
import { SAFETY_CHECKIN_ON } from "./safetyCheckinOn";
import { SafetyPerson } from "./SafetyPerson";

/** «+30 min». */
export const MORE_MIN = 30;

type Sheet = "new" | "on" | "change";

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
 * contacts, and «Add a contact» to choose others. «Are you OK?» asked, or the contacts warned: «I'm OK» right here.
 */
export function CheckinLine({ api, shareId }: Props) {
  const shown = useCheckin();
  // The sheet open: the choices of a new check-in, the one that is on, or its
  // contacts and time being changed.
  const [open, setOpen] = useState<Sheet | null>(null);
  // What the sheet shows of the one that is on, also while it goes down
  // because that one is over.
  const [last, setLast] = useState(shown);
  if (shown !== null && shown !== last) {
    setLast(shown);
  }
  // What the sheet waits for: its «Done», and «Safety contacts» over it.
  const [busy, setBusy] = useState(false);
  const [managing, setManaging] = useState(false);
  // Asked or warned meanwhile, there is an answer to give first; and no live,
  // nothing to turn on.
  const over =
    (open === "on" && shown === null) ||
    (open === "change" && shown?.checkin.state !== "armed") ||
    (open === "new" && shareId === null);
  if (over && !busy && (!managing || Platform.OS !== "ios")) {
    setOpen(null);
  }
  const close = () => {
    // A «Done» on its way that fails has to be said here.
    if (!busy) {
      setOpen(null);
    }
  };
  const [sheet, setSheet] = useState<Sheet>("new");
  const offered = shareId !== null && canArm(shareId) ? shareId : null;

  if (shown === null && offered === null && open === null && last === null) {
    return null;
  }
  const alerted = shown?.checkin.state === "alerted";
  const asking = shown?.checkin.state === "asking";
  // Every contact left: on, it would warn nobody.
  const nobody = shown?.checkin.contacts.every((one) => stateOf(one) !== "ok");
  const show = (which: Sheet) => {
    setSheet(which);
    setOpen(which);
  };
  return (
    <View style={styles.box}>
      {(shown !== null || offered !== null) && (
        <Tap
          style={styles.line}
          onPress={() => show(shown === null ? "new" : "on")}
          accessibilityRole="button"
          testID="checkin-line"
        >
          <Text
            style={[styles.lineText, (alerted || asking || nobody) && styles.urgent]}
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
        onRequestClose={close}
        testID="checkin-sheet"
      >
        <CheckinSheet
          api={api}
          sheet={sheet}
          shareId={shareId}
          last={last}
          leaving={over}
          onBusy={setBusy}
          onManaging={setManaging}
          onChange={() => show("change")}
          onClose={close}
          onArmed={() => setOpen(null)}
        />
      </SheetModal>
    </View>
  );
}

/** The line of a check-in that is on, where «Share live» is not drawn: a match
 * on its own screen, while it is played. Nothing with none on. */
export function CheckinDuringPlay({
  safetyOn = SAFETY_CHECKIN_ON,
}: {
  safetyOn?: boolean;
}) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  return safetyOn && apiUrl !== null && token !== null ? (
    <CheckinLine api={{ baseUrl: apiUrl, token }} shareId={null} />
  ) : null;
}

function onUntil(checkin: SafetyCheckin): string {
  return t("Check-in on · back by {time}", {
    time: timeOfDay(Date.parse(checkin.back_by)),
  });
}

function CheckinSheet({
  api,
  sheet,
  shareId,
  last,
  leaving,
  onBusy,
  onManaging,
  onChange,
  onClose,
  onArmed,
}: {
  api: SafetyApi;
  sheet: Sheet;
  shareId: string | null;
  last: ReturnType<typeof useCheckin>;
  leaving: boolean;
  onBusy: (busy: boolean) => void;
  onManaging: (managing: boolean) => void;
  onChange: () => void;
  onClose: () => void;
  onArmed: () => void;
}) {
  const turnOn = { api, leaving, onBusy, onManaging, onClose, onArmed };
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
        {sheet === "new" ? (
          shareId !== null && <TurnOn {...turnOn} shareId={shareId} />
        ) : last === null ? null : sheet === "on" ? (
          <On
            api={api}
            shareId={last.shareId}
            checkin={last.checkin}
            onChange={onChange}
            done={onClose}
          />
        ) : (
          <TurnOn {...turnOn} shareId={last.shareId} from={last.checkin} />
        )}
      </View>
    </View>
  );
}

/** No check-in on this live yet; or, with `from`, the one that is on with
 * another contact or another time: the API takes it whole again. */
function TurnOn({
  api,
  shareId,
  from,
  leaving,
  onBusy,
  onManaging,
  onClose,
  onArmed,
}: {
  api: SafetyApi;
  shareId: string;
  from?: SafetyCheckin;
  leaving: boolean;
  onBusy: (busy: boolean) => void;
  onManaging: (managing: boolean) => void;
  onClose: () => void;
  onArmed: () => void;
}) {
  const endsMs = liveExpiresMs();
  const [draft, setDraft] = useState<CheckinDraft>(() => ({
    ...firstDraft(true, Date.now(), endsMs),
    ...(from === undefined ? {} : { backByMs: Date.parse(from.back_by) }),
  }));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    (next: (was: CheckinDraft) => CheckinDraft) => setDraft(next),
    [],
  );
  const off = busy || isIncomplete(draft);

  async function arm() {
    setBusy(true);
    onBusy(true);
    setProblem(null);
    const outcome = await armCheckin(api, shareId, draft);
    setBusy(false);
    onBusy(false);
    if (outcome.kind === "ok") {
      onArmed();
    } else {
      setProblem(armProblem(outcome));
    }
  }

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <CheckinSection
          fixed
          had={from?.contacts}
          endsMs={endsMs}
          leaving={leaving}
          onManaging={onManaging}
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
  onChange,
  done,
}: {
  api: SafetyApi;
  shareId: string;
  checkin: SafetyCheckin;
  onChange: () => void;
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
        {checkin.state === "armed" && (
          <Tap
            style={contactStyles.quiet}
            onPress={onChange}
            accessibilityRole="button"
            testID="checkin-change"
          >
            <Text style={contactStyles.buttonText}>{t("Add a contact")}</Text>
          </Tap>
        )}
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
