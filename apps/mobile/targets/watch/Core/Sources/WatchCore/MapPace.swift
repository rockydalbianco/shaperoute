import Foundation

/// How often a map on the wrist follows the runner (TASK-587): a fix comes
/// every second, and moving the camera and drawing the line again at each
/// one costs the battery for nothing a glance would see. The map follows
/// at most every `everyMs`, and not at all with the screen dimmed (the
/// always-on display, `isLuminanceReduced`); lit again, it follows at once.
public struct MapPace: Equatable, Sendable {
    /// The least time between two moves of the map.
    public static let everyMs: Int64 = 3000

    private var movedAt: Int64?

    public init() {}

    /// Whether the map follows a fix that came at `at`, the screen `dimmed`
    /// or not; when it does, the next waits `everyMs`.
    public mutating func follows(at: Int64, dimmed: Bool) -> Bool {
        guard !dimmed else {
            return false
        }
        if let movedAt, at - movedAt < Self.everyMs {
            return false
        }
        movedAt = at
        return true
    }

    /// The screen lit again, or the map shown again: the next fix moves it.
    public mutating func reset() {
        movedAt = nil
    }
}
