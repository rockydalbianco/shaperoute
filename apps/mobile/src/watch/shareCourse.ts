import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import type { CourseFormat } from "../api/courseFile";
import { t } from "../i18n";
import { GPX_UTI } from "../route/shareGpx";

/** iOS has no type of its own for a FIT file: any data. */
export const FIT_UTI = "public.data";

const KINDS: Readonly<Record<CourseFormat, { mimeType: string; UTI: string }>> = {
  fit: { mimeType: "application/vnd.ant.fit", UTI: FIT_UTI },
  gpx: { mimeType: "application/gpx+xml", UTI: GPX_UTI },
};

/**
 * Saves the course in the app's cache folder and opens the share sheet,
 * where the person picks Garmin Connect, COROS, Suunto or another app
 * (TASK-599 part A3, ADR-0465). The file is deleted once the sheet closes,
 * whatever was chosen: the app it went to has its own copy. Resolves when
 * the sheet closes.
 */
export async function shareCourse(
  data: Uint8Array,
  fileName: string,
  format: CourseFormat,
): Promise<"shared" | "no_sharing"> {
  if (data.length === 0 || !(await Sharing.isAvailableAsync())) {
    return "no_sharing";
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  try {
    file.write(data);
    await Sharing.shareAsync(file.uri, {
      ...KINDS[format],
      dialogTitle: t("Send to watch"),
    });
  } finally {
    try {
      file.delete();
    } catch {
      // Already gone: the cache folder is the system's to empty too.
    }
  }
  return "shared";
}
