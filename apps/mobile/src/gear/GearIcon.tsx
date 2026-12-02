import { SportIcon } from "../sportSigns/SportIcon";
import { color } from "../theme/tokens";
import { lookOf } from "./gearKinds";

type Props = {
  /** A kind of the API; one of a newer API draws «Other»'s sign. */
  kind: string;
  /** The side, in points. */
  size: number;
  /** A token: `color.text` by default. */
  tint?: string;
  /** What VoiceOver says when the sign stands alone; none beside a name. */
  label?: string;
};

/**
 * The line sign of a kind of gear (TASK-510): white PNG coloured by a
 * token, in place of the kind's emoji. Tests find it as `gear-icon-<kind>`.
 */
export function GearIcon({ kind, size, tint = color.text, label }: Props) {
  return (
    <SportIcon
      source={lookOf(kind).icon}
      size={size}
      tint={tint}
      label={label}
      testID={`gear-icon-${kind}`}
    />
  );
}
