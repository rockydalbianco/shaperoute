import { StyleSheet, View } from "react-native";

import { color, type Palette } from "../theme/tokens";

/** The tints a recipe's card and cover can have (`color.dish`). */
export type DishTint = keyof Palette["dish"];

/** What the dish is served in or on: the shape the figure draws. */
export type DishKind = "bowl" | "plate" | "toast" | "pan";

/** How a recipe looks in the list and on its cover. */
export type DishLook = { readonly tint: DishTint; readonly kind: DishKind };

/**
 * The look of each of MuW's recipes, by its id (TASK-489 part L). Two
 * cards side by side in the list never have the same tint. A recipe that
 * is not here yet takes `PLAIN_LOOK`.
 */
export const DISH_LOOKS: { readonly [id: string]: DishLook } = {
  "porridge-banana-walnuts": { tint: "amber", kind: "bowl" },
  "greek-yogurt-berries-granola": { tint: "plum", kind: "bowl" },
  "scrambled-eggs-wholemeal-toast": { tint: "sand", kind: "toast" },
  "pasta-tomato": { tint: "tomato", kind: "plate" },
  "rice-salad": { tint: "leaf", kind: "bowl" },
  "chicken-rice-broccoli": { tint: "amber", kind: "plate" },
  "salmon-potatoes-green-beans": { tint: "sea", kind: "plate" },
  "lentil-soup": { tint: "sand", kind: "bowl" },
  "courgette-frittata": { tint: "leaf", kind: "pan" },
  "couscous-chickpeas-vegetables": { tint: "plum", kind: "bowl" },
  "caprese-bread": { tint: "tomato", kind: "plate" },
  "hummus-pita-carrots": { tint: "amber", kind: "bowl" },
};

export const PLAIN_LOOK: DishLook = { tint: "sand", kind: "plate" };

/** The look of the recipe `id`. */
export function dishLookOf(id: string): DishLook {
  return DISH_LOOKS[id] ?? PLAIN_LOOK;
}

type Props = {
  kind: DishKind;
  /** The side of the square it is drawn in, in points. */
  size: number;
  testID?: string;
};

/**
 * The figure of a dish (TASK-489 part L): a plate, a bowl, a slice of
 * toast or a pan seen from above, drawn with plain views in the colour of
 * the text, lighter where it is filled. No photo: the recipes are MuW's
 * own and nobody has cooked them for a camera. A picture only, so screen
 * readers pass it by; the name of the dish is written beside it.
 */
export function DishFigure({ kind, size, testID }: Props) {
  const line = Math.max(2, Math.round(size / 24));
  const round = (side: number) => ({
    width: side,
    height: side,
    borderRadius: side / 2,
  });
  return (
    <View
      style={[styles.figure, { width: size, height: size }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
    >
      {kind === "toast" && (
        <View
          style={[
            styles.line,
            styles.centre,
            {
              width: size * 0.78,
              height: size * 0.7,
              borderWidth: line,
              borderRadius: size * 0.2,
            },
          ]}
        >
          <View style={[styles.fill, round(size * 0.3)]} />
        </View>
      )}
      {kind === "pan" && (
        <View style={styles.pan}>
          <View
            style={[
              styles.line,
              styles.centre,
              round(size * 0.72),
              { borderWidth: line },
            ]}
          >
            <View style={[styles.fill, round(size * 0.46)]} />
          </View>
          <View
            style={[
              styles.handle,
              { width: size * 0.26, height: line * 2, borderRadius: line },
            ]}
          />
        </View>
      )}
      {(kind === "plate" || kind === "bowl") && (
        <View
          style={[styles.line, styles.centre, round(size * 0.9), { borderWidth: line }]}
        >
          {kind === "plate" ? (
            <View style={[styles.line, styles.centre, styles.thin, round(size * 0.58)]}>
              <View style={[styles.fill, round(size * 0.26)]} />
            </View>
          ) : (
            <View style={[styles.fill, round(size * 0.62)]} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  figure: {
    alignItems: "center",
    justifyContent: "center",
  },
  centre: {
    alignItems: "center",
    justifyContent: "center",
  },
  line: {
    borderColor: color.text,
  },
  thin: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    opacity: 0.7,
  },
  // What is in the dish: the text's colour, let through.
  fill: {
    backgroundColor: color.text,
    opacity: 0.35,
  },
  pan: {
    flexDirection: "row",
    alignItems: "center",
  },
  handle: {
    backgroundColor: color.text,
  },
});
