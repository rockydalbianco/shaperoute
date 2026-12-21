import type { JobStatus, RouteResult } from "@shaperoute/shared-types";
import { useCallback, useRef, useState } from "react";

import { routeQueue } from "../api/routeQueue";
import { type AnyRouteRequest, isImageRequest, type RouteOutcome } from "../api/routes";
import { requestRouteOnPhoneFirst } from "../engine/onPhone";
import { withFirst } from "./choices";

export type { AnyRouteRequest };

/** What can go wrong, as the screen explains it (see problems.ts). */
export type RouteProblem =
  | Exclude<RouteOutcome, { kind: "route" } | { kind: "cancelled" }>
  | { kind: "no_api_url" }
  /** Export GPX: the phone has no share sheet, or could not save the file. */
  | { kind: "no_sharing" }
  | { kind: "share_failed" };

export type RouteState =
  | { status: "idle" }
  | {
      status: "waiting";
      request: AnyRouteRequest;
      startedAt: number;
      /** What the API says it is doing; "sending" until it has answered. */
      phase: "sending" | JobStatus;
    }
  | {
      status: "done";
      request: AnyRouteRequest;
      result: RouteResult;
      /** The route is the first one, from the user's own start, and the
       * others are still coming (TASK-435, ADR-0361): when they come, the
       * result is this route with them as its alternatives. */
      more?: true;
    }
  | { status: "failed"; request: AnyRouteRequest; problem: RouteProblem };

/** What a request ends with. */
type Answer = RouteOutcome | { kind: "no_api_url" };

/** A request on its way, or ended: drawn, or prepared ahead (TASK-446). */
type Run = {
  request: AnyRouteRequest;
  controller: AbortController;
  startedAt: number;
  phase: "sending" | JobStatus;
  /** The route from the user's own start, before the whole answer. */
  first: RouteResult | null;
  /** Its end, once it has come. */
  answer: Answer | null;
  /** Who waits for news of it from now on: the screen, once it is drawn. */
  listen: (watch: Watch) => void;
};

type Watch = {
  status?: (phase: JobStatus) => void;
  first?: (first: RouteResult) => void;
  answer?: (answer: Answer) => void;
};

/** The routes prepared ahead and kept, as many as the user may go back to
 * (TASK-446, the user's choice of 2026-12-02). */
export const KEPT_AHEAD = 3;

/**
 * One route request at a time: a new one, or `cancel`, stops waiting for the
 * previous and tells the API to drop it (ADR-0032).
 *
 * A request may also be prepared before «Draw» (TASK-446, ADR-0367): it is
 * asked the same way, nothing shows, and `draw` of the same request then
 * shows what came, or waits on from where it is. One prepared at a time;
 * the last `KEPT_AHEAD` that came are kept until `forgetPrepared`.
 */
