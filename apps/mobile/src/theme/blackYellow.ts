import { isPreview } from "../updates/channel";

/**
 * The black-and-yellow look (TASK-666, ADR-0485; the user's «Sì, vai
 * avanti», 2026-12-22): the yellow as the colour of the app, not of the
 * route only. On, every section takes the yellow and the titles and the
 * numbers are bold (`./tokens`: `paletteIn`, `fontOf`).
 *
 * On only in the testers' preview, for the user's trial on the phone; off
 * for everybody else until the user's yes. Off, the tokens give what they
 * gave before, value by value (`blackYellow.test.ts`). Read once, as this
 * file loads: the palette is made once, as `./tokens` loads.
 */
export const BLACK_YELLOW_ON: boolean = isPreview();
