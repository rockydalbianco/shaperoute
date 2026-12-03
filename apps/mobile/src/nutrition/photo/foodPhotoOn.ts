/**
 * «Add from a photo» (TASK-489 part M, ADR-0397 notes 10 and 11): off. It
 * goes on only after the user has seen the screens, the privacy text is
 * online and the server has its model (`SHAPEROUTE_FOOD_PHOTO_MODEL`);
 * until then nothing of this folder is reached from a page.
 */
export const FOOD_PHOTO_ON: boolean = false;
