import { MARK, withWearSettings } from "../../plugins/withWearApp";

/** The end of the settings.gradle of Expo SDK 57's template. */
const TEMPLATE = [
  "rootProject.name = 'MuW'",
  "",
  "expoAutolinking.useExpoVersionCatalog()",
  "",
  "include ':app'",
  "includeBuild(expoAutolinking.reactNativeGradlePlugin)",
  "",
].join("\n");

describe("the Wear OS projects in the phone's settings.gradle (TASK-527 A1)", () => {
  it("includes the two projects from targets/wear, after the template", () => {
    const settings = withWearSettings(TEMPLATE);
    expect(settings.startsWith(TEMPLATE)).toBe(true);
    expect(settings).toContain(MARK);
    expect(settings).toContain("include ':wear-core'");
    expect(settings).toContain(
      "project(':wear-core').projectDir = new File(rootProject.projectDir, '../targets/wear/core')",
    );
    expect(settings).toContain("include ':wear-app'");
    expect(settings).toContain(
      "project(':wear-app').projectDir = new File(rootProject.projectDir, '../targets/wear/app')",
    );
  });

  it("adds them once, at a second prebuild too", () => {
    const once = withWearSettings(TEMPLATE);
    expect(withWearSettings(once)).toBe(once);
  });

  it("puts them on lines of their own when the file has no last newline", () => {
    const settings = withWearSettings("include ':app'");
    expect(settings).toContain("include ':app'\n\n// MuW Wear OS (TASK-527)\n");
  });
});
