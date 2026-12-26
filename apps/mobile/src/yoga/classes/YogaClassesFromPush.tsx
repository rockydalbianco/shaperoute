import { ROUTES_ONLY } from "../../routesOnly/routesOnly";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { color, space } from "../../theme/tokens";
import { CloseButton } from "../../ui/CloseButton";
import { ClassesList } from "./ClassesList";
import { YOGA_CLASSES_ON } from "./classesOn";
import { closeYogaClasses, useAskedYogaClasses } from "./yogaClassesDoor";

type Props = {
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * The yoga classes a touched notification asked for (TASK-574 part C2,
 * ADR-0447): «… cancelled the class …» opens the list of «Classes» in a
 * window of its own over the app, in any mode, as «Nutrition» opens from
 * its push. The list is read again: the API lists no cancelled class, so
 * the one of the push is no longer there, and the others to book are.
 * Closed, what was
 * under it is there again.
 */
export function YogaClassesFromPushHost({ fetchFn }: Props) {
  const open = useAskedYogaClasses() !== null && YOGA_CLASSES_ON && !ROUTES_ONLY;
  return (
    <Modal
      visible={open}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={closeYogaClasses}
    >
      {/* Its own edges, and mounted with the list: each opening reads the
          classes again. */}
      {open && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
            <View style={styles.bar}>
              <CloseButton onPress={closeYogaClasses} testID="yoga-classes-close" />
            </View>
            <ScrollView
              contentContainerStyle={styles.content}
              testID="yoga-classes-from-push"
            >
              <ClassesList fetchFn={fetchFn} />
            </ScrollView>
          </SafeAreaView>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: space.sm,
  },
  content: {
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
});
