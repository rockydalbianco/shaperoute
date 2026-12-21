import Foundation

/// The waves of a surf session as the watch counts them, step by step while
/// it is recorded (TASK-533 part F, ADR-0428; the user's choices «Onde dalla
/// traccia» of 2026-12-02 and «Velocità, onde live» of 2026-12-05). An
/// estimate: a wave is a stretch ridden faster than anyone paddles, long
/// enough in seconds and in metres. The port of src/water/surfWaves.ts: the
/// same waves for the same track, and Fixtures/water.json checks it on both
/// sides. Pure.
public struct SurfScan: Equatable, Sendable {
    /// Faster than this is a ride.
    public static let waveMinMps = 3.0
    /// A ride lasts at least this long,
    public static let waveMinMs: Int64 = 4_000
    /// and covers at least these metres.
    public static let waveMinM = 15.0
    /// A slower moment shorter than this is still the same wave.
    public static let waveGapMs: Int64 = 2_000
    /// The top speed of a surf session is held for this long, not the ten
    /// seconds of the wind sports: a ride lasts a few seconds
    /// (`WAVE_SPEED_HOLD_MS`, ADR-0428 precisazione B).
    public static let speedHoldMs: Int64 = 3_000

    /// The metres of each wave ended, in their order.
    public private(set) var waveMetres: [Double] = []
    /// The ride going on: whether there is one, what it holds up to its last
    /// fast step, and the slow time since.
    private var riding = false
    private var metres = 0.0
    private var ms: Int64 = 0
    private var slowM = 0.0
    private var slowMs: Int64 = 0

    public init() {}

    /// The next step of the track.
    public mutating func add(_ step: WaterStep) {
        if step.broken {
            // A pause, a hole in the fixes or a jump of the GPS ends the ride.
            close()
            return
        }
        if step.mps >= Self.waveMinMps {
            if riding {
                // The slow moment inside the ride is of the ride.
                metres += slowM
                ms += slowMs
            }
            riding = true
            metres += step.metres
            ms += step.ms
            slowM = 0
            slowMs = 0
        } else if riding {
            slowM += step.metres
            slowMs += step.ms
            if slowMs > Self.waveGapMs {
                close()
            }
        }
    }

    /// The waves so far, the ride going on as the last when it is long
    /// enough, as the end of the track would close it.
    public var waves: [Double] {
        rideMetres.map { waveMetres + [$0] } ?? waveMetres
    }

    /// The metres of the longest of `waves`; nil with none.
    public var longestM: Double? {
        waves.max()
    }

    /// The ride going on, in metres, when it is long enough to be a wave.
    private var rideMetres: Double? {
        riding && ms >= Self.waveMinMs && metres >= Self.waveMinM ? metres : nil
    }

    private mutating func close() {
        if let wave = rideMetres {
            waveMetres.append(wave)
        }
        riding = false
        metres = 0
        ms = 0
        slowM = 0
        slowMs = 0
    }
}
