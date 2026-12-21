import { ownedFile } from "../account/currentOwner";
import { COPY_SUFFIX } from "./keptList";
import { type KeptValue, keptValue } from "./keptValue";

/**
 * A value kept in the file `name` of the account signed in (`ownedFile`,
 * TASK-507), written through a copy beside it (`keptValue`, TASK-566).
 *
 * A file kept before it was an account's, or with nobody signed in, goes to
 * the first account that reads it, and so must its copy: `ownedFile` moves
 * only the file it is asked for, and a copy left behind would be read by
 * the next account to come, with the first one's data. So each read of the
 * file asks for the copy first, and both move to the same account.
 */
export function ownedKept(name: string): KeptValue {
  const copyName = `${name}${COPY_SUFFIX}`;
  return keptValue(
    () => {
      ownedFile(copyName);
      return ownedFile(name);
    },
    () => ownedFile(copyName),
  );
}
