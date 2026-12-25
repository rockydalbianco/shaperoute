import { useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { Segmented } from "../screens/Segmented";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color, font, MIN_TAP_SIZE, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { AddFoodDock } from "./day/AddFoodDock";
import { DayPage, type DayPageHandle } from "./day/DayPage";
import { DIARY_CSV_ON } from "./diaryCsvOn";
import { DiarySendSheet } from "./DiarySendSheet";
import { DiaryView } from "./DiaryView";
import { HowWeCalculate } from "./HowWeCalculate";
import type { LocalDay } from "./localDay";
import { NUTRITION_LOOK_ON } from "./nutritionLookOn";
import { NutritionWelcome } from "./NutritionWelcome";
import { PlanView } from "./PlanView";
import { RecipesView } from "./RecipesView";
import { useNutrition } from "./useNutrition";
import { useToday } from "./useToday";

type Props = {
  /** The phone's day, now; a test gives its own. */
  today?: LocalDay;
  /** «Log in», for «Add from a photo» without an account (part M): where
   * the app has the account. Left out, the words alone. */
  onLogIn?: () => void;
};

/**
 * «Nutrition» (TASK-489 part B, ADR-0397): the page where the user writes
 * what they eat and sees its calories. The first time it shows its door
 * (NutritionWelcome.tsx, part J), with «Before you start» as its second
 * step, and nothing else; after it, three views: «Diary», what
 * was eaten on a day, «My plan», the week the user wrote, and «Recipes»,
 * the dishes MuW wrote (RecipesView.tsx, part L). One line
 * stays at the bottom: every number is an estimate, and MuW gives no diets;
 * «How we calculate» says where the numbers come from. Under «Diary»,
 * «Send to my dietitian» (TASK-648) makes the week a file the user sends
 * through the phone's share sheet.
 *
 * It takes no props it needs: the sport panel opens it in a page of its
 * own (NutritionTile.tsx) and the «Food» tab of the training mode mounts
 * it as it is (TASK-490 D). Nothing it shows leaves the phone, but for
 * the file the user sends (ADR-0397 precisazione 15).
 *
 * With NUTRITION_LOOK_ON (TASK-694, ADR-0502) «Diary» is the new page
 * (day/DayPage.tsx), and its yellow «Add food» stays docked at the foot,
 * outside what scrolls. Off, the page is the one of before.
 */
export function NutritionPage({ today, onLogIn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const { settings } = useNutrition();
  const [view, setView] = useState<"diary" | "plan" | "recipes">("diary");
  const [how, setHow] = useState(false);
  const [send, setSend] = useState(false);
  // The door (part J): the first time, and again from «How it works». It
  // stays until its last step, though the rules are read on the way.
  const [door, setDoor] = useState(!settings.noticeSeen);
  const day = useToday(today);
  // The new «Diary» (TASK-694), and its button at the foot of the page: as
  // tall as it comes out, the tab bar's room in it.
  const dayPage = useRef<DayPageHandle>(null);
  const [dock, setDock] = useState(0);
  const docked = NUTRITION_LOOK_ON && !door && view === "diary";
  const foot = docked ? Math.max(dock, barRoom) : barRoom;
  const page = (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + foot }]}
      keyboardShouldPersistTaps="handled"
      testID="nutrition-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Nutrition")}
      </Text>
      {door ? (
        <NutritionWelcome onDone={() => setDoor(false)} />
      ) : (
        <>
          <Segmented
            options={[
              { value: "diary", label: t("Diary") },
              { value: "plan", label: t("My plan") },
              { value: "recipes", label: t("Recipes") },
            ]}
            value={view}
            onChange={setView}
            oneLine
            pageTabs
          />
          {view === "diary" &&
            (NUTRITION_LOOK_ON ? (
              <DayPage today={day} onLogIn={onLogIn} handle={dayPage} />
            ) : (
              <DiaryView today={day} onLogIn={onLogIn} />
            ))}
          {view === "plan" && <PlanView today={day} />}
          {view === "recipes" && <RecipesView today={day} />}
          <View>
            <Text style={styles.small}>
              {t("Estimates only. MuW does not provide diets or medical advice.")}
            </Text>
            {DIARY_CSV_ON && view === "diary" && (
              <Tap
                style={styles.link}
                onPress={() => setSend(true)}
                accessibilityRole="button"
                testID="nutrition-send-dietitian"
              >
                <Text style={styles.linkText}>{t("Send to my dietitian")}</Text>
              </Tap>
            )}
            <Tap
              style={styles.link}
              onPress={() => setHow(true)}
              accessibilityRole="button"
              testID="nutrition-how"
            >
              <Text style={styles.linkText}>{t("How we calculate")}</Text>
            </Tap>
            <Tap
              style={styles.link}
              onPress={() => setDoor(true)}
              accessibilityRole="button"
              testID="nutrition-how-it-works"
            >
              <Text style={styles.linkText}>{t("How it works")}</Text>
            </Tap>
          </View>
          <HowWeCalculate visible={how} onClose={() => setHow(false)} />
          {DIARY_CSV_ON && (
            <DiarySendSheet visible={send} today={day} onClose={() => setSend(false)} />
          )}
        </>
      )}
    </ScrollView>
  );
  if (!NUTRITION_LOOK_ON) {
    return page;
  }
  return (
    <View style={styles.page}>
      {page}
      {docked && (
        <AddFoodDock onPress={() => dayPage.current?.addFood()} onHeight={setDock} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.small,
    color: color.text,
    textDecorationLine: "underline",
  },
});
