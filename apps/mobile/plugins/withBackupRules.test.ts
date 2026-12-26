/// <reference types="node" />

import { withAndroidManifest } from "expo/config-plugins";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import appJson from "../app.json";
import withBackupRules, {
  FOLDERS,
  nameRules,
  ruleFiles,
  RULES,
} from "./withBackupRules";

type Config = Parameters<typeof withBackupRules>[0];
type Mod = (config: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The <application> Expo SDK 57 writes, before the rules. */
const APPLICATION = {
  "android:name": ".MainApplication",
  "android:allowBackup": "true",
  "android:theme": "@style/AppTheme",
};

describe("the rules of Android's backups (TASK-714)", () => {
  // Whole, not in pieces: with a tag Android does not know it takes none of
  // the app's data, the weigh-ins too.
  it("leave out the two folders and nothing else, up to Android 11", () => {
    expect(ruleFiles().muw_backup_rules).toBe(`<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <exclude domain="file" path="engine/zones/"/>
  <exclude domain="file" path="phone-only/"/>
</full-backup-content>
`);
  });

  it("from Android 12, leave both out of the copy on Google; from phone to phone the maps pass", () => {
    // Both sections: one that is missing copies everything. No <include>, or
    // only what it names would be copied. Nothing for an iPhone: Android
    // sends it something only when asked to.
    expect(ruleFiles().muw_data_extraction_rules)
      .toBe(`<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="file" path="engine/zones/"/>
    <exclude domain="file" path="phone-only/"/>
  </cloud-backup>
  <device-transfer>
    <exclude domain="file" path="phone-only/"/>
  </device-transfer>
</data-extraction-rules>
`);
  });

  it("name folders as Android reads them: no «..», no «//», none absolute", () => {
    for (const folder of FOLDERS) {
      expect(folder).toMatch(/^[a-z-]+(\/[a-z-]+)*\/$/);
    }
  });

  it("are named on the <application>, which stays as it was", () => {
    const application = { $: { ...APPLICATION } };
    nameRules(application);
    expect(application.$).toEqual({
      ...APPLICATION,
      "android:fullBackupContent": "@xml/muw_backup_rules",
      "android:dataExtractionRules": "@xml/muw_data_extraction_rules",
    });
    // A second prebuild over the same folder.
    expect(() => nameRules(application)).not.toThrow();
  });

  it.each(Object.keys(RULES))(
    "stop the build when another plugin named its own (%s)",
    (attribute) => {
      const application = {
        $: { ...APPLICATION, [attribute]: "@xml/secure_store_backup_rules" },
      };
      expect(() => nameRules(application)).toThrow(/withBackupRules/);
    },
  );
});

/** The two changes of `config`, run as a prebuild runs them. */
function prebuild(config: Config, platformProjectRoot: string) {
  const { mods } = config as unknown as {
    mods: { android: { manifest: Mod; dangerous: Mod }; ios?: unknown };
  };
  const nextMod = async (next: Record<string, unknown>) => next;
  const run = (mod: Mod, modResults: unknown) =>
    mod({
      ...config,
      modRequest: { platformProjectRoot, platform: "android", nextMod },
      modResults,
    });
  return {
    ios: mods.ios,
    manifest: (application: { $: Record<string, string> }) =>
      run(mods.android.manifest, { manifest: { $: {}, application: [application] } }),
    files: () => run(mods.android.dangerous, null),
  };
}

describe("the plugin", () => {
  it("is the first of the app's config, with the backup left on as Expo sets it", () => {
    // First, it runs last: only there it sees the rules any other one named.
    expect(appJson.expo.plugins[0]).toBe("./plugins/withBackupRules.js");
    expect(appJson.expo.android).not.toHaveProperty("allowBackup");
    // Its rules keep only the preferences: the weigh-ins would drop out.
    expect(JSON.stringify(appJson.expo.plugins)).not.toContain("expo-secure-store");
  });

  it("writes the files the manifest names, and touches no iPhone", async () => {
    const root = mkdtempSync(join(tmpdir(), "backup-rules-"));
    try {
      const project = prebuild(withBackupRules({ name: "MuW", slug: "muw" }), root);
      expect(project.ios).toBeUndefined();
      const application: { $: Record<string, string> } = { $: { ...APPLICATION } };
      await project.manifest(application);
      const named = Object.values(application.$)
        .filter((value) => value.startsWith("@xml/"))
        .map((value) => `${value.slice("@xml/".length)}.xml`);
      expect(named).toHaveLength(2);

      const folder = join(root, "app/src/main/res/xml");
      expect(existsSync(folder)).toBe(false);
      await project.files();
      expect(readdirSync(folder).sort()).toEqual(named.sort());
      for (const [name, rules] of Object.entries(ruleFiles())) {
        expect(readFileSync(join(folder, `${name}.xml`), "utf8")).toBe(rules);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("stops the build for the rules of a plugin that comes after it", async () => {
    const theirs = withAndroidManifest(
      withBackupRules({ name: "MuW", slug: "muw" }),
      (project) => {
        const application = project.modResults.manifest.application?.[0];
        Object.assign(application?.$ ?? {}, {
          "android:dataExtractionRules": "@xml/theirs",
        });
        return project;
      },
    );
    await expect(
      prebuild(theirs, "").manifest({ $: { ...APPLICATION } }),
    ).rejects.toThrow(
      '[withBackupRules] android:dataExtractionRules is already "@xml/theirs"',
    );
  });
});
