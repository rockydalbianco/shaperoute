import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import { apiUrl } from "../api/apiUrl";
import { fetchGallery, GALLERY_ON, saveGallery } from "../api/gallery";
import { forgetOwnGallery, ownGalleryIs, RETRY_AFTER_MS } from "../feed/OwnPostMenu";
import { t, tLater } from "../i18n";
import { RowIcon } from "../sportSigns/RowIcon";
import { color, fontSize, radius, space } from "../theme/tokens";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";

/** Approved by the user on 2026-12-08 (TASK-596, «Testi visibili»). */
export const GALLERY_NOTE = tLater("Show my drawings on getmuw.app/gallery");
export const GALLERY_QUESTION = tLater("Show your drawings in the gallery?");
export const GALLERY_EXPLAINED = tLater(
  "Your posts for Everyone that draw a shape, a word or a picture, old and new, can appear on getmuw.app/gallery, a public page that search engines can list. Only the line is shown, without a map and without its start and end, with your username, the sport and the distance.",
);
export const GALLERY_ADULT = tLater("I'm 18 or older, turn on");

type Props = {
  account: Pick<Account, "state" | "sessionEnded">;
  /** GALLERY_ON; the tests turn it on. */
  enabled?: boolean;
  /** The API and, in the tests, its fake fetch. */
  api?: { baseUrl: string | null; fetchFn?: typeof fetch; key?: string | null };
};

/**
 * «Public gallery» in «Settings» (TASK-596 part C, ADR-0462): off for every
 * account from the start. Turning it on asks «I'm 18 or older» every time,
 * and the API refuses it without that; off needs nothing. Only while the
 * gallery is online (GALLERY_ON) and on an API that has it: an older one
 * answers 404 and the row is not there. A read that did not come (no
 * network, a server error) is asked again RETRY_AFTER_MS later, while the
 * page stays open: the row comes back with the network.
 */
export function GallerySetting({
  account,
  enabled = GALLERY_ON,
  api = { baseUrl: apiUrl() },
}: Props) {
  const group = useSettingsGroup();
  const { baseUrl, fetchFn, key } = api;
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [answer, setAnswer] = useState<{ asked: string; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const asked = token ?? "";

  useEffect(() => {
    if (!enabled || token === null || baseUrl === null) {
      return;
    }
    let live = true;
    let again: ReturnType<typeof setTimeout> | null = null;
    void fetchGallery(baseUrl, token, { fetchFn, key }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setAnswer({ asked, on: outcome.value.gallery });
        ownGalleryIs(token, outcome.value.gallery);
      } else if (sessionEnded(outcome)) {
        forgetOwnGallery();
        onSessionEnded(token);
      } else if (!(outcome.kind === "api_error" && outcome.code === "http_error")) {
        // Not an API without the gallery: only not known yet.
        again = setTimeout(() => setTries((n) => n + 1), RETRY_AFTER_MS);
      }
    });
    return () => {
      live = false;
      if (again !== null) {
        clearTimeout(again);
      }
    };
  }, [asked, baseUrl, enabled, fetchFn, key, onSessionEnded, token, tries]);

  const on = answer !== null && answer.asked === asked ? answer.on : null;
  if (!enabled || on === null || token === null || baseUrl === null) {
    return null;
  }

  async function turn(next: boolean) {
    if (token === null || baseUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await saveGallery(baseUrl, token, next, { fetchFn, key });
    setBusy(false);
    if (outcome.kind === "ok") {
      setAnswer({ asked, on: outcome.value.gallery });
      // One's own posts get or lose their «…» at once.
      ownGalleryIs(token, outcome.value.gallery);
    } else if (sessionEnded(outcome)) {
      forgetOwnGallery();
      onSessionEnded(token);
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  function press() {
    if (on) {
      void turn(false);
      return;
    }
    // «I'm 18 or older», every time it is turned on.
    Alert.alert(t(GALLERY_QUESTION), t(GALLERY_EXPLAINED), [
      { text: t("Cancel"), style: "cancel" },
      { text: t(GALLERY_ADULT), onPress: () => void turn(true) },
    ]);
  }

  const note = t(GALLERY_NOTE);
  return (
    <View style={styles.setting}>
      <View style={[contactStyles.menu, group]}>
        <Pressable
          style={({ pressed }) => [contactStyles.row, pressed && contactStyles.pressed]}
          onPress={press}
          disabled={busy}
          accessibilityRole="switch"
          accessibilityLabel={t("Public gallery")}
          accessibilityHint={note}
          accessibilityState={{ checked: on, busy, disabled: busy }}
          testID="gallery-setting"
        >
          <RowIcon name="language" />
          <Text style={contactStyles.rowText}>{t("Public gallery")}</Text>
          <View style={[styles.track, on && styles.trackOn]}>
            <View style={[styles.knob, on && styles.knobOn]} />
          </View>
        </Pressable>
      </View>
      <Text style={styles.note}>{note}</Text>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

// As the switch of «Links to my posts» (`./PostLinksSetting`), with its note.
const styles = StyleSheet.create({
  setting: {
    gap: space.sm,
  },
  track: {
    width: 40,
    height: 24,
    justifyContent: "center",
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  trackOn: {
    backgroundColor: color.text,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: color.textMuted,
  },
  knobOn: {
    alignSelf: "flex-end",
    backgroundColor: color.background,
  },
  note: {
    paddingHorizontal: space.md,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    paddingHorizontal: space.md,
    color: color.error,
    fontSize: fontSize.small,
  },
});
