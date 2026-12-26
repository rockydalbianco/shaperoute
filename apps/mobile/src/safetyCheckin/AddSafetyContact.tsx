import type { Person, SafetyContactRequest } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { emailProblem } from "../account/fields";
import { accountProblem } from "../account/messages";
import { fetchFollowList } from "../api/follows";
import { fetchConversations } from "../api/messages";
import { t } from "../i18n";
import { peopleOf } from "../messages/SendToFriend";
import { ContactField, contactStyles } from "../settings/ContactField";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { SafetyApi } from "./safetyApi";
import { SafetyPerson } from "./SafetyPerson";

type Props = {
  api: SafetyApi;
  /** The people already contacts, by `public_id`: not offered again. */
  saved: ReadonlySet<string>;
  busy: boolean;
  /** Saves one; true once it is saved. */
  onAdd: (body: SafetyContactRequest) => Promise<boolean>;
};

type Near = { people: Person[]; next: string | null; problem: string | null };

/**
 * «Add a contact» (TASK-597 part C1): one of the people the account writes
 * with or follows, those the API takes, or an address written by hand. Not
 * the phone's address book: it would bring the data of others for nothing
 * (the user's choice of 2026-12-08).
 */
export function AddSafetyContact({ api, saved, busy, onAdd }: Props) {
  const [near, setNear] = useState<Near | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { baseUrl, token, fetchFn, key } = api;

  useEffect(() => {
    let live = true;
    const asked = { fetchFn, key };
    void Promise.all([
      fetchConversations(baseUrl, token, "inbox", null, asked),
      fetchFollowList(baseUrl, token, "following", null, asked),
    ]).then(([talking, following]) => {
      if (!live) {
        return;
      }
      const failed =
        following.kind !== "ok" ? following : talking.kind !== "ok" ? talking : null;
      setNear({
        people: peopleOf(
          talking.kind === "ok" ? talking.value.conversations.map((c) => c.person) : [],
          following.kind === "ok" ? following.value.people : [],
        ),
        next: following.kind === "ok" ? following.value.next : null,
        problem: failed === null ? null : accountProblem(failed),
      });
    });
    return () => {
      live = false;
    };
  }, [baseUrl, fetchFn, key, token]);

  async function more() {
    if (near === null || near.next === null) {
      return;
    }
    setLoadingMore(true);
    const page = await fetchFollowList(baseUrl, token, "following", near.next, {
      fetchFn,
      key,
    });
    setLoadingMore(false);
    if (page.kind === "ok") {
      setNear((was) =>
        was === null
          ? was
          : {
              people: peopleOf(was.people, page.value.people),
              next: page.value.next,
              problem: null,
            },
      );
    }
  }

  async function addEmail() {
    const written = email.trim();
    const wrong = emailProblem(written);
    setProblem(wrong);
    if (wrong === null && (await onAdd({ email: written }))) {
      setEmail("");
    }
  }

  const offered = near?.people.filter((one) => !saved.has(one.public_id)) ?? [];
  return (
    <View style={styles.add} testID="safety-add">
      <ContactField
        label={t("Email address")}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        // Somebody else's address: not the phone's own to fill in.
        autoComplete="off"
        textContentType="none"
        editable={!busy}
        onSubmitEditing={() => void addEmail()}
        returnKeyType="done"
      />
      {problem !== null && (
        <Text style={contactStyles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <Tap
        style={[contactStyles.button, busy && contactStyles.busy]}
        onPress={() => void addEmail()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`${t("Add")}, ${t("Email address")}`}
        accessibilityState={{ disabled: busy }}
      >
        <Text style={contactStyles.buttonText}>{t("Add")}</Text>
      </Tap>
      <Text style={styles.heading} accessibilityRole="header">
        {t("From MuW")}
      </Text>
      {near === null && <Text style={contactStyles.note}>{t("Loading…")}</Text>}
      {near !== null && near.problem !== null && (
        <Text style={contactStyles.problem}>{near.problem}</Text>
      )}
      {near !== null &&
        near.problem === null &&
        near.next === null &&
        near.people.length === 0 && (
          <Text style={contactStyles.note}>
            {t("You are not following anyone yet. Find friends from Feed.")}
          </Text>
        )}
      {offered.map((person) => (
        <SafetyPerson key={person.public_id} api={api} person={person}>
          <Tap
            style={[contactStyles.button, styles.one, busy && contactStyles.busy]}
            onPress={() => void onAdd({ public_id: person.public_id })}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`${t("Add")}, ${person.username}`}
            accessibilityState={{ disabled: busy }}
          >
            <Text style={contactStyles.buttonText}>{t("Add")}</Text>
          </Tap>
        </SafetyPerson>
      ))}
      {near !== null && near.next !== null && (
        <Tap
          style={[contactStyles.button, loadingMore && contactStyles.busy]}
          onPress={() => void more()}
          disabled={loadingMore}
          accessibilityRole="button"
        >
          <Text style={contactStyles.buttonText}>{t("Show more")}</Text>
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    gap: space.md,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  one: {
    paddingHorizontal: space.md,
  },
});
