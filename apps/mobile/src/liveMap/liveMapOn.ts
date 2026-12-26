import { isPreview } from "../updates/channel";

/**
 * The Live map in the app (TASK-592 part D, ADR-0456). On only in the
 * testers' preview, for the user's trial on a phone; off on the stores'
 * build until its privacy pages are online and the server has its steps,
 * then turned on for all by one line and an update of the app, with the
 * user's yes. While it is off the «Map» button and the setting are not
 * shown, nothing asks the API of the map, and no live starts by itself with
 * an activity. On, nobody is on the map either until they choose who may
 * see them («Nobody» for every account at first).
 */
export const LIVE_MAP_ON: boolean = isPreview();
