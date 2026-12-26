import type { Tool } from "./exercises";
import { type PilatesSession, sessionsWith } from "./sessions";

/** Which day it is on the phone's calendar, counted one by one. */
function dayNumber(now: Date): number {
  return Math.round(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
}

/**
 * The session «Today» proposes (TASK-676 part D2, ADR-0492): another one
 * each day, in the order of the sessions, among those that can be done with
 * the tools one has. The intense ones are left to who looks for them in
 * «Sessions»: MuW does not know how trained one is.
 */
export function suggestedSession(now: Date, owned: readonly Tool[]): PilatesSession {
  const some = sessionsWith(owned).filter(({ level }) => level !== "intense");
  return some[dayNumber(now) % some.length];
}
