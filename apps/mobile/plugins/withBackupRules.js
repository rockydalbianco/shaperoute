// Keeps two folders of the app out of Android's backups (TASK-714): the maps
// for drawing offline, up to 2 GB that can be downloaded again, and what must
// stay on this phone alone (src/cycle/phoneOnlyFile.ts, ADR-0491). The same
// two that src/storage/outOfBackup.ts marks on the iPhone: a test keeps the
// two lists equal.
//
// The rules count for the whole app, so they only leave out: without an
// <include>, Android copies everything else as it does with no rules
// (`allowBackup` is true, Expo's own value). Two files, because a phone reads
// one or the other: `fullBackupContent` up to Android 11, and from Android 12
// `dataExtractionRules`, where the copy on Google and the passage from phone
// to phone have a section each. A section that is missing copies everything.
//
// The passage from phone to phone still carries the maps, as it did: it does
// not go through Google's 25 MB, and the new phone has nothing to download.
//
// Not expo-secure-store's own rules: they keep only the preferences in the
// backup, and would take the app's files out of it.
//
// First in the plugins of app.json: Expo runs the changes to the manifest in
// reverse, so this one sees the rules any other plugin named, and stops.

const fs = require("fs");
const path = require("path");

/** Out of the backup: folders of the app's files (`Paths.document`), whole,
 * with all they hold. */
const FOLDERS = ["engine/zones/", "phone-only/"];
/** Those that do not pass from phone to phone either (from Android 12). */
const NEVER_MOVED = ["phone-only/"];

/** The file of the rules each attribute of <application> names. */
const RULES = {
  "android:fullBackupContent": "muw_backup_rules",
  "android:dataExtractionRules": "muw_data_extraction_rules",
};

function excludes(folders, indent) {
  return folders
    .map((folder) => `${indent}<exclude domain="file" path="${folder}"/>\n`)
    .join("");
}

/** The rules, by the name of their file in res/xml/. */
function ruleFiles() {
  const head = '<?xml version="1.0" encoding="utf-8"?>\n';
  const section = (name, folders) =>
    `  <${name}>\n${excludes(folders, "    ")}  </${name}>\n`;
  return {
    muw_backup_rules: `${head}<full-backup-content>\n${excludes(FOLDERS, "  ")}</full-backup-content>\n`,
    muw_data_extraction_rules: `${head}<data-extraction-rules>\n${section("cloud-backup", FOLDERS)}${section("device-transfer", NEVER_MOVED)}</data-extraction-rules>\n`,
  };
}

/**
 * Names the rules on the <application> of the manifest. Stops the build when
 * another plugin named its own: a phone reads one file, so the two have to be
 * written together, by hand.
 * @param {{ $: Record<string, string | undefined> }} application
 */
function nameRules(application) {
  for (const [attribute, name] of Object.entries(RULES)) {
    const value = `@xml/${name}`;
    const other = application.$[attribute];
    if (other !== undefined && other !== value) {
      throw new Error(
        `[withBackupRules] ${attribute} is already "${other}": put its rules in plugins/withBackupRules.js, the app has one file of them.`,
      );
    }
    application.$[attribute] = value;
  }
}

/**
 * The config plugin.
 * @param {import("expo/config").ExpoConfig} config
 */
function withBackupRules(config) {
  const {
    AndroidConfig,
    withAndroidManifest,
    withDangerousMod,
  } = require("expo/config-plugins");
  const named = withAndroidManifest(config, (manifest) => {
    nameRules(AndroidConfig.Manifest.getMainApplicationOrThrow(manifest.modResults));
    return manifest;
  });
  return withDangerousMod(named, [
    "android",
    (project) => {
      const folder = path.join(
        project.modRequest.platformProjectRoot,
        "app/src/main/res/xml",
      );
      fs.mkdirSync(folder, { recursive: true });
      for (const [name, rules] of Object.entries(ruleFiles())) {
        fs.writeFileSync(path.join(folder, `${name}.xml`), rules);
      }
      return project;
    },
  ]);
}

module.exports = withBackupRules;
module.exports.FOLDERS = FOLDERS;
module.exports.RULES = RULES;
module.exports.nameRules = nameRules;
module.exports.ruleFiles = ruleFiles;
