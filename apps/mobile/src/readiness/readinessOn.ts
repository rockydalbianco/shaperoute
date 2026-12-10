/**
 * The switch of «Ready today?» (TASK-603, ADR-0470): off until the user's
 * yes, given to the Coordinatore. The card and the page (part B2) and the
 * morning notification (part B3) stand behind it, and while it is off
 * nothing of the section reads Apple Health (`readinessData.ts`). Turning
 * it on is one line of its own.
 */
export const READINESS_ON: boolean = false;
