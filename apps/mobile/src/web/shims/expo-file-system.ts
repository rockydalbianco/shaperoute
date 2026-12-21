/**
 * `expo-file-system` in the browser (TASK-594, ADR-0460, part A2b).
 *
 * Metro gives the web app this file wherever the app imports the package
 * (`src/web/standIns.js`): `File`, `Directory` and `Paths` of
 * `expoFiles.ts`, over the files the page's opening read from the
 * browser's store (`thisPage.ts`). A phone never loads it.
 */

import { expoFiles } from "../expoFiles";
import { pageFiles } from "../thisPage";

export const { File, Directory, Paths, UploadType } = expoFiles(pageFiles);
