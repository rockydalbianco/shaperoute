import type { LatLon, RunActivity } from "@shaperoute/shared-types";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";

/**
 * «Edit & run» on the page of a post (TASK-410, ADR-0340): the line of the
 * drawing on the map of «Draw on the map», where it is, to change and then
 * run (TASK-369, «Edit the drawing»). The app knows how; the page only
 * asks. Undefined when there is no line to edit.
 */
export type EditRunDoor = (
  line: readonly LatLon[],
  /** What it was made with: a line on the water is edited as a paddle. */
  made?: RunActivity,
) => (() => void) | undefined;

/** Without the app around it (a test of one screen): no button. */
export const EditRunContext = createContext<EditRunDoor>(() => undefined);

export function useEditRunDoor(): EditRunDoor {
  return useContext(EditRunContext);
}

/**
 * The door for the app, from what edits a line: the same door from render
 * to render, whatever `onEdit` is this time, so the page under it is not
 * drawn again with the app. `edits` says, from the line alone, whether
 * `onEdit` puts it on the map: no button that does nothing (TASK-410).
 */
export function useEditRunOf(
  onEdit: (line: readonly LatLon[], made?: RunActivity) => (() => void) | undefined,
  edits: (line: readonly LatLon[]) => boolean,
): EditRunDoor {
  const latest = useRef(onEdit);
  useEffect(() => {
    latest.current = onEdit;
  });
  return useMemo(
    () => (line, made) =>
      line.length >= 2 && edits(line)
        ? () => latest.current(line, made)?.()
        : undefined,
    [edits],
  );
}
