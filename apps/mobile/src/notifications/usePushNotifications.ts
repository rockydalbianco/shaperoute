import { useEffect, useRef } from "react";

import type { Account } from "../account/useAccount";
import { sessionEnded } from "../account/messages";
import { forgetPushToken, keepPushToken } from "../api/pushToken";
import { useLanguage } from "../i18n/useLanguage";
import {
  answerCheck,
  declareCheckButtons,
  touchedCheck,
  type TouchedCheck,
} from "../safetyCheckin/checkinNotice";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import { tapTarget } from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";
import {
  devicePushToken,
  onNotificationTapped,
  pushPermission,
  pushPlatform,
  showWhileOpen,
} from "./pushDevice";
import { type PushDeps, sendPushToken, takeBackPushToken } from "./pushRegistration";
import { forgetPushSent, loadPushSent, savePushSent, sessionMark } from "./pushSent";

type Options = {
  fetchFn?: typeof fetch;
  key?: string | null;
  /** SAFETY_CHECKIN_ON; the tests turn it on. */
  safetyOn?: boolean;
};

/**
 * Push notifications on this phone (TASK-262, ADR-0226), for «Profile»,
 * which holds the account:
 *
 * - with «Push notifications» on and the phone allowing them, this phone's
 *   token goes to the API, once (again for another account, token,
 *   language or session); turned off, it comes back. Never asks the phone: only the
 *   switch in «Settings» does;
 * - a notification touched opens its drawing or the profile of who acted,
 *   while somebody is signed in;
 * - «Are you OK?» of a safety check-in has its buttons, and a touch answers
 *   it (TASK-597 part C2, off with SAFETY_CHECKIN_ON); one that opened the
 *   app waits for the account to be read.
 */
export function usePushNotifications(
  baseUrl: string | null,
  account: Pick<Account, "state" | "sessionEnded">,
  opens: Opens,
  options: Options = {},
): void {
  const language = useLanguage();
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const userId = session?.user.id ?? null;
  const pushOn = session?.user.notifications?.push ?? false;
  const { fetchFn, key, safetyOn = SAFETY_CHECKIN_ON } = options;
  // One change of the token at a time, in the order asked.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // The latest of what the answers and the touches need.
  const ended = useRef(account.sessionEnded);
  const latest = useRef({ opens, signedIn: token !== null });
  useEffect(() => {
    ended.current = account.sessionEnded;
    latest.current = { opens, signedIn: token !== null };
  });

  useEffect(() => {
    if (baseUrl === null || token === null || userId === null) {
      return;
    }
    const deps: PushDeps = {
      permission: pushPermission,
      deviceToken: () => devicePushToken(),
      platform: pushPlatform(),
      session: sessionMark(token),
      keep: (request) => keepPushToken(baseUrl, token, request, { fetchFn, key }),
      forget: (pushToken) =>
        forgetPushToken(baseUrl, token, pushToken, { fetchFn, key }),
      sent: loadPushSent,
      save: savePushSent,
      clear: forgetPushSent,
    };
    queue.current = queue.current.then(async () => {
      if (!pushOn) {
        await takeBackPushToken(userId, deps);
        return;
      }
      const sending = await sendPushToken(userId, language, deps);
      if (sending.kind === "failed" && sessionEnded(sending.outcome)) {
        ended.current(token);
      }
    });
  }, [baseUrl, fetchFn, key, language, pushOn, token, userId]);

  // «Are you OK?» touched, answered in the name of the account.
  const check = useRef<TouchedCheck | null>(null);
  const answer = useRef<() => void>(() => {});
  useEffect(() => {
    answer.current = () => {
      const touched = check.current;
      if (touched === null || baseUrl === null || token === null) {
        return;
      }
      check.current = null;
      void answerCheck({ baseUrl, token, fetchFn, key }, touched);
    };
    answer.current();
  }, [baseUrl, fetchFn, key, token]);
  useEffect(() => {
    if (safetyOn && token !== null) {
      void declareCheckButtons();
    }
  }, [language, safetyOn, token]);

  // What a touch opens: the latest doors, and only with an account.
  useEffect(() => {
    showWhileOpen();
    return onNotificationTapped((data, button) => {
      const touched = safetyOn ? touchedCheck(data, button) : null;
      if (touched !== null) {
        check.current = touched;
        answer.current();
        return;
      }
      const target = tapTarget(data);
      if (target === null || !latest.current.signedIn) {
        return;
      }
      openTarget(target, latest.current.opens);
    });
  }, [safetyOn]);
}
