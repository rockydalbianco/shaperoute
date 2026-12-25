import { isPreview } from "../updates/channel";

/**
 * Whether a tap on a photo or on the activity of a post opens the post on
 * the whole screen, its pages in a row (`PostViewer`, TASK-671). Off on the
 * stores' build until the user has tried it on a phone: «Feed» opens
 * `PhotoViewer` as before. On in the testers' preview, as `courtPlayOn`.
 */
export const POST_VIEWER_ON: boolean = false;

export function postViewerOn(): boolean {
  return POST_VIEWER_ON || isPreview();
}
