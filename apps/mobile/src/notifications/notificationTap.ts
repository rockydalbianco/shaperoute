import {
  type ChallengePushKind,
  type ContestPushKind,
  type GroupPushKind,
  type GroupRunPushKind,
  type GroupShapePushKind,
  type LiveStartedPushData,
  type MessagePushKind,
  type Person,
  PLANNED_LIVE_PUSH_KIND,
  type SafetyPushKind,
  type SafetyRequestPushData,
  type YogaClassPushData,
} from "@shaperoute/shared-types";

import { MEASURE_NOTICE_KIND } from "../body/measuresDoor";

/**
 * What a touched notification opens (TASK-262): the `data` the API put in
 * it (`PushData`, docs/API.md, «Push notifications»), read without trusting
 * it. A drawing for a reaction, a comment or a tag; the profile of who
 * acted for a follow request or a request accepted. «Play» for a shape of
 * the game unlocked (TASK-296): its data names the runner, but the shape is
 * in the collection. The challenge for a piece done, a shape completed or
 * a day left (TASK-296 part C): its data names the challenge; without a
 * good id, «Play» on its «Challenges» tab. The conversation with who wrote
 * for a message or a message request (TASK-319). The page of a monthly
 * challenge for its three notifications (TASK-343 part B): not the game's
 * challenge above. «Nutrition» for the list of a food photo (TASK-489
 * part M): its data name no reading. «Settings» for a copy of one's data
 * ready (TASK-574 part C2): the copy is downloaded there. The yoga classes
 * for a class cancelled (TASK-574 part C2): the class may be gone with its
 * teacher's account, the list is always there. Anything else: nothing.
 */
export type TapTarget =
  | { kind: "drawing"; id: string }
  | { kind: "profile"; person: Person }
  | { kind: "conversation"; person: Person }
  | { kind: "play" }
  | { kind: "challenge"; id: string }
  | { kind: "contest"; id: string }
  /** A planned live that started (TASK-468 part B2b1), or somebody followed
   * who went live (TASK-592 part E3, no planned live): its live view. */
  | { kind: "live"; shareId: string; plannedLiveId: string | null }
  /** A group run soon, changed or cancelled (TASK-309 part B): its page. */
  | { kind: "group_run"; id: string }
  /** A request to join, a request accepted, an invite (TASK-495 part B):
   * the group's page. */
  | { kind: "group"; id: string }
  /** A message in a group's chat (TASK-495 part E): the chat. */
  | { kind: "group_chat"; id: string }
  /** A group shape new, a piece drawn, the shape done, a day left
   * (TASK-602 part C1): the shape `id` over the page of its group. */
  | { kind: "group_shape"; id: string; group: string }
  /** An item of one's gear past its limit (TASK-486 part G): the item. */
  | { kind: "gear"; id: string }
  /** The list of a food photo is ready (TASK-489 part M): «Nutrition»,
   * where the diary of the day shows it. */
  | { kind: "nutrition" }
  /** A copy of one's data is ready (TASK-574 part C2, ADR-0447):
   * «Settings», where «Download my data» downloads it. */
  | { kind: "settings" }
  /** A booked yoga class was cancelled (TASK-574 part C2): the yoga
   * classes, read again: the API lists no cancelled class, so it is no
   * longer there, and the others to book are. */
  | { kind: "yoga_classes" }
  /** Somebody asks the account to be their safety contact (TASK-597 part
   * C1): «Safety contacts», where the request is answered. */
  | { kind: "safety_contacts" }
  /** The monthly reminder of the body measurements (TASK-674 part A), a
   * notification of the phone itself: the form of the measurements over
   * «Nutrition», only for the account `owner` it was set for. */
  | { kind: "measures"; owner: number };

/** The kind of the push of a food photo's list (docs/API.md). */
export const FOOD_LIST_READY_KIND = "food_list_ready";

/** The kind of the push of a copy of one's data ready (docs/API.md). */
export const DATA_COPY_READY_KIND = "data_copy_ready";

/** The kind of the push «{name} started: {sport}» (TASK-592 part C). */
export const LIVE_STARTED_KIND: LiveStartedPushData["kind"] = "live_started";

/** The kind of the push of a booked yoga class cancelled (docs/API.md). */
export const YOGA_CLASS_CANCELLED_KIND: YogaClassPushData["kind"] =
  "yoga_class_cancelled";

/** The kind of the push «… asks you to be a safety contact». */
export const SAFETY_REQUEST_KIND: SafetyRequestPushData["kind"] = "safety_request";

/** The warning of a safety check-in and what ends it, to its contacts
 * (TASK-597): the live they were given. «Are you OK?» (`safety_check`) is
 * for who is out, whose recording is the app itself: part C2. */
const SAFETY_LIVE_KINDS: readonly SafetyPushKind[] = ["safety_alert", "safety_ok"];

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The kinds of a challenge's notifications (TASK-296 part C). */
const CHALLENGE_KINDS: readonly ChallengePushKind[] = [
  "piece_done",
  "challenge_done",
  "challenge_ending",
];

/** The kinds of a private message's notifications (TASK-319). */
const MESSAGE_KINDS: readonly MessagePushKind[] = ["message", "message_request"];

