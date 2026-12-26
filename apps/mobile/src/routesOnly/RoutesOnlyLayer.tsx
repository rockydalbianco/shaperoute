import { useEffect } from "react";

import { useGymPlans } from "../gym/plans";
import { refreshPlanReminders } from "../gym/planReminder";
import { nutritionShown, useAskedNutrition } from "../nutrition/nutritionDoor";
import { phoneReminder, syncReadyNotice, THIS_PHONE } from "../readiness/morningReady";
import { appMorning, syncMorningNotices } from "../stretch/morning";
import { useMyRoutines } from "../stretch/routineStore";
import { closeYogaClasses, useAskedYogaClasses } from "../yoga/classes/yogaClassesDoor";

/**
 * What MuW for routes only (`ROUTES_ONLY`) puts in order as it opens. Shows
 * nothing.
 *
 * The notifications the phone still has scheduled for what the app no longer
 * offers are taken back: the morning stretch, «Ready today?», the days of a
 * training plan; their settings are left as they were. A push that asked for
 * «Nutrition» or the yoga classes opens the app where it was. And the plans
 * and routines changed with no network before the update still go to the API:
 * the pages that sent them are gone, their hooks send them from here.
 */
export function RoutesOnlyLayer() {
  useGymPlans();
  useMyRoutines();

  useEffect(() => {
    void refreshPlanReminders([]).catch(() => undefined);
    void syncMorningNotices({ ...appMorning(), on: false });
    void syncReadyNotice(phoneReminder.load(), THIS_PHONE, false);
  }, []);

  const nutritionAsked = useAskedNutrition() !== null;
  useEffect(() => {
    if (nutritionAsked) {
      nutritionShown();
    }
  }, [nutritionAsked]);

  const classesAsked = useAskedYogaClasses() !== null;
  useEffect(() => {
    if (classesAsked) {
      closeYogaClasses();
    }
  }, [classesAsked]);
  return null;
}
