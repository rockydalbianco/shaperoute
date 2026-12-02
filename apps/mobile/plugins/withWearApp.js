// Puts the Wear OS app (targets/wear, TASK-527, ADR-0423) into the phone's
// Android build at prebuild: the two Gradle projects `:wear-core` and
// `:wear-app` in settings.gradle, with the same names as in targets/wear's
// own build. The phone app does not depend on them: they are built only
// when a Gradle command names them (the watch's own build profile). The
// Compose compiler comes from targets/wear/app/build.gradle.kts itself, at
// the `kotlinVersion` Expo's root plugin sets, as expo-modules-core does.
//
// Not in app.config.ts yet (part A1): adding a plugin moves the iOS and
// Android fingerprint of 1.2.0, so it is registered with the Wear build
// after the native cut (choice 3 of TASK-527). Until then only its pure
// function runs, in targets/wear/withWearApp.test.ts.

const MARK = "// MuW Wear OS (TASK-527)";

/** The folder of the Wear projects, from the prebuild's android/ folder. */
const WEAR_DIR = "../targets/wear";

const SETTINGS_LINES = [
  MARK,
  "include ':wear-core'",
  `project(':wear-core').projectDir = new File(rootProject.projectDir, '${WEAR_DIR}/core')`,
  "include ':wear-app'",
  `project(':wear-app').projectDir = new File(rootProject.projectDir, '${WEAR_DIR}/app')`,
];

/**
 * settings.gradle with the Wear projects at the end, once.
 * @param {string} contents
 * @returns {string}
 */
function withWearSettings(contents) {
  if (contents.includes(MARK)) {
    return contents;
  }
  const end = contents === "" || contents.endsWith("\n") ? "" : "\n";
  return `${contents}${end}\n${SETTINGS_LINES.join("\n")}\n`;
}

/**
 * The config plugin.
 * @param {import("expo/config").ExpoConfig} config
 */
function withWearApp(config) {
  const { withSettingsGradle } = require("expo/config-plugins");
  return withSettingsGradle(config, (gradle) => {
    gradle.modResults.contents = withWearSettings(gradle.modResults.contents);
    return gradle;
  });
}

module.exports = withWearApp;
module.exports.MARK = MARK;
module.exports.withWearSettings = withWearSettings;
