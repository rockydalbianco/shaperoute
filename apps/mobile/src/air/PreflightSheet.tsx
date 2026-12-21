import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ActivitySheet } from "../activities/ActivitySheet";
import { t, tLater } from "../i18n";
import { inkOnFilled } from "../route/DrawKinds";
import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import {
  addPreflightItem,
  itemText,
  movePreflightItem,
  PREFLIGHT_MAX,
  PREFLIGHT_NOTE,
  PREFLIGHT_TEXT_MAX,
  PREFLIGHT_TITLE,
  type PreflightItem,
  type PreflightView,
  removePreflightItem,
  renamePreflightItem,
  restorePreflightDefaults,
  togglePreflight,
  usePreflight,
} from "./preflight";

export const ADD_ITEM = tLater("Add an item");
export const NEW_ITEM = tLater("New item");

type Props = {
  visible: boolean;
  onClose: () => void;
  /** For the tests: the moment the ticks are read and made at. */
  now?: () => number;
};

const BOX = 26;

/**
 * The pre-flight check's sheet (TASK-628): the pilot's list, each line
 * ticked or not with a touch, and under it the line that says whose list
 * it is. Nothing is judged and nothing is stopped: a line left unticked
 * says nothing anywhere. «Edit» (part B, the user's answer 2) lets the
 * pilot add, remove, move and rewrite lines, up to twelve, and «Restore
 * defaults» brings back the six.
 */
export function PreflightSheet({ visible, onClose, now = Date.now }: Props) {
  return (
    <ActivitySheet visible={visible} onClose={onClose} testID="preflight-sheet">
      <Body onClose={onClose} now={now} />
    </ActivitySheet>
  );
}

function Body({ onClose, now }: { onClose: () => void; now: () => number }) {
  const view = usePreflight(now);
  // Mounted with the sheet: it opens ticking, every time.
  const [editing, setEditing] = useState(false);
  return (
    <>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t(PREFLIGHT_TITLE)}
        </Text>
        {!editing && (
          <HeadButton
            text={t("Edit")}
            onPress={() => setEditing(true)}
            testID="preflight-edit"
          />
        )}
        <HeadButton
          text={t("Done")}
          onPress={editing ? () => setEditing(false) : onClose}
          testID="preflight-done"
        />
      </View>
      {editing ? <EditList view={view} /> : <TickList view={view} now={now} />}
      {!editing && (
        <Text style={styles.note} testID="preflight-note">
          {t(PREFLIGHT_NOTE)}
        </Text>
      )}
    </>
  );
}

function HeadButton({
  text,
  onPress,
  testID,
}: {
  text: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={space.sm}
      testID={testID}
    >
      <Text style={styles.headButton}>{text}</Text>
    </Pressable>
  );
}

function TickList({ view, now }: { view: PreflightView; now: () => number }) {
  return (
    <ScrollView style={styles.list} contentContainerStyle={styles.listInside}>
      {view.items.map((item) => {
        const on = view.ticked.has(item.id);
        const text = itemText(item);
        return (
          <Pressable
            key={item.id}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            onPress={() => togglePreflight(item.id, now())}
            accessibilityRole="checkbox"
            accessibilityLabel={text}
            accessibilityState={{ checked: on }}
            testID={`preflight-item-${item.id}`}
          >
            <View
              style={[styles.box, on && styles.boxOn]}
              testID={`preflight-box-${item.id}`}
            >
              {on && <Text style={styles.tick}>✓</Text>}
            </View>
            <Text style={styles.text}>{text}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function EditList({ view }: { view: PreflightView }) {
  const [draft, setDraft] = useState("");
  const full = view.items.length >= PREFLIGHT_MAX;
  const add = () => {
    if (addPreflightItem(draft)) {
      setDraft("");
    }
  };
  return (
    <ScrollView
      style={styles.list}
      contentContainerStyle={styles.listInside}
      keyboardShouldPersistTaps="handled"
      testID="preflight-edit-list"
    >
      {view.items.map((item, n) => (
        <EditRow
          // New words, a new field: «Restore defaults» shows them.
          key={`${item.id}:${item.text}`}
          item={item}
          first={n === 0}
          last={n === view.items.length - 1}
        />
      ))}
      {!full && (
        <View style={styles.item}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            placeholder={t(NEW_ITEM)}
            placeholderTextColor={color.textFaint}
            keyboardAppearance={keyboardTone}
            maxLength={PREFLIGHT_TEXT_MAX}
            returnKeyType="done"
            testID="preflight-new"
          />
          <Pressable
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            onPress={add}
            accessibilityRole="button"
            testID="preflight-add"
          >
            <Text style={styles.addText}>{t(ADD_ITEM)}</Text>
          </Pressable>
        </View>
      )}
      <Pressable
        style={({ pressed }) => [styles.restore, pressed && styles.pressed]}
        onPress={() => restorePreflightDefaults()}
        accessibilityRole="button"
        testID="preflight-restore"
      >
        <Text style={styles.restoreText}>{t("Restore defaults")}</Text>
      </Pressable>
    </ScrollView>
  );
}

function EditRow({
  item,
  first,
  last,
}: {
  item: PreflightItem;
  first: boolean;
  last: boolean;
}) {
  const text = itemText(item);
  return (
    <View style={styles.item}>
      {/* A long line wraps instead of being cut; Return ends the editing. */}
      <TextInput
        style={[styles.input, styles.inputLines]}
        defaultValue={text}
        multiline
        submitBehavior="blurAndSubmit"
        onEndEditing={(event) => renamePreflightItem(item.id, event.nativeEvent.text)}
        keyboardAppearance={keyboardTone}
        maxLength={PREFLIGHT_TEXT_MAX}
        returnKeyType="done"
        accessibilityLabel={text}
        testID={`preflight-text-${item.id}`}
      />
      <Glyph
        glyph="↑"
        label={t("Move up")}
        off={first}
        onPress={() => movePreflightItem(item.id, -1)}
        testID={`preflight-up-${item.id}`}
      />
      <Glyph
        glyph="↓"
        label={t("Move down")}
        off={last}
        onPress={() => movePreflightItem(item.id, 1)}
        testID={`preflight-down-${item.id}`}
      />
      <Glyph
        glyph="−"
        label={t("Remove")}
        off={false}
        onPress={() => removePreflightItem(item.id)}
        testID={`preflight-remove-${item.id}`}
      />
    </View>
  );
}

function Glyph({
  glyph,
  label,
  off,
  onPress,
  testID,
}: {
  glyph: string;
  label: string;
  off: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.glyph,
        off && styles.off,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      testID={testID}
    >
      <Text style={styles.glyphText}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  headButton: {
    color: color.sport.air,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  // Shorter than its lines when the sheet is (the keyboard up): it
  // scrolls, and the «New item» field stays above the keyboard.
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listInside: {
    gap: space.xs,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  off: {
    opacity: 0.3,
  },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  // Ticked in the air's indigo, as the ready GPS dot.
  boxOn: {
    borderColor: color.sport.air,
    backgroundColor: color.sport.air,
  },
  tick: {
    color: inkOnFilled(color.sport.air),
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  text: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  input: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    color: color.text,
    fontSize: fontSize.input,
  },
  inputLines: {
    paddingVertical: space.sm,
  },
  glyph: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  glyphText: {
    color: color.text,
    fontSize: fontSize.heading,
  },
  add: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  addText: {
    color: color.sport.air,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  restore: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  restoreText: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
