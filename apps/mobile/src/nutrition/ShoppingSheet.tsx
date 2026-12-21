import { useState } from "react";
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t, tLater } from "../i18n";
import type { Language } from "../i18n/languages";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { NutritionSheet } from "./AddFoodSheet";
import { type LocalDay, weekdayOf } from "./localDay";
import type { WeekPlan } from "./plan";
import {
  amountText,
  daysOf,
  shareText,
  shoppingItems,
  type Span,
  withTickedLast,
} from "./shoppingList";
import { loadTicks, saveTicks, toggled } from "./shoppingTicks";

type Props = {
  visible: boolean;
  plan: WeekPlan;
  /** The phone's day, now: «From today» and the week of the ticks. */
  today: LocalDay;
  language: Language;
  units: Units;
  onClose: () => void;
  /** The phone's share sheet; the tests give their own. */
  share?: (content: { message: string }) => Promise<unknown>;
};

// In English; shown with t() in the app's language.
const SPANS: readonly { span: Span; label: string }[] = [
  { span: "week", label: tLater("Whole week") },
  { span: "today", label: tLater("From today") },
];

const BOX = 24;

/**
 * «Shopping list» (TASK-637): the foods of «My plan» added up, the whole
 * week first or from today to Sunday, alphabetical, ticked at the bottom;
 * the ticks stay on the phone until Monday. «Share» sends what is still to
 * buy as text, through the phone's own sheet.
 */
export function ShoppingSheet({ visible, ...props }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={props.onClose} testID="shopping-sheet">
      {visible && <List {...props} />}
    </NutritionSheet>
  );
}

function List({
  plan,
  today,
  language,
  units,
  onClose,
  share = (content) => Share.share(content),
}: Omit<Props, "visible">) {
  const [span, setSpan] = useState<Span>("week");
  // Read each time the sheet opens: on Monday they are gone.
  const [ticked, setTicked] = useState(() => loadTicks(today));

  const items = shoppingItems(plan, daysOf(span, weekdayOf(today)), language);
  const title = t("Shopping list");
  const text = shareText(title, items, ticked, units, language);

  function tick(key: string) {
    const next = toggled(ticked, key);
    setTicked(next);
    saveTicks(next, today);
  }

  return (
    <View style={styles.list}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.spans} accessibilityRole="radiogroup">
        {SPANS.map((one) => (
          <Tap
            key={one.span}
            style={[styles.span, one.span === span && styles.spanOn]}
            onPress={() => setSpan(one.span)}
            accessibilityRole="radio"
            accessibilityState={{ checked: one.span === span }}
            testID={`shopping-span-${one.span}`}
          >
            <Text style={styles.spanText}>{t(one.label)}</Text>
          </Tap>
        ))}
      </View>

      {items.length === 0 ? (
        <Text style={styles.empty} testID="shopping-empty">
          {span === "week"
            ? t("Nothing to buy: your plan is empty.")
            : t("Nothing to buy from today to Sunday.")}
        </Text>
      ) : (
        <ScrollView style={styles.items} contentContainerStyle={styles.itemsIn}>
          {withTickedLast(items, ticked).map((item) => {
            const done = ticked.has(item.key);
            const amount = amountText(item.grams, units, language);
            return (
              <Tap
                key={item.key}
                style={styles.item}
                onPress={() => tick(item.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={`${item.name}, ${amount}`}
                testID={`shopping-item-${item.key}`}
              >
                <View style={[styles.box, done && styles.boxOn]}>
                  {done && <View style={styles.tick} />}
                </View>
                <Text style={[styles.name, done && styles.done]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.amount, done && styles.done]}>{amount}</Text>
              </Tap>
            );
          })}
        </ScrollView>
      )}

      <Text style={styles.small}>
        {t("Added up from your plan as you wrote it. Ticks clear on Monday.")}
      </Text>
      <View style={styles.buttons}>
        <Tap
          style={[gymStyles.button, text === null && styles.off]}
          onPress={() => {
            if (text !== null) {
              void share({ message: text });
            }
          }}
          disabled={text === null}
          accessibilityRole="button"
          accessibilityState={{ disabled: text === null }}
          testID="shopping-share"
        >
          <Text style={gymStyles.buttonText}>{t("Share")}</Text>
        </Tap>
        <Tap
          style={gymStyles.button}
          onPress={onClose}
          accessibilityRole="button"
          testID="shopping-done"
        >
          <Text style={gymStyles.buttonText}>{t("Done")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  spans: {
    flexDirection: "row",
    gap: space.xs,
  },
  span: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // The span chosen: a stronger edge, as the day of «My plan».
  spanOn: {
    borderWidth: 2,
    borderColor: color.text,
    backgroundColor: color.surfaceRaised,
  },
  spanText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  items: {
    flexShrink: 1,
  },
  itemsIn: {
    gap: space.xs,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
  },
  box: {
    width: BOX,
    height: BOX,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: color.textMuted,
  },
  boxOn: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  // A tick drawn with two edges of a turned box.
  tick: {
    width: BOX / 4,
    height: BOX / 2,
    marginTop: -BOX / 12,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: color.background,
    transform: [{ rotate: "45deg" }],
  },
  name: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  amount: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.medium,
  },
  done: {
    color: color.textMuted,
    textDecorationLine: "line-through",
  },
  empty: {
    ...font.body,
    color: color.textMuted,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  off: {
    opacity: 0.4,
  },
});
