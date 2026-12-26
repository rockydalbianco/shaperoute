import {
  GROUP_OUTING_DESTINATION_MAX,
  GROUP_RUN_DESCRIPTION_MAX,
  GROUP_RUN_MEETING_NOTE_MAX,
  GROUP_RUN_TITLE_MAX,
  type LatLon,
  type Person,
} from "@shaperoute/shared-types";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { sportName } from "../activities/calendarText";
import { DayCalendar } from "../groupRuns/DayCalendar";
import { firstStart, movedTime, onDay, withOffset } from "../groupRuns/dayTime";
import {
  Choice,
  destinationHint,
  formStyles as styles,
  SAFETY,
  Stepper,
} from "../groupRuns/GroupRunForm";
import { MeetingPointMap } from "../groupRuns/MeetingPointMap";
import { sportOfActivity } from "../groupRuns/recordDoor";
import { missingFields, sportChoices } from "../groups/GroupForm";
import { ALPINISM_SAFETY, knownPoint } from "../groups/groupText";
import { t, tLater } from "../i18n";
import { appLanguage } from "../i18n/language";
import { PlaceSearch } from "../places/PlaceSearch";
import { SportLine } from "../sportSigns/SportIcon";
import { color, fontSize } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { timeOfDay } from "../units/timeOfDay";
import { type InviteApi, inviteProblem, sendOutingInvite } from "./outingInviteApi";

const FIND_CITY = tLater("Find your city");

/** The sports an outing may be of: the app's, recorded outdoors. */
export function inviteSports(): string[] {
  return sportChoices()
    .map((choice) => choice.activity as string)
    .filter((activity) => sportOfActivity(activity) !== null);
}

type Props = {
  api: InviteApi;
  /** Who is invited. Their place never comes here: the form is not told. */
  person: Person;
  /** The sport to begin with: what they are doing. */
  activity: string;
  onClose: () => void;
  /** Sent: the outing is there and its message is in the chat. */
  onSent: () => void;
  /** For the tests: the clock, where the phone is. */
  now?: () => Date;
  locate?: () => Promise<LatLon | null>;
};

/**
 * «Invite» (TASK-592 part E4b, ADR-0456; the user's choices 5 and 23–26):
 * an outing proposed to somebody one writes to, without a route: a sport, a
 * title, the day and the time, the meeting point on the map, and if one
 * likes a destination, «Where exactly» and notes. One's followers see it
 * too, and the form says so. The map of the meeting point starts where this
 * phone last was, or from a city looked for: never where the other is.
 */
export function InviteOutingForm(props: Props) {
  const form = useRef<Handle>(null);
  return (
    <Modal visible animationType="slide" onRequestClose={() => form.current?.back()}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <InviteOutingPage {...props} handle={form} />
      </SafeAreaProvider>
    </Modal>
  );
}

type Handle = {
  /** Android's «back», VoiceOver's escape gesture and «Not now»: the form
   * goes, but not while the invitation is on its way. It would reach them
   * all the same, and the chat would open later over something else. */
  back: () => void;
};

