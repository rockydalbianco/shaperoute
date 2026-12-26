import type { LiveMapAudience, LiveMapPref } from "@shaperoute/shared-types";
import { LIVE_MAP_AUDIENCES } from "@shaperoute/shared-types";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { accountProblem, sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import { apiUrl } from "../api/apiUrl";
import { CheersMuteSetting } from "../cheers/CheersMuteSetting";
import { t, tLater } from "../i18n";
import { fetchLiveMapPref, saveLiveMapPref } from "../liveMap/liveMapApi";
import { LIVE_MAP_ON } from "../liveMap/liveMapOn";
import { joinMapNow, leaveMapNow } from "../liveMap/useLiveMapAtStart";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { useSettingsGroup } from "./settingsGroup";

/** Approved by the user on 2026-12-08 (TASK-592, «Testi» and «Testi degli
 * schermi»). In English; shown with t() in the app's language. */
export const LIVE_MAP_TITLE = tLater("Live map");
export const LIVE_MAP_QUESTION = tLater("Who can see me on the Live map");
export const LIVE_MAP_ADULT = tLater("I am 18 or older");
export const AUDIENCE_NAMES: Readonly<Record<LiveMapAudience, string>> = {
  nobody: tLater("Nobody"),
  followers: tLater("Followers@@live map"),
  everyone: tLater("Everyone"),
};
export const AUDIENCE_NOTES: Readonly<Record<LiveMapAudience, string>> = {
  nobody: tLater("You are not on the map."),
  followers: tLater(
    "Followers see where you are while you are active, on the map and in their Feed.",
  ),
  everyone: tLater(
    "Everyone else sees an approximate dot, never your start or finish.",
  ),
};

type Props = {
  account: Pick<Account, "state" | "sessionEnded">;
  /** LIVE_MAP_ON; the tests turn it on. */
  enabled?: boolean;
  /** The API and, in the tests, its fake fetch. */
  api?: { baseUrl: string | null; fetchFn?: typeof fetch; key?: string | null };
  /** The choices in sight from the start: on the map's own panel. */
  opened?: boolean;
  /** «Mute cheers» under the choices (TASK-592 part E2): LIVE_MAP_ON; the
   * tests turn it on. */
  cheers?: boolean;
};

/**
 * «Live map» in «Settings» (TASK-592 part D, ADR-0456; the user's choices 1
 * and 4): who can see the account on the Live map while it is active.
 * «Nobody» for every account until it chooses; «Followers»; «Everyone»,
 * which asks «I am 18 or older» the first time (the API keeps the answer
 * and refuses «Everyone» without it). Under each choice what it means.
 * «Nobody» during an activity also takes back, at once, the live the app
 * made for the map; another choice in its place puts the activity on it.
 * Only while the Live map is on in the app (LIVE_MAP_ON) and on an API that
 * has it: an older one answers 404 and the row is not there.
 */
export function LiveMapSetting({
  account,
  enabled = LIVE_MAP_ON,
  api = { baseUrl: apiUrl() },
  opened = false,
  cheers = LIVE_MAP_ON,
}: Props) {
  const group = useSettingsGroup();
  const { baseUrl, fetchFn, key } = api;
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [answer, setAnswer] = useState<{ asked: string; pref: LiveMapPref } | null>(
    null,
  );
  const [open, setOpen] = useState(opened);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const asked = token ?? "";
  const cheersApi = useMemo(
    () =>
      token === null || baseUrl === null ? null : { baseUrl, token, fetchFn, key },
    [baseUrl, fetchFn, key, token],
  );

  useEffect(() => {
    if (!enabled || token === null || baseUrl === null) {
      return;
    }
    let live = true;
    void fetchLiveMapPref({ baseUrl, token, fetchFn, key }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setAnswer({ asked, pref: outcome.value });
      } else if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    });
    return () => {
      live = false;
    };
  }, [asked, baseUrl, enabled, fetchFn, key, onSessionEnded, token]);

  const pref = answer !== null && answer.asked === asked ? answer.pref : null;
  if (!enabled || pref === null || token === null || baseUrl === null) {
    return null;
  }

  async function save(audience: LiveMapAudience, adult: boolean) {
    if (token === null || baseUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await saveLiveMapPref(
      { baseUrl, token, fetchFn, key },
      audience,
      adult,
    );
    setBusy(false);
    if (outcome.kind === "ok") {
      setAnswer({ asked, pref: outcome.value });
      if (outcome.value.audience === "nobody") {
        void leaveMapNow();
      } else if (pref?.audience === "nobody") {
        joinMapNow();
      }
    } else if (sessionEnded(outcome)) {
      onSessionEnded(token);
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  function choose(audience: LiveMapAudience, confirmed: boolean) {
    if (busy || audience === pref?.audience) {
      return;
    }
    if (audience === "everyone" && !confirmed) {
      // «I am 18 or older», said once: the API keeps it.
      Alert.alert(t(LIVE_MAP_QUESTION), t(AUDIENCE_NOTES.everyone), [
        { text: t("Cancel"), style: "cancel" },
        { text: t(LIVE_MAP_ADULT), onPress: () => void save("everyone", true) },
      ]);
      return;
    }
    void save(audience, false);
  }

  const shown = t(AUDIENCE_NAMES[pref.audience]);
  return (
    <View style={styles.setting}>
      <View style={[styles.menu, group]}>
        <Tap
          style={styles.row}
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          // One name for the row: the sign is not read on its own.
          accessibilityLabel={`${t(LIVE_MAP_TITLE)}, ${shown}`}
          accessibilityHint={t(LIVE_MAP_QUESTION)}
          accessibilityState={{ expanded: open }}
          testID="live-map-setting"
        >
          <LiveMapSign />
          <Text style={styles.rowText}>{t(LIVE_MAP_TITLE)}</Text>
          <Text style={styles.value}>{shown}</Text>
        </Tap>
        {open && (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t(LIVE_MAP_QUESTION)}
          >
            <Hairline style={styles.inset} />
            <Text style={styles.question}>{t(LIVE_MAP_QUESTION)}</Text>
            {LIVE_MAP_AUDIENCES.map((audience) => {
              const name = t(AUDIENCE_NAMES[audience]);
              const note = t(AUDIENCE_NOTES[audience]);
              const chosen = pref.audience === audience;
              return (
                <View key={audience}>
                  <Hairline style={styles.inset} />
                  <Tap
                    style={styles.choice}
                    onPress={() => choose(audience, pref.adult_confirmed)}
                    disabled={busy}
                    accessibilityRole="radio"
                    accessibilityLabel={`${name}. ${note}`}
                    accessibilityState={{ checked: chosen, disabled: busy }}
                    testID={`live-map-audience-${audience}`}
                  >
                    <View style={styles.words}>
                      <Text style={styles.name}>{name}</Text>
                      <Text style={styles.note}>{note}</Text>
                    </View>
                    {chosen && <Text style={styles.check}>✓</Text>}
                  </Tap>
                </View>
              );
            })}
          </View>
        )}
        {/* Out of the radio group: a switch of its own. */}
        {open && cheers && cheersApi !== null && (
          <>
            <Hairline style={styles.inset} />
            <CheersMuteSetting api={cheersApi} onSessionEnded={onSessionEnded} />
          </>
        )}
      </View>
      {problem !== null && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

/** The side of the row's sign, as the line signs of the other rows. */
const SIGN = 22;
const SIGN_DOT = 10;

/** The row's sign: a dot in its ring, as somebody is drawn on the map, in
 * the colour of who is on the water. Not read: the row says what it is. */
export function LiveMapSign() {
  return (
    <View
      style={styles.sign}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="live-map-sign"
    >
      <View style={styles.signDot} />
    </View>
  );
}

// The rows of «Settings» (`../profile/SettingsPage`), as «Units» has them
// (`./UnitsSetting`), so the row sits among the others as one of them.
const styles = StyleSheet.create({
  setting: {
    gap: space.sm,
  },
  /** A division set in from the card's edge, as the rows' words are. */
  inset: {
    marginHorizontal: space.md,
  },
  menu: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.liveMap.water,
  },
  signDot: {
    width: SIGN_DOT,
    height: SIGN_DOT,
    borderRadius: radius.pill,
    backgroundColor: color.liveMap.water,
  },
  question: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  choice: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  value: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  // Not yellow: the yellow belongs to the route (docs/UI.md, «Il tema»).
  check: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    paddingHorizontal: space.md,
    color: color.error,
    fontSize: fontSize.small,
  },
});
