import type { LatLon } from "@shaperoute/shared-types";
import type { GolfCourse, GolfHoleCount } from "@shaperoute/shared-types/src/golf";
import { useCallback, useEffect, useState } from "react";

import { currentOwner } from "../account/currentOwner";
import { coursesFound, fetchGolfCourses } from "../api/golfCourses";
import { useFollowsDoor } from "../social/followsDoor";
import { type GolfUnderWay, newGolfRound, withGolfCourse } from "./golfState";
import { isNineHoles, parsOf } from "./greenDistance";
import { rememberedPars } from "./parMemory";

/**
 * The course of a round (TASK-552 parts C4 and C11, ADR-0436): the courses
 * near the player, asked with the recording's first fix, and the one of the
 * round. The answer may take fifteen seconds, or not come: the sheet says
 * so, the player may ask again, and an answer after «Done» still gives the
 * round its course, its pars and its greens.
 */

export type GolfSearch = {
  state:
    /** Signed out: nobody to ask. */
    | "off"
    /** No fix yet. */
    | "waiting"
    | "searching"
    | "failed"
    | "done";
  /** The nearest first; none until "done". */
  courses: readonly GolfCourse[];
  /** How many times it was asked again. */
  again: number;
  retry: () => void;
};

/** An answer that did not come is asked again this long after, with the
 * round under way and no course. */
export const COURSE_AGAIN_MS = 120_000;
/** And no more than this many times: the service may be down for all. */
export const COURSE_AGAIN_MAX = 3;

const NONE: readonly GolfCourse[] = [];

/** The courses near `position`, asked once it is known. */
export function useGolfCoursesNear(
  position: LatLon | null,
  fetchFn?: typeof fetch,
): GolfSearch {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [again, setAgain] = useState(0);
  // The answer to the question number `again`; null courses when it failed.
  const [answer, setAnswer] = useState<{
    again: number;
    courses: readonly GolfCourse[] | null;
  } | null>(null);
  // Asked at the first fix: not again at every fix after it.
  const [point, setPoint] = useState<LatLon | null>(null);
  if (point === null && position !== null) {
    setPoint(position);
  }
  useEffect(() => {
    if (point === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGolfCourses(apiUrl, token, point, { fetchFn }).then((outcome) => {
      if (live) {
        const answered = outcome.kind === "ok" || outcome.kind === "off";
        setAnswer({ again, courses: answered ? coursesFound(outcome) : null });
      }
    });
    return () => {
      live = false;
    };
  }, [point, apiUrl, token, fetchFn, again]);
  const retry = useCallback(() => setAgain((count) => count + 1), []);
  const answered = answer !== null && answer.again === again ? answer : null;
  const state =
    apiUrl === null || token === null
      ? "off"
      : point === null
        ? "waiting"
        : answered === null
          ? "searching"
          : answered.courses === null
            ? "failed"
            : "done";
  return { state, courses: answered?.courses ?? NONE, again, retry };
}

/** The pars known on `course`: those the player set before, and the map's
 * where it has them. */
function knownParsOf(course: GolfCourse | null): Record<number, number> {
  const owner = currentOwner();
  const remembered =
    owner === null || course === null ? {} : rememberedPars(owner, course.id);
  return { ...remembered, ...parsOf(course) };
}

/** The round started with `holesCount` holes on `course`: its pars from the
 * map, and those the player set before on the same course where the map
 * has none. */
export function startedRound(
  startedMs: number,
  holesCount: GolfHoleCount,
  course: GolfCourse | null,
): GolfUnderWay {
  return newGolfRound(
    startedMs,
    holesCount,
    { osm: course?.id ?? null, name: course?.name ?? null },
    knownParsOf(course),
  );
}

type Update = (change: (round: GolfUnderWay) => GolfUnderWay) => void;

/** What the sheet before the first stroke hands over: `byHand` when the
 * player touched 9 or 18. */
export type GolfStartDone = (
  holesCount: GolfHoleCount,
  course: GolfCourse | null,
  byHand: boolean,
) => void;

/**
 * The course of `round`, for its greens, the search for the sheet, and what
 * «Done» on the sheet does. A round with no course takes the nearest one
 * when the answer comes, keeping every par already set.
 */
export function useGolfCourse(
  round: GolfUnderWay | null,
  update: Update,
  start: (round: GolfUnderWay) => void,
  position: LatLon | null,
  now: () => number,
  fetchFn?: typeof fetch,
): { course: GolfCourse | null; search: GolfSearch; onDone: GolfStartDone } {
  const search = useGolfCoursesNear(position, fetchFn);
  const [chosen, setChosen] = useState<GolfCourse | null>(null);
  const [byHand, setByHand] = useState(true);
  const { state, courses, again, retry } = search;
  const without = round !== null && round.course.osm === null;
  const nearest = courses[0] ?? null;
  useEffect(() => {
    if (without && nearest !== null) {
      update((before) =>
        withGolfCourse(
          before,
          { osm: nearest.id, name: nearest.name },
          knownParsOf(nearest),
          !byHand && isNineHoles(nearest),
        ),
      );
    }
  }, [without, nearest, byHand, update]);
  useEffect(() => {
    if (!without || state !== "failed" || again >= COURSE_AGAIN_MAX) {
      return;
    }
    const timer = setTimeout(retry, COURSE_AGAIN_MS);
    return () => clearTimeout(timer);
  }, [without, state, again, retry]);
  return {
    // Opened again in the middle, only the course's id was kept.
    course: chosen ?? courses.find((one) => one.id === round?.course.osm) ?? null,
    search,
    onDone: (holesCount, picked, hand) => {
      setChosen(picked);
      setByHand(hand);
      start(startedRound(now(), holesCount, picked));
    },
  };
}
