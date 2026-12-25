/**
 * «Invite» from the live map (TASK-592 part E4, ADR-0456, docs/API.md
 * «Invite to an outing»): a member proposes to another, in their open
 * conversation, to go out together. Mirrors
 * services/api/shaperoute_api/outing_invites.py and messages.py.
 */

import type { GroupOutingDetail, LatLon, MessageAttachment } from "./index.ts";

/**
 * POST /users/{public_id}/outing-invites: an outing without a route and
 * without a group, for one's followers and who is invited, follower or not.
 * The answer is a `GroupOutingDetail`, and the message is in the chat. 409
 * outside a conversation `open` to who asks: nothing is made. The same
 * invitation sent again answers the outing there already.
 */
export interface OutingInviteRequest {
  /** One of the sports recorded outdoors. */
  activity: string;
  /** Picked on the map; never the place of who is invited. */
  meeting_point: LatLon;
  title: string;
  starts_at: string;
  /** Without one the outing answers `destination` "". */
  destination?: string | null;
  meeting_note?: string | null;
  description?: string | null;
}

/** What who was invited answered: nothing yet, or «Not going». */
export type MyOutingInvite = "waiting" | "not_going";

/**
 * GET /group-runs/{id} for who was invited. «Not going» (DELETE
 * /group-runs/{id}/going) takes the outing off its Feed, and the invitation
 * stays in the chat; «I'm going» (PUT) brings it back.
 */
export interface GroupOutingDetailWithInvite extends GroupOutingDetail {
  /** Null when who asks goes, and for who was not invited: nobody else is
   * told of an invitation or of its answer. Absent from an API of before. */
  my_invite?: MyOutingInvite | null;
}

/** Invitations sent in a day by one account, and to the same member. */
export const OUTING_INVITES_A_DAY_MAX = 20;
export const OUTING_INVITES_TO_ONE_MAX = 5;

/**
 * The kind of an attachment that is an outing: a pointer, never a copy. Only
 * an app that says READS_MESSAGE_OUTING receives it, so it is not among
 * MESSAGE_ATTACHMENT_KINDS; the others read «[Outing]».
 */
export const MESSAGE_OUTING_KIND = "outing";
/** Said in the header X-MuW-Reads by an app that shows an outing attached. */
export const READS_MESSAGE_OUTING = "outing";

/** The outing as the conversation shows it to who asks, at every reading.
 * GET /group-runs/{id} shows it whole. */
export interface MessageOutingCard {
  id: string;
  title: string;
  activity: string;
  starts_at: string;
  /** Always true for its organiser. */
  i_am_going: boolean;
}

/** A message's attachment as an app that reads outings receives it: null
 * once the outing is cancelled or gone, or who asks may not see it: «This
 * outing is no longer available.» Absent from an API of before. */
export interface MessageAttachmentWithOuting extends Omit<MessageAttachment, "kind"> {
  kind: MessageAttachment["kind"] | typeof MESSAGE_OUTING_KIND;
  outing?: MessageOutingCard | null;
}
