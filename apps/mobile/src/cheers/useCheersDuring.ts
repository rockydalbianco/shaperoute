import { LIVE_CHEER_ALERT_EVERY_S, type LiveCheer } from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Vibration } from "react-native";

import { t, tPlural } from "../i18n";
import { LIVE_MAP_ON } from "../liveMap/liveMapOn";
import {
  liveShareStatus,
  subscribeLiveShare,
  useLiveShare,
} from "../liveShare/liveShareStore";
import { useFollowsDoor } from "../social/followsDoor";
import { useOnScreen } from "../ui/useOnScreen";
import { cheerLabel } from "./CheerButton";
import { type CheersApi, muteCheers, readCheers } from "./cheersApi";

/**
 * The cheers that reach who is active (TASK-592 part E2, ADR-0456; the
 * user's choice 7): while the app is in front and the activity has its
 * live, the cheers are read every 30 seconds, the most often the phone is
 * told of them. New ones make one line and a short vibration; the line
 * goes after a while. Behind the phone's lock the server's notification
 * tells them. «Mute cheers» silences this activity's; the server counts
 * them still, for the thanks at the end.
 */

/** How often the cheers are read: the server tells the phone no more often. */
export const CHEERS_EVERY_MS = LIVE_CHEER_ALERT_EVERY_S * 1000;
/** How long the line stays. */
export const CHEER_LINE_MS = 10_000;
/** As the vibration of a turn (`navigation/useNavigation.ts`). */
const VIBRATE_MS = 400;

// The live of the activity under way, kept after it ends: «Say thanks» at
// the end (`CheersRunEnd`) asks for its cheers when the link is off already.
let remembered: string | null = null;
let remembering = false;

function remember() {
  const status = liveShareStatus();
  if (status.kind === "sharing") {
    remembered = status.id;
  }
}

/** From now on the live of each activity is kept, until forgotten. */
export function rememberLives(): void {
  if (!remembering) {
    remembering = true;
    subscribeLiveShare(remember);
  }
  remember();
}

/** The live of the activity under way or just ended; null for none. */
export function rememberedLive(): string | null {
  return remembered;
}

export function forgetRememberedLive(): void {
  remembered = null;
}

/** The line of the new cheers, as the server's notification words it. */
export function cheersLine(cheers: readonly LiveCheer[]): string | null {
  const last = cheers.at(-1);
  if (last === undefined) {
    return null;
  }
  const name = last.person.username;
  const others = new Set(
    cheers
      .map((cheer) => cheer.person.public_id)
      .filter((id) => id !== last.person.public_id),
  ).size;
  if (others === 0) {
    return t("{name} cheers you on: {cheer}", { name, cheer: cheerLabel(last.cheer) });
  }
  return tPlural(
    others,
    "{name} and 1 other cheer you on",
    "{name} and {n} others cheer you on",
    { name, n: others },
  );
}

export type CheersDuring = {
  /** The line of the last cheers; null for none now. */
  line: string | null;
  /** «Mute cheers» pressed for this activity. */
  mutedHere: boolean;
  busy: boolean;
  mute: (muted: boolean) => void;
};

type Options = {
  /** LIVE_MAP_ON; the tests turn it on. */
  enabled?: boolean;
  fetchFn?: typeof fetch;
  key?: string | null;
};

export function useCheersDuring(
  running: boolean,
  { enabled = LIVE_MAP_ON, fetchFn, key }: Options = {},
): CheersDuring {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const status = useLiveShare();
  const shareId = status.kind === "sharing" ? status.id : null;
  const onScreen = useOnScreen();
  const api = useMemo<CheersApi | null>(
    () =>
      apiUrl === null || token === null
        ? null
        : { baseUrl: apiUrl, token, fetchFn, key },
    [apiUrl, fetchFn, key, token],
  );
  const [line, setLine] = useState<string | null>(null);
  const [mutedHere, setMutedHere] = useState(false);
  const [busy, setBusy] = useState(false);
  // The last cheer read, per live: the first read only takes the place.
  const read = useRef<{ shareId: string; after: string | null } | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    // A new activity: the last one's live is no more its.
    forgetRememberedLive();
    rememberLives();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !running || !onScreen || api === null || shareId === null) {
      return;
    }
    let live = true;
    let hide: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      const first = read.current?.shareId !== shareId;
      const after = first ? null : (read.current?.after ?? null);
      const answer = await readCheers(api, shareId, after);
      if (!live || answer.kind !== "ok") {
        return;
      }
      const cheers = answer.value.cheers;
      read.current = { shareId, after: cheers.at(-1)?.id ?? after };
      const text = first || answer.value.muted ? null : cheersLine(cheers);
      if (text !== null) {
        setLine(text);
        Vibration.vibrate(VIBRATE_MS);
        if (hide !== null) {
          clearTimeout(hide);
        }
        hide = setTimeout(() => setLine(null), CHEER_LINE_MS);
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), CHEERS_EVERY_MS);
    return () => {
      live = false;
      clearInterval(timer);
      if (hide !== null) {
        clearTimeout(hide);
      }
    };
  }, [api, enabled, onScreen, running, shareId]);

  const mute = useCallback(
    (muted: boolean) => {
      if (api === null || shareId === null || busy) {
        return;
      }
      setBusy(true);
      void muteCheers(api, shareId, muted).then((answer) => {
        setBusy(false);
        if (answer.kind === "ok") {
          setMutedHere(muted);
          if (muted) {
            setLine(null);
          }
        }
      });
    },
    [api, busy, shareId],
  );

  const shown = enabled && running && shareId !== null;
  return {
    line: shown ? line : null,
    mutedHere: shown && mutedHere,
    busy,
    mute,
  };
}
