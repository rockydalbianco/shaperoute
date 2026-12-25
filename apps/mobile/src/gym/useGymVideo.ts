import { useEffect, useMemo, useState } from "react";

import type { GymSession } from "@shaperoute/shared-types";

import { dayLabel } from "../activities/activityText";
import { fetchGymSession } from "../api/gym";
import { useBody } from "../body/useBody";
import { useLanguage } from "../i18n/useLanguage";
import type { VideoScene } from "../share/videoScene";
import { useFollowsDoor } from "../social/followsDoor";
import { useUnits } from "../units/useUnits";
import { gymShareCard, gymShareTitle } from "./gymShareModel";
import { GYM_VIDEO_FORMAT, gymVideoScene } from "./gymVideo";

type Asked = {
  /** Whether the page is on «Video»: before, nothing is asked nor made. */
  on: boolean;
  /** The workout's key; null while the page has none. */
  gymKey: string | null;
  /** The workout's seconds. */
  durationS: number;
  /** Whose workout it is: the account's name. */
  name: string;
  /** The post's title, as the page has it. */
  title: string | null;
  /** When the workout began, when the page knows. */
  startedAt?: string;
};

export type GymVideoOf = {
  /** The video, picture by picture; null while the page is not on «Video». */
  scene: VideoScene | null;
  /** Whether what the post shows is known, or will not be: «Share» waits
   * for it, so a video never has the time alone only because the API had
   * not answered yet. */
  ready: boolean;
};

/**
 * The video of one's own workout at the gym for the share page (TASK-669
 * part B2, ADR-0487): the pictures of `gymVideoScene`, made from the card
 * the page shares (`gymShareCard`, a Story's without a photo), so the video
 * shows what the card and the post show and nothing else.
 *
 * The workout is asked as its picture asks it (`GymSharePicture`): GET
 * /me/gym-sessions/{key}, as its owner, with «Show exercises» as the post
 * has it. Only once the page is on «Video», and once for a key: the answer
 * is kept while the page is open. Until it comes the video is the card's of
 * that moment, the time alone; and so it stays when it does not come (no
 * key, no account, no network, an error).
 *
 * The pictures are made once for what they show, not at every render: a
 * whole card's are some thousands of things.
 */
export function useGymVideo({
  on,
  gymKey,
  durationS,
  name,
  title,
  startedAt,
}: Asked): GymVideoOf {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const language = useLanguage();
  const units = useUnits();
  const body = useBody();
  // What the API said of the workout, with the key it is of: null for an
  // answer that is no workout. Another key starts without one.
  const [got, setGot] = useState<{ key: string; session: GymSession | null } | null>(
    null,
  );
  const known = got !== null && got.key === gymKey;
  const canAsk = gymKey !== null && apiUrl !== null && token !== null;
  useEffect(() => {
    if (!on || known || gymKey === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    const key = gymKey;
    const settle = (session: GymSession | null) => {
      if (live) {
        setGot({ key, session });
      }
    };
    void fetchGymSession(apiUrl, token, key).then(
      (outcome) => settle(outcome.kind === "ok" ? outcome.value : null),
      // No answer at all: the video with what the page has.
      () => settle(null),
    );
    return () => {
      live = false;
    };
  }, [on, known, gymKey, apiUrl, token]);
  const session = got !== null && got.key === gymKey ? got.session : null;
  const year = new Date().getFullYear();
  const scene = useMemo(
    () =>
      on
        ? gymVideoScene({
            name,
            day: dayLabel(startedAt ?? session?.started_at ?? ""),
            title: gymShareTitle(title),
            card: gymShareCard({
              session,
              durationS,
              format: GYM_VIDEO_FORMAT,
              body,
              year,
              units,
              language,
            }),
            durationS,
          })
        : null,
    [on, name, startedAt, session, title, durationS, body, year, units, language],
  );
  return { scene, ready: on && (!canAsk || known) };
}
