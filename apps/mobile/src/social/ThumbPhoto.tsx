import type { DrawingPhoto } from "@shaperoute/shared-types";
import { useState } from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

import { drawingPhotoSource, drawingThumbSource } from "../api/drawings";

type Props = {
  apiUrl: string;
  token: string;
  photo: DrawingPhoto;
  style: StyleProp<ImageStyle>;
  testID?: string;
  /** Read by the screen reader with the cell it is in: not on its own. */
  accessible?: boolean;
};

/**
 * A photo of a drawing in a cell of a grid (TASK-503): its thumbnail, the
 * shorter side 360 px, not the photo at 1080 px. An API older than the
 * thumbnails answers the photo itself, which fills the cell the same; if
 * the thumbnail cannot be read, the photo itself is asked for once.
 */
export function ThumbPhoto({ apiUrl, token, photo, style, testID, accessible }: Props) {
  // The photo the thumbnail failed for: a new photo tries its thumbnail.
  const [failed, setFailed] = useState<string | null>(null);
  const whole = failed === photo.url;
  return (
    <Image
      source={
        whole
          ? drawingPhotoSource(apiUrl, token, photo)
          : drawingThumbSource(apiUrl, token, photo)
      }
      style={style}
      resizeMode="cover"
      accessible={accessible}
      accessibilityIgnoresInvertColors
      onError={whole ? undefined : () => setFailed(photo.url)}
      testID={testID}
    />
  );
}
