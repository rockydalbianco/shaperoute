import type { AnyRouteRequest } from "../api/routes";
import { SHAPE_PLANS_ON } from "../gym/shapePlansOn";
import { t } from "../i18n";
import type { PlanDay } from "./drawShapeDoor";
import type { ProblemText } from "./problems";
import type { RouteProblem } from "./useRouteRequest";

/**
 * When the shape of a plan's run does not fit the roads (TASK-600,
 * ADR-0466; the user's «Sì, così» of 2026-12-08): first «Try the circle»,
 * which almost always fits, then «Record freely»; the run counts as done
 * with any run. Never a distance more than a tenth over the day's: the
 * shape changes the route, not the plan.
 */

/** A distance offered may be at most this much of the day's. */
export const PLAN_DAY_MOST = 1.1;

export type PlanDayProblemText = ProblemText & {
  /** «Try the circle»: the same distance, the circle. */
  circle?: boolean;
  /** «Record freely»: the run without a route. */
  recordFreely?: boolean;
};

/** Whether `request` is still the plan's run of `planDay`: a run, at
 * most a tenth over its distance. */
function isPlanRun(request: AnyRouteRequest, planDay: PlanDay): boolean {
  return (
    request.activity === "running" &&
    request.distance_m <= planDay.metres * PLAN_DAY_MOST
  );
}

/**
 * `text` (problems.ts's words for `problem`) for the run of the plan
 * «Draw» was opened for: as it is with the switch off, without such a run,
 * or for another problem than a shape that does not fit.
 */
export function planDayProblem(
  text: ProblemText,
  problem: RouteProblem,
  request: AnyRouteRequest,
  planDay: PlanDay | null,
): PlanDayProblemText {
  if (
    !SHAPE_PLANS_ON ||
    planDay === null ||
    problem.kind !== "api_error" ||
    problem.code !== "shape_not_drawable" ||
    !isPlanRun(request, planDay)
  ) {
    return text;
  }
  const { tryDistanceM, pickShape, ...rest } = text;
  const kept =
    tryDistanceM !== undefined && tryDistanceM <= planDay.metres * PLAN_DAY_MOST
      ? tryDistanceM
      : undefined;
  const circle = !("shape" in request && request.shape === "circle");
  return {
    ...rest,
    ...(circle && kept === undefined
      ? {
          text: t(
            "This shape does not fit the roads here. The circle almost always does.",
          ),
        }
      : {}),
    ...(kept === undefined ? {} : { tryDistanceM: kept }),
    // The catalogue's list makes way for the circle; when the circle is
    // what did not fit, the list stays, with «Record freely».
    ...(circle ? { circle: true } : pickShape === undefined ? {} : { pickShape }),
    recordFreely: true,
  };
}
