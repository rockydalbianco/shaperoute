"""In the throwaway build only: what an app made with the iOS 27 SDK needs to
open (a scene), no update from the network, and the JavaScript from inside the
app also in Debug (no Metro runs beside it).
    python3 scene.py ios/MuW"""
import plistlib, re, sys
from pathlib import Path
app = Path(sys.argv[1])
swift = app / "AppDelegate.swift"
s = swift.read_text()
if "ExpoReactNativeFactoryProvider" not in s:
    s, n = re.subn(r"class AppDelegate: ExpoAppDelegate \{",
                   "class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {", s)
    assert n == 1, "AppDelegate"
    s, n = re.subn(r"#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow.*?#endif\n", "", s, flags=re.S)
    assert n == 1, "window"
    s, n = re.subn(r"#if DEBUG\n.*?#else\n(.*?)#endif\n", r"\1", s, flags=re.S)
    assert n == 1, "bundleURL"
    swift.write_text(s)
info = app / "Info.plist"
p = plistlib.loads(info.read_bytes())
p["UIApplicationSceneManifest"] = {
    "UIApplicationSupportsMultipleScenes": False,
    "UISceneConfigurations": {"UIWindowSceneSessionRoleApplication": [
        {"UISceneConfigurationName": "Default Configuration",
         "UISceneDelegateClassName": "EXExpoAppSceneDelegate"}]},
}
p.setdefault("NSAppTransportSecurity", {})["NSAllowsLocalNetworking"] = True
info.write_bytes(plistlib.dumps(p))
expo = app / "Supporting" / "Expo.plist"
e = plistlib.loads(expo.read_bytes())
e["EXUpdatesEnabled"] = False
expo.write_bytes(plistlib.dumps(e))
print("scene and updates patched")
