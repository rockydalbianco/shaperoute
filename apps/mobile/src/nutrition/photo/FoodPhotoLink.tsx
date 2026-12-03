import { Text } from "react-native";

import { t } from "../../i18n";
import { Tap } from "../../ui/Tap";
import { usePhotoReading } from "./photoReadingStore";
import { photoStyles } from "./photoStyles";

type Props = {
  onPress: () => void;
  testID: string;
  /** For a screen reader, after the words: the meal. */
  of?: string;
};

/**
 * «Add from a photo» (TASK-489 part M): the way in, one touch from the
 * diary, as a chip in the feature's green with a camera beside its words.
 * Not there while a photo is being read or its list waits to be checked:
 * the server reads one photo an account at a time.
 */
export function FoodPhotoLink({ onPress, testID, of }: Props) {
  const reading = usePhotoReading();
  if (reading !== null) {
    return null;
  }
  const words = t("Add from a photo");
  return (
    <Tap
      style={photoStyles.chip}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={of === undefined ? words : `${words}, ${of}`}
      testID={testID}
    >
      <Text style={photoStyles.sign}>📷</Text>
      <Text style={photoStyles.chipText}>{words}</Text>
    </Tap>
  );
}
