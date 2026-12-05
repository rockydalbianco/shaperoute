import type { YogaClass } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import { Linking, Modal, ScrollView, StyleSheet, Text, View } from "react-native";

import type { AccountOutcome } from "../../api/accounts";
import { personPhotoUri } from "../../api/people";
import { whenLabel } from "../../groupRuns/GroupRunsRow";
import { t } from "../../i18n";
import { languageOption } from "../../i18n/languages";
import { Avatar } from "../../profile/Avatar";
import { useFollowsDoor } from "../../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { levelName } from "../practiceText";
import {
  bookYogaClass,
  classProblem,
  fetchYogaClass,
  unbookYogaClass,
} from "./classesApi";

/** «60 min · Gentle · Italiano»: how long, how hard, in which language. */
export function classLine(lesson: YogaClass): string {
  return [
    t("{minutes} min", { minutes: lesson.minutes }),
    levelName(lesson.level),
    languageOption(lesson.language).name,
  ].join(" · ");
}

/** «5 of 8 seats left», or «Class full». */
export function seatsLine(lesson: YogaClass): string {
  return lesson.seats_left === 0
    ? t("Class full")
    : t("{left} of {seats} seats left", {
        left: lesson.seats_left,
        seats: lesson.seats,
      });
}

/** «With ada_yoga». */
export function teacherLine(lesson: YogaClass): string {
  return t("With {name}", { name: lesson.teacher.username });
}

/** The side of the teacher's picture. */
const FACE = 48;

/** Opens the teacher's video call: the phone picks the app for it. A link
 * nothing opens leaves the page as it is. */
export function joinClass(link: string): void {
  void Linking.openURL(link).catch(() => {});
}

type Props = {
  /** The class as the list or «Today» had it: shown at once, then read again. */
  lesson: YogaClass;
  /** The class read again, booked or given back. */
  onChanged?: (lesson: YogaClass) => void;
  onClose: () => void;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * The page of a live yoga class (TASK-548 part B, ADR-0432): when, how long,
 * how hard, in which language, the teacher with two lines, the seats left;
 * «Book» or «Cancel booking»; from 15 minutes before the start, «Join»
 * opens the teacher's own video call. MuW holds no call and records none.
 */
export function ClassPage({ lesson: first, onChanged, onClose, fetchFn }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [lesson, setLesson] = useState(first);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** Reads the class again: the seats, the status, the link. Null when it
   * cannot: the page keeps what it shows. */
  const read = useCallback(async (): Promise<YogaClass | null> => {
    if (apiUrl === null || token === null) {
      return null;
    }
    const outcome = await fetchYogaClass(apiUrl, token, first.id, { fetchFn });
    return outcome.kind === "ok" ? outcome.value : null;
  }, [apiUrl, token, first.id, fetchFn]);

  const took = useCallback(
    (value: YogaClass | null) => {
      if (value !== null) {
        setLesson(value);
        onChanged?.(value);
      }
    },
    [onChanged],
  );

  useEffect(() => {
    let live = true;
    void read().then((value) => {
      if (live) {
        took(value);
      }
    });
    return () => {
      live = false;
    };
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Books or gives the seat back, then reads the class again. */
  const ask = async (
    send: (
      baseUrl: string,
      token: string,
      id: string,
      options: { fetchFn?: typeof fetch },
    ) => Promise<AccountOutcome<null>>,
  ) => {
    if (apiUrl === null || token === null || busy) {
      return;
    }
    setBusy(true);
    const outcome = await send(apiUrl, token, lesson.id, { fetchFn });
    setProblem(classProblem(outcome));
    took(await read());
    setBusy(false);
  };

  const cancelled = lesson.status === "cancelled";
  const upcoming = lesson.status === "upcoming";
  const canBook = upcoming && !lesson.i_booked && !lesson.mine && lesson.seats_left > 0;
  const photo = personPhotoUri(lesson.teacher);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page} testID="yoga-class-page">
        <View style={styles.bar}>
          <Tap
            style={styles.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="yoga-class-close"
          >
            <Text style={styles.closeText}>✕</Text>
          </Tap>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.free}>{t("Free class")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {lesson.title}
          </Text>
          <Text style={styles.when}>{whenLabel(lesson.starts_at)}</Text>
          <Text style={styles.muted}>{classLine(lesson)}</Text>

          {cancelled && (
            <Text style={styles.cancelled} testID="yoga-class-cancelled">
              {t("This class was cancelled")}
            </Text>
          )}

          <View style={styles.teacher}>
            <Avatar name={lesson.teacher.username} size={FACE} photo={photo} />
            <View style={styles.teacherWords}>
              <Text style={styles.teacherName}>{teacherLine(lesson)}</Text>
              {lesson.teacher.about !== null && (
                <Text style={styles.muted}>{lesson.teacher.about}</Text>
              )}
            </View>
          </View>

          {lesson.about !== null && <Text style={styles.about}>{lesson.about}</Text>}

          {!cancelled && (
            <Text
              style={[styles.muted, lesson.seats_left === 0 && styles.full]}
              testID="yoga-class-seats"
            >
              {seatsLine(lesson)}
            </Text>
          )}

          {problem !== null && (
            <Text style={styles.problem} testID="yoga-class-problem">
              {problem}
            </Text>
          )}

          {lesson.link !== null && (
            <Tap
              style={styles.main}
              onPress={() => joinClass(lesson.link ?? "")}
              accessibilityRole="link"
              testID="yoga-class-join"
            >
              <Text style={styles.mainText}>{t("Join")}</Text>
            </Tap>
          )}

          {canBook && (
            <Tap
              style={[styles.main, busy && styles.waiting]}
              onPress={() => void ask(bookYogaClass)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              testID="yoga-class-book"
            >
              <Text style={styles.mainText}>{t("Book")}</Text>
            </Tap>
          )}

          {lesson.i_booked && !cancelled && (
            <View style={styles.bookedBox} testID="yoga-class-booked">
              <Text style={styles.bookedText}>{t("Booked")}</Text>
              {lesson.link === null && upcoming && (
                <Text style={styles.muted}>
                  {t("The link opens 15 minutes before the start")}
                </Text>
              )}
              {upcoming && (
                <Tap
                  style={[styles.second, busy && styles.waiting]}
                  onPress={() => void ask(unbookYogaClass)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy }}
                  testID="yoga-class-unbook"
                >
                  <Text style={styles.secondText}>{t("Cancel booking")}</Text>
                </Tap>
              )}
            </View>
          )}

          <View style={styles.notes}>
            <Text style={styles.muted}>
              {t(
                "The teacher runs this class on their own video call. MuW does not record it.",
              )}
            </Text>
            <Text style={styles.muted}>{t("Live classes are for adults (18+).")}</Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    paddingTop: space.xxl * 1.5,
    paddingHorizontal: space.lg,
    alignItems: "flex-end",
  },
  close: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  free: {
    color: color.accent,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.title,
  },
  when: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  cancelled: {
    color: color.error,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  teacher: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  teacherWords: {
    flex: 1,
    gap: space.xs,
  },
  teacherName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  about: {
    color: color.text,
    fontSize: fontSize.body,
  },
  full: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  main: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  mainText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  waiting: {
    opacity: 0.6,
  },
  bookedBox: {
    gap: space.sm,
  },
  bookedText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  second: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  secondText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  notes: {
    gap: space.sm,
    paddingTop: space.md,
  },
});
