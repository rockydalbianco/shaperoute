import CoreMotion
import ExpoModulesCore
import Foundation

/// The motion sensors of the AirPods (TASK-627, the trial): attitude,
/// rotation rate, the user's acceleration and gravity, as iOS gives them
/// from one of the two headphones, about 25 times a second. The app only
/// records and shows them; nothing leaves the phone.
public class HeadphoneMotionModule: Module {
  private let manager = CMHeadphoneMotionManager()
  private let queue: OperationQueue = {
    let queue = OperationQueue()
    queue.name = "app.getmuw.headphone-motion"
    queue.maxConcurrentOperationCount = 1
    return queue
  }()
  private lazy var connection = ConnectionDelegate { [weak self] connected in
    self?.sendEvent("onConnection", ["connected": connected])
  }

  public func definition() -> ModuleDefinition {
    Name("MuWHeadphoneMotion")

    Events("onSample", "onConnection")

    /// Whether this build may read the headphones' motion at all: iOS
    /// stops an app that asks without the usage text in its Info.plist, so
    /// a build without the text answers no.
    Function("isAvailable") { () -> Bool in
      return self.allowedByPlist && self.manager.isDeviceMotionAvailable
    }

    /// "authorized", "denied", "restricted" or "notDetermined": the
    /// «Motion & Fitness» permission, asked by iOS at the first start.
    Function("permission") { () -> String in
      switch CMHeadphoneMotionManager.authorizationStatus() {
      case .authorized: return "authorized"
      case .denied: return "denied"
      case .restricted: return "restricted"
      default: return "notDetermined"
      }
    }

    /// Starts the samples; false when this build or phone cannot.
    Function("start") { () -> Bool in
      guard self.allowedByPlist, self.manager.isDeviceMotionAvailable else {
        return false
      }
      self.manager.delegate = self.connection
      if self.manager.isDeviceMotionActive {
        return true
      }
      self.manager.startDeviceMotionUpdates(to: self.queue) { [weak self] motion, _ in
        guard let self = self, let motion = motion else {
          return
        }
        self.sendEvent("onSample", Self.sample(motion))
      }
      return true
    }

    Function("stop") {
      self.manager.stopDeviceMotionUpdates()
    }

    OnDestroy {
      self.manager.stopDeviceMotionUpdates()
    }
  }

  private var allowedByPlist: Bool {
    return Bundle.main.object(forInfoDictionaryKey: "NSMotionUsageDescription") != nil
  }

  /// Angles in degrees, rotation in degrees a second, accelerations in g,
  /// time in seconds since the phone started.
  private static func sample(_ motion: CMDeviceMotion) -> [String: Any] {
    let degrees = 180.0 / Double.pi
    let side: String
    switch motion.sensorLocation {
    case .headphoneLeft: side = "left"
    case .headphoneRight: side = "right"
    default: side = "unknown"
    }
    return [
      "t": motion.timestamp,
      "rollDeg": motion.attitude.roll * degrees,
      "pitchDeg": motion.attitude.pitch * degrees,
      "yawDeg": motion.attitude.yaw * degrees,
      "rotX": motion.rotationRate.x * degrees,
      "rotY": motion.rotationRate.y * degrees,
      "rotZ": motion.rotationRate.z * degrees,
      "accX": motion.userAcceleration.x,
      "accY": motion.userAcceleration.y,
      "accZ": motion.userAcceleration.z,
      "gravX": motion.gravity.x,
      "gravY": motion.gravity.y,
      "gravZ": motion.gravity.z,
      "side": side,
    ]
  }
}

/// Tells when the headphones connect and disconnect.
private final class ConnectionDelegate: NSObject, CMHeadphoneMotionManagerDelegate {
  private let onChange: (Bool) -> Void

  init(onChange: @escaping (Bool) -> Void) {
    self.onChange = onChange
  }

  func headphoneMotionManagerDidConnect(_ manager: CMHeadphoneMotionManager) {
    onChange(true)
  }

  func headphoneMotionManagerDidDisconnect(_ manager: CMHeadphoneMotionManager) {
    onChange(false)
  }
}
