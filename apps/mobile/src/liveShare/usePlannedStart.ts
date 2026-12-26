import type { LiveItem } from "@shaperoute/shared-types";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Alert } from "react-native";

import { t } from "../i18n";
import { runControl, subscribeRunControl } from "../navigation/runControl";
import { useFollowsDoor } from "../social/followsDoor";
import { fetchMyPlannedLives, type LiveApiOptions } from "./liveShareApi";
import { liveShareStatus, type StartOutcome, startPlannedLive } from "./liveShareStore";

/** The planned live a recording starting now could be: one's own, within
 * its hours (`can_start`), the soonest first. */
export function plannedNow(lives: readonly LiveItem[]): LiveItem | null {
  return lives.find((live) => live.can_start && live.planned_live_id !== null) ?? null;
}

/** «Start live “…”?» (the user's choice 3; texts approved on 2026-11-12):
 * never by itself, a yes or a no. */
export function askToStart(live: LiveItem, onStart: () => void): void {
  Alert.alert(
    t('Start live "{title}"?', { title: live.title ?? "" }),
    live.audience_feed === "everyone"
      ? t("Everyone can follow you now.")
      : t("Your followers can follow you now."),
    [
      { text: t("Not this time"), style: "cancel" },
      { text: t("Start live"), onPress: onStart },
    ],
  );
}

/** The same question over a live that is on: starting this one stops it
 * (TASK-592). False with a no. */
function askInItsPlace(live: LiveItem): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t('Start live "{title}"?', { title: live.title ?? "" }),
      t("This stops the live you're sharing now."),
      [
        { text: t("Not this time"), style: "cancel", onPress: () => resolve(false) },
        { text: t("Start live"), onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

/** The planned live started last, and its share. */
let startedLast: { plannedLiveId: string; shareId: string } | null = null;

/** One's own planned live `live` started, from the question or from the Feed.
 * It takes the place of the one the app made for the Live map by itself; over
 * another that is on it asks first, for only one goes on at a time. When it
 * cannot start the one before goes on, and that is said: «Sharing live» would
 * look the same. */
export async function startOwnPlanned(
  api: LiveApiOptions,
  live: LiveItem,
): Promise<StartOutcome> {
  const id = live.planned_live_id;
  if (id === null) {
    return { kind: "failed" };
  }
  const start = async (over: boolean) => {
    const planned = { title: live.title ?? "", audience: live.audience_feed };
    const outcome = await startPlannedLive(api, id, null, planned, over);
    const now = liveShareStatus();
    const started =
      outcome.kind === "started" || outcome.kind === "started_without_link";
    if (started && now.kind === "sharing") {
      startedLast = { plannedLiveId: id, shareId: now.id };
    }
    return outcome;
  };
  let outcome = await start(false);
  if (outcome.kind === "busy") {
    const on = liveShareStatus();
    // One on its way says so by itself in a moment; this same one, touched
    // twice, is on already.
    const asks =
      on.kind === "sharing" &&
      !(startedLast?.shareId === on.id && startedLast.plannedLiveId === id);
    if (!asks || !(await askInItsPlace(live))) {
      return outcome;
    }
    outcome = await start(true);
  }
  if (outcome.kind === "failed" && liveShareStatus().kind === "sharing") {
    Alert.alert(
      t("The planned live didn't start. The one you're sharing now goes on."),
    );
  }
  return outcome;
}

/**
 * On the recording screen (TASK-468 part B2b1): when a countdown ends, with
 * an account and nothing shared yet, one's own planned live within its
 * hours is offered (`askToStart`). A yes starts its share, with its
 * audience and heart rate. No network or none to start: nothing is said.
 */
export function usePlannedStart(fetchFn?: typeof fetch, apiKey?: string | null): void {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const phase = useSyncExternalStore(subscribeRunControl, () => runControl().phase);
  const before = useRef(phase);

  useEffect(() => {
    const was = before.current;
    before.current = phase;
    if (was !== "countdown" || phase !== "running") {
      return;
    }
    if (apiUrl === null || token === null || liveShareStatus().kind !== "off") {
      return;
    }
    const api: LiveApiOptions = { baseUrl: apiUrl, token, fetchFn, key: apiKey };
    void fetchMyPlannedLives(api).then((answer) => {
      const live = answer.kind === "ok" ? plannedNow(answer.value) : null;
      if (live !== null) {
        askToStart(live, () => void startOwnPlanned(api, live));
      }
    });
  }, [phase, apiUrl, token, fetchFn, apiKey]);
}
