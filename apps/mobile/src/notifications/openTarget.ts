import type { Person } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { openMeasuresForm } from "../body/measuresDoor";
import { openGroupChat, openGroupShape } from "../groups/groupDoor";
import { GROUP_SHAPES_ON } from "../groupShapes/groupShapesOn";
import { openNutrition } from "../nutrition/nutritionDoor";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import { openSafetyContacts } from "../safetyCheckin/safetyDoor";
import { openYogaClasses } from "../yoga/classes/yogaClassesDoor";
import type { TapTarget } from "./notificationTap";

/** What a notification can open: the doors «Profile» hands out. */
export type Opens = {
  /** Shows the drawing `id` on the map, fetched whole. */
  openDrawing: (id: string) => void;
  /** Shows the profile of `person`. */
  openProfile: (person: Person) => void;
  /** Shows the «Play» page: a shape of the game unlocked (TASK-296). */
  openPlay: () => void;
  /** Shows the challenge `id` of the game (TASK-296 part D): a piece done,
   * a shape completed, a day left. */
  openChallenge: (id: string) => void;
  /** Shows the conversation with `person`: a message, a message request
   * (TASK-319). Without it, their profile. */
  openConversation?: (person: Person) => void;
  /** Shows the page of the monthly challenge `id` (TASK-343 part B): a new
   * one, its last days, its results. */
  openContest?: (id: string) => void;
  /** Shows the live `shareId` in the app (TASK-468 part B2b1): a planned
   * live that started. */
  openLive?: (shareId: string, plannedLiveId: string | null) => void;
  /** Shows the page of the group run `id` (TASK-309 part B): it starts
   * soon, its time or place changed, it was cancelled. */
  openGroupRun?: (id: string) => void;
  /** Opens the item `id` of one's gear (TASK-486 part G): past its limit. */
  openGear?: (id: string) => void;
  /** Shows the page of the group `id` (TASK-495 part B): a request to
   * join, a request accepted, an invite. */
  openGroup?: (id: string) => void;
  /** Shows «Settings» (TASK-574 part C2): a copy of one's data is ready. */
  openSettings?: () => void;
};

/**
 * Opens what a touched notification points at: a push (TASK-262) or a line
 * of the bell (TASK-367 part C), the same for both.
 */
export function openTarget(
  target: TapTarget,
  opens: Opens,
  safetyOn: boolean = SAFETY_CHECKIN_ON,
): void {
  if (target.kind === "drawing") {
    opens.openDrawing(target.id);
  } else if (target.kind === "profile") {
    opens.openProfile(target.person);
  } else if (target.kind === "conversation") {
    (opens.openConversation ?? opens.openProfile)(target.person);
  } else if (target.kind === "challenge") {
    opens.openChallenge(target.id);
  } else if (target.kind === "contest") {
    opens.openContest?.(target.id);
  } else if (target.kind === "group_run") {
    opens.openGroupRun?.(target.id);
  } else if (target.kind === "gear") {
    opens.openGear?.(target.id);
  } else if (target.kind === "group") {
    opens.openGroup?.(target.id);
  } else if (target.kind === "group_chat") {
    // The chat of a group (TASK-495 part E) over the app, as its page.
    openGroupChat(target.id);
  } else if (target.kind === "group_shape") {
    // A group shape (TASK-602 part C1) over its group's page, through the
    // door of the chat above. Switched off, the group's page alone.
    if (GROUP_SHAPES_ON) {
      openGroupShape(target.group, target.id);
    } else {
      opens.openGroup?.(target.group);
    }
  } else if (target.kind === "nutrition") {
    // The list of a food photo (TASK-489 part M): the page is `App`'s to
    // show, asked through its door as the chat above.
    openNutrition();
  } else if (target.kind === "measures") {
    // The monthly reminder of the measurements (TASK-674 part A): the form
    // over «Nutrition», asked through the doors as above. Set for another
    // account than the one signed in now: nothing.
    if (target.owner === currentOwner()) {
      openNutrition();
      openMeasuresForm();
    }
  } else if (target.kind === "settings") {
    opens.openSettings?.();
  } else if (target.kind === "yoga_classes") {
    // A booked class cancelled (TASK-574 part C2): the classes over the
    // app, asked through their door as «Nutrition» above.
    openYogaClasses();
  } else if (target.kind === "safety_contacts") {
    // A request to be a safety contact (TASK-597 part C1): the page is over
    // its row of «Settings», asked through its door. Switched off, nothing.
    if (safetyOn) {
      opens.openSettings?.();
      openSafetyContacts();
    }
  } else if (target.kind === "live") {
    opens.openLive?.(target.shareId, target.plannedLiveId);
  } else {
    opens.openPlay();
  }
}
