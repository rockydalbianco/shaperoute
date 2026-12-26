import { SAFETY_CONTACTS_MAX, type SafetyContact } from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Switch, Text, View } from "react-native";

import { t } from "../i18n";
import { askPushPermission, pushPermission } from "../notifications/pushDevice";
import { OpenSettings } from "../permissions/OpenSettings";
import { contactStyles } from "../settings/ContactField";
import { PUSH_NOT_ALLOWED } from "../settings/notificationFields";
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
import { timeOfDay } from "../units/timeOfDay";
import { CHECKIN_TITLE, PUSH_OFF } from "./checkinAlerts";
import type { CheckinWish } from "./checkinStore";
import { STATE_NOTES } from "./contactNotes";
import {
  fetchSafetyContacts,
  type SafetyApi,
  safetyProblem,
  stateOf,
} from "./safetyApi";
import { SafetyContactsPage } from "./SafetyContactsPage";
import { SafetyPerson } from "./SafetyPerson";

/** A step of «Back by», in minutes, as «Plan a live». */
export const BACK_BY_STEP_MIN = 15;
/** «Back by» at first: two hours from now, on a quarter of an hour. */
export const BACK_BY_AFTER_MIN = 120;
/** The live lasts a day, and the check-in ends a little before it
 * (safety_checkins.END_MARGIN, 10 minutes). */
const END_MARGIN_MIN = 10;
export const BACK_BY_LATEST_MIN = 24 * 60 - BACK_BY_STEP_MIN;

const MINUTE_MS = 60_000;

export function firstBackBy(nowMs: number): number {
  const step = BACK_BY_STEP_MIN * MINUTE_MS;
  return Math.ceil((nowMs + BACK_BY_AFTER_MIN * MINUTE_MS) / step) * step;
}

/** The latest «Back by» the API takes: before `endsMs`, when the live already
 * on ends, or a day from now for one not made yet. */
export function latestBackBy(nowMs: number, endsMs: number | null): number {
  return endsMs === null
    ? nowMs + BACK_BY_LATEST_MIN * MINUTE_MS
    : endsMs - END_MARGIN_MIN * MINUTE_MS;
}

/** A step more or less; never within a step from now, nor past the live. */
export function movedBackBy(
  atMs: number,
  steps: number,
  nowMs: number,
  endsMs: number | null = null,
): number {
  const next = atMs + steps * BACK_BY_STEP_MIN * MINUTE_MS;
  return next < nowMs + BACK_BY_STEP_MIN * MINUTE_MS ||
    next > latestBackBy(nowMs, endsMs)
    ? atMs
    : next;
}

/** What is chosen in the section; `pushOn` whether the phone can be asked
 * «Are you OK?», without which the API arms nothing: null until it is known. */
export type CheckinDraft = CheckinWish & { on: boolean; pushOn: boolean | null };

export function firstDraft(
  on: boolean,
  nowMs: number = Date.now(),
  endsMs: number | null = null,
): CheckinDraft {
  const backByMs = Math.min(firstBackBy(nowMs), latestBackBy(nowMs, endsMs));
  return { on, backByMs, contacts: [], pushOn: null };
}

/** The ids, among the `saved` contacts, of those a check-in already has: it
 * keeps copies, whose ids are only their place. */
export function sameContacts(
  saved: readonly SafetyContact[],
  had: readonly SafetyContact[],
): string[] {
  return saved
    .filter((one) =>
      had.some((copy) =>
        one.person === null
          ? one.email === copy.email
          : one.person.public_id === copy.person?.public_id,
      ),
    )
    .map(({ id }) => id);
}

/** On, but it cannot be turned on yet: no contact, or no notifications. */
export function isIncomplete({ on, contacts, pushOn }: CheckinDraft): boolean {
  return on && (contacts.length === 0 || pushOn !== true);
}

