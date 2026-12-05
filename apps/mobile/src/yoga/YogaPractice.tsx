import { useMemo, useState } from "react";
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { t } from "../i18n";
import { writeToMuwUrl } from "../nutrition/RecipesView";
import { CategoryTile, PoseFigure } from "../stretch/CategoryTile";
import { ExercisePage } from "../stretch/ExercisePage";
import type { Exercise } from "../stretch/exercises";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { ClassesList } from "./classes/ClassesList";
import { YOGA_CLASSES_ON } from "./classes/classesOn";
import { CoursesPage } from "./CoursesPage";
import { PracticePage } from "./PracticePage";
import {
  asCategory,
  faceOfPractice,
  GROUP_TINT,
  type Practice,
  PRACTICE_GROUPS,
  type PracticeGroup,
  practicesOf,
  yogaPoses,
} from "./practices";
import { groupTitle, lengthsLine, levelHint, practiceName } from "./practiceText";
import { YOGA } from "./useYogaWeek";

/** What «Practice» shows: its parts, in the selector's order. */
export type PracticePart = "practices" | "courses" | "classes" | "poses";

/** «Classes» comes only with the live classes on (TASK-548, ADR-0432). */
function partsShown(): readonly PracticePart[] {
  return YOGA_CLASSES_ON
    ? ["practices", "courses", "classes", "poses"]
    : ["practices", "courses", "poses"];
}

/** How tall the figure of a pose's tile is, in points. */
const POSE_FIGURE = 56;

function partName(part: PracticePart): string {
  return part === "practices"
    ? t("Practices")
    : part === "courses"
      ? t("Courses")
      : part === "classes"
        ? t("Classes")
        : t("Poses");
}

/** What a group says beside its title: how many it has; the levels, the
 * lengths they come in. */
function groupHint(group: PracticeGroup, practices: readonly Practice[]): string {
  return group === "level" ? lengthsLine(practices[0]) : String(practices.length);
}

/**
 * «Write to MuW»: the phone's mail app on a new message to MuW. A phone with
 * no mail app set up opens nothing: there is nothing to say about it here.
 */
function WriteToMuw({
  style,
  textStyle,
}: {
  style: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
}) {
  return (
    <Tap
      style={style}
      onPress={() => {
        void Linking.openURL(writeToMuwUrl(t("Working with MuW"))).catch(() => {});
      }}
      accessibilityRole="link"
      testID="yoga-write"
    >
      <Text style={textStyle}>{t("Write to MuW")}</Text>
    </Tap>
  );
}

/**
 * «Practice», the page of the Yoga mode between «Today» and «Explore»
 * (TASK-531 part B3, ADR-0426, the sketch the user approved on 2026-12-02):
 * a selector Practices · Courses · Poses over the page. «Practices» has the
 * goals, the times of the day and the levels, each group in its colour; a
 * touch opens the practice's page. «Poses» has every yoga pose with its
 * figure; a touch opens the pose's page. «Courses» has the courses in
 * progress and then all nine, each opening its page (TASK-531 part C).
 *
 * Under the practices and the courses, a line for yoga teachers with «Write
 * to MuW» (the user's ask and texts of 2026-12-03): the phone's mail app on
 * a new message, as the chefs' line of «Recipes». Nothing is sent by MuW.
 *
 * With the live classes on, «Classes» between «Courses» and «Poses»: the
 * free classes of the teachers MuW approved (TASK-548 part B, ADR-0432).
 * On «Classes» the line for the teachers comes first, in a box that stands
 * out, and not at the foot (the user's ask of 2026-12-05, TASK-548 part D3).
 */
