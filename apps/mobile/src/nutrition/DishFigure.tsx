import { StyleSheet, Text, View } from "react-native";

import { color, font, type Palette, radius, space } from "../theme/tokens";

/** The tints a recipe's card and cover can have (`color.dish`). */
export type DishTint = keyof Palette["dish"];

/** How a recipe looks in the list and on its cover: its tint, and the
 * little figure of the dish, a picture only. */
export type DishLook = { readonly tint: DishTint; readonly figure: string };

/**
 * The look of each of MuW's recipes, by its id (TASK-489 part L, TASK-563). Two
 * cards side by side in the list never have the same tint. The figures are
 * like the meals' in the diary (MealCard.tsx), as on the screens the user
 * approved: no photo, the recipes are MuW's own and nobody has cooked them
 * for a camera. A recipe that is not here yet takes `PLAIN_LOOK`.
 */
export const DISH_LOOKS: { readonly [id: string]: DishLook } = {
  "porridge-banana-walnuts": { tint: "amber", figure: "🥣" },
  "greek-yogurt-berries-granola": { tint: "plum", figure: "🍓" },
  "scrambled-eggs-wholemeal-toast": { tint: "sand", figure: "🍳" },
  "pasta-tomato": { tint: "tomato", figure: "🍝" },
  "rice-salad": { tint: "leaf", figure: "🥗" },
  "chicken-rice-broccoli": { tint: "amber", figure: "🍗" },
  "salmon-potatoes-green-beans": { tint: "sea", figure: "🐟" },
  "lentil-soup": { tint: "sand", figure: "🍲" },
  "courgette-frittata": { tint: "leaf", figure: "🥒" },
  "couscous-chickpeas-vegetables": { tint: "plum", figure: "🥘" },
  "caprese-bread": { tint: "tomato", figure: "🍅" },
  "hummus-pita-carrots": { tint: "amber", figure: "🥕" },
  // TASK-563: the twenty-four added with the first courses, main courses
  // and desserts.
  "wholemeal-pasta-courgettes-prawns": { tint: "sea", figure: "🦐" },
  "pasta-chickpeas": { tint: "amber", figure: "🍜" },
  minestrone: { tint: "leaf", figure: "🥬" },
  "mushroom-risotto": { tint: "sand", figure: "🍄" },
  "barley-salad-feta": { tint: "plum", figure: "🌾" },
  "pumpkin-soup": { tint: "amber", figure: "🎃" },
  "wholemeal-pasta-broccoli-anchovies": { tint: "leaf", figure: "🥦" },
  "spaghetti-clams": { tint: "sea", figure: "🐚" },
  "baked-cod-tomatoes-olives": { tint: "sea", figure: "🐠" },
  "lemon-turkey-salad": { tint: "amber", figure: "🦃" },
  "tofu-vegetable-stir-fry": { tint: "leaf", figure: "🥢" },
  "sea-bass-papillote-potatoes": { tint: "sea", figure: "🍋" },
  "tagliata-rocket-parmesan": { tint: "tomato", figure: "🥩" },
  "eggs-tomato-wholemeal-bread": { tint: "sand", figure: "🥚" },
  "chicken-pepper-skewers": { tint: "amber", figure: "🍢" },
  "octopus-potato-salad": { tint: "plum", figure: "🐙" },
  "baked-apples-walnuts": { tint: "tomato", figure: "🍎" },
  "wholemeal-banana-bread": { tint: "sand", figure: "🍞" },
  "greek-yogurt-cocoa-mousse": { tint: "plum", figure: "🍫" },
  "yogurt-cheesecake-jar": { tint: "tomato", figure: "🍰" },
  "banana-cocoa-nice-cream": { tint: "amber", figure: "🍨" },
  "oat-banana-cookies": { tint: "sand", figure: "🍪" },
  "pear-oat-crumble": { tint: "leaf", figure: "🍐" },
  "chia-cocoa-pudding": { tint: "plum", figure: "🍮" },
};

export const PLAIN_LOOK: DishLook = { tint: "sand", figure: "🍽️" };

/** The look of the recipe `id`. */
export function dishLookOf(id: string): DishLook {
  return DISH_LOOKS[id] ?? PLAIN_LOOK;
}

type Props = {
  /** The dish, as `DishLook.figure` gives it. */
  figure: string;
  /** The side of the square it is drawn in, in points. */
  size: number;
  testID?: string;
};

/**
 * The figure of a dish (TASK-489 part L): on a round plate a shade off its
 * card's tint. A picture only, so screen readers pass it by; the name of
 * the dish is written beside it.
 */
export function DishFigure({ figure, size, testID }: Props) {
  return (
    <View
      style={[styles.figure, { width: size, height: size }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
    >
      <View style={[styles.plate, { borderRadius: size / 2 }]} />
      <Text
        style={{ fontSize: size * FIGURE_SHARE, lineHeight: size * LINE_SHARE }}
        allowFontScaling={false}
      >
        {figure}
      </Text>
    </View>
  );
}

/**
 * A fact of a recipe on its tint (how many it serves, how long it takes):
 * the text's own colour on a shade of the page laid over the tint. The
 * shade is the page's, darker in the dark tone and lighter in the light
 * one, so the text reads on it at least as well as on the tint itself.
 */
export function DishPill({ children }: { children: string }) {
  return (
    <View style={styles.pill}>
      <View style={styles.shade} />
      <Text style={styles.pillText}>{children}</Text>
    </View>
  );
}

/** How much of its plate the figure takes, and the line it sits on. */
const FIGURE_SHARE = 0.54;
const LINE_SHARE = 0.7;

const styles = StyleSheet.create({
  figure: {
    alignItems: "center",
    justifyContent: "center",
  },
  // The plate: the text's colour, let through.
  plate: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.text,
    opacity: 0.16,
  },
  pill: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs / 2,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  shade: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.background,
    opacity: 0.3,
  },
  pillText: {
    ...font.small,
    color: color.text,
  },
});
