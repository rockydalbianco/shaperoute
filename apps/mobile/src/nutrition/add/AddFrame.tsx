import { type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { color, MIN_TAP_SIZE, space } from "../../theme/tokens";
import { BackButton } from "../../ui/BackButton";
import { CloseButton } from "../../ui/CloseButton";
import { useReduceMotion } from "../../ui/useReduceMotion";

type FrameProps = {
  visible: boolean;
  /** Android's «back». */
  onBack: () => void;
  testID: string;
  children: ReactNode;
};

/**
 * The window of the new «Add food» (TASK-694): a whole page over the diary,
 * so that a meal can be written without closing it. What is in it is
 * mounted with it: each opening starts from the beginning. With «Reduce
 * Motion» it does not slide in.
 */
export function AddFrame({ visible, onBack, testID, children }: FrameProps) {
  const still = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={still ? "none" : "slide"}
      statusBarTranslucent
      onRequestClose={onBack}
    >
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <View style={styles.page} testID={testID}>
            {children}
          </View>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

/** Its children above the keyboard, on iOS: Android makes the window
 * smaller by itself. */
export function OverKeyboard({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

type StepProps = {
  /** «‹», to the lists; left out where there are none behind. */
  onBack?: () => void;
  /** «✕»: back to the diary. */
  onClose: () => void;
  /** At the foot, above the keyboard: the one thing to do. */
  foot?: ReactNode;
  children: ReactNode;
  testID: string;
};

/**
 * One step of «Add food» over its lists: the grams of a food, a «Quick
 * add», one's own food. It covers them and leaves them as they are, so that
 * «‹» goes back to the same place of the same list.
 */
export function StepPage({ onBack, onClose, foot, children, testID }: StepProps) {
  return (
    <SafeAreaView
      style={[StyleSheet.absoluteFill, styles.page]}
      accessibilityViewIsModal
      testID={testID}
    >
      <OverKeyboard>
        <View style={styles.bar}>
          {onBack === undefined ? (
            <View />
          ) : (
            <BackButton onPress={onBack} testID="add-food-back" />
          )}
          <CloseButton onPress={onClose} testID="add-food-step-close" />
        </View>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {foot !== undefined && <View style={styles.foot}>{foot}</View>}
      </OverKeyboard>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.sm,
  },
  body: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.lg,
  },
  foot: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
});
