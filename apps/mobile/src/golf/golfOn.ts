import { isPreview } from "../updates/channel";

/**
 * Golf in the app (TASK-552 part C, ADR-0436). Off: no round is kept at
 * «Save», none is sent to /me/golf-rounds and /golf-courses is never asked,
 * so an update of the app changes nothing and asks the API for nothing it
 * may not have yet. On only in the testers' preview (part C7), for the
 * user's trial on the phone; the stores' build stays without golf. It is
 * switched on for all on its own, after the other five field sports, with
 * the user's yes and once the server has the global budget of Overpass
 * (part C5; task file, «Condizione per accendere GOLF_ON»).
 */
export const GOLF_ON: boolean = isPreview();
