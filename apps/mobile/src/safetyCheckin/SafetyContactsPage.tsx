import {
  SAFETY_SAVED_CONTACTS_MAX,
  type SafetyContact,
  type SafetyContactState,
  type SafetyRequest,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { t, tLater } from "../i18n";
import { contactStyles } from "../settings/ContactField";
import { InSettingsGroup } from "../settings/settingsGroup";
import { useFollowsDoor } from "../social/followsDoor";
import { color, fontSize, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Tap } from "../ui/Tap";
import { AddSafetyContact } from "./AddSafetyContact";
import {
  addSafetyContact,
  answerSafetyRequest,
  fetchSafetyContacts,
  fetchSafetyRequests,
  inviteSafetyContact,
  removeSafetyContact,
  type SafetyApi,
  safetyProblem,
  stateOf,
} from "./safetyApi";
import { SafetyPerson } from "./SafetyPerson";
import { SafetyContactFor, SafetyRequests } from "./SafetyRequests";

/** Approved by the user on 2026-12-25 with the page's other texts
 * (tasks/TASK-597.md). In English; shown with t(). */
export const SAFETY_CONTACTS_TITLE = tLater("Safety contacts");

/** Under a contact one cannot count on now. */
const STATE_NOTES: Readonly<Record<SafetyContactState, string | null>> = {
  ok: null,
  pending: tLater("Waiting for a yes"),
  stopped: tLater("No longer gets MuW emails"),
  left: tLater("No longer your contact"),
};

type Props = {
  visible: boolean;
  /** A request touched asks for the page: open already, it reads again. */
  asked?: boolean;
  onClose: () => void;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

type Shown = {
  contacts: SafetyContact[];
  requests: SafetyRequest[];
  accepted: SafetyRequest[];
};

/**
 * «Safety contacts» (TASK-597 part C1, ADR-0463): who MuW warns if the
 * account isn't back in time — people of MuW, once they say yes, or an email
 * address, once it does — and the requests of others to the account. One who
 * has not answered reads as waiting, whatever they did: the API never says
 * that somebody declined, and neither does this page.
 */
export function SafetyContactsPage({
  visible,
  asked = false,
  onClose,
  fetchFn,
  apiKey,
}: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const api = useMemo<SafetyApi | null>(
    () =>
      apiUrl === null || token === null
        ? null
        : { baseUrl: apiUrl, token, fetchFn, key: apiKey },
    [apiKey, apiUrl, fetchFn, token],
  );
  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Its own edges, as the page of «Body» (TASK-366). */}
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          {/* Opened from a row of a card: nothing here is a row of it. */}
          <InSettingsGroup.Provider value={false}>
            {api !== null && (
              // Another account: another page, with nothing of the one before.
              <Page
                key={api.token}
                api={api}
                asked={asked}
                onClose={onClose}
                onSessionEnded={onSessionEnded}
              />
            )}
          </InSettingsGroup.Provider>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

type Answers = Awaited<ReturnType<typeof fetchBoth>>;

/** Both lists, as the API has them now. */
function fetchBoth(api: SafetyApi) {
  return Promise.all([fetchSafetyContacts(api), fetchSafetyRequests(api)]);
}

function Page({
  api,
  asked,
  onClose,
  onSessionEnded,
}: {
  api: SafetyApi;
  asked: boolean;
  onClose: () => void;
  onSessionEnded: (token: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState<Shown | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The one request under way: the id of its line, or "add".
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // Whose invite went again, since the page is open.
  const [invited, setInvited] = useState<ReadonlySet<string>>(() => new Set());

  const failed = useCallback(
    (outcome: Exclude<AccountOutcome<unknown>, { kind: "ok" }>) => {
      setProblem(safetyProblem(outcome));
      if (sessionEnded(outcome)) {
        onSessionEnded(api.token);
      }
    },
    [api, onSessionEnded],
  );

  /** What the API answered, on the page. The lists on screen stay until the
   * new ones come. */
  const take = useCallback(
    ([contacts, requests]: Answers) => {
      if (contacts.kind !== "ok") {
        failed(contacts);
      } else if (requests.kind !== "ok") {
        failed(requests);
      } else {
        setShown({
          contacts: contacts.value.contacts,
          requests: requests.value.requests,
          accepted: requests.value.accepted,
        });
      }
    },
    [failed],
  );

  useEffect(() => {
    let live = true;
    void fetchBoth(api).then((answers) => {
      if (live) {
        take(answers);
      }
    });
    return () => {
      live = false;
    };
  }, [api, asked, take]);

  /** One change, then the lists again; true once it is made. The lists are
   * read after a change refused too: it may be refused because they are old. */
  async function change(
    line: string,
    work: () => Promise<AccountOutcome<unknown>>,
  ): Promise<boolean> {
    if (busy !== null) {
      return false;
    }
    setBusy(line);
    setProblem(null);
    const outcome = await work();
    if (outcome.kind === "ok") {
      take(await fetchBoth(api));
    } else {
      failed(outcome);
      if (outcome.kind === "api_error" && !sessionEnded(outcome)) {
        take(await fetchBoth(api));
      }
    }
    setBusy(null);
    return outcome.kind === "ok";
  }

  function remove(contact: SafetyContact) {
    Alert.alert(
      t("Remove this contact?"),
      contact.person?.username ?? contact.email ?? undefined,
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Remove"),
          style: "destructive",
          onPress: () =>
            void change(contact.id, () => removeSafetyContact(api, contact.id)),
        },
      ],
    );
  }

  async function invite(contact: SafetyContact) {
    if (await change(contact.id, () => inviteSafetyContact(api, contact.id))) {
      setInvited((was) => new Set([...was, contact.id]));
    }
  }

  function answer(id: string, said: "accept" | "decline") {
    void change(id, () => answerSafetyRequest(api, id, said));
  }

  const saved = useMemo(
    () =>
      new Set(
        (shown?.contacts ?? []).flatMap((one) =>
          // One who left may be asked again.
          one.person !== null && stateOf(one) !== "left" ? [one.person.public_id] : [],
        ),
      ),
    [shown],
  );
  const room = shown !== null && shown.contacts.length < SAFETY_SAVED_CONTACTS_MAX;

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <BackButton onPress={onClose} />
        <Text style={styles.title} accessibilityRole="header">
          {t(SAFETY_CONTACTS_TITLE)}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {problem !== null && (
          <Text style={contactStyles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        )}
        {shown === null && problem === null && (
          <Text style={contactStyles.note}>{t("Loading…")}</Text>
        )}
        {shown !== null && (
          <>
            {/* First: what a request touched opens the page for. */}
            <SafetyRequests
              api={api}
              requests={shown.requests}
              busy={busy}
              onAnswer={answer}
            />
            {shown.contacts.map((contact) => (
              <Contact
                key={contact.id}
                api={api}
                contact={contact}
                invited={invited.has(contact.id)}
                busy={busy !== null}
                onRemove={() => remove(contact)}
                onInvite={() => void invite(contact)}
              />
            ))}
            {room && !adding && (
              <Tap
                style={contactStyles.button}
                onPress={() => setAdding(true)}
                accessibilityRole="button"
              >
                <Text style={contactStyles.buttonText}>{t("Add a contact")}</Text>
              </Tap>
            )}
            {room && adding && (
              <AddSafetyContact
                api={api}
                saved={saved}
                busy={busy !== null}
                onAdd={(body) => change("add", () => addSafetyContact(api, body))}
              />
            )}
            <SafetyContactFor
              api={api}
              requests={shown.accepted}
              busy={busy}
              onAnswer={answer}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Contact({
  api,
  contact,
  invited,
  busy,
  onRemove,
  onInvite,
}: {
  api: SafetyApi;
  contact: SafetyContact;
  invited: boolean;
  busy: boolean;
  onRemove: () => void;
  onInvite: () => void;
}) {
  const state = stateOf(contact);
  const words = STATE_NOTES[state];
  const name = contact.person?.username ?? contact.email ?? "";
  return (
    <View testID={`safety-contact-${contact.id}`}>
      <SafetyPerson
        api={api}
        person={contact.person}
        email={contact.email}
        note={words === null ? null : t(words)}
        dim={state !== "ok"}
      >
        <Tap
          style={[styles.remove, busy && contactStyles.busy]}
          onPress={onRemove}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`${t("Remove")}, ${name}`}
          accessibilityState={{ disabled: busy }}
        >
          <Text style={contactStyles.quietText}>{t("Remove")}</Text>
        </Tap>
      </SafetyPerson>
      {/* Only an address: a person has the request in the app. */}
      {state === "pending" &&
        contact.person === null &&
        (invited ? (
          <Text style={contactStyles.note} accessibilityLiveRegion="polite">
            {t("Invite sent")}
          </Text>
        ) : (
          <Tap
            style={[contactStyles.quiet, busy && contactStyles.busy]}
            onPress={onInvite}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`${t("Send the invite again")}, ${name}`}
            accessibilityState={{ disabled: busy }}
          >
            <Text style={contactStyles.buttonText}>{t("Send the invite again")}</Text>
          </Tap>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  content: {
    gap: space.lg,
    padding: space.md,
  },
  remove: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
});