type Props = {
  draft: CheckinDraft;
  onChange: (change: (was: CheckinDraft) => CheckinDraft) => void;
  /** Without its switch, for a live already on: always on. */
  fixed?: boolean;
  /** The contacts of the check-in that is on, when it is being changed:
   * chosen from the start, those who still can be. */
  had?: readonly SafetyContact[];
  /** When the live already on ends by itself; null when it is not known. */
  endsMs?: number | null;
  /** The sheet is to go: «Safety contacts» over it goes first (iOS keeps an
   * empty sheet over the app when the one under goes first). */
  leaving?: boolean;
  /** «Safety contacts» is over the sheet, or gone from it. */
  onManaging?: (managing: boolean) => void;
  disabled: boolean;
  /** For the tests: the fetch, the API key and the clock. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  now?: () => number;
};

/**
 * «Safety check-in» in the sheet of «Share live» (TASK-597 part C2, ADR-0463;
 * texts approved by the user on 2026-12-25): off until turned on, at each
 * live. On, «Back by», up to three of the saved contacts who said yes, and
 * what MuW is not. Without notifications it says why they are needed, with
 * the button that turns them on: nobody is warned without being asked first.
 */
export function CheckinSection({
  draft,
  onChange,
  fixed = false,
  had,
  endsMs = null,
  leaving = false,
  onManaging,
  disabled,
  fetchFn,
  apiKey,
  now = Date.now,
}: Props) {
  return (
    <View style={styles.section} testID="checkin-section">
      <View style={styles.row}>
        <View style={styles.words}>
          <Text style={styles.title}>{t(CHECKIN_TITLE)}</Text>
          <Text style={contactStyles.note}>
            {t(
              "If you're not back in time, or you don't move for 20 minutes, we'll warn your contacts.",
            )}
          </Text>
        </View>
        {!fixed && (
          <Switch
            value={draft.on}
            onValueChange={(on) => onChange((was) => ({ ...was, on }))}
            disabled={disabled}
            accessibilityLabel={t(CHECKIN_TITLE)}
            testID="checkin-switch"
          />
        )}
      </View>
      {draft.on && (
        <Choices
          draft={draft}
          onChange={onChange}
          had={had}
          endsMs={endsMs}
          leaving={leaving}
          onManaging={onManaging}
          disabled={disabled}
          fetchFn={fetchFn}
          apiKey={apiKey}
          now={now}
        />
      )}
    </View>
  );
}

function Choices({
  draft,
  onChange,
  had,
  endsMs = null,
  leaving = false,
  onManaging,
  disabled,
  fetchFn,
  apiKey,
  now,
}: Omit<Props, "fixed" | "now"> & { now: () => number }) {
  const { apiUrl, account } = useFollowsDoor();
  const { state, changeNotifications } = account;
  const session = state.status === "signedIn" ? state.session : null;
  const token = session?.token ?? null;
  const wanted = session?.user.notifications?.push ?? false;
  const [contacts, setContacts] = useState<SafetyContact[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [turning, setTurning] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  // Those of the check-in being changed, until the first list has come.
  const before = useRef(had);

  // The account's own switch, and the phone's: both are needed.
  useEffect(() => {
    let live = true;
    void pushPermission().then((permission) => {
      if (live) {
        const pushOn = wanted && permission === "granted";
        onChange((was) => (was.pushOn === pushOn ? was : { ...was, pushOn }));
      }
    });
    return () => {
      live = false;
    };
  }, [onChange, wanted]);

  const api = useMemo<SafetyApi | null>(
    () =>
      apiUrl === null || token === null
        ? null
        : { baseUrl: apiUrl, token, fetchFn, key: apiKey },
    [apiKey, apiUrl, fetchFn, token],
  );

  /** What the API answered, in the list and in what is chosen. */
  const take = useCallback(
    (outcome: Awaited<ReturnType<typeof fetchSafetyContacts>>) => {
      if (outcome.kind !== "ok") {
        setProblem(safetyProblem(outcome));
        return;
      }
      const list = outcome.value.contacts;
      setProblem(null);
      setContacts(list);
      const ready = list.filter((one) => stateOf(one) === "ok").map(({ id }) => id);
      const first = sameContacts(list, before.current ?? []);
      before.current = undefined;
      onChange((was) => {
        const kept = [...first, ...was.contacts].filter((id) => ready.includes(id));
        // The only one there is: nothing to choose.
        return { ...was, contacts: ready.length === 1 ? ready : kept };
      });
    },
    [onChange],
  );

  useEffect(() => {
    // Read again once «Safety contacts» is closed.
    if (managing || api === null) {
      return;
    }
    let live = true;
    void fetchSafetyContacts(api).then((outcome) => {
      if (live) {
        take(outcome);
      }
    });
    return () => {
      live = false;
    };
  }, [api, managing, take]);

  async function turnOn() {
    if (turning || changeNotifications === undefined) {
      return;
    }
    setTurning(true);
    setRefused(null);
    if ((await askPushPermission()) !== "granted") {
      setRefused(t(PUSH_NOT_ALLOWED));
    } else if (wanted) {
      onChange((was) => ({ ...was, pushOn: true }));
    } else {
      // Kept, `wanted` changes and the effect above sees it.
      setRefused(await changeNotifications({ push: true }));
    }
    setTurning(false);
  }

  if (api === null) {
    return null;
  }
  const step = (steps: number) =>
    onChange((was) => ({
      ...was,
      backByMs: movedBackBy(was.backByMs, steps, now(), endsMs),
    }));
  const choose = (id: string) =>
    onChange((was) => ({
      ...was,
      contacts: was.contacts.includes(id)
        ? was.contacts.filter((one) => one !== id)
        : was.contacts.length < SAFETY_CONTACTS_MAX
          ? [...was.contacts, id]
          : was.contacts,
    }));
  const full = draft.contacts.length >= SAFETY_CONTACTS_MAX;
  const someReady = (contacts ?? []).some((one) => stateOf(one) === "ok");

  return (
    <>
      {draft.pushOn === false && (
        <View style={styles.push}>
          <Text style={contactStyles.note}>{t(PUSH_OFF)}</Text>
          {refused !== null && (
            <Text style={contactStyles.problem} accessibilityRole="alert">
              {refused}
            </Text>
          )}
          {refused === t(PUSH_NOT_ALLOWED) && <OpenSettings />}
          <Tap
            style={[contactStyles.button, turning && contactStyles.busy]}
            onPress={() => void turnOn()}
            disabled={turning || disabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: turning || disabled, busy: turning }}
            testID="checkin-push-on"
          >
            <Text style={contactStyles.buttonText}>{t("Turn on notifications")}</Text>
          </Tap>
        </View>
      )}
      <View style={styles.row} testID="checkin-back-by">
        <Text style={[styles.title, styles.words]}>{t("Back by")}</Text>
        <Step sign="−" onPress={() => step(-1)} disabled={disabled} />
        <Text style={styles.time} accessibilityLiveRegion="polite">
          {timeOfDay(draft.backByMs)}
        </Text>
        <Step sign="+" onPress={() => step(1)} disabled={disabled} />
      </View>
      <Text style={contactStyles.note}>{t("Up to 3 contacts")}</Text>
      {contacts === null && problem === null && (
        <Text style={contactStyles.note}>{t("Loading…")}</Text>
      )}
      {problem !== null && (
        <>
          <Text style={contactStyles.problem} accessibilityRole="alert">
            {problem}
          </Text>
          <Tap
            style={contactStyles.quiet}
            onPress={() => {
              setProblem(null);
              void fetchSafetyContacts(api).then(take);
            }}
            accessibilityRole="button"
          >
            <Text style={contactStyles.buttonText}>{t("Try again")}</Text>
          </Tap>
        </>
      )}
      {(contacts ?? []).map((contact) => {
        const standing = stateOf(contact);
        const note = STATE_NOTES[standing];
        const checked = draft.contacts.includes(contact.id);
        const off = disabled || standing !== "ok" || (full && !checked);
        return (
          <Tap
            key={contact.id}
            onPress={() => choose(contact.id)}
            disabled={off}
            accessibilityRole="checkbox"
            accessibilityLabel={contact.person?.username ?? contact.email ?? ""}
            accessibilityHint={note === null ? undefined : t(note)}
            accessibilityState={{ checked, disabled: off }}
            testID={`checkin-contact-${contact.id}`}
          >
            <SafetyPerson
              api={api}
              person={contact.person}
              email={contact.email}
              note={note === null ? null : t(note)}
              dim={standing !== "ok"}
            >
              <View style={[styles.box, checked && styles.checked]}>
                {checked && <Text style={styles.tick}>✓</Text>}
              </View>
            </SafetyPerson>
          </Tap>
        );
      })}
      {contacts !== null && contacts.length > 0 && !someReady && (
        <Text style={contactStyles.note}>
          {t("You can choose a contact once they say yes.")}
        </Text>
      )}
      <Tap
        style={contactStyles.quiet}
        onPress={() => {
          setManaging(true);
          onManaging?.(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        testID="checkin-add-contact"
      >
        <Text style={contactStyles.buttonText}>{t("Add a contact")}</Text>
      </Tap>
      <Text style={contactStyles.note}>
        {t(
          "MuW is not an emergency service. If you're in danger, call your local emergency number.",
        )}
      </Text>
      <SafetyContactsPage
        visible={managing && !leaving}
        onClose={() => {
          setManaging(false);
          if (Platform.OS !== "ios") {
            onManaging?.(false);
          }
        }}
        onDismiss={() => {
          setManaging(false);
          onManaging?.(false);
        }}
        fetchFn={fetchFn}
        apiKey={apiKey}
      />
    </>
  );
}

function Step({
  sign,
  onPress,
  disabled,
}: {
  sign: "−" | "+";
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Tap
      style={styles.step}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={sign}
    >
      <Text style={styles.stepText}>{sign}</Text>
    </Tap>
  );
}

const BOX = 24;

const styles = StyleSheet.create({
  section: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  push: {
    gap: space.sm,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.title,
  },
  time: {
    minWidth: MIN_TAP_SIZE * 1.5,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  box: {
    width: BOX,
    height: BOX,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  checked: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  tick: {
    color: color.background,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
});
