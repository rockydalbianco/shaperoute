import { useEffect } from "react";

import { refreshPlanReminders } from "../gym/planReminder";
import { nutritionShown, useAskedNutrition } from "../nutrition/nutritionDoor";
import { phoneReminder, syncReadyNotice, THIS_PHONE } from "../readiness/morningReady";
import { canChoose, DEFAULT_SPORT, saveSport } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { appMorning, syncMorningNotices } from "../stretch/morning";

type Props = {
  /** No recording is on and no end waits for «Save» or «Discard». */
  free: boolean;
};

/**
 * What MuW for routes only (`ROUTES_ONLY`) puts in order as it opens. Shows
 * nothing.
 *
 * The notifications the phone still has scheduled for what the app no longer
 * offers are taken back: the morning stretch, «Ready today?», the days of a
 * training plan; their settings are left as they were. A push that asked for
 * «Nutrition» opens the app where it was. And a sport gone, kept only for a
 * recording made with it (`loadSport`), goes back to «Run» once `free`.
 */
export function RoutesOnlyLayer({ free }: Props) {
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

  const sport = useSport();
  useEffect(() => {
    if (free && !canChoose(sport)) {
      saveSport(DEFAULT_SPORT);
    }
  }, [free, sport]);
  return null;
}
