import { type Day, localDay } from "./seasons";

/**
 * The day of the shapes of the season (TASK-595): the phone's today. Its
 * own module so the app's whole-screen tests fix it (`jest.setup.ts`): a
 * row that changes with the calendar must not change what they read.
 */
export function seasonToday(): Day {
  return localDay(new Date());
}
