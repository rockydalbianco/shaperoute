import { StyleSheet, Text } from "react-native";

import { t } from "../../i18n";
import { color, font, fontSize, fontWeight, MIN_TAP_SIZE } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { usePhotoReading } from "./photoReadingStore";

type Props = {
  /** Where it stands: beside «Add food» in a meal's card, or under the
   * search of «Add food». It is written as the links around it. */
  place: "card" | "sheet";
  onPress: () => void;
  testID: string;
  /** For a screen reader, after the words: the meal. */
  of?: string;
};

/**
 * «Add from a photo» (TASK-489 part M): the way in, one touch from the
 * diary. Not there while a photo is being read or its list waits to be
 * checked: the server reads one photo an account at a time.
 */
export function FoodPhotoLink({ place, onPress, testID, of }: Props) {
  const reading = usePhotoReading();
  if (reading !== null) {
    return null;
  }
  const words = t("Add from a photo");
  return (
    <Tap
      style={styles.link}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={of === undefined ? words : `${words}, ${of}`}
      testID={testID}
    >
      <Text style={place === "card" ? styles.card : styles.sheet}>{words}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  card: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textDecorationLine: "underline",
  },
  sheet: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
});
