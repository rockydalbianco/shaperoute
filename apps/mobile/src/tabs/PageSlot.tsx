import { memo, type ReactNode } from "react";

import { OnScreenContext } from "../ui/backLayers";
import {
  HeaderFloatsContext,
  HeaderScrollContext,
  type HeaderScrollReport,
} from "./headerScroll";
import { type TabReselect, TabReselectContext } from "./tabReselect";

type Props = {
  /** The page, as the app builds it. */
  render: () => ReactNode;
  /** It is the page on screen. */
  onScreen: boolean;
  /** Its tab touched again. */
  reselect: TabReselect;
  /** How its scroller tells the header it left the top. */
  report: HeaderScrollReport;
  /** The header floats over it (TASK-469 B3). */
  headerOver: boolean;
};

/**
 * One page of the tab shell, built again only when something of its own
 * changes: the app's `render` for it, or whether it is the page on screen
 * (TASK-503). The shell is drawn again when a page leaves its top or comes
 * back (the header in glass), and when a swipe passes half way; the other
 * pages, out of sight and with nothing new, are not. What a page reads from
 * a context above it still reaches it.
 */
export const PageSlot = memo(function PageSlot({
  render,
  onScreen,
  reselect,
  report,
  headerOver,
}: Props) {
  return (
    <OnScreenContext.Provider value={onScreen}>
      <TabReselectContext.Provider value={reselect}>
        <HeaderScrollContext.Provider value={report}>
          <HeaderFloatsContext.Provider value={headerOver}>
            {render()}
          </HeaderFloatsContext.Provider>
        </HeaderScrollContext.Provider>
      </TabReselectContext.Provider>
    </OnScreenContext.Provider>
  );
});
