/**
 * A value as JavaScript for a page of a WebView: JSON with every `<` escaped,
 * so no string inside (a style, a name) can close the page's `<script>`.
 * One copy for the map pages (TASK-558); `map/mapPage.ts` keeps its own.
 */
export function toScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