/** The kinds of a group run's notifications (TASK-309). */
const GROUP_RUN_KINDS: readonly GroupRunPushKind[] = [
  "group_run_soon",
  "group_run_changed",
  "group_run_cancelled",
  // A new outing of one of my groups (TASK-495 part C): its page.
  "group_outing_new",
];

/** The kinds of a group's notifications (TASK-495). */
const GROUP_KINDS: readonly GroupPushKind[] = [
  "group_join_request",
  "group_join_accepted",
  "group_invite",
];

/** The kinds of a group shape's notifications (TASK-602). */
const GROUP_SHAPE_KINDS: readonly GroupShapePushKind[] = [
  "group_shape_new",
  "group_shape_piece_done",
  "group_shape_done",
  "group_shape_ending",
];

/** The kinds of a monthly challenge's notifications (TASK-343). */
const CONTEST_KINDS: readonly ContestPushKind[] = [
  "contest_open",
  "contest_last_days",
  "contest_results",
];

function field(data: object, name: string): string | null {
  const value: unknown = (data as Record<string, unknown>)[name];
  return typeof value === "string" ? value : null;
}

export function tapTarget(data: unknown): TapTarget | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const kind = field(data, "kind");
  // The game's own news (TASK-296; editions and frames, TASK-423 part E):
  // «Play». An older server sends the runner's profile with them too.
  if (
    kind === "shape_unlocked" ||
    kind === "edition_up" ||
    kind === "collection_done"
  ) {
    return { kind: "play" };
  }
  if (kind !== null && (CHALLENGE_KINDS as readonly string[]).includes(kind)) {
    const challenge = field(data, "challenge_id");
    return challenge !== null && ID.test(challenge)
      ? { kind: "challenge", id: challenge }
      : { kind: "play" };
  }
  if (kind !== null && (CONTEST_KINDS as readonly string[]).includes(kind)) {
    const contest = field(data, "contest_id");
    return contest !== null && ID.test(contest)
      ? { kind: "contest", id: contest }
      : null;
  }
  if (kind !== null && (GROUP_RUN_KINDS as readonly string[]).includes(kind)) {
    const groupRun = field(data, "group_run_id");
    return groupRun !== null && ID.test(groupRun)
      ? { kind: "group_run", id: groupRun }
      : null;
  }
  if (kind !== null && (GROUP_KINDS as readonly string[]).includes(kind)) {
    const group = field(data, "group_id");
    return group !== null && ID.test(group) ? { kind: "group", id: group } : null;
  }
  if (kind !== null && (GROUP_SHAPE_KINDS as readonly string[]).includes(kind)) {
    // Without its group, nothing: the shape is shown over the group's page.
    // A shape id that is not one: the group's page alone.
    const group = field(data, "group_id");
    const shape = field(data, "group_shape_id");
    if (group === null || !ID.test(group)) {
      return null;
    }
    return shape !== null && ID.test(shape)
      ? { kind: "group_shape", id: shape, group }
      : { kind: "group", id: group };
  }
  if (kind === "group_message") {
    const group = field(data, "group_id");
    return group !== null && ID.test(group) ? { kind: "group_chat", id: group } : null;
  }
  if (kind === "gear_limit") {
    const gear = field(data, "gear_id");
    return gear !== null && ID.test(gear) ? { kind: "gear", id: gear } : null;
  }
  if (kind === FOOD_LIST_READY_KIND) {
    return { kind: "nutrition" };
  }
  if (kind === MEASURE_NOTICE_KIND) {
    const owner = (data as Record<string, unknown>).owner;
    return typeof owner === "number" && Number.isInteger(owner)
      ? { kind: "measures", owner }
      : null;
  }
  if (kind === DATA_COPY_READY_KIND) {
    return { kind: "settings" };
  }
  if (kind === YOGA_CLASS_CANCELLED_KIND) {
    return { kind: "yoga_classes" };
  }
  if (kind === PLANNED_LIVE_PUSH_KIND) {
    const share = field(data, "share_id");
    const planned = field(data, "planned_live_id");
    return share !== null && ID.test(share) && planned !== null && ID.test(planned)
      ? { kind: "live", shareId: share, plannedLiveId: planned }
      : null;
  }
  if (kind === LIVE_STARTED_KIND) {
    const share = field(data, "share_id");
    return share !== null && ID.test(share)
      ? { kind: "live", shareId: share, plannedLiveId: null }
      : null;
  }
  if (kind === SAFETY_REQUEST_KIND) {
    return { kind: "safety_contacts" };
  }
  if (kind !== null && (SAFETY_LIVE_KINDS as readonly string[]).includes(kind)) {
    const share = field(data, "share_id");
    return share !== null && ID.test(share)
      ? { kind: "live", shareId: share, plannedLiveId: null }
      : null;
  }
  const drawing = field(data, "drawing_id");
  if (drawing !== null && ID.test(drawing)) {
    return { kind: "drawing", id: drawing };
  }
  const publicId = field(data, "public_id");
  const username = field(data, "username");
  if (publicId !== null && ID.test(publicId) && username !== null && username !== "") {
    const person = { public_id: publicId, username, photo: null };
    return kind !== null && (MESSAGE_KINDS as readonly string[]).includes(kind)
      ? { kind: "conversation", person }
      : { kind: "profile", person };
  }
  return null;
}
