import { useSyncExternalStore } from "react";

import { keptDocument } from "../../storage/keptValue";
import { myRecipeNumber } from "./myRecipes";

/**
 * Which recipes of this phone are on MuW (TASK-564 part C1, ADR-0442): for
 * each, the account that published it, the key the phone made for its
 * post, the post's id, and what was sent last, so a recipe changed on the
 * phone afterwards is told apart and only what changed is sent again.
 *
 * A file of its own beside «My recipes» (myRecipesStore.ts), whose recipes
 * keep nothing but what the user wrote. Deleting the app deletes this file
 * with the recipes: a recipe published then stays on MuW until its owner
 * removes it from another phone or deletes the account.
 */

export const PUBLISHED_FILE = "nutrition-published-recipes.json";

export type PublishedRecipe = {
  /** The recipe of the phone, «mine-3». */
  readonly id: string;
  /** The account that published it: `id` of its user. */
  readonly owner: number;
  /** The key of its post, made by this phone. */
  readonly key: string;
  /** The post's id: what the others open it with. */
  readonly postId: string;
  /** The recipe as it was sent last, as JSON: what MuW shows now. */
  readonly sent: string;
  /** The names of the photos sent last, by place: the first is place 1. */
  readonly photos: readonly string[];
};

function publishedFrom(data: unknown): PublishedRecipe | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const raw = data as Record<string, unknown>;
  if (
    typeof raw.id !== "string" ||
    myRecipeNumber(raw.id) === null ||
    typeof raw.owner !== "number" ||
    typeof raw.key !== "string" ||
    raw.key === "" ||
    typeof raw.postId !== "string" ||
    typeof raw.sent !== "string" ||
    !Array.isArray(raw.photos) ||
    !raw.photos.every((name) => typeof name === "string")
  ) {
    return null;
  }
  return {
    id: raw.id,
    owner: raw.owner,
    key: raw.key,
    postId: raw.postId,
    sent: raw.sent,
    photos: raw.photos as string[],
  };
}

/** What of `data` are published recipes: one that does not read, or whose
 * recipe and account are there already, is left out. */
export function publishedListFrom(data: unknown): readonly PublishedRecipe[] {
  const list: PublishedRecipe[] = [];
  for (const item of Array.isArray(data) ? data : []) {
    const one = publishedFrom(item);
    if (
      one !== null &&
      !list.some((other) => other.id === one.id && other.owner === one.owner)
    ) {
      list.push(one);
    }
  }
  return list;
}

/** Written through a copy beside it (TASK-566, part C1b): a write cut
 * short, which leaves the file empty, does not make the phone forget which
 * recipes are on MuW. */
const publishedFile = keptDocument(PUBLISHED_FILE);

function load(): readonly PublishedRecipe[] {
  return publishedListFrom(publishedFile.load());
}

function save(list: readonly PublishedRecipe[]): boolean {
  return publishedFile.save(list);
}

let state: readonly PublishedRecipe[] | null = null;
const listeners = new Set<() => void>();

function current(): readonly PublishedRecipe[] {
  state ??= load();
  return state;
}

function change(next: readonly PublishedRecipe[]): boolean {
  state = next;
  for (const listener of listeners) {
    listener();
  }
  return save(next);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The recipes of this phone that are on MuW, whoever published them, for
 * a page: it looks at those of the account that is in (`publishedOf`). */
export function usePublishedRecipes(): readonly PublishedRecipe[] {
  return useSyncExternalStore(subscribe, current, current);
}

/** The post of the recipe `id` published by the account `owner`; null when
 * that account did not publish it from this phone. */
export function publishedOf(id: string, owner: number | null): PublishedRecipe | null {
  if (owner === null) {
    return null;
  }
  return current().find((one) => one.id === id && one.owner === owner) ?? null;
}

/** The recipe `published.id` is on MuW as `published` says; false when the
 * phone did not keep it (it is on MuW all the same). */
export function keepPublished(published: PublishedRecipe): boolean {
  return change([
    ...current().filter(
      (one) => !(one.id === published.id && one.owner === published.owner),
    ),
    published,
  ]);
}

/** The recipe `id` of `owner` is no longer on MuW. */
export function forgetPublished(id: string, owner: number): boolean {
  const list = current();
  const next = list.filter((one) => !(one.id === id && one.owner === owner));
  return next.length === list.length ? true : change(next);
}

/** No recipe of `owner` is known to be on MuW any longer (part C1c): for
 * an account deleted, or whose number is now somebody else's. Only what
 * the phone remembers goes; nothing is asked of MuW. */
export function forgetPublishedOf(owner: number): boolean {
  const list = current();
  const next = list.filter((one) => one.owner !== owner);
  return next.length === list.length ? true : change(next);
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetPublishedRecipes(): void {
  state = null;
  for (const listener of listeners) {
    listener();
  }
}
