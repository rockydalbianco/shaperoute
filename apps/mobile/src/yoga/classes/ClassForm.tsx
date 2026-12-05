import {
  YOGA_CLASS_ABOUT_MAX,
  YOGA_CLASS_LANGUAGES,
  YOGA_CLASS_LEVELS,
  YOGA_CLASS_LINK_MAX,
  YOGA_CLASS_MINUTES_MAX,
  YOGA_CLASS_MINUTES_MIN,
  YOGA_CLASS_SEATS_MAX,
  YOGA_CLASS_TITLE_MAX,
  type YogaClass,
  type YogaClassChange,
  type YogaClassLanguage,
  type YogaClassLevel,
} from "@shaperoute/shared-types";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { firstStart, movedTime, onDay, withOffset } from "../../groupRuns/dayTime";
import { DayCalendar } from "../../groupRuns/DayCalendar";
import { newClientKey } from "../../groups/groupChatApi";
import { t } from "../../i18n";
import { appLanguage } from "../../i18n/language";
import { languageOption } from "../../i18n/languages";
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
import { levelName } from "../practiceText";
import { changeYogaClass, classProblem, createYogaClass } from "./classesApi";

/** A step of the length, in minutes. */
const MINUTES_STEP = 15;
/** A new class: an hour, ten seats. */
const FIRST_MINUTES = 60;
const FIRST_SEATS = 10;

/** A text as the API keeps it: null when empty. */
function orNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** Whether the link can be sent: https, no spaces. */
function linkFits(link: string): boolean {
  return /^https:\/\/\S+$/.test(link) && link.length <= YOGA_CLASS_LINK_MAX;
}

function within(value: number, least: number, most: number): number {
  return Math.min(most, Math.max(least, value));
}

type Props = {
  /** The class to change; left out, a new one. */
  lesson?: YogaClass;
  /** The class as the API keeps it, published or changed. */
  onSaved: (lesson: YogaClass) => void;
  onClose: () => void;
  /** For the tests: the clock, the fake fetch. */
  now?: () => Date;
  fetchFn?: typeof fetch;
};

/**
 * The teacher's form of a live yoga class (TASK-548 part C, ADR-0432):
 * title, description, day and time (from 30 minutes to 60 days from now, in
 * steps of 15 minutes, as a group run), length, level, language, seats, the
 * link to the teacher's own video call. «Publish» a new one; «Save» a change
 * before the start. The API never gives the link back before the class, so
 * on a change the field is empty and an empty field keeps the saved link.
 */
