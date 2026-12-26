import type { SafetyContactState } from "@shaperoute/shared-types";

import { tLater } from "../i18n";

/** Under a contact one cannot count on now (TASK-597). In English; shown
 * with t(). One who declined reads as waiting: the API never says a no. */
export const STATE_NOTES: Readonly<Record<SafetyContactState, string | null>> = {
  ok: null,
  pending: tLater("Waiting for a yes"),
  stopped: tLater("No longer gets MuW emails"),
  left: tLater("No longer your contact"),
};
