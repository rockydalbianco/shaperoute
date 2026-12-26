import ExpoModulesCore
import Foundation

/// Keeps a folder of the app out of the iPhone's backups (TASK-714). The mark
/// is on the folder and covers what is in it, also the files that come later
/// or take the place of others. It goes away with the folder: the app marks
/// again each one it makes (src/storage/outOfBackup.ts).
public class BackupExclusionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MuWBackupExclusion")

    /// Marks the folder at `folder`, and says whether it is marked now.
    Function("excludeFolder") { (folder: URL) -> Bool in
      return Self.excludeFolder(folder)
    }
  }

  /// False when there is no folder there, or the phone refuses the mark. Never
  /// a single file: a file saved again loses its mark.
  static func excludeFolder(_ url: URL) -> Bool {
    var isDirectory: ObjCBool = false
    guard url.isFileURL,
      FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory),
      isDirectory.boolValue
    else {
      return false
    }
    var folder = url
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    do {
      try folder.setResourceValues(values)
      // Read again from the disk, not what the URL remembers.
      folder.removeAllCachedResourceValues()
      let now = try folder.resourceValues(forKeys: [.isExcludedFromBackupKey])
      return now.isExcludedFromBackup == true
    } catch {
      return false
    }
  }
}
