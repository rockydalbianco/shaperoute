import type { MatchPost } from "@shaperoute/shared-types";
import { forwardRef } from "react";
import { View } from "react-native";

import { useUnits } from "../units/useUnits";
import { MatchPostTile } from "./MatchPostTile";

type Props = {
  match: MatchPost;
  durationS: number;
  metres: number;
  width: number;
  height: number;
};

/**
 * The picture shared of a football or five-a-side match (TASK-552 part G2,
 * part 0 choice 11): the card of its post in the Feed, alone, as a swim in
 * a pool shares its tile (PoolSharePicture). The ref is the View the
 * picture is taken of.
 */
export const MatchSharePicture = forwardRef<View, Props>(function MatchSharePicture(
  { match, durationS, metres, width, height },
  ref,
) {
  const units = useUnits();
  return (
    // Android draws a View it can fold away into its parent: the picture
    // would come out empty.
    <View ref={ref} collapsable={false} testID="match-share-picture">
      <MatchPostTile
        width={width}
        height={height}
        match={match}
        durationS={durationS}
        metres={metres}
        units={units}
      />
    </View>
  );
});
