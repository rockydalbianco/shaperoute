import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ActivitySheet } from "../activities/ActivitySheet";
import { t } from "../i18n";
import { inkOnFilled } from "../route/DrawKinds";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import {
  itemText,
  PREFLIGHT_NOTE,
  PREFLIGHT_TITLE,
  togglePreflight,
  usePreflight,
} from "./preflight";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** For the tests: the moment the ticks are read and made at. */
  now?: () => number;
};

const BOX = 26;

/**
 * The pre-flight check's sheet (TASK-628 part A): the pilot's list, each
 * line ticked or not with a touch, and under it the line that says whose
 * list it is. Nothing is judged and nothing is stopped: a line left
 * unticked says nothing anywhere.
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
  return (
    <>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t(PREFLIGHT_TITLE)}
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          hitSlop={space.sm}
          testID="preflight-done"
        >
          <Text style={styles.done}>{t("Done")}</Text>
        </Pressable>
      </View>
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
      <Text style={styles.note} testID="preflight-note">
        {t(PREFLIGHT_NOTE)}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  done: {
    color: color.sport.air,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  list: {
    flexGrow: 0,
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
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
