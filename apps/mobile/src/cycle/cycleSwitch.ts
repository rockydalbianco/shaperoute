/**
 * The band of the estimated fertile days of «My cycle» (TASK-673 part A,
 * ADR-0491), apart from the rest of the section: off for everyone, the
 * testers' preview too, until an adviser has answered on the rule of medical
 * devices (EU regulation 2017/745) and the user has said yes. With it off
 * `estimates.ts` gives those days to nobody.
 *
 * The section's own switch, `CYCLE_ON`, is in `cycleOn.ts`: it reads the
 * app's update channel, and this file must need nothing of the app.
 */
export const FERTILE_DAYS_ON: boolean = false;
