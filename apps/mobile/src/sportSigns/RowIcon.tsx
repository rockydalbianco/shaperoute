import { color } from "../theme/tokens";
import { type RowIconName, ROW_ICONS } from "./rowIcons";
import { SportIcon } from "./SportIcon";

/** The side of a row's sign, in points: as the PNGs are drawn. */
export const ROW_SIGN = 22;

/**
 * The line sign at the start of a row of «Settings» (TASK-510 part E), in
 * `textMuted`. Not read: the row's own label says what it is. Tests find
 * it as `row-icon-<name>`.
 */
export function RowIcon({ name }: { name: RowIconName }) {
  return (
    <SportIcon
      source={ROW_ICONS[name]}
      size={ROW_SIGN}
      tint={color.textMuted}
      testID={`row-icon-${name}`}
    />
  );
}
