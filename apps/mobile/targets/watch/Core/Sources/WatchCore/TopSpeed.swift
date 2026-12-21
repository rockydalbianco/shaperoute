import Foundation

/// One step of a track on the water, from a fix to the next (TASK-533 part
/// F, ADR-0428): its metres, its time with the pauses left out, and whether
/// it comes right after a pause, as the phone's `stepAt` and the `gap` of
/// its fixes (src/navigation/trackRecorder.ts). After a pause the step has
/// no metres, wherever the pause was spent.
public struct WaterStep: Equatable, Sendable {
    public var metres: Double
    public var ms: Int64
    public var gap: Bool

    public init(metres: Double, ms: Int64, gap: Bool) {
        self.metres = metres
        self.ms = ms
        self.gap = gap
    }

    /// The step from `from` to `to` of a workout with `pauses`; `gap` when a
    /// pause came between the two.
    public static func between(
        _ from: TrackFixPoint, _ to: TrackFixPoint, gap: Bool, pauses: [TrackPause]
    ) -> WaterStep {
        var paused: Int64 = 0
        for pause in pauses {
            let start = max(from.timeMs, pause.fromMs)
            let end = min(to.timeMs, pause.toMs)
            if end > start {
                paused += end - start
            }
        }
        return WaterStep(
            metres: gap ? 0 : RouteProgress.metresBetween(from.point, to.point),
            ms: max(0, to.timeMs - from.timeMs - paused),
            gap: gap)
    }

    /// Metres a second; 0 for a step with no time.
    var mps: Double {
        ms > 0 ? metres / (Double(ms) / 1000) : 0
    }

    /// A pause, a hole in the fixes or a jump of the GPS: nothing is held
    /// across it (src/water/topSpeed.ts, surfWaves.ts).
    var broken: Bool {
        gap || ms <= 0 || ms > TopSpeedScan.maxStepMs || mps > TopSpeedScan.maxWaterMps
    }
}

/// The top speed of an outing on the water as the watch reads it, step by
/// step while it is recorded: the best one held for ten seconds, so one
/// jump of the GPS does not make it (the user's choice of 2026-12-02). The
/// port of src/water/topSpeed.ts: the same numbers for the same track, and
/// Fixtures/water.json checks it on both sides. Pure.
public struct TopSpeedScan: Equatable, Sendable {
    /// How long the wind sports hold their top speed.
    public static let holdMs: Int64 = 10_000
    /// A step over this is the GPS, not a boat nor a board: 70 knots.
    public static let maxWaterMps = 36.0
    /// A window is held only while its fixes keep coming.
    public static let maxStepMs: Int64 = 5_000

    public let holdMs: Int64
    /// The steps of the window, from its oldest.
    private var window: [WaterStep] = []
    private var metres = 0.0
    private var ms: Int64 = 0
    /// The best speed held, in metres a second; nil until one is.
    public private(set) var topMps: Double?

    public init(holdMs: Int64 = TopSpeedScan.holdMs) {
        self.holdMs = holdMs
    }

    /// The next step of the track.
    public mutating func add(_ step: WaterStep) {
        if step.broken {
            // Nothing held across it: the next window starts here.
            window.removeAll()
            metres = 0
            ms = 0
            return
        }
        window.append(step)
        metres += step.metres
        ms += step.ms
        // The shortest window back from this fix that lasts `holdMs`.
        while window.count > 1, ms - window[0].ms >= holdMs {
            metres -= window[0].metres
            ms -= window[0].ms
            window.removeFirst()
        }
        if ms >= holdMs {
            let speed = metres / (Double(ms) / 1000)
            if topMps == nil || speed > topMps! {
                topMps = speed
            }
        }
    }
}

/// The water numbers of a workout while it is recorded (TASK-533 part F):
/// each fix the TrackLog keeps goes on as a step to the top speed and, for a
/// surf session, to the waves. The phone counts them again from the track
/// when it arrives; the two read the same steps, but the phone's recorder
/// leaves out a few more fixes, so the wrist's is the count so far. Pure.
public struct WaterLive: Equatable, Sendable {
    public private(set) var top = TopSpeedScan()
    public private(set) var surf = SurfScan()
    private var last: TrackFixPoint?
    private var resumed = false

    /// `waves` for a surf session: the waves counted, and the top speed held
    /// for `SurfScan.speedHoldMs`, as the phone's `waterNumbers`.
    public init(waves: Bool = false) {
        top = TopSpeedScan(holdMs: waves ? SurfScan.speedHoldMs : TopSpeedScan.holdMs)
    }

    /// The workout went on after a pause: the next fix starts a new stretch.
    public mutating func resume() {
        resumed = true
    }

    /// A fix the TrackLog kept, with the workout's pauses so far.
    public mutating func add(_ fix: TrackFixPoint, pauses: [TrackPause]) {
        defer {
            last = fix
            resumed = false
        }
        guard let last else {
            return
        }
        let step = WaterStep.between(last, fix, gap: resumed, pauses: pauses)
        top.add(step)
        surf.add(step)
    }
}
