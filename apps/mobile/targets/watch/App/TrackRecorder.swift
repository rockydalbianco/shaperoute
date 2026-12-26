import CoreLocation
import Foundation
import HealthKit
import WatchCore

/// The positions of a workout with the GPS (TASK-370 part B3c, ADR-0314):
/// the watch's own, with or without a route. Kept in WatchCore's TrackLog
/// for the phone, which gets the finished workout as a file; and in an
/// `HKWorkoutRouteBuilder`, so that the line is also in the workout Apple
/// Health saves («un'attività, un allenamento», TASK-321). Each position
/// goes on to the guidance (`onFix`) on a run with a route.
@MainActor
final class TrackRecorder: NSObject {
    /// A position as it comes, for the guidance.
    var onFix: ((CLLocation) -> Void)?
    /// Called every `tickS` while recording, whatever the sport and also
    /// without positions: the clock of the journal (TASK-586 part D).
    var onTick: (() -> Void)?

    private static let tickS: UInt64 = 5
    private var ticks: Task<Void, Never>?
    private let location = CLLocationManager()
    private var routeBuilder: HKWorkoutRouteBuilder?
    private(set) var log = TrackLog()
    /// The top speed and the waves so far, on the water (TASK-533 part F).
    private(set) var water = WaterLive()
    private var recording = false
    /// Whether the sport takes positions: in the gym, yoga, stretching and
    /// pilates the GPS stays off, also when the location is allowed.
    private var gps = false

    override init() {
        super.init()
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyBest
        location.distanceFilter = kCLDistanceFilterNone
    }

    /// A workout about to start: nothing of the one before is kept, whatever
    /// the sport (TASK-586 A1). With the GPS, the location is asked for now,
    /// during the countdown. In the air (TASK-305 part R4) the
    /// positions are a flight's: Apple's `.airborne` does not hold them to
    /// roads and paths.
    /// On the water (TASK-533 part F) as a ride: Apple's `.otherNavigation`
    /// does not hold the positions to roads.
    func prepare(
        store: HKHealthStore, gps: Bool, ride: Bool, air: Bool = false, waves: Bool = false
    ) {
        stop()
        self.gps = gps
        log = TrackLog()
        water = WaterLive(waves: waves)
        routeBuilder = gps && HKHealthStore.isHealthDataAvailable()
            ? HKWorkoutRouteBuilder(healthStore: store, device: nil) : nil
        guard gps else {
            return
        }
        location.activityType = air ? .airborne : ride ? .otherNavigation : .fitness
        location.requestWhenInUseAuthorization()
    }

    /// The countdown ended: the positions start, for a sport with the GPS.
    func start() {
        recording = true
        if gps {
            location.startUpdatingLocation()
        }
        ticks = Task { [weak self] in
            while true {
                try? await Task.sleep(nanoseconds: Self.tickS * 1_000_000_000)
                guard let self, !Task.isCancelled else {
                    return
                }
                self.onTick?()
            }
        }
    }

    func pause(at ms: Int64) {
        log.pause(at: ms)
    }

    func resume(at ms: Int64) {
        log.resume(at: ms)
        water.resume()
    }

    /// No more positions: the workout ended, or never started.
    func stop() {
        recording = false
        ticks?.cancel()
        ticks = nil
        location.stopUpdatingLocation()
    }

    /// The workout ended (TASK-586 A2): the positions stop, and its log and
    /// the builder of its line in Apple Health go with it, so that a new
    /// workout started while Apple Health is still saving can neither stop
    /// them nor be stopped by them. The water's numbers stay for the summary
    /// until the next `prepare`.
    func handOff() -> (log: TrackLog, routeBuilder: HKWorkoutRouteBuilder?) {
        stop()
        let handed = (log: log, routeBuilder: routeBuilder)
        log = TrackLog()
        routeBuilder = nil
        return handed
    }

    /// Nothing kept: a workout ended during its countdown.
    func discard() {
        stop()
        routeBuilder?.discard()
        routeBuilder = nil
        log = TrackLog()
        water = WaterLive()
    }

    private func received(_ locations: [CLLocation]) {
        guard recording else {
            return
        }
        let good = locations.filter {
            $0.horizontalAccuracy >= 0 && $0.horizontalAccuracy <= Navigator.poorFixM
        }
        if !good.isEmpty {
            routeBuilder?.insertRouteData(good) { _, _ in }
        }
        for fix in locations where fix.horizontalAccuracy >= 0 {
            let kept = log.fixes.count
            log.add(
                TrackFixPoint(
                    point: LatLon(fix.coordinate.latitude, fix.coordinate.longitude),
                    timeMs: Int64((fix.timestamp.timeIntervalSince1970 * 1000).rounded(.down)),
                    accuracyM: fix.horizontalAccuracy,
                    altitudeM: fix.verticalAccuracy >= 0 ? fix.altitude : nil))
            if log.fixes.count > kept, let last = log.fixes.last {
                water.add(last, pauses: log.pauses)
            }
            onFix?(fix)
        }
    }
}

extension TrackRecorder: CLLocationManagerDelegate {
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        Task { @MainActor in
            self.received(locations)
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}
}
