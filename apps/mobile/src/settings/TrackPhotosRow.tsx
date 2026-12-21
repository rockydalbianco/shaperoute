import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import { apiUrl } from "../api/apiUrl";
import { fetchTrackPhotos, saveTrackPhotos } from "../api/trackPhotos";
import { t, tLater } from "../i18n";
import { color, fontSize, radius, space } from "../theme/tokens";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";
import { RowIcon } from "../sportSigns/RowIcon";

/** The words under the switch (TASK-525, ADR-0422): to approve with the
 * user on the screenshots before part C merges. */
export const TRACK_PHOTOS_NOTE = tLater(
  "People who can see your posts can share a photo with your track, your username, the distance and the time. Turn this off and they can't.",
);

type Props = {
  account: Pick<Account, "state" | "sessionEnded">;
  /** The API and, in the tests, its fake fetch. */
  api?: { baseUrl: string | null; fetchFn?: typeof fetch; key?: string | null };
};

/**
 * «Photos of my activities» in «Settings» (TASK-525 part C, ADR-0422): on
 * from the start, kept by the API (users.track_photos). Off, no other member
 * is offered a photo with the line of the account's posts; its owner always
 * is. Only on an API that has it: an older one answers 404 and the row is
 * not there. As «Links to my posts» (`PostLinksSetting`), in the same group
 * card.
 */
export function TrackPhotosRow({ account, api = { baseUrl: apiUrl() } }: Props) {
  const group = useSettingsGroup();
  const { baseUrl, fetchFn, key } = api;
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [answer, setAnswer] = useState<{ asked: string; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = token ?? "";

  useEffect(() => {
    if (token === null || baseUrl === null) {
      return;
    }
    let live = true;
    void fetchTrackPhotos(baseUrl, token, { fetchFn, key }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setAnswer({ asked, on: outcome.value.track_photos });
      } else if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    });
    return () => {
      live = false;
    };
  }, [asked, baseUrl, fetchFn, key, onSessionEnded, token]);

  const on = answer !== null && answer.asked === asked ? answer.on : null;
  if (on === null || token === null || baseUrl === null) {
    return null;
  }

  async function turn(next: boolean) {
    if (token === null || baseUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await saveTrackPhotos(baseUrl, token, next, { fetchFn, key });
    setBusy(false);
    if (outcome.kind === "ok") {
      setAnswer({ asked, on: outcome.value.track_photos });
    } else if (sessionEnded(outcome)) {
      onSessionEnded(token);
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  const note = t(TRACK_PHOTOS_NOTE);
  return (
    <View style={styles.setting}>
      <View style={[contactStyles.menu, group]}>
        <Pressable
          style={({ pressed }) => [contactStyles.row, pressed && contactStyles.pressed]}
          onPress={() => void turn(!on)}
          disabled={busy}
          accessibilityRole="switch"
          accessibilityLabel={t("Photos of my activities")}
          accessibilityHint={note}
          accessibilityState={{ checked: on, busy, disabled: busy }}
          testID="track-photos-setting"
        >
          <RowIcon name="trackPhotos" />
          <Text style={contactStyles.rowText}>{t("Photos of my activities")}</Text>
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

// As the switch of «Links to my posts», with its note.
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
