import { StyleSheet, View } from "react-native";

import { color, radius } from "../theme/tokens";
import { tintOver } from "./tint";

/**
 * How much of the colour the glow adds to the page at its middle. Less than
 * the halo of a hero card (`HeroCard`): a page's title and the quieter line
 * under it are both written across the glow, and both keep 4.5:1 on it in
 * every tone at every step (`Glow.test.tsx`).
 */
export const GLOW_SHARE = 0.2;

/** How many discs draw it, each a step stronger than the one around it. */
export const GLOW_RINGS = 8;

/** How far the glow reaches from its middle, in points. */
export const GLOW_RADIUS = 280;

/** Where its middle is: towards the page's first corner, behind the title. */
export const GLOW_MIDDLE = { left: "20%", top: 120 } as const;

type Ring = {
  /** In points. */
  readonly radius: number;
  /** Flat and opaque: the colour over `under`, at this disc's share. */
  readonly colour: string;
};

/**
 * The discs of a glow of `colour` on `under`, the widest and faintest
 * first: the radius falls and the share of the colour rises by equal steps,
 * up to `GLOW_SHARE` in the middle.
 */
export function glowRings(colour: string, under: string): readonly Ring[] {
  return Array.from({ length: GLOW_RINGS }, (_, ring) => ({
    radius: (GLOW_RADIUS * (GLOW_RINGS - ring)) / GLOW_RINGS,
    colour: tintOver(colour, under, (GLOW_SHARE * (ring + 1)) / GLOW_RINGS),
  }));
}

type Props = {
  /** The section's colour: the yellow, in the black-and-yellow look. */
  colour: string;
  testID?: string;
};

/**
 * The glow at the top of a page (TASK-666 part B, ADR-0485; the user's «Sì,
 * vai avanti» of 2026-12-22: the yellow lights the top of a section). Laid
 * first in the page, under everything else: it starts at the page's top
 * edge and fades into the page's own colour.
 *
 * A picture: discs of flat colour one inside the other, no gradient (the
 * app has no drawing library), each the colour over the page a little more
 * than the one around it. It takes no touch and screen readers pass it by.
 */
export function Glow({ colour, testID }: Props) {
  return (
    <View
      style={styles.box}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none"
      testID={testID}
    >
      {glowRings(colour, color.background).map((ring, at) => (
        <View
          key={ring.radius}
          style={[
            styles.ring,
            {
              // Its middle on the glow's: a place in the page's width, and
              // half of itself back from there.
              top: GLOW_MIDDLE.top - ring.radius,
              marginLeft: -ring.radius,
              width: 2 * ring.radius,
              height: 2 * ring.radius,
              backgroundColor: ring.colour,
            },
          ]}
          testID={testID === undefined ? undefined : `${testID}-ring-${at}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // As wide as the page, as high as the glow reaches: what goes past its
  // edges is cut, so the glow never widens the page.
  box: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: GLOW_MIDDLE.top + GLOW_RADIUS,
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    left: GLOW_MIDDLE.left,
    borderRadius: radius.pill,
  },
});
