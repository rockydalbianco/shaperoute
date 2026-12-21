import type { Visibility } from "@shaperoute/shared-types";
import type { RefObject } from "react";
import type { View } from "react-native";
import { captureRef } from "react-native-view-shot";

import { isSeen } from "../api/drawings";
import { itemsOf, orderOf, type PostItem } from "../social/composer/postOrder";
import type { DrawingsDoor } from "../social/drawingsDoor";
import { nextPlace } from "../social/PublicParts";

/** What of the account's drawings a picture needs to become a photo of a
 * post. */
export type FeedDoor = Pick<
  DrawingsDoor,
  "choiceOf" | "photosOf" | "keepPhotoOf" | "orderOf" | "keepOrderOf" | "choose"
>;

/** What became of a picture sent to its run's post. */
export type FeedOutcome =
  /** A photo of the post, the first. `seen`: others see the run, and the
   * photo went to the API with it, or goes with the next network
   * (`waiting`). Not seen: on this phone, until the runner says who sees
   * the run. */
  | { kind: "added"; seen: boolean; waiting: boolean; visibility: Visibility }
  /** The post has all the photos it may. */
  | { kind: "full" }
  /** `problem`: the API's words, when it has some. */
  | { kind: "failed"; problem: string | null };

/** The picture of a view, a JPEG in base64 as a post's photo is kept. */
export type Capture = (view: RefObject<View | null>) => Promise<string>;

const capturePicture: Capture = (view) =>
  captureRef(view, { format: "jpg", quality: 0.9, result: "base64" });

/**
 * «Post to Feed» in the share editor (TASK-546 part B, ADR-0431): the
 * picture of `view`, as the editor shows it, becomes a photo of the post of
 * the run `key`, in the first free place and first in the post's order, so
 * it is what the Feed shows. It is a photo of the post as any other
 * (ADR-0170): kept on this phone, and sent to the API while others see the
 * run. On a run only its owner sees nothing is sent: the editor then opens
 * the form of the post, where the runner says who sees it.
 */
export async function postPictureToFeed(
  view: RefObject<View | null>,
  key: string,
  door: FeedDoor,
  capture: Capture = capturePicture,
): Promise<FeedOutcome> {
  if (view.current === null) {
    return { kind: "failed", problem: null };
  }
  const answer = await door.choiceOf(key);
  if (answer === null || answer.kind === "off") {
    return { kind: "failed", problem: null };
  }
  if (answer.kind === "failed") {
    return { kind: "failed", problem: answer.problem === "" ? null : answer.problem };
  }
  const photos = door.photosOf(key, answer.photos);
  const n = nextPlace(photos);
  if (n === null) {
    return { kind: "full" };
  }
  let base64: string;
  try {
    base64 = await capture(view);
  } catch {
    return { kind: "failed", problem: null };
  }
  if (!door.keepPhotoOf(key, n, base64)) {
    return { kind: "failed", problem: null };
  }
  // First in the post: the map and the other photos after it, as they were.
  const before = itemsOf(
    door.orderOf(key, answer.order ?? null),
    photos.map((photo) => photo.n),
  );
  const first: PostItem[] = [{ kind: "photo", n }, ...before];
  // Not kept: the photo stays, last by its place.
  door.keepOrderOf(key, orderOf(first));
  const { visibility } = answer.choice;
  if (!isSeen(visibility)) {
    return { kind: "added", seen: false, waiting: false, visibility };
  }
  const chosen = await door.choose(key, answer.choice);
  if (chosen === null) {
    return { kind: "failed", problem: null };
  }
  if (chosen.kind === "failed") {
    return { kind: "failed", problem: chosen.problem === "" ? null : chosen.problem };
  }
  return { kind: "added", seen: true, waiting: chosen.kind === "waiting", visibility };
}
