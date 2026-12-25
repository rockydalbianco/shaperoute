import {
  Image,
  type ImageSourcePropType,
  Pressable,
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
} from "../../theme/tokens";
import { isSwitch, type ShareTool, toolName } from "./shareEditor";

/** The tools' icons, from Lucide (ISC, assets/ui/icons/LICENSE-lucide.txt),
 * white, coloured by `tintColor` as the bar's are (TASK-444). */
const ICONS: Record<ShareTool, ImageSourcePropType> = {
  colour: require("../../../assets/ui/icons/palette.png"),
  line: require("../../../assets/ui/icons/spline.png"),
  numbers: require("../../../assets/ui/icons/hash.png"),
  title: require("../../../assets/ui/icons/type.png"),
  emoji: require("../../../assets/ui/icons/smile-plus.png"),
  style: require("../../../assets/ui/icons/sparkles.png"),
  character: require("../../../assets/ui/icons/rabbit.png"),
  music: require("../../../assets/ui/icons/music.png"),
  photo: require("../../../assets/ui/icons/images.png"),
};

const ICON_SIZE = 22;

type Props = {
  tools: readonly ShareTool[];
  /** The tool whose panel is open; null for none. */
  open: ShareTool | null;
  /** What the switches are: the title on or off. */
  on: Partial<Record<ShareTool, boolean>>;
  onPress: (tool: ShareTool) => void;
  /** A tool's name where it is not its usual one, written and read out:
   * «Add photo» on a Story without a photo (TASK-669 part A2). */
  names?: Partial<Record<ShareTool, string>>;
};

/**
 * The tools under the picture (TASK-529, ADR-0425), as Apple's Photos: an
 * icon over its name; the one whose panel is open, or a switch that is on,
 * in the text's colour on a raised round, the others dimmer. Not in the
 * yellow, which is the route's (tokens: `accent`).
 */
export function ToolBar({ tools, open, on, onPress, names }: Props) {
  return (
    <View style={styles.row} testID="share-tools">
      {tools.map((tool) => {
        const lit = isSwitch(tool) ? on[tool] === true : open === tool;
        const name = names?.[tool] ?? toolName(tool);
        return (
          <Pressable
            key={tool}
            style={styles.tool}
            onPress={() => onPress(tool)}
            accessibilityRole={isSwitch(tool) ? "switch" : "button"}
            accessibilityLabel={name}
            accessibilityState={
              isSwitch(tool) ? { checked: lit } : { expanded: open === tool }
            }
            testID={`share-tool-${tool}`}
          >
            <View style={[styles.round, lit && styles.roundOn]}>
              <Image
                source={ICONS[tool]}
                style={[styles.icon, { tintColor: lit ? color.text : color.textMuted }]}
                accessibilityIgnoresInvertColors
              />
            </View>
            <Text style={[styles.name, lit && styles.nameOn]} numberOfLines={1}>
              {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  tool: {
    flex: 1,
    minHeight: MIN_TAP_SIZE + space.md,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
  },
  round: {
    width: ICON_SIZE + space.lg,
    height: ICON_SIZE + space.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  roundOn: {
    backgroundColor: color.surfaceRaised,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  name: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.medium,
  },
  nameOn: {
    color: color.text,
  },
});
