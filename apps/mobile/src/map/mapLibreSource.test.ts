import { createHash } from "node:crypto";

import { MAPLIBRE_CSS, MAPLIBRE_JS } from "../../vendor/mapLibreSource";
import {
  MAPLIBRE_CSS_SRI,
  MAPLIBRE_JS_SRI,
  MAPLIBRE_SCRIPT_SLOT,
  MAPLIBRE_STYLE_SLOT,
  MAPLIBRE_VERSION,
  withMapLibre,
} from "./mapPage";

// MapLibre GL JS inside the app (TASK-557 part F, ADR-0439): the very files
// the map pages loaded from unpkg, checked against the same SRI hashes, and
// put inline where a page marks them.

function sri(text: string): string {
  return `sha384-${createHash("sha384").update(text, "utf8").digest("base64")}`;
}

describe("MapLibre GL JS inside the app", () => {
  it("is the very script and style of the pinned version", () => {
    expect(sri(MAPLIBRE_JS)).toBe(MAPLIBRE_JS_SRI);
    expect(sri(MAPLIBRE_CSS)).toBe(MAPLIBRE_CSS_SRI);
    expect(MAPLIBRE_JS).toContain(`v${MAPLIBRE_VERSION}/LICENSE.txt`);
  });

  it("holds no closing tag that would end its script or its style early", () => {
    expect(MAPLIBRE_JS).not.toMatch(/<\/script/i);
    expect(MAPLIBRE_CSS).not.toMatch(/<\/style/i);
  });

  it("goes inline in place of a page's marks, as it is", () => {
    const page = `<head>${MAPLIBRE_STYLE_SLOT}</head><body>${MAPLIBRE_SCRIPT_SLOT}<script>go()</script></body>`;
    expect(withMapLibre(page)).toBe(
      `<head><style>${MAPLIBRE_CSS}</style></head><body><script>${MAPLIBRE_JS}</script><script>go()</script></body>`,
    );
    // A `$` of the library stays a `$`, not a pattern of `replace`.
    expect(MAPLIBRE_JS).toContain("$");
  });

  it("leaves a page without the marks as it is", () => {
    expect(withMapLibre("<p>no map</p>")).toBe("<p>no map</p>");
  });
});
