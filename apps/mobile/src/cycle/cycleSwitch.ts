/**
 * «My cycle» (TASK-673 part A, ADR-0491): off for everyone. It goes on only
 * on the native build that keeps the section's files out of the phone's
 * backup, with the privacy lines online and the user's yes.
 */
export const CYCLE_ON: boolean = false;

/**
 * The band of the estimated fertile days, apart from the rest of the
 * section: off until an adviser has answered on the rule of medical devices
 * (EU regulation 2017/745) and the user has said yes. With it off
 * `estimates.ts` gives those days to nobody.
 */
export const FERTILE_DAYS_ON: boolean = false;