export function useRouteRequest(baseUrl: string | null): {
  state: RouteState;
  draw: (request: AnyRouteRequest) => void;
  cancel: () => void;
  /** Sends the last request again, as it was (TASK-256): the «Try again»
   * under an error. Nothing before the first request. */
  retry: () => void;
  /** Asks for `request` ahead, out of sight; true when a new one went. */
  prepare: (request: AnyRouteRequest) => boolean;
  /** Drops the request being prepared; those that came stay. */
  stopPreparing: () => void;
  /** Drops the request being prepared and those kept. */
  forgetPrepared: () => void;
} {
  const [state, setState] = useState<RouteState>({ status: "idle" });
  const current = useRef<Run | null>(null);
  const last = useRef<AnyRouteRequest | null>(null);
  const preparing = useRef<Run | null>(null);
  const kept = useRef<Run[]>([]);

  const start = useCallback(
    (request: AnyRouteRequest): Run => {
      let watch: Watch = {};
      const run: Run = {
        request,
        controller: new AbortController(),
        startedAt: Date.now(),
        phase: "sending",
        first: null,
        answer: null,
        listen: (next) => {
          watch = next;
        },
      };
      const answer: Promise<Answer> = baseUrl
        ? routeQueue.user(() =>
            requestRouteOnPhoneFirst(baseUrl, request, {
              signal: run.controller.signal,
              onStatus: (phase) => {
                run.phase = phase;
                watch.status?.(phase);
              },
              // The route from the user's own start, when the API has it
              // before the whole answer (TASK-435).
              onFirst: (first) => {
                run.first = first;
                watch.first?.(first);
              },
            }),
          )
        : Promise.resolve({ kind: "no_api_url" });
      void answer.then((end) => {
        run.answer = end;
        watch.answer?.(end);
      });
      return run;
    },
    [baseUrl],
  );

  const stopPreparing = useCallback(() => {
    preparing.current?.controller.abort();
    preparing.current = null;
  }, []);

  const forgetPrepared = useCallback(() => {
    stopPreparing();
    kept.current = [];
  }, [stopPreparing]);

  const prepare = useCallback(
    (request: AnyRouteRequest) => {
      if (baseUrl === null) {
        return false;
      }
      const known = kept.current.find((run) => sameRequest(run.request, request));
      if (known !== undefined) {
        // On the way back to it: the last to go.
        kept.current = [...kept.current.filter((run) => run !== known), known];
        return false;
      }
      if (preparing.current && sameRequest(preparing.current.request, request)) {
        return false;
      }
      stopPreparing();
      const run = start(request);
      preparing.current = run;
      run.listen({
        answer: (end) => {
          if (preparing.current === run) {
            preparing.current = null;
          }
          // Kept when there is a route to show: the whole answer, or the
          // first route when the others never came.
          if (end.kind === "route" || (end.kind !== "cancelled" && run.first)) {
            kept.current = [...kept.current, run].slice(-KEPT_AHEAD);
          }
        },
      });
      return true;
    },
    [baseUrl, start, stopPreparing],
  );

  const draw = useCallback(
    (request: AnyRouteRequest) => {
      current.current?.controller.abort();
      last.current = request;
      // Prepared ahead: what came, or what is still coming (TASK-446).
      let run =
        kept.current.find((each) => sameRequest(each.request, request)) ??
        (preparing.current && sameRequest(preparing.current.request, request)
          ? preparing.current
          : undefined);
      if (run === undefined) {
        // Another request: the one prepared is not wanted any more.
        stopPreparing();
        run = start(request);
      } else if (run === preparing.current) {
        preparing.current = null;
      }
      const mine = run;
      current.current = mine;

      const finish = (answer: Answer) => {
        if (current.current !== mine) {
          return;
        }
        current.current = null;
        if (answer.kind === "cancelled") {
          setState({ status: "idle" });
        } else if (answer.kind === "route") {
          // The first route stays the one shown (the user's choice).
          const result = mine.first
            ? withFirst(mine.first, answer.result)
            : answer.result;
          setState({ status: "done", request, result });
        } else if (mine.first) {
          // The others never came: the first route stays, alone.
          setState({ status: "done", request, result: mine.first });
        } else {
          setState({ status: "failed", request, problem: answer });
        }
      };

      if (mine.answer !== null) {
        finish(mine.answer);
        return;
      }
      // Asked again at each poll: the same phase is the same state, and
      // nothing is drawn again (TASK-287).
      mine.listen({
        status: (phase) => {
          if (current.current === mine) {
            setState((now) =>
              now.status === "waiting" && now.phase !== phase ? { ...now, phase } : now,
            );
          }
        },
        first: (first) => {
          if (current.current === mine) {
            setState({ status: "done", request, result: first, more: true });
          }
        },
        answer: finish,
      });
      // A request prepared ahead waits on from when it went.
      setState(
        mine.first
          ? { status: "done", request, result: mine.first, more: true }
          : {
              status: "waiting",
              request,
              startedAt: mine.startedAt,
              phase: mine.phase,
            },
      );
    },
    [start, stopPreparing],
  );

  const cancel = useCallback(() => current.current?.controller.abort(), []);

  const retry = useCallback(() => {
    if (last.current) {
      draw(last.current);
    }
  }, [draw]);

  return { state, draw, cancel, retry, prepare, stopPreparing, forgetPrepared };
}

/** Same start, shape, word or image, and distance: the state still belongs
 * to the screen. An image's outline is the same when it is the one traced
 * for the same picture, or the same edit of it (TASK-079): the same arrays,
 * and so the same pieces. A word with the pen up is another route than the
 * same word without (TASK-198), and so a picture in pieces (TASK-297). A
 * drawing anchored is another route than the same drawing placed by the
 * search (TASK-347 part C3). */
export function sameRequest(a: AnyRouteRequest, b: AnyRouteRequest): boolean {
  const drawn =
    isImageRequest(a) || isImageRequest(b)
      ? isImageRequest(a) &&
        isImageRequest(b) &&
        a.outline === b.outline &&
        a.strokes === b.strokes &&
        (a.pen_up ?? false) === (b.pen_up ?? false)
      : a.shape === b.shape &&
        a.word === b.word &&
        (a.style ?? "round") === (b.style ?? "round") &&
        (a.pen_up ?? false) === (b.pen_up ?? false);
  return (
    a.start[0] === b.start[0] &&
    a.start[1] === b.start[1] &&
    drawn &&
    a.distance_m === b.distance_m &&
    a.activity === b.activity &&
    (a.placement ?? "free") === (b.placement ?? "free")
  );
}
