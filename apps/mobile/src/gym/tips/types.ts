/**
 * More help on an exercise (TASK-636 part B): two tips and an easier way
 * to do it, the same in each language.
 */
export type Tips = readonly [string, string, string];

/** The tips of each exercise that has them, by its key. */
export type TipsTable = Readonly<Record<string, Tips>>;