/** A text the API keeps as null when empty. */
function orNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** The form itself, inside the safe area of what holds it. */
export function InviteOutingPage({
  api,
  person,
  activity,
  onClose,
  onSent,
  now = () => new Date(),
  locate = knownPoint,
  handle,
}: Props & { handle?: Ref<Handle> }) {
  const insets = useSafeAreaInsets();
  const [sports] = useState(inviteSports);
  const [sport, setSport] = useState<string | null>(
    sports.includes(activity) ? activity : null,
  );
  const [choosing, setChoosing] = useState(false);
  const [title, setTitle] = useState("");
  const [at, setAt] = useState(() => firstStart(now()));
  const [calendar, setCalendar] = useState(false);
  // Where the map opens; `located` once the phone has said, or cannot.
  const [from, setFrom] = useState<LatLon | null>(null);
  const [located, setLocated] = useState(false);
  const [point, setPoint] = useState<LatLon | null>(null);
  const [picking, setPicking] = useState(false);
  const [destination, setDestination] = useState("");
  const [meeting, setMeeting] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void locate().then((place) => {
      if (alive) {
        setFrom((was) => was ?? place);
        setLocated(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [locate]);

  const missing = missingFields([
    [t("Sport"), sport !== null],
    [t("Title"), title.trim() !== ""],
    [t("Meeting point"), point !== null],
  ]);
  const ready = missing === null && !busy;
  const back = () => {
    if (!busy) {
      onClose();
    }
  };
  useImperativeHandle(handle, () => ({ back }));

  async function send() {
    if (sport === null || point === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await sendOutingInvite(api, person.public_id, {
      activity: sport,
      meeting_point: point,
      title: title.trim(),
      starts_at: withOffset(at),
      destination: orNull(destination),
      meeting_note: orNull(meeting),
      description: orNull(notes),
    });
    setBusy(false);
    if (outcome.kind === "ok") {
      onSent();
      return;
    }
    setProblem(inviteProblem(outcome));
  }

  const day = at.toLocaleDateString(appLanguage(), {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const sportText = sport === null ? t("Sport") : sportName(sport);
  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      onAccessibilityEscape={back}
      testID="invite-form"
    >
      <ScrollView
        contentContainerStyle={styles.fields}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <Text style={styles.title} accessibilityRole="header">
          {t("New outing")}
        </Text>
        <Text style={styles.facts} testID="invite-who-sees">
          {t("Your followers and {name} will see this outing.", {
            name: person.username,
          })}
        </Text>
        <Text style={styles.label}>{t("Sport")}</Text>
        <Tap
          style={[styles.dayButton, choosing && styles.dayOpen]}
          onPress={() => setChoosing((open) => !open)}
          accessibilityRole="button"
          accessibilityLabel={
            sport === null ? t("Sport") : `${t("Sport")}: ${sportText}`
          }
          accessibilityState={{ expanded: choosing }}
          testID="invite-sport"
        >
          {sport === null ? (
            <Text style={styles.value}>{sportText}</Text>
          ) : (
            <SportLine
              activity={sport}
              size={fontSize.body}
              tint={color.text}
              textStyle={styles.choiceText}
            >
              {sportText}
            </SportLine>
          )}
          <Text style={styles.dayArrow} importantForAccessibility="no">
            {choosing ? "▴" : "▾"}
          </Text>
        </Tap>
        {choosing && (
          <View style={[styles.choices, styles.wrap]}>
            {sports.map((one) => (
              <Choice
                key={one}
                label={sportName(one)}
                activity={one}
                chosen={sport === one}
                onPress={() => {
                  setSport(one);
                  setChoosing(false);
                }}
                testID={`invite-sport-${one}`}
              />
            ))}
          </View>
        )}
        <Text style={styles.label}>{t("Title")}</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          maxLength={GROUP_RUN_TITLE_MAX}
          returnKeyType="done"
          accessibilityLabel={t("Title")}
          testID="invite-title"
        />
        <Text style={styles.label}>{t("Day and time")}</Text>
        <Tap
          style={[styles.dayButton, calendar && styles.dayOpen]}
          onPress={() => setCalendar((open) => !open)}
          accessibilityRole="button"
          accessibilityLabel={`${t("Day and time")}: ${day}`}
          accessibilityState={{ expanded: calendar }}
          testID="invite-day"
        >
          <Text style={styles.value}>{day}</Text>
          <Text style={styles.dayArrow} importantForAccessibility="no">
            {calendar ? "▴" : "▾"}
          </Text>
        </Tap>
        {calendar && (
          <DayCalendar
            at={at}
            now={now()}
            onPick={(picked) => {
              setAt((then) => onDay(then, picked, now()));
              setCalendar(false);
            }}
            testID="invite-calendar"
          />
        )}
        <Stepper
          label={t("Start time")}
          value={timeOfDay(at.getTime())}
          onLess={() => setAt((then) => movedTime(then, -1, now()))}
          onMore={() => setAt((then) => movedTime(then, 1, now()))}
          testID="invite-time"
        />
        <Text style={styles.label}>{t("Meeting point")}</Text>
        {located && from === null && (
          // The phone does not say where it is: a city to open the map on.
          <PlaceSearch
            placeholder={FIND_CITY}
            onSelect={(place) => {
              setFrom(place.point);
              setPicking(true);
            }}
          />
        )}
        {from !== null && (
          <Tap
            style={[styles.button, styles.alone]}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
            testID="invite-meeting-point"
          >
            <Text style={styles.buttonText}>
              {point === null ? t("Choose on the map") : t("Move the pin")}
            </Text>
          </Tap>
        )}
        <Text style={styles.label}>{t("Where exactly")}</Text>
        <TextInput
          style={styles.input}
          value={meeting}
          onChangeText={setMeeting}
          placeholder={t("e.g. MUSE entrance")}
          placeholderTextColor={color.textFaint}
          maxLength={GROUP_RUN_MEETING_NOTE_MAX}
          returnKeyType="done"
          accessibilityLabel={t("Where exactly")}
          testID="invite-meeting"
        />
        <Text style={styles.label}>{t("Destination")}</Text>
        <TextInput
          style={styles.input}
          value={destination}
          onChangeText={setDestination}
          placeholder={destinationHint(sport)}
          placeholderTextColor={color.textFaint}
          maxLength={GROUP_OUTING_DESTINATION_MAX}
          returnKeyType="done"
          accessibilityLabel={t("Destination")}
          testID="invite-destination"
        />
        <Text style={styles.label}>{t("Notes")}</Text>
        <TextInput
          style={[styles.input, styles.notes]}
          value={notes}
          onChangeText={setNotes}
          placeholder={t("Pace, what to bring…")}
          placeholderTextColor={color.textFaint}
          maxLength={GROUP_RUN_DESCRIPTION_MAX}
          multiline
          accessibilityLabel={t("Notes")}
          testID="invite-notes"
        />
      </ScrollView>
      {/* Out of the scroll: always on screen over «Send invite» (EVENTI §10). */}
      {sport === "alpinism" && <Text style={styles.safety}>{t(ALPINISM_SAFETY)}</Text>}
      <Text style={styles.safety} testID="invite-safety">
        {t(SAFETY)}
      </Text>
      {problem !== null && (
        <Text style={styles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <View style={styles.buttons}>
        <Tap
          style={[styles.button, busy && styles.off]}
          onPress={back}
          disabled={busy}
          accessibilityRole="button"
          testID="invite-not-now"
        >
          <Text style={styles.buttonText}>{t("Not now")}</Text>
        </Tap>
        <Tap
          style={[styles.button, styles.primary, !ready && styles.off]}
          onPress={() => void send()}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy }}
          testID="invite-send"
        >
          <Text style={[styles.buttonText, styles.primaryText]}>
            {t("Send invite")}
          </Text>
        </Tap>
      </View>
      {missing !== null && !busy && (
        <Text style={styles.missing} testID="invite-missing">
          {missing}
        </Text>
      )}
      {picking && from !== null && (
        <MeetingPointMap
          from={point ?? from}
          onDone={(picked) => {
            setPoint(picked);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </KeyboardAvoidingView>
  );
}
