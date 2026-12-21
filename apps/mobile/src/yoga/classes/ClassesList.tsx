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
import { classProblem, fetchYogaClasses, fetchYogaTeacherMe } from "./classesApi";
import { ClassForm } from "./ClassForm";
import { ClassPage, classLine, seatsLine, teacherLine } from "./ClassPage";

type Props = {
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «Classes» on «Practice» (TASK-548 part B, ADR-0432): the free live classes
 * of the yoga teachers MuW approved, the nearest first; a touch opens the
 * class's page, with «Book». Signed out there is nothing to ask: the API
 * shows classes only to an account. A teacher MuW approved has «New class»
 * on top (part C).
 */
export function ClassesList({ fetchFn }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [classes, setClasses] = useState<YogaClass[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState<YogaClass | null>(null);
  const [teacher, setTeacher] = useState(false);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void (async () => {
      const outcome = await fetchYogaClasses(apiUrl, token, { fetchFn });
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setClasses(outcome.value.classes);
        setProblem(null);
      } else {
        setProblem(classProblem(outcome));
      }
      // Then whether this account may publish: no answer, no «New class».
      const me = await fetchYogaTeacherMe(apiUrl, token, { fetchFn });
      if (live) {
        setTeacher(me.kind === "ok" && me.value.teacher);
      }
    })();
    return () => {
      live = false;
    };
  }, [apiUrl, token, fetchFn]);

  /** A class changed on its page: booked, a seat given back. */
  const changed = (lesson: YogaClass) => {
    setClasses(
      (now) => now?.map((one) => (one.id === lesson.id ? lesson : one)) ?? null,
    );
    setOpen((now) => (now?.id === lesson.id ? lesson : now));
  };

  /** A class just published: in the list by its time. */
  const published = (lesson: YogaClass) => {
    setWriting(false);
    setClasses((now) =>
      [...(now ?? []), lesson].sort((a, b) =>
        a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : 0,
      ),
    );
  };

  const shown = token === null ? [] : classes;
  return (
    <View style={styles.list} testID="yoga-classes">
      <View style={styles.names}>
        <Text style={styles.heading} accessibilityRole="header">
          {t("Live classes")}
        </Text>
        <Text style={styles.muted}>{t("Live classes are for adults (18+).")}</Text>
      </View>
      {teacher && token !== null && (
        <Tap
          style={styles.write}
          onPress={() => setWriting(true)}
          accessibilityRole="button"
          testID="yoga-classes-new"
        >
          <Text style={styles.writeText}>{t("New class")}</Text>
        </Tap>
      )}
      {problem !== null && (
        <Text style={styles.problem} testID="yoga-classes-problem">
          {problem}
        </Text>
      )}
      {token === null && (
        <View style={styles.empty} testID="yoga-classes-signed-out">
          <Text style={styles.emptyText}>{t("Log in to book a live class.")}</Text>
        </View>
      )}
      {token !== null && shown !== null && shown.length === 0 && problem === null && (
        <View style={styles.empty} testID="yoga-classes-empty">
          <Text style={styles.emptyText}>{t("No classes yet")}</Text>
        </View>
      )}
      {(shown ?? []).map((lesson) => (
        <Tap
          key={lesson.id}
          style={styles.card}
          onPress={() => setOpen(lesson)}
          accessibilityRole="button"
          accessibilityLabel={`${lesson.title}, ${whenLabel(lesson.starts_at)}, ${teacherLine(lesson)}`}
          testID={`yoga-class-${lesson.id}`}
        >
          <View style={styles.top}>
            <Text style={styles.free}>{t("Free class")}</Text>
            {lesson.i_booked && lesson.status !== "cancelled" && (
              <Text style={styles.booked}>{t("Booked")}</Text>
            )}
          </View>
          <Text style={styles.title}>{lesson.title}</Text>
          <Text style={styles.line}>{whenLabel(lesson.starts_at)}</Text>
          <Text style={styles.muted}>{teacherLine(lesson)}</Text>
          <Text style={styles.muted}>{classLine(lesson)}</Text>
          <Text style={[styles.muted, lesson.seats_left === 0 && styles.full]}>
            {seatsLine(lesson)}
          </Text>
        </Tap>
      ))}
      {writing && (
        <ClassForm
          onSaved={published}
          onClose={() => setWriting(false)}
          fetchFn={fetchFn}
        />
      )}
      {open !== null && (
        <ClassPage
          key={open.id}
          lesson={open}
          onChanged={changed}
          onClose={() => setOpen(null)}
          fetchFn={fetchFn}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space.md,
  },
  write: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  writeText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  names: {
    gap: space.xs,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  empty: {
    minHeight: space.xxl * 3,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  card: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.sm,
  },
  free: {
    color: color.accent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  booked: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  line: {
    color: color.text,
    fontSize: fontSize.small,
  },
  full: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
