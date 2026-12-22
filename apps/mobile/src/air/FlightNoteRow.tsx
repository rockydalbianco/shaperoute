import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { type NotesShelf, phoneNotesShelf, withNote, withoutNote } from "./flightNotes";
import { FlightNoteSheet } from "./FlightNoteSheet";

/**
 * The flight note's row (TASK-659, the user's answer 2 of 2026-12-23): at
 * the flight's end, over «Flight analysis», even before «Save»; and on the
 * flight's card in «My activities». Without a note «Add a note»; with one,
 * its text and «Edit». The note is the account's, on this phone, under the
 * flight's key: nothing here goes to the server, nor into the post.
 */

type Props = {
  /** The flight's key (`activityKey`); none for a track without a fix. */
  flightKey: string | undefined;
  /** «Remove» in the sheet: in «My activities» (answer 2). */
  removable: boolean;
  /** The phone's file, or a test's. */
  shelf?: NotesShelf;
  /** Now, for when the note was written; a test's clock. */
  now?: () => number;
};

/** The note of a flight on this phone; null without one. */
export function noteTextOf(
  key: string,
  shelf: NotesShelf = phoneNotesShelf,
): string | null {
  return shelf.load()[key]?.text ?? null;
}

/** Writes the note of a flight; null takes it away. False when the phone
 * refuses. */
export function saveNoteOf(
  key: string,
  text: string | null,
  nowMs: number,
  shelf: NotesShelf = phoneNotesShelf,
): boolean {
  const notes = shelf.load();
  const next =
    text === null ? withoutNote(notes, key) : withNote(notes, key, text, nowMs);
  return next === notes || shelf.save(next);
}

/** The flight deleted: its note goes with it (the Coordinatore's
 * condition 1). */
export function forgetNoteOf(key: string, shelf: NotesShelf = phoneNotesShelf): void {
  saveNoteOf(key, null, 0, shelf);
}

export function FlightNoteRow({
  flightKey,
  removable,
  shelf = phoneNotesShelf,
  now = Date.now,
}: Props) {
  const [text, setText] = useState(() =>
    flightKey === undefined ? null : noteTextOf(flightKey, shelf),
  );
  const [editing, setEditing] = useState(false);
  if (flightKey === undefined) {
    return null;
  }
  return (
    <View>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => setEditing(true)}
        accessibilityRole="button"
        accessibilityLabel={
          text === null ? t("Add a note") : `${t("Edit")}: ${t("Flight note")}`
        }
        testID="flight-note-row"
      >
        {text === null ? (
          <Text style={styles.rowText}>{t("Add a note")}</Text>
        ) : (
          <View style={styles.words}>
            <Text style={styles.label}>{t("Flight note")}</Text>
            <Text style={styles.text} numberOfLines={3} testID="flight-note-text">
              {text}
            </Text>
          </View>
        )}
        <Text style={styles.action}>{text === null ? "+" : t("Edit")}</Text>
      </Pressable>
      <FlightNoteSheet
        visible={editing}
        text={text}
        removable={removable}
        onSave={(value) => {
          if (saveNoteOf(flightKey, value, now(), shelf)) {
            setText(noteTextOf(flightKey, shelf));
          }
        }}
        onClose={() => setEditing(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  pressed: {
    opacity: 0.7,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  text: {
    color: color.text,
    fontSize: fontSize.body,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  action: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