export function YogaPractice({
  first = "practices",
  fetchFn,
}: {
  first?: PracticePart;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
}) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const parts = partsShown();
  const [part, setPart] = useState<PracticePart>(
    parts.includes(first) ? first : "practices",
  );
  const [open, setOpen] = useState<string | null>(null);
  const [pose, setPose] = useState<Exercise | null>(null);
  const poses = useMemo(() => yogaPoses(), []);
  return (
    <View style={[styles.page, underHeader]} testID="yoga-practice">
      <ScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t("Yoga")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Practice")}
          </Text>
        </View>
        <View
          style={styles.selector}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("Practice")}
          testID="yoga-parts"
        >
          {parts.map((one) => {
            const on = one === part;
            return (
              <Tap
                key={one}
                style={[styles.part, on && styles.partOn]}
                onPress={() => setPart(one)}
                accessibilityRole="radio"
                accessibilityLabel={partName(one)}
                accessibilityState={{ checked: on }}
                testID={`yoga-part-${one}`}
              >
                <Text style={[styles.partText, on && styles.partTextOn]}>
                  {partName(one)}
                </Text>
              </Tap>
            );
          })}
        </View>

        {part === "practices" &&
          PRACTICE_GROUPS.map((group) => {
            const practices = practicesOf(group);
            const tint = color.stretch[GROUP_TINT[group]];
            return (
              <View key={group} style={styles.group} testID={`yoga-group-${group}`}>
                <View style={styles.groupTitle}>
                  <Text
                    style={[styles.groupName, { color: tint }]}
                    accessibilityRole="header"
                  >
                    {groupTitle(group)}
                  </Text>
                  <Text style={styles.groupHint}>{groupHint(group, practices)}</Text>
                </View>
                {group === "level" ? (
                  // A row for each level: its name and what it is.
                  <View style={styles.rows}>
                    {practices.map((practice) => (
                      <Tap
                        key={practice.key}
                        style={styles.level}
                        onPress={() => setOpen(practice.key)}
                        accessibilityRole="button"
                        accessibilityLabel={`${practiceName(practice.key)}, ${levelHint(practice.level)}`}
                        testID={`yoga-tile-${practice.key}`}
                      >
                        <Text style={styles.levelName}>
                          {practiceName(practice.key)}
                        </Text>
                        <Text style={[styles.levelHint, { color: tint }]}>
                          {levelHint(practice.level)}
                        </Text>
                      </Tap>
                    ))}
                  </View>
                ) : (
                  <View style={styles.grid}>
                    {practices.map((practice) => (
                      <View key={practice.key} style={styles.third}>
                        <CategoryTile
                          of={asCategory(practice)}
                          face={faceOfPractice(practice)}
                          title={practiceName(practice.key) ?? ""}
                          detail={lengthsLine(practice)}
                          tint={tint}
                          onPress={() => setOpen(practice.key)}
                          testID={`yoga-tile-${practice.key}`}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}

        {part === "courses" && <CoursesPage activity={YOGA} />}

        {part === "classes" && (
          <View style={styles.teachersBox} testID="yoga-teachers-top">
            <Text style={styles.teachersText}>
              {t("Are you a yoga teacher? Write to us to hold your classes in MuW.")}
            </Text>
            <WriteToMuw style={styles.writeStrong} textStyle={styles.writeStrongText} />
          </View>
        )}

        {part === "classes" && <ClassesList fetchFn={fetchFn} />}

        {part === "poses" && (
          <View style={styles.group} testID="yoga-poses">
            <Text style={styles.count}>
              {t("{count} poses", { count: poses.length })}
            </Text>
            <View style={styles.grid}>
              {poses.map((exercise) => (
                <View key={exercise.key} style={styles.third}>
                  <Tap
                    style={styles.pose}
                    onPress={() => setPose(exercise)}
                    accessibilityRole="button"
                    accessibilityLabel={t(exercise.name)}
                    testID={`yoga-pose-${exercise.key}`}
                  >
                    <View style={styles.stage}>
                      <PoseFigure exercise={exercise} height={POSE_FIGURE} />
                    </View>
                    <Text style={styles.poseName} numberOfLines={2}>
                      {t(exercise.name)}
                    </Text>
                  </Tap>
                </View>
              ))}
            </View>
          </View>
        )}

        {(part === "practices" || part === "courses") && (
          <View style={styles.foot} testID="yoga-teachers">
            <Text style={styles.footText}>
              {t(
                "Are you a yoga teacher? Write to us to hold paid online classes in MuW.",
              )}
            </Text>
            <WriteToMuw style={styles.write} textStyle={styles.writeText} />
          </View>
        )}
      </ScrollView>
      {open !== null && (
        <PracticePage key={open} practiceKey={open} onClose={() => setOpen(null)} />
      )}
      {pose !== null && (
        <ExercisePage
          exercise={pose}
          tint={color.stretch.body}
          onClose={() => setPose(null)}
        />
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
    gap: space.xl,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  names: {
    gap: space.xs / 2,
  },
  sport: {
    color: color.textMuted,
    fontSize: fontSize.small,
    letterSpacing: tracking.label / 3,
    textTransform: "uppercase",
  },
  title: {
    ...font.title,
    color: color.text,
  },
  selector: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  part: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  partOn: {
    backgroundColor: color.accent,
  },
  partText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  partTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
  },
  group: {
    gap: space.md,
  },
  groupTitle: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  groupName: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.heading,
  },
  groupHint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -space.xs,
    rowGap: space.sm,
  },
  third: {
    width: "33.333%",
    paddingHorizontal: space.xs,
  },
  rows: {
    gap: space.sm,
  },
  level: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  levelName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  levelHint: {
    flexShrink: 1,
    fontSize: fontSize.small,
    textAlign: "right",
  },
  count: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  foot: {
    gap: space.md,
    alignItems: "flex-start",
  },
  footText: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  write: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  writeText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // The teachers' line on «Classes»: first, in a box that stands out.
  teachersBox: {
    gap: space.md,
    alignItems: "flex-start",
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: color.accent,
    backgroundColor: color.surface,
  },
  teachersText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  writeStrong: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  writeStrongText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  // As tall as the tallest of its row: a name on two lines beside one on one.
  pose: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  stage: {
    height: POSE_FIGURE + space.md,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  poseName: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
