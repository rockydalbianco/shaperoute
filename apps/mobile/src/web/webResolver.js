/**
 * Which file Metro gives the web app for a package only a phone has
 * (TASK-594, ADR-0460).
 *
 * The app imports `expo-file-system`, `react-native-webview` and the other
 * phone-only packages by name, in a hundred files. In the browser each of
 * those names is answered with a stand-in of `src/web/`, so no file of the
 * app changes. `metro.config.js` will call this (part A2b); nothing does
 * yet. It is CommonJS because Metro's configuration is.
 *
 * For iOS and Android nothing is decided here: the request goes on to
 * Metro's own resolver exactly as it came, so their bundles are the ones
 * they were (a test keeps it so).
 */

/**
 * `standIns` maps a module's name, as the app writes it in an import, to
 * the absolute path of the file the browser gets instead. `next` is the
 * resolver the configuration already had, when it had one.
 *
 * @param {Readonly<Record<string, string>>} standIns
 * @param {((context: any, moduleName: string, platform: string | null) => any) | null} [next]
 */
function webResolver(standIns, next = null) {
  return function resolveRequest(context, moduleName, platform) {
    const onward = next ?? context.resolveRequest;
    if (
      platform !== "web" ||
      !Object.prototype.hasOwnProperty.call(standIns, moduleName)
    ) {
      return onward(context, moduleName, platform);
    }
    return { type: "sourceFile", filePath: standIns[moduleName] };
  };
}

module.exports = { webResolver };