export function ClassForm({
  lesson,
  onSaved,
  onClose,
  now = () => new Date(),
  fetchFn,
}: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const editing = lesson !== undefined;
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [about, setAbout] = useState(lesson?.about ?? "");
  const [at, setAt] = useState(() =>
    lesson === undefined ? firstStart(now()) : new Date(lesson.starts_at),
  );
  // The time of a class changed is checked again only when moved.
  const [moved, setMoved] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [minutes, setMinutes] = useState(lesson?.minutes ?? FIRST_MINUTES);
  const [level, setLevel] = useState<YogaClassLevel>(lesson?.level ?? "gentle");
  const [language, setLanguage] = useState<YogaClassLanguage>(
    lesson?.language ?? appLanguage(),
  );
  const [seats, setSeats] = useState(lesson?.seats ?? FIRST_SEATS);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The key of a new class (TASK-569 part E, ADR-0445): made when the form
  // opens and sent with every «Publish», so a try after an answer lost on
  // the way gets the class already kept instead of a second one.
  const [clientKey] = useState(() => newClientKey());

  const typedLink = link.trim();
  const ready =
    title.trim() !== "" && (typedLink === "" ? editing : linkFits(typedLink)) && !busy;

  const moveAt = (next: Date) => {
    setAt(next);
    setMoved(true);
  };

  const send = async () => {
    if (apiUrl === null || token === null || !ready) {
      return;
    }
    setBusy(true);
    const body: YogaClassChange = {
      title: title.trim(),
      about: orNull(about),
      starts_at: lesson !== undefined && !moved ? lesson.starts_at : withOffset(at),
      minutes,
      level,
      language,
      seats,
      ...(typedLink === "" ? {} : { link: typedLink }),
    };
    const outcome =
      lesson === undefined
        ? await createYogaClass(
            apiUrl,
            token,
            { ...body, link: typedLink, client_key: clientKey },
            { fetchFn },
          )
        : await changeYogaClass(apiUrl, token, lesson.id, body, { fetchFn });
    setBusy(false);
    if (outcome.kind === "ok") {
      onSaved(outcome.value);
      return;
    }
    setProblem(classProblem(outcome));
  };

  const day = at.toLocaleDateString(appLanguage(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const time = at.toLocaleTimeString(appLanguage(), {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page} testID="yoga-class-form">
        <View style={styles.bar}>
          <Tap
            style={styles.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="yoga-class-form-close"
          >
            <Text style={styles.closeText}>✕</Text>
          </Tap>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title} accessibilityRole="header">
            {editing ? t("Edit") : t("New class")}
          </Text>

          <Text style={styles.label}>{t("Title")}</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            maxLength={YOGA_CLASS_TITLE_MAX}
            returnKeyType="done"
            accessibilityLabel={t("Title")}
            testID="yoga-class-form-title"
          />

          <Text style={styles.label}>{t("Description")}</Text>
          <TextInput
            style={[styles.input, styles.notes]}
            value={about}
            onChangeText={setAbout}
            maxLength={YOGA_CLASS_ABOUT_MAX}
            multiline
            accessibilityLabel={t("Description")}
            testID="yoga-class-form-about"
          />

          <Text style={styles.label}>{t("Day and time")}</Text>
          <Tap
            style={styles.dayButton}
            onPress={() => setCalendar((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={`${t("Day and time")}: ${day}`}
            accessibilityState={{ expanded: calendar }}
            testID="yoga-class-form-day"
          >
            <Text style={styles.value}>{day}</Text>
            <Text style={styles.value} importantForAccessibility="no">
              {calendar ? "▴" : "▾"}
            </Text>
          </Tap>
          {calendar && (
            <DayCalendar
              at={at}
              now={now()}
              onPick={(picked) => {
                moveAt(onDay(at, picked, now()));
                setCalendar(false);
              }}
              testID="yoga-class-form-calendar"
            />
          )}
          <Stepper
            value={time}
            onLess={() => moveAt(movedTime(at, -1, now()))}
            onMore={() => moveAt(movedTime(at, 1, now()))}
            testID="yoga-class-form-time"
          />

          <Text style={styles.label}>{t("Duration")}</Text>
          <Stepper
            value={t("{minutes} min", { minutes })}
            onLess={() =>
              setMinutes((m) =>
                within(
                  m - MINUTES_STEP,
                  YOGA_CLASS_MINUTES_MIN,
                  YOGA_CLASS_MINUTES_MAX,
                ),
              )
            }
            onMore={() =>
              setMinutes((m) =>
                within(
                  m + MINUTES_STEP,
                  YOGA_CLASS_MINUTES_MIN,
                  YOGA_CLASS_MINUTES_MAX,
                ),
              )
            }
            testID="yoga-class-form-minutes"
          />

          <Text style={styles.label}>{t("Level")}</Text>
          <Choices
            options={YOGA_CLASS_LEVELS.map((one) => ({
              id: one,
              name: levelName(one),
            }))}
            chosen={level}
            onChoose={setLevel}
            label={t("Level")}
            testID="yoga-class-form-level"
          />

          <Text style={styles.label}>{t("Language")}</Text>
          <Choices
            options={YOGA_CLASS_LANGUAGES.map((one) => ({
              id: one,
              name: languageOption(one).name,
            }))}
            chosen={language}
            onChoose={setLanguage}
            label={t("Language")}
            testID="yoga-class-form-language"
          />

          <Text style={styles.label}>{t("Seats")}</Text>
          <Stepper
            value={String(seats)}
            onLess={() => setSeats((n) => within(n - 1, 1, YOGA_CLASS_SEATS_MAX))}
            onMore={() => setSeats((n) => within(n + 1, 1, YOGA_CLASS_SEATS_MAX))}
            testID="yoga-class-form-seats"
          />

          <Text style={styles.label}>{t("Link to the video call")}</Text>
          <TextInput
            style={styles.input}
            value={link}
            onChangeText={setLink}
            placeholder="https://"
            placeholderTextColor={color.textFaint}
            maxLength={YOGA_CLASS_LINK_MAX}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
            accessibilityLabel={t("Link to the video call")}
            testID="yoga-class-form-link"
          />
          {editing && (
            <Text style={styles.hint}>
              {t("Leave it empty to keep the saved link.")}
            </Text>
          )}

          {problem !== null && (
            <Text style={styles.problem} testID="yoga-class-form-problem">
              {problem}
            </Text>
          )}

          <Tap
            style={[styles.main, !ready && styles.waiting]}
            onPress={() => void send()}
            disabled={!ready}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready }}
            testID="yoga-class-form-send"
          >
            <Text style={styles.mainText}>{editing ? t("Save") : t("Publish")}</Text>
          </Tap>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Choices<T extends string>({
  options,
  chosen,
  onChoose,
  label,
  testID,
}: {
  options: readonly { id: T; name: string }[];
  chosen: T;
  onChoose: (id: T) => void;
  label: string;
  testID: string;
}) {
  return (
    <View
      style={styles.choices}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      testID={testID}
    >
      {options.map(({ id, name }) => {
        const on = id === chosen;
        return (
          <Tap
            key={id}
            style={[styles.choice, on && styles.choiceOn]}
            onPress={() => onChoose(id)}
            accessibilityRole="radio"
            accessibilityLabel={name}
            accessibilityState={{ checked: on }}
            testID={`${testID}-${id}`}
          >
            <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{name}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

function Stepper({
  value,
  onLess,
  onMore,
  testID,
}: {
  value: string;
  onLess: () => void;
  onMore: () => void;
  testID: string;
}) {
  return (
    <View style={styles.stepper} testID={testID}>
      <Tap
        style={styles.step}
        onPress={onLess}
        accessibilityRole="button"
        accessibilityLabel="−"
        testID={`${testID}-less`}
      >
        <Text style={styles.stepText}>−</Text>
      </Tap>
      <Text style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <Tap
        style={styles.step}
        onPress={onMore}
        accessibilityRole="button"
        accessibilityLabel="+"
        testID={`${testID}-more`}
      >
        <Text style={styles.stepText}>+</Text>
      </Tap>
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
    paddingBottom: space.xxl,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  notes: {
    minHeight: 3 * MIN_TAP_SIZE,
    paddingTop: space.sm,
    textAlignVertical: "top",
  },
  dayButton: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  value: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  choiceOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  choiceTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  main: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    marginTop: space.md,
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
});
