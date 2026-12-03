import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { NutritionSheet } from "./AddFoodSheet";
import { OPEN_FOOD_FACTS_SITE } from "./openFoodFacts";
import { FOOD_PHOTO_ON } from "./photo/foodPhotoOn";

/** Where the amounts of MuW's estimate come from (part J): the pages read
 * on 2026-11-24, named as they name themselves. */
export const ESTIMATE_SOURCES = [
  {
    name: "NHS · Calories and weight loss",
    url: "https://www.nhs.uk/better-health/lose-weight/calorie-counting/",
    testID: "how-nhs-calories",
  },
  {
    name: "NHS · Losing weight: getting started, week 1",
    url: "https://assets.nhs.uk/tools/download-panels/data/weight-loss/pdf/wlp1.pdf",
    testID: "how-nhs-plan",
  },
] as const;

/** Where the lowest goal weight comes from (part K1): the pages read on
 * 2026-11-27, named as they name themselves. */
export const WEIGHT_SOURCES = [
  {
    name: "WHO · Underweight among adults, BMI < 18.5",
    url: "https://www.who.int/data/gho/indicator-metadata-registry/imr-details/4804",
    testID: "how-who-underweight",
  },
  {
    name: "CDC · Adult BMI Categories",
    url: "https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html",
    testID: "how-cdc-bmi",
  },
] as const;

type Props = {
  visible: boolean;
  onClose: () => void;
};

/**
 * «How we calculate» (TASK-489 part B, ADR-0397): where every number of
 * «Nutrition» comes from, in words the user approved on 2026-11-23. The
 * foods' numbers are USDA's (FoodData Central, SR Legacy, April 2018: the
 * table of foodTable.ts) or the user's own; the energy used is an estimate
 * from published equations, or Apple Health's when it has the day. It says
 * again that MuW gives no diets, and that what is written here stays on the
 * phone: only a barcode the user looks up goes out, to Open Food Facts
 * (part G; the sentence changed with the user's yes on 2026-11-23). Since
 * part K1 it says what the weigh-ins change and where the lowest goal
 * weight comes from.
 */
export function HowWeCalculate({ visible, onClose }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="how-we-calculate">
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t("How we calculate")}
        </Text>
        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="how-we-calculate-close"
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading} accessibilityRole="header">
          {t("Food@@numbers")}
        </Text>
        <Text style={styles.text}>
          {t(
            "Calories of the foods in the list come from USDA FoodData Central (SR Legacy, April 2018), a public-domain food composition table. Your own foods use the numbers you wrote.",
          )}
        </Text>
        {/* Their licence asks to name it and them, with a link (part G). */}
        <Text style={styles.text}>
          {t(
            "Products found by barcode contain data from Open Food Facts, available under the Open Database License. They are kept apart from the USDA list.",
          )}
        </Text>
        <Tap
          style={styles.link}
          onPress={() => void Linking.openURL(OPEN_FOOD_FACTS_SITE).catch(() => {})}
          accessibilityRole="link"
          testID="how-open-food-facts"
        >
          <Text style={styles.linkText}>openfoodfacts.org</Text>
        </Tap>
        {/* «Add from a photo» (part M): said only where it can be done. */}
        {FOOD_PHOTO_ON && (
          <Text style={styles.text} testID="how-food-photo">
            {t(
              "Foods added from a photo are suggested by an AI model on MuW's server: it proposes foods from the list and grams, and it can be wrong. The calories are worked out by the app from the food list, as for any other food.",
            )}
          </Text>
        )}
        <Text style={styles.heading} accessibilityRole="header">
          {t("Energy you use")}
        </Text>
        <Text style={styles.text}>
          {t(
            "At rest: the Mifflin-St Jeor equation, from the body data in your profile. Activities: ACSM equations and the 2024 Compendium of Physical Activities. On days when Apple Health has your active energy, that number is used instead.",
          )}
        </Text>
        <Text style={styles.heading} accessibilityRole="header">
          {t("MuW's estimate of a daily target (demo)")}
        </Text>
        <Text style={styles.text}>
          {t(
            "A usual day is the average of what you used in your last seven days. To lose weight MuW takes 600 kcal a day off it, the amount the NHS gives, only for adults with a body mass index of 25 or more, and never below 1,400 kcal a day for women or 1,900 for men (NHS 12-week weight loss plan). To gain weight MuW suggests no number. Sources read on 24 November 2026. MuW is not made by health professionals: better to write your own number, or your dietitian's.",
          )}
        </Text>
        {ESTIMATE_SOURCES.map((source) => (
          <Tap
            key={source.url}
            style={styles.link}
            onPress={() => void Linking.openURL(source.url)}
            accessibilityRole="link"
            testID={source.testID}
          >
            <Text style={styles.linkText}>{source.name}</Text>
          </Tap>
        ))}
        <Text style={styles.heading} accessibilityRole="header">
          {t("Weight and your goal")}
        </Text>
        <Text style={styles.text}>
          {t(
            "The latest weigh-in becomes your weight in Settings: from that day on MuW uses it for your energy at rest and your activities. The percent is the change divided by your starting weight. A goal weight can't be below a body mass index of 18.5, the threshold for underweight in adults used by the World Health Organization and the US CDC (pages read on 27 November 2026), and there are no weight goals under 18. MuW is not made by health professionals: this is not medical advice.",
          )}
        </Text>
        {WEIGHT_SOURCES.map((source) => (
          <Tap
            key={source.url}
            style={styles.link}
            onPress={() => void Linking.openURL(source.url)}
            accessibilityRole="link"
            testID={source.testID}
          >
            <Text style={styles.linkText}>{source.name}</Text>
          </Tap>
        ))}
        <Text style={styles.heading} accessibilityRole="header">
          {t("Estimates")}
        </Text>
        <Text style={styles.text}>
          {t(
            "Real values change with the product, the recipe and the person. MuW does not provide diets or medical advice.",
          )}
        </Text>
        <Text style={styles.small}>
          {t(
            FOOD_PHOTO_ON
              ? "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts, and a photo you add food from goes to MuW's server, which deletes it after reading it."
              : "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.",
          )}
        </Text>
      </ScrollView>
    </NutritionSheet>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    ...font.heading,
    flexShrink: 1,
    color: color.text,
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMark: {
    ...font.body,
    color: color.textMuted,
  },
  scroll: {
    flexShrink: 1,
  },
  heading: {
    ...font.cardTitle,
    color: color.text,
    marginTop: space.md,
  },
  text: {
    ...font.body,
    color: color.textMuted,
    marginTop: space.xs,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
  small: {
    ...font.small,
    color: color.textMuted,
    marginVertical: space.lg,
  },
});
