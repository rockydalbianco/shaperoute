/**
 * `expo-secure-store` in the browser (TASK-594, ADR-0460, part A2b).
 *
 * Metro gives the web app this file wherever the app imports the package
 * (`src/web/standIns.js`): the three calls the app makes, over the
 * browser's `localStorage` (`keptSecrets.ts`). What is kept there is who is
 * signed in and a placeholder, never a token: the session is the API's
 * HttpOnly cookie. A phone never loads this file.
 *
 * After the session's key is written or removed the page is told
 * (`thisPage.ts`, `ownChange`): the browser sends a page no event for what
 * it wrote itself, and it would take its own sign-in for another tab's
 * when it is shown again (point C1 of the review). It is told what was
 * written, not to look again. Only for that key: any
 * other says nothing of who is signed in, and telling for it would read
 * the session again at a moment another tab may just have changed it.
 */

import { browserKept, KEPT_PREFIX, keptSecrets } from "../keptSecrets";
import { SESSION_KEY } from "../sessionWatch";
import { ownChange } from "../thisPage";

const secrets = keptSecrets(browserKept());

export function getItem(key: string): string | null {
  return secrets.getItem(key);
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  await secrets.setItemAsync(key, value);
  if (key === SESSION_KEY) {
    ownChange({ key: KEPT_PREFIX + key, newValue: value });
  }
}

export async function deleteItemAsync(key: string): Promise<void> {
  await secrets.deleteItemAsync(key);
  if (key === SESSION_KEY) {
    ownChange({ key: KEPT_PREFIX + key, newValue: null });
  }
}
