import type { YogaClass } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { whenLabel } from "../../groupRuns/GroupRunsRow";
import { t } from "../../i18n";
import { useFollowsDoor } from "../../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { fetchMyYogaClasses, yourClass } from "./classesApi";
import { ClassPage, joinClass, teacherLine } from "./ClassPage";

type Props = {
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «Your class» on «Today» (TASK-548 part B, ADR-0432): the nearest live
 * class booked, with «Join» from 15 minutes before the start; a cancelled
 * one says so. Nothing without an account or without a class booked.
 */
export function YourClass({ fetchFn }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [lesson, setLesson] = useState<YogaClass | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchMyYogaClasses(apiUrl, token, { fetchFn }).then((outcome) => {
      // A class that cannot be read is no class to show: «Today» stays as it is.
      if (live && outcome.kind === "ok") {
        setLesson(yourClass(outcome.value));
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, fetchFn]);

  if (token === null || lesson === null) {
    return null;
  }
  const cancelled = lesson.status === "cancelled";
  return (
    <View style={styles.card} testID="yoga-your-class">
      <Tap
        style={styles.words}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${t("Your class")}: ${lesson.title}, ${whenLabel(lesson.starts_at)}`}
        testID="yoga-your-class-see"
      >
        <Text style={styles.over}>{t("Your class")}</Text>
        <Text style={styles.name}>{lesson.title}</Text>
        <Text style={styles.muted}>
          {whenLabel(lesson.starts_at)} · {teacherLine(lesson)}
        </Text>
        {cancelled ? (
          <Text style={styles.cancelled}>{t("This class was cancelled")}</Text>
        ) : (
          lesson.link === null &&
          lesson.status === "upcoming" && (
            <Text style={styles.muted}>
              {t("The link opens 15 minutes before the start")}
            </Text>
          )
        )}
      </Tap>
      {lesson.link !== null && (
        <Tap
          style={styles.join}
          onPress={() => joinClass(lesson.link ?? "")}
          accessibilityRole="link"
          accessibilityLabel={`${t("Join")}, ${lesson.title}`}
          testID="yoga-your-class-join"
        >
          <Text style={styles.joinText}>{t("Join")}</Text>
        </Tap>
      )}
      {open && (
        <ClassPage
          lesson={lesson}
          onChanged={setLesson}
          onClose={() => {
            setOpen(false);
            // A seat given back on the page: no class of one's own any more.
            setLesson((now) => (now?.i_booked === true ? now : null));
          }}
          fetchFn={fetchFn}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  over: {
    color: color.accent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  cancelled: {
    color: color.error,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  join: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  joinText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
