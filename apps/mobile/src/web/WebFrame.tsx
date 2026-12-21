/**
 * A page of the app in a wide window (TASK-594, ADR-0460, «h»).
 *
 * On a computer the app uses the whole window, and each page takes one of
 * three shapes (`wideFrame.ts`): a *list* is a column of reading width,
 * with a panel at its right when there is something to put beside it (the
 * open post, the open chat); a *map* has the window, its controls in a
 * panel at the side; a *card* is content of reading width in the middle,
 * in as many columns as fit.
 *
 * This is the frame that puts a page's parts there, clear of the rail of
 * tabs (`TabBar.web.tsx`). In a narrow window, and in a phone's browser,
 * it is nothing at all: the page is drawn as the phone draws it, and what
 * would go in the panel is the page's own to show (its sheet from the
 * bottom, its screen).
 *
 * Each slice that brings a screen to the browser gives it its shape with
 * this. A phone never loads this file.
 */

import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { type PageShape, type WideLayout, wideLayout } from "./wideFrame";

/** Where a page's parts go in the window as it is now. */
export function useWideLayout(shape: PageShape, sideOpen: boolean = false): WideLayout {
  const { width } = useWindowDimensions();
  return wideLayout(shape, width, sideOpen);
}

type Props = {
  shape: PageShape;
  /** What stands beside the page in a wide window; null for nothing. */
  side?: ReactNode;
  children: ReactNode;
};

export function WebFrame({ shape, side = null, children }: Props) {
  const beside = side !== null && side !== undefined && side !== false;
  const layout = useWideLayout(shape, beside);
  if (!layout.wide) {
    return <>{children}</>;
  }
  // A map keeps room for its controls: with none to show, it has it all.
  const mainWidth =
    layout.side !== null && !beside
      ? layout.main.width + layout.side.width
      : layout.main.width;
  return (
    <View style={styles.frame} testID="web-frame">
      <View
        style={[styles.part, { left: layout.main.left, width: mainWidth }]}
        testID="web-frame-main"
      >
        {children}
      </View>
      {layout.side !== null && beside ? (
        <View
          style={[styles.part, { left: layout.side.left, width: layout.side.width }]}
          testID="web-frame-side"
        >
          {side}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
  },
  part: {
    position: "absolute",
    top: 0,
    bottom: 0,
  },
});
