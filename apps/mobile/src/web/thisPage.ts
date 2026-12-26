/**
 * What the stand-ins of one page share (TASK-594, ADR-0460, part A2b).
 *
 * In the browser the app's `expo-file-system` and `expo-secure-store` are
 * files of `src/web/shims/`, loaded by name wherever the app imports the
 * packages. They need two things only the page's opening has
 * (`openPage.ts`): the files the browser kept, and the way to say «this
 * page wrote who is signed in itself». Both are held here, so that the
 * stand-ins stay a few lines each and the opening stays one place.
 *
 * Before the page is opened nothing of the app may touch a file: a store
 * that read «nothing kept» then would write its empty start over what the
 * browser holds. So until `pageOpened` every call to the files throws,
 * loudly, rather than answer from nothing. The browser's entry file
 * (`index.web.ts`) loads the app only after the opening.
 */

import type { MemoryFiles } from "./memoryFiles";
import type { OwnChange } from "./sessionWatch";

/** What every call to the files throws before the page is opened. */
export const NOT_OPEN = "The page's files are not open yet";

let files: MemoryFiles | null = null;
let told: (wrote?: OwnChange) => void = () => {};

function open(): MemoryFiles {
  if (files === null) {
    throw new Error(NOT_OPEN);
  }
  return files;
}

/**
 * The page's files, for `expoFiles`: each call goes to the files the
 * opening gave. Written out name by name, so that a member added to
 * `MemoryFiles` and forgotten here does not compile.
 */
export const pageFiles: MemoryFiles = {
  exists: (uri) => open().exists(uri),
  isFolder: (uri) => open().isFolder(uri),
  text: (uri) => open().text(uri),
  bytes: (uri) => open().bytes(uri),
  size: (uri) => open().size(uri),
  create: (uri, options) => open().create(uri, options),
  write: (uri, content) => open().write(uri, content),
  makeFolder: (uri) => open().makeFolder(uri),
  remove: (uri) => open().remove(uri),
  move: (from, to) => open().move(from, to),
  copy: (from, to) => open().copy(from, to),
  list: (folderUri) => open().list(folderUri),
  entries: () => open().entries(),
  addresses: () => open().addresses(),
  onChange: (listener) => open().onChange(listener),
  take: (change) => open().take(change),
  takeAll: (kept) => open().takeAll(kept),
};

/**
 * This page itself wrote what the browser keeps of who is signed in: the
 * session's key, through the stand-in of `expo-secure-store`. Nothing
 * happens before the page is opened: nobody watches yet.
 */
export function ownChange(wrote?: OwnChange): void {
  told(wrote);
}

/** True once the opening gave the page its files. */
export function isPageOpen(): boolean {
  return files !== null;
}

/**
 * The opening's two things. Called once by `openPage`; called again (a
 * test, a page opened twice by mistake) the later ones take the place.
 */
export function pageOpened(opened: {
  files: MemoryFiles;
  ownChange(wrote?: OwnChange): void;
}): void {
  files = opened.files;
  told = opened.ownChange;
}

/** As before any opening: for the tests, which share one module. */
export function pageClosed(): void {
  files = null;
  told = () => {};
}
