import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  type ShareColour,
  shareColour,
  space,
} from "../../theme/tokens";
import {
  groundHex,
  lineHex,
  lineReads,
  POST_GROUNDS,
  POST_LINE_COLOURS,
  type PostStyle,
  withGround,
} from "../postStyle";
import { colourName, groundName } from "./shareEditor";

type Props = {
  style: PostStyle;
  onChange: (style: PostStyle) => void;
};

const SWATCH = 32;

/**
 * «Colour» of the poster (TASK-529, ADR-0425, the user's choice of
 * 2026-12-02): a row of rounds for the ground («Background») and one for
 * the line («Line»). A line that would not show on the ground is dimmed and
 * cannot be chosen; a new ground keeps the line when it still shows.
 */
export function ColourPanel({ style, onChange }: Props) {
  return (
    <View style={styles.panel} testID="share-panel-colour">
      <Text style={styles.label}>{t("Background")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {POST_GROUNDS.map((ground) => (
          <Swatch
            key={ground}
            hex={groundHex(ground)}
            name={groundName(ground)}
            on={style.ground === ground}
            onPress={() => onChange(withGround(style, ground))}
            testID={`share-ground-${ground}`}
          />
        ))}
      </View>
      <Text style={styles.label}>{t("Line")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {POST_LINE_COLOURS.map((line) => (
          <Swatch
            key={line}
            hex={lineHex(line, style.ground)}
            name={colourName(line)}
            on={style.line === line}
            off={!lineReads(line, style.ground)}
            onPress={() => onChange({ ...style, line })}
            testID={`share-line-${line}`}
          />
        ))}
      </View>
    </View>
  );
}

type TrackProps = {
  line: ShareColour;
  onChange: (line: ShareColour) => void;
};

/** The colours of the line on the photo and the sticker: each reads there
 * on its dark edge, whatever the photo under it (TASK-529 part B2). */
const TRACK_LINE_COLOURS = Object.keys(shareColour) as ShareColour[];

/**
 * «Colour» of the photo and the sticker (TASK-529 part B2): the line's
 * colour alone, the ground being the runner's photo. Each in its bright
 * shade, as the dark edge under the line keeps it readable.
 */
export function TrackColourPanel({ line, onChange }: TrackProps) {
  return (
    <View style={styles.panel} testID="share-panel-colour">
      <Text style={styles.label}>{t("Line")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {TRACK_LINE_COLOURS.map((one) => (
          <Swatch
            key={one}
            hex={shareColour[one].vivid}
            name={colourName(one)}
            on={line === one}
            onPress={() => onChange(one)}
            testID={`share-track-line-${one}`}
          />
        ))}
      </View>
    </View>
  );
}

type SwatchProps = {
  hex: string;
  name: string;
  on: boolean;
  /** Not to be chosen here. */
  off?: boolean;
  onPress: () => void;
  testID: string;
};

function Swatch({ hex, name, on, off = false, onPress, testID }: SwatchProps) {
  return (
    <Pressable
      style={[styles.ring, on && styles.ringOn, off && styles.off]}
      onPress={onPress}
      disabled={off}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: on, disabled: off }}
      {...(off ? { accessibilityHint: t("Not available on this background") } : {})}
      testID={testID}
    >
      <View style={[styles.swatch, { backgroundColor: hex }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  ring: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TAP_SIZE / 2,
    borderWidth: 2,
    borderColor: "transparent",
  },
  ringOn: {
    borderColor: color.text,
  },
  off: {
    opacity: 0.25,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.borderStrong,
  },
});
