import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import { TOOLS, type Tool } from "./exercises";

/**
 * The pilates tools someone has (TASK-676, ADR-0492): ring, small ball, band
 * and reformer. Only the sessions that can be done with them are shown; the
 * mat needs no choice. Kept only on this phone, in a file of the account
 * signed in (`ownedKept`): it goes with the account's data
 * (`phoneOwners.ts`) and nothing of it goes to the server.
 */
export const PILATES_EQUIPMENT_FILE = "pilates-equipment.json";

/** A tool one can have or not: all but the mat. */
export type OwnTool = Exclude<Tool, "mat">;

export const OWN_TOOLS: readonly OwnTool[] = TOOLS.filter(
  (tool): tool is OwnTool => tool !== "mat",
);

/** What a kept file holds: the tools this version knows, in their order. */
export function toolsFrom(data: unknown): readonly OwnTool[] {
  return Array.isArray(data) ? OWN_TOOLS.filter((tool) => data.includes(tool)) : [];
}

const file = ownedKept(PILATES_EQUIPMENT_FILE);

let current: readonly OwnTool[] | null = null;
const listeners = new Set<() => void>();

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: its own tools.
onOwnerChange(() => {
  current = null;
  tell();
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The tools as kept now: none until someone says so. */
export function ownedTools(): readonly OwnTool[] {
  if (current === null) {
    current = toolsFrom(file.load());
  }
  return current;
}

/** Keeps whether one has `tool`. Whether the phone kept it. */
export function saveTool(tool: OwnTool, has: boolean): boolean {
  const before = ownedTools();
  current = OWN_TOOLS.filter((one) => (one === tool ? has : before.includes(one)));
  tell();
  return file.save(current);
}

/** The tools of the account signed in, following each change. */
export function useOwnedTools(): readonly OwnTool[] {
  return useSyncExternalStore(subscribe, ownedTools, ownedTools);
}

/** Forgets what was read from the phone: for the tests. */
export function forgetReadTools(): void {
  current = null;
  tell();
}
