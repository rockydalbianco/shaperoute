import { useSyncExternalStore } from "react";
import {
  type AlertButton,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { answered, askedNow, subscribeAsked } from "./askChoices";
import { SHEET_DIM_OPACITY } from "./SheetModal";

/** The way out first found among the choices, or none. */
function cancelOf(choices: AlertButton[]): AlertButton | null {
  return choices.find((choice) => choice.style === "cancel") ?? null;
}

/** The choices as shown: the way out last, the others as they were given. */
export function shownChoices(choices: AlertButton[]): AlertButton[] {
  const cancel = cancelOf(choices);
  return cancel === null
    ? choices
    : [...choices.filter((choice) => choice !== cancel), cancel];
}

/**
 * The app's own window for a question of `askChoices` with more choices
 * than Android's alert shows (TASK-720): the title, the message if any, and
 * every choice, one under the other; the ones that delete or stop in the
 * colour of an error, the way out last. The back button and a touch outside
 * are the way out. Once in the app, at its root: it is a `Modal`, a window
 * of its own on Android, so it comes over a sheet that is open already
 * (the comments are one). It shows nothing until a question is asked, and
 * on iPhone none ever is.
 */
export function ChoicesHost() {
  const asked = useSyncExternalStore(subscribeAsked, askedNow, askedNow);
  if (asked === null) {
    return null;
  }
  const choose = (choice: AlertButton | null) => {
    // Gone first: what the choice does may ask the next question.
    answered(asked.key);
    choice?.onPress?.();
  };
  const leave = () => choose(cancelOf(asked.choices));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={leave}>
      <View style={styles.fill}>
        <Pressable
          style={styles.outside}
          onPress={leave}
          accessible={false}
          importantForAccessibility="no"
          testID="choices-outside"
        />
        <View style={styles.window} accessibilityViewIsModal testID="choices-window">
          <Text style={styles.title} accessibilityRole="header">
            {asked.title}
          </Text>
          {asked.message !== undefined && asked.message !== "" && (
            <Text style={styles.message}>{asked.message}</Text>
          )}
          <ScrollView style={styles.list} contentContainerStyle={styles.choices}>
            {shownChoices(asked.choices).map((choice, at) => (
              <Pressable
                key={`${at}:${choice.text ?? ""}`}
                style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
                onPress={() => choose(choice)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.choiceText,
                    choice.style === "destructive" && styles.destructive,
                    choice.style === "cancel" && styles.cancel,
                  ]}
                >
                  {choice.text}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: "center",
    padding: space.xl,
  },
  outside: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.scrim,
    opacity: SHEET_DIM_OPACITY,
  },
  window: {
    flexShrink: 1,
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  title: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  message: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  list: {
    flexGrow: 0,
  },
  choices: {
    gap: space.sm,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
  destructive: {
    color: color.error,
  },
  cancel: {
    color: color.textMuted,
  },
  pressed: {
    opacity: 0.6,
  },
});
