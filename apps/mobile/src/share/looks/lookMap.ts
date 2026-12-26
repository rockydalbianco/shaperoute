import { type Camera, lineCamera } from "../../feed/feedMapPage";
import { appLanguage } from "../../i18n/language";
import type { Language } from "../../i18n/languages";
import { MAPLIBRE_SCRIPT_SLOT } from "../../map/mapPage";
import { mapStyleFor } from "../../map/mapStyle";
import { bearingOf } from "../../map/turnedMap";
import type { Palette } from "../../theme/tokens";
import { toScript } from "../../ui/toScript";
import type { PostRun } from "../postRun";
import { DAY, NIGHT } from "../videoStyle";
import { type LookFormat, lookFrame, lookLine, type ShareLook } from "./lookModel";

/**
 * The map under a ready look (TASK-699, ADR-0508): one still picture of the
 * app's own map, whole behind the look, with the camera that lays it under
 * the line as `fitLines` draws it. Made as the Feed makes its own
 * (`feed/feedMapPage`), whose messages the page answers with; a page of its
 * own because the Feed's is always in the app's tone and frames the line in
 * the whole picture, and a look has its own tone and its words around it.
 */
export type LookMapShot = {
  key: string;
  width: number;
  height: number;
  camera: Camera;
  /** The points kept clear at each side: the line's box is what is left. */
  padding: { top: number; bottom: number; left: number; right: number };
};

/** The colours of a look's map; null for the photo and
 * the yellow, which have none. */
export function lookPalette(look: ShareLook): Palette | null {
  switch (look) {
    case "night":
      return NIGHT;
    case "print":
      return DAY;
    case "photo":
    case "yellow":
      return null;
  }
}

/** The picture to take for `run` in a look; null when it has no map or the
 * run no line. */
export function lookMapShot(
  run: PostRun,
  look: ShareLook,
  format: LookFormat,
  width: number,
  language: Language = appLanguage(),
): LookMapShot | null {
  if (lookPalette(look) === null) {
    return null;
  }
  const { height, drawing, pad } = lookFrame(look, format, width);
  const camera = lineCamera(
    lookLine(run),
    drawing.width,
    drawing.height,
    pad,
    bearingOf(run.rotationDeg),
  );
  if (camera === null) {
    return null;
  }
  return {
    key: `${look}:${format}:${width}:${language}`,
    width,
    height,
    camera,
    padding: {
      top: drawing.top,
      bottom: height - drawing.top - drawing.height,
      left: drawing.left,
      right: width - drawing.left - drawing.width,
    },
  };
}

/** JavaScript that asks the page for a picture. */
export function lookMapScript(shot: LookMapShot): string {
  // The trailing `true` is what injectJavaScript expects as a result.
  return `window.muwLook && window.muwLook.shoot(${JSON.stringify(shot)}); true;`;
}

/** The page that takes the pictures of a look in `palette`. It loads the
 * tiles of the app's map and nothing else. */
export function lookMapPage(
  palette: Palette,
  language: Language = appLanguage(),
): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html, body, #map { margin: 0; background: ${palette.map.background}; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  function post(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }
</script>
${MAPLIBRE_SCRIPT_SLOT}
<script>
  (function () {
    if (!window.maplibregl) {
      post({ type: "error", message: "MapLibre GL JS did not load" });
      return;
    }
    var box = document.getElementById("map");
    var map = null;
    var missed = false;
    var asked = null;
    function shoot(shot) {
      missed = false;
      asked = shot.key;
      box.style.width = shot.width + "px";
      box.style.height = shot.height + "px";
      if (map) {
        map.resize();
      } else {
        map = new maplibregl.Map({
          container: "map",
          style: ${toScript(mapStyleFor(palette, language))},
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
          // Without it the canvas is empty by the time it is read.
          canvasContextAttributes: { preserveDrawingBuffer: true },
        });
        map.on("error", function () {
          missed = true;
        });
      }
      map.jumpTo({
        center: shot.camera.center,
        zoom: shot.camera.zoom,
        bearing: shot.camera.bearing || 0,
        padding: shot.padding,
      });
      // A camera that did not move draws nothing, and nothing would answer.
      map.triggerRepaint();
      // Every tile in view is drawn, or has failed.
      map.once("idle", function () {
        if (asked !== shot.key) {
          return;
        }
        if (missed) {
          post({ type: "miss", key: shot.key });
        } else {
          post({
            type: "shot",
            key: shot.key,
            image: map.getCanvas().toDataURL("image/jpeg", 0.9),
          });
        }
      });
    }
    window.muwLook = { shoot: shoot };
    post({ type: "ready" });
  })();
</script>
</body>
</html>
`;
}
