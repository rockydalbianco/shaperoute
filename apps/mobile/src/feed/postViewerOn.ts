import { isPreview } from "../updates/channel";

/**
 * Whether a tap on a photo or on the activity of a post opens the post on
 * the whole screen, its pages in a row (`PostViewer`, TASK-671). On for
 * everyone since the user tried it on a phone in the testers' preview.
 */
export const POST_VIEWER_ON: boolean = true;

export function postViewerOn(): boolean {
  return POST_VIEWER_ON || isPreview();
}
