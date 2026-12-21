import { forwardRef, useMemo, useState } from "react";
import { View } from "react-native";

import type { PostResult, PostRun } from "../postRun";
import type { PostThickness } from "../postStyle";
import { TrackPhoto } from "../TrackPhoto";
import { TRACK_PHOTO_RATIO, type TrackPlace } from "../trackPhotoFrame";
import type { ShareColour } from "../../theme/tokens";
import { TrackPlacement } from "./TrackPlacement";

type Props = {
  /** The photo, base64 JPEG, as the editor holds it. */
  photo: string;
  run: PostRun;
  username: string;
  width: number;
  line: ShareColour;
  thickness: PostThickness;
  results: readonly PostResult[];
  /** Where the editor has the line. */
  place: TrackPlace;
  /** Where the fingers left it, or a step of VoiceOver took it. */
  onPlace: (place: TrackPlace) => void;
  onLoad: () => void;
  onError: () => void;
};

/**
 * The photo with the line, and the fingers that move and size it
 * (TASK-529 part B2), here alone while they move (TASK-538): the photo
 * follows them, and the editor around it hears the place only when they
 * let go, so a drag does not draw the whole editor again at each move.
 * The photo's source is made once for each photo, not a new string of
 * some hundred KB at each move. The ref is the picture's (TrackPhoto).
 */
export const PlacedTrackPhoto = forwardRef<View, Props>(function PlacedTrackPhoto(
  {
    photo,
    run,
    username,
    width,
    line,
    thickness,
    results,
    place,
    onPlace,
    onLoad,
    onError,
  },
  ref,
) {
  // Where the fingers have the line now; null when none is on it.
  const [dragging, setDragging] = useState<TrackPlace | null>(null);
  const shown = dragging ?? place;
  const source = useMemo(() => ({ uri: `data:image/jpeg;base64,${photo}` }), [photo]);
  return (
    <View>
      <TrackPhoto
        ref={ref}
        source={source}
        run={run}
        username={username}
        width={width}
        line={line}
        thickness={thickness}
        results={results}
        place={shown}
        onLoad={onLoad}
        onError={onError}
      />
      <TrackPlacement
        width={width}
        height={width * TRACK_PHOTO_RATIO}
        place={shown}
        onDrag={setDragging}
        onPlace={(next) => {
          setDragging(null);
          onPlace(next);
        }}
      />
    </View>
  );
});
