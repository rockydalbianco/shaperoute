import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { t } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { IconSquare } from "../../ui/IconSquare";
import { Tap } from "../../ui/Tap";
import { DAY_YELLOW, useRoomBeside } from "../day/dayLook";
import { DAY_ICONS } from "../day/mealIcons";
import { FOOD_PHOTO_ON } from "../photo/foodPhotoOn";
import { usePhotoReading } from "../photo/photoReadingStore";
import { photoLook } from "../photo/photoStyles";
import { QUICK_ADD_ON } from "../quickAddOn";

/** The square of a tile's sign, and the sign, in points. */
const SQUARE = 44;
const SIGN = 22;

/** What three tiles beside each other take that is not words: the edges of
 * the page and of the tiles, and the gaps between them. */
const TILE_EDGE = space.xs + 2;
const BESIDE = 2 * space.lg + 2 * space.sm + 6 * TILE_EDGE;
/** The longest word of a tile, in points, three times: the German
 * «Schnelleintrag». */
const LONGEST = 3 * 92;

type Props = {
  onQuick: () => void;
  onBarcode: () => void;
  onOwn: () => void;
  onPhoto: () => void;
};

/**
 * The other ways to a food (TASK-694, rule 9): «Quick add», the barcode and
 * a food of one's own; a photo is the fourth when it is on (TASK-489 M).
 * Three beside each other, or four in two rows; one under the other where
 * their words have no room.
 *
 * The photo is not there while one is read or its list waits to be checked:
 * the server reads one photo an account at a time (`FoodPhotoLink.tsx`).
 */
export function AddTiles({ onQuick, onBarcode, onOwn, onPhoto }: Props) {
  const reading = usePhotoReading();
  const beside = useRoomBeside(BESIDE, LONGEST);
  const photo = FOOD_PHOTO_ON && reading === null;
  const look = beside ? (photo ? styles.half : styles.third) : styles.wide;
  return (
    <View style={[styles.tiles, !beside && styles.under]} testID="add-food-tiles">
      {QUICK_ADD_ON && (
        <AddTile
          sign={DAY_ICONS.quick}
          colour={DAY_YELLOW}
          words={t("Quick add")}
          label={`${t("Quick add")}, ${t("Just the calories, no food or grams")}`}
          beside={beside}
          look={look}
          onPress={onQuick}
          testID="add-food-quick"
        />
      )}
      <AddTile
        sign={DAY_ICONS.barcode}
        colour={color.liveMap.water}
        words={t("Barcode")}
        label={`${t("Barcode")}, ${t("Type the code")}`}
        beside={beside}
        look={look}
        onPress={onBarcode}
        testID="add-food-barcode"
      />
      <AddTile
        sign={DAY_ICONS.own}
        colour={color.carbs}
        words={t("My food")}
        label={`${t("My food")}, ${t("Add my own food")}`}
        beside={beside}
        look={look}
        onPress={onOwn}
        testID="add-food-own"
      />
      {photo && (
        <AddTile
          sign={DAY_ICONS.photo}
          colour={photoLook.colour}
          words={t("Add from a photo")}
          label={t("Add from a photo")}
          beside={beside}
          look={look}
          onPress={onPhoto}
          testID="add-food-photo"
        />
      )}
    </View>
  );
}

function AddTile({
  sign,
  colour,
  words,
  label,
  beside,
  look,
  onPress,
  testID,
}: {
  sign: ImageSourcePropType;
  colour: string;
  words: string;
  /** What a screen reader says: the tile's own words, then what it does. */
  label: string;
  beside: boolean;
  /** How wide it is among the others. */
  look: ViewStyle;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={[styles.tile, look, !beside && styles.tileUnder]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <IconSquare colour={colour} size={SQUARE}>
        <Image
          source={sign}
          style={[styles.sign, { tintColor: colour }]}
          accessibilityIgnoresInvertColors
        />
      </IconSquare>
      <Text style={[styles.words, beside && styles.centred]}>{words}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  under: {
    flexDirection: "column",
    flexWrap: "nowrap",
  },
  third: {
    flexBasis: "30%",
    flexGrow: 1,
  },
  half: {
    flexBasis: "47%",
    flexGrow: 1,
  },
  wide: {},
  tile: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: TILE_EDGE,
    paddingVertical: space.md,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
  },
  tileUnder: {
    flexDirection: "row",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  sign: {
    width: SIGN,
    height: SIGN,
  },
  words: {
    flexShrink: 1,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  centred: {
    textAlign: "center",
  },
});
