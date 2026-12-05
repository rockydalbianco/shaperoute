import type { Person, YogaClass } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { AccountOutcome } from "../../api/accounts";
import { personPhotoSource } from "../../api/people";
import { whenLabel } from "../../groupRuns/GroupRunsRow";
import { t } from "../../i18n";
import { languageOption } from "../../i18n/languages";
import { PersonPhoto } from "../../profile/PersonPhoto";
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
  cancelYogaClass,
  classProblem,
  fetchYogaClass,
  fetchYogaClassBookings,
  unbookYogaClass,
} from "./classesApi";
import { ClassForm } from "./ClassForm";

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
/** The side of the pictures of who booked. */
const SMALL_FACE = 32;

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
 * On the teacher's own class (part C), who booked, «Edit» and «Delete
 * class» instead of «Book».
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
            <PersonPhoto
              person={lesson.teacher}
              size={FACE}
              source={personPhotoSource(apiUrl, token, lesson.teacher)}
            />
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

          {lesson.mine && apiUrl !== null && token !== null && (
            <TeacherSide
              lesson={lesson}
              apiUrl={apiUrl}
              token={token}
              fetchFn={fetchFn}
              onChanged={took}
              onProblem={setProblem}
              reread={read}
            />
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

/**
 * The teacher's own class (TASK-548 part C): «{count} booked» with name
 * and picture of each, never the e-mail; before the start «Edit» (the
 * form) and «Delete class», asked twice: who booked reads it cancelled.
 */
function TeacherSide({
  lesson,
  apiUrl,
  token,
  fetchFn,
  onChanged,
  onProblem,
  reread,
}: {
  lesson: YogaClass;
  apiUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  onChanged: (lesson: YogaClass | null) => void;
  onProblem: (problem: string | null) => void;
  reread: () => Promise<YogaClass | null>;
}) {
  const [people, setPeople] = useState<Person[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void fetchYogaClassBookings(apiUrl, token, lesson.id, { fetchFn }).then(
      (outcome) => {
        if (live && outcome.kind === "ok") {
          setPeople(outcome.value.people);
          setTotal(outcome.value.total);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiUrl, token, lesson.id, fetchFn]);

  const remove = async () => {
    setBusy(true);
    const outcome = await cancelYogaClass(apiUrl, token, lesson.id, { fetchFn });
    onProblem(classProblem(outcome));
    onChanged(await reread());
    setBusy(false);
  };

  const askRemove = () =>
    Alert.alert(t("Delete class"), lesson.title, [
      { text: t("Cancel"), style: "cancel" },
      { text: t("Delete class"), style: "destructive", onPress: () => void remove() },
    ]);

  const upcoming = lesson.status === "upcoming";
  const count = total ?? lesson.booked;
  return (
    <View style={styles.bookedBox} testID="yoga-class-teacher">
      <Text style={styles.bookedText}>{t("{count} booked", { count })}</Text>
      {people.map((person) => (
        <View key={person.public_id} style={styles.person}>
          <PersonPhoto
            person={person}
            size={SMALL_FACE}
            source={personPhotoSource(apiUrl, token, person)}
          />
          <Text style={styles.personName}>{person.username}</Text>
        </View>
      ))}
      {upcoming && (
        <>
          <Tap
            style={styles.second}
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            testID="yoga-class-edit"
          >
            <Text style={styles.secondText}>{t("Edit")}</Text>
          </Tap>
          <Tap
            style={[styles.second, busy && styles.waiting]}
            onPress={askRemove}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            testID="yoga-class-delete"
          >
            <Text style={[styles.secondText, styles.danger]}>{t("Delete class")}</Text>
          </Tap>
        </>
      )}
      {editing && (
        <ClassForm
          lesson={lesson}
          onSaved={(saved) => {
            setEditing(false);
            onProblem(null);
            onChanged(saved);
          }}
          onClose={() => setEditing(false)}
          fetchFn={fetchFn}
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
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  personName: {
    color: color.text,
    fontSize: fontSize.body,
  },
  danger: {
    color: color.error,
  },
});
