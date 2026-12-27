import { mayBeFollowed } from "../routesOnly/followedAs";
import type { Direction } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { apiUrl } from "../api/apiUrl";
import {
  type CourseFormat,
  type CourseOutcome,
  courseActivity,
  MAX_COURSE_NAME,
  requestCourseFile,
} from "../api/courseFile";
import { requestDirections } from "../api/routeDirections";
import { favoriteTitle, type Keepable } from "../favorites/favoriteRoute";
import { useFavoritesDoor } from "../favorites/favoritesDoor";
import { t } from "../i18n";
import { isPlacedFree } from "../snow/snow";
import { color, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { COURSE_FILE_ON } from "./courseFileOn";
import { type CourseSheetState, SendCourseSheet } from "./SendCourseSheet";
import { shareCourse } from "./shareCourse";
import { type WatchLink, watchLink } from "./watchLink";
import { MAX_WATCH_POINTS, routeToSendOf, watchRouteOf } from "./watchRoute";

/** A watch as text, not as an emoji: the app has no icons. */
export const WATCH_GLYPH = "⌚︎";

/** How long «Sent to your watch» stays, in ms. */
export const SENT_MS = 3000;

type Props = {
  /** The route on the map, as the heart keeps it; null while there is none. */
  route: Keepable | null;
  link?: WatchLink | null;
  baseUrl?: string | null;
  fetchFn?: typeof fetch;
  now?: () => number;
  /** The sheet with every watch (TASK-599 part A3): off, the button of before. */
  courseFileOn?: boolean;
};

/** "file_failed": a course file that could not be shared (TASK-599 F1). */
type Sending = "idle" | "sending" | "sent" | "failed" | "file_failed";

/**
 * «Send to watch» under the heart (TASK-370 part B3a, ADR-0314, the
 * user's choice «Pulsante e preferiti»): the route on the map goes to the
 * Apple Watch, to be followed there without the phone. Its directions are
 * asked for as a run asks for them at its start, none on the water; the
 * route goes with transferUserInfo, so it arrives also when the watch is
 * away or asleep. Shown only with a watch paired that has the app, and for
 * a route the watch can keep.
 *
 * With COURSE_FILE_ON (TASK-599 part A3, ADR-0465) it is there for every
 * route, watch paired or not, and a tap opens SendCourseSheet: the paired
 * watch as before, or a file for Garmin, COROS, Suunto or any other watch,
 * through the share sheet. A file that does not come is said, never shared.
 */
export function SendToWatchButton({
  route,
  link = watchLink(),
  baseUrl = apiUrl(),
  fetchFn,
  now = Date.now,
  courseFileOn = COURSE_FILE_ON,
}: Props) {
  const favorites = useFavoritesDoor();
  const [ready, setReady] = useState(false);
  // What was sent, for which route: a new route on the map has sent nothing.
  const [sent, setSent] = useState<{ id: string | null; state: Sending }>({
    id: null,
    state: "idle",
  });
  const sending: Sending = sent.id === (route?.id ?? null) ? sent.state : "idle";
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setShown] = useState(false);
  // Open now, and which opening: a file that comes after the sheet was
  // closed, or for an earlier opening of it, is not shared (TASK-599 F1).
  const isOpen = useRef(false);
  const opening = useRef(0);
  const setOpen = (value: boolean) => {
    if (value && !isOpen.current) {
      opening.current += 1;
    }
    isOpen.current = value;
    setShown(value);
  };
  const [sheet, setSheet] = useState<CourseSheetState>("idle");
  // The file that waits for the sheet to be gone, to be shared.
  const toShare = useRef<{ outcome: CourseOutcome; format: CourseFormat } | null>(null);

  useEffect(() => {
    let open = true;
    link
      ?.ready()
      .then((answer) => {
        if (open) {
          setReady(answer);
        }
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [link]);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  if (route === null || route.request.points.length < 2) {
    return null;
  }
  const paired =
    link !== null &&
    ready &&
    route.request.points.length <= MAX_WATCH_POINTS &&
    mayBeFollowed(route.request.activity);
  if (!paired && !courseFileOn) {
    return null;
  }
  const kept = route;

  function show(state: Sending) {
    setSent({ id: kept.id, state });
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setSent({ id: kept.id, state: "idle" }), SENT_MS);
  }

  async function directionsOf(): Promise<readonly Direction[] | null> {
    // No turns on the water or the snow (TASK-413 B).
    if (isPlacedFree(kept.request.activity)) {
      return [];
    }
    if (baseUrl === null) {
      return null;
    }
    const outcome = await requestDirections(baseUrl, kept.request.points, { fetchFn });
    return outcome.kind === "directions" ? outcome.directions : null;
  }

  async function send() {
    if (link === null) {
      return;
    }
    setSent({ id: kept.id, state: "sending" });
    const directions = await directionsOf();
    const made =
      directions === null ? null : watchRouteOf(routeToSendOf(kept, directions));
    if (made === null) {
      show("failed");
      return;
    }
    link.transfer({
      type: "route",
      route: made,
      favorite: favorites.has(kept.id),
      at: now(),
    });
    show("sent");
  }

  async function pick(format: CourseFormat) {
    const asked = opening.current;
    setSheet("preparing");
    // A GPX has no turns; a FIT course without them is still a route to
    // follow: the directions failing never keeps the file back (TASK-599 F1).
    const directions = format === "fit" ? ((await directionsOf()) ?? []) : [];
    const { request } = kept;
    const outcome: CourseOutcome =
      baseUrl === null
        ? { kind: "failed" }
        : await requestCourseFile(
            baseUrl,
            {
              format,
              name: favoriteTitle(request).slice(0, MAX_COURSE_NAME),
              distance_m: request.distance_m,
              activity: courseActivity(request.activity),
              points: request.points,
              directions: directions.map(({ point, distance_m, turn, street }) => ({
                point,
                distance_m,
                turn,
                street,
              })),
              walks: request.walks ?? [],
            },
            fetchFn,
          );
    if (!isOpen.current || opening.current !== asked) {
      return;
    }
    if (outcome.kind === "failed") {
      setSheet("failed");
      return;
    }
    toShare.current = { outcome, format };
    setOpen(false);
  }

  function gone() {
    setSheet("idle");
    const waiting = toShare.current;
    toShare.current = null;
    if (waiting !== null && waiting.outcome.kind === "file") {
      const { data, fileName } = waiting.outcome;
      shareCourse(data, fileName, waiting.format)
        .then((shared) => {
          if (shared === "no_sharing") {
            show("file_failed");
          }
        })
        .catch(() => show("file_failed"));
    }
  }

  return (
    <View style={styles.column} pointerEvents="box-none">
      <Pressable
        style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        onPress={() => (courseFileOn ? setOpen(true) : void send())}
        disabled={sending === "sending"}
        accessibilityRole="button"
        accessibilityLabel={t("Send to watch")}
        accessibilityState={{ busy: sending === "sending" }}
      >
        <Text style={styles.glyph}>{WATCH_GLYPH}</Text>
      </Pressable>
      {(sending === "sent" || sending === "failed" || sending === "file_failed") && (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {t(
            sending === "sent"
              ? "Sent to your watch"
              : sending === "file_failed"
                ? "The file didn't come. Try again."
                : "No connection. Check the network and try again.",
          )}
        </Text>
      )}
      {courseFileOn && (
        <SendCourseSheet
          visible={open}
          onClose={() => setOpen(false)}
          onGone={gone}
          onPaired={
            paired
              ? () => {
                  setOpen(false);
                  void send();
                }
              : null
          }
          onPick={(format) => void pick(format)}
          state={sheet}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    alignItems: "flex-end",
    gap: space.xs,
  },
  // As the heart and «Send to a friend» above it (FavoriteHeart.tsx).
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  glyph: {
    color: color.text,
    fontSize: fontSize.title,
  },
  pressed: {
    opacity: 0.6,
  },
  note: {
    maxWidth: 200,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.small,
    textAlign: "right",
  },
});
