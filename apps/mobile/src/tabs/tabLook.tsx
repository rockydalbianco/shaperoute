import { createContext, type ReactNode, useContext, useMemo } from "react";
import { Animated, StyleSheet, View, type ViewStyle } from "react-native";

import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import { color, type Palette, paletteIn, tone } from "../theme/tokens";
import { pillColours } from "../ui/PillButton";

/**
 * The tab on screen in the black-and-yellow look (TASK-666 part F,
 * ADR-0485; board «Feed», the user's choice (d) of 2026-12-22): the capsule
 * behind it is the brand yellow and its sign the dark that reads on it.
 */
export type TabLook = {
  /** The capsule's ground. */
  readonly capsule: string;
  /** Its 1 pt edge. */
  readonly edge: string;
  /** The sign over it: an icon, the ring of the profile's picture. */
  readonly sign: string;
};

/**
 * The colours of the open tab in `palette`, the look's: those of the
 * yellow button (`pillColours`), since it is the same yellow thing on the
 * same grounds. In the dark tone the yellow stands out of the bar by
 * itself; in the light tone, where it does not (1.5:1 on white), the dark
 * of its sign edges it.
 */
export function tabLookColours(palette: Palette): TabLook {
  const { fill, edge, ink } = pillColours("primary", palette);
  return { capsule: fill ?? palette.accent, edge, sign: ink };
}

/**
 * The look's colours in the tone the app is shown in: the look's own
 * whatever the switch says (`../theme/blackYellow`), as the buttons'. The
 * bar asks for them only while the look is on.
 */
export const TAB_LOOK = tabLookColours(paletteIn(tone, true));

/**
 * The capsule's face in the look, laid over its own style: its place and
 * its size stay, the edge is drawn inside them.
 */
export const TAB_CAPSULE_LOOK: ViewStyle = {
  backgroundColor: TAB_LOOK.capsule,
  borderWidth: 1,
  borderColor: TAB_LOOK.edge,
};

/**
 * The colour of the sign of the tab on screen. The text's, as it always
 * was, unless the bar that draws the tab says otherwise: the app's own bar
 * says the look's dark where its capsule is yellow; a bar that keeps its
 * capsule (the browser's, TASK-594) says nothing and keeps its signs.
 */
const TabSignLit = createContext<string>(color.text);

/** For a tab's `face` that draws a ring or a line of its own while its tab
 * is on screen: its colour. */
export function useTabSignLit(): string {
  return useContext(TabSignLit);
}

/**
 * For a tab's `face` that draws its own icon: its `tintColor`. On screen,
 * the colour its bar says; off, the faint one, or the full text colour on
 * the phone's real glass (`useTabIconBright`, TASK-469 B2).
 */
export function useTabSign(selected: boolean, bright: boolean): string {
  const lit = useContext(TabSignLit);
  if (selected) {
    return lit;
  }
  return bright ? color.text : color.textFaint;
}

/** What `Animated` takes to say how much of the capsule is under a tab. */
type CoverRange = {
  inputRange: number[];
  outputRange: number[];
  extrapolate: "clamp";
};

/**
 * How much of the capsule is under the sign of tab `index`, from where the
 * capsule is, counted in tabs (2.5: half way from the third to the fourth):
 * all of it while the sign is inside the capsule, up to `full` tabs away;
 * none from `none` tabs away, where the capsule's edge has left the sign;
 * in between, as much as the edge has crossed. The capsule goes round the
 * bar, so a whole bar away it is under the tab again.
 */
export function tabCoverRange(
  index: number,
  count: number,
  full: number,
  none: number,
): CoverRange {
  // A bar of one tab, or a capsule as wide as the bar: always under it.
  if (count < 2 || !(full >= 0) || !(none >= full) || 2 * none > count) {
    return { inputRange: [0, 1], outputRange: [1, 1], extrapolate: "clamp" };
  }
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (const round of [-1, 0, 1]) {
    const at = index + round * count;
    inputRange.push(at - none, at - full, at + full, at + none);
    outputRange.push(0, 1, 1, 0);
  }
  return { inputRange, outputRange, extrapolate: "clamp" };
}

/** A number that moves, as a style takes it. */
type Moving = Animated.AnimatedInterpolation<number | string>;

/** How much a tab's two signs show: the dark one and the one it has off. */
export type TabCover = {
  /** The sign on the yellow: as much as the capsule is under it and shown. */
  readonly lit: Moving;
  /** The sign the tab has off: what is left. */
  readonly unlit: Moving;
};

type Asked = {
  /** The capsule's tab, as a number, and what a sliding finger adds to it. */
  at: Animated.Value;
  drag: Animated.AnimatedInterpolation<number> | Animated.Value | undefined;
  /** The capsule's own light: with «Reduce Motion» it fades in where it goes. */
  shown: Animated.Value;
  count: number;
  /** The width of a tab's place, of the capsule and of a sign, in points. */
  slot: number;
  capsuleWidth: number;
  signWidth: number;
};

/**
 * In the look, how dark each tab's sign is: as much as the yellow capsule
 * is under it. The sign follows the capsule, not the page: while the
 * capsule glides, the sign of the tab it leaves is dark as long as the
 * yellow is under it, and the one it goes to turns dark as the yellow
 * arrives, so a dark sign never stands on the dark bar nor a light one on
 * the yellow. With «Reduce Motion» the capsule fades in where it goes and
 * the sign turns with that fade. Null with the look off: the bar is as it
 * was.
 */
export function useTabCovers({
  at,
  drag,
  shown,
  count,
  slot,
  capsuleWidth,
  signWidth,
}: Asked): readonly TabCover[] | null {
  return useMemo(() => {
    if (!BLACK_YELLOW_ON) {
      return null;
    }
    const where = drag ? Animated.add(at, drag) : at;
    const per = slot > 0 ? slot : capsuleWidth;
    const full = Math.max(0, capsuleWidth - signWidth) / 2 / per;
    const none = (capsuleWidth + signWidth) / 2 / per;
    return Array.from({ length: count }, (_, index) => {
      const under = where.interpolate(tabCoverRange(index, count, full, none));
      const lit = Animated.multiply(under, shown);
      const unlit = lit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
      return { lit, unlit };
    });
  }, [at, drag, shown, count, slot, capsuleWidth, signWidth]);
}

type FaceProps = {
  /** The tab's own drawing, off and on. */
  face: (selected: boolean) => ReactNode;
  cover: TabCover;
  testID?: string;
};

/**
 * A tab's own face in the look (the profile's picture, a mode's icon): the
 * one it has off and the one it has on, laid over each other, each shown
 * as much as the capsule says, as the bar's own icons are. The one on is
 * told the look's dark for its sign.
 */
export function LookFace({ face, cover, testID }: FaceProps) {
  return (
    <View>
      <Animated.View
        style={{ opacity: cover.unlit }}
        testID={testID === undefined ? undefined : `${testID}-off`}
      >
        {face(false)}
      </Animated.View>
      <Animated.View
        style={[styles.over, { opacity: cover.lit }]}
        testID={testID === undefined ? undefined : `${testID}-on`}
      >
        <TabSignLit.Provider value={TAB_LOOK.sign}>{face(true)}</TabSignLit.Provider>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
