import {
  API_ACTIVITIES,
  type ApiActivity,
  type Direction,
  type LatLon,
  type Walk,
} from "@shaperoute/shared-types";

import { apiKey, keyHeaders } from "./apiUrl";

/** "fit": a FIT course for Garmin, COROS and Suunto; "gpx": any other watch. */
export type CourseFormat = "fit" | "gpx";

/** What POST /course takes (services/api/shaperoute_api/course_file.py). */
export type CourseRequest = {
  format: CourseFormat;
  /** The shape or the word, like "heart": the watch shows about 15 characters. */
  name: string;
  /** The distance asked, in metres. */
  distance_m: number;
  activity?: ApiActivity;
  points: LatLon[];
  directions: Pick<Direction, "point" | "distance_m" | "turn" | "street">[];
  walks: Walk[];
};

export type CourseOutcome =
  { kind: "file"; data: Uint8Array; fileName: string } | { kind: "failed" };

/** The longest name the API takes (course_file.MAX_NAME_LENGTH). */
export const MAX_COURSE_NAME = 80;

/** Used when the API gives no usable file name. */
export const FALLBACK_COURSE_FILE: Readonly<Record<CourseFormat, string>> = {
  fit: "muw.fit",
  gpx: "muw.gpx",
};

/** The four bytes a FIT file has at 8–11, after the size of its header. */
const FIT_MARK = [0x2e, 0x46, 0x49, 0x54]; // ".FIT"

/** An activity the API knows; any other is asked as a run, the default. */
export function courseActivity(activity: string | undefined): ApiActivity | undefined {
  return (API_ACTIVITIES as readonly string[]).includes(activity ?? "")
    ? (activity as ApiActivity)
    : undefined;
}

/**
 * Asks the API for the route as the file a sports watch follows (TASK-599
 * part A2): it keeps nothing, so the app sends the route it has. An empty
 * or broken answer is a failure, never a file: nothing empty is shared.
 * Never throws.
 */
export async function requestCourseFile(
  baseUrl: string,
  body: CourseRequest,
  fetchFn: typeof fetch = fetch,
  key: string | null = apiKey(),
): Promise<CourseOutcome> {
  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/course`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...keyHeaders(key) },
      body: JSON.stringify(body),
    });
  } catch {
    return { kind: "failed" };
  }
  if (!response.ok) {
    return { kind: "failed" };
  }
  let data: Uint8Array;
  try {
    data = new Uint8Array(await response.arrayBuffer());
  } catch {
    return { kind: "failed" };
  }
  if (!isCourseFile(data, body.format)) {
    return { kind: "failed" };
  }
  return {
    kind: "file",
    data,
    fileName: courseFileNameOf(
      response.headers.get("content-disposition"),
      body.format,
    ),
  };
}

/** Whether `data` looks like a file of `format`: a FIT header, or a GPX. */
export function isCourseFile(data: Uint8Array, format: CourseFormat): boolean {
  if (format === "fit") {
    return data.length > 14 && FIT_MARK.every((byte, at) => data[8 + at] === byte);
  }
  const start = String.fromCharCode(...data.subarray(0, 512));
  return start.includes("<gpx");
}

/** The name in `attachment; filename="..."`, if it is a plain name of `format`. */
export function courseFileNameOf(
  disposition: string | null,
  format: CourseFormat,
): string {
  const name = disposition?.match(/filename="([^"]+)"/)?.[1];
  return name && new RegExp(`^[\\w.-]+\\.${format}$`).test(name)
    ? name
    : FALLBACK_COURSE_FILE[format];
}
