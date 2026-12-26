import { isPreview } from "../updates/channel";

/**
 * The switch of the card shared of a workout at the gym (TASK-669 part A1,
 * ADR-0487): on only in the testers' preview, for the user's trial on the
 * phone; off for everybody else until the user's yes (part A3). Off, «Share»
 * on a workout is as it was: its yellow tile alone, with no formats.
 */
export const GYM_SHARE_CARD_ON: boolean = isPreview();

/**
 * The switch of the video of a workout at the gym (part B2): «Video» beside
 * «Post» and «Story», where the card is on. On only in the testers' preview,
 * for the user's trial on the phone (how long the video takes to make is
 * measured there); off for everybody else until the user's yes (part B3).
 * Off, the share page of a workout is as it is without it.
 */
export const GYM_SHARE_VIDEO_ON: boolean = isPreview();
