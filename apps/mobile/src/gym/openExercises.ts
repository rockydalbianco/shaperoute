import { useCallback, useState } from "react";

/**
 * The posts of the Feed whose exercises are all shown (TASK-620 part D),
 * while the app runs. Kept here and not in the card alone: the list takes a
 * card far away off the screen, and built again closed it would be shorter
 * than the room it left, and the posts under the finger would jump.
 */
const opened = new Set<string>();

/** For the tests: every post is closed again. */
export function forgetOpenExercises(): void {
  opened.clear();
}

/** Whether the post `id` shows all its exercises, and what turns it. */
export function useOpenExercises(id: string): [boolean, () => void] {
  const [open, setOpen] = useState(() => opened.has(id));
  const toggle = useCallback(() => {
    const next = !opened.has(id);
    if (next) {
      opened.add(id);
    } else {
      opened.delete(id);
    }
    setOpen(next);
  }, [id]);
  return [open, toggle];
}
