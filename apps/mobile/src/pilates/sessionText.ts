import { t } from "../i18n";
import type { PilatesSession } from "./sessions";
import { LEVEL_NAMES } from "./texts";

/** «10 min · Gentle · 6 exercises»: what a session is, in one line. */
export function detailLine(session: PilatesSession): string {
  return [
    t("{minutes} min", { minutes: session.minutes }),
    t(LEVEL_NAMES[session.level]),
    t("{count} exercises", { count: session.exercises.length }),
  ].join(" · ");
}
