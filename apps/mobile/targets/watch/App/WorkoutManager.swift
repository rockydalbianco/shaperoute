import Foundation
import HealthKit
import WatchCore
import WatchKit
import os

/// The workout on the wrist (TASK-370 part A2, ADR-0314). WatchCore's
/// `Workout` says the phase and the moving time, so a command that came
/// twice, from the wrist and from the phone, counts once; HealthKit records
/// with an `HKWorkoutSession` and its `HKLiveWorkoutBuilder`, which saves
/// the workout in Apple Health at the end: one activity, one workout
/// (TASK-321). The phone hears the state and the heart rate only while it
/// follows the workout (TASK-587, ADR-0458): `PhoneUpdates` says when.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
    @Published private(set) var workout: Workout?
    @Published private(set) var sport: WatchSport?
    /// The seconds left of the countdown.
    @Published private(set) var countdown = 0
    @Published private(set) var distanceM = 0.0
    @Published private(set) var heartRate: Int?
    @Published private(set) var kcal = 0.0
    /// The distance by moving time, for the pace now and the last
    /// kilometre.
    @Published private(set) var paces = WatchPaces()
    /// The match's buttons (TASK-552 part F), for a sport with a match;
    /// kept until the next workout, so its taps go with this one's file.
    @Published private(set) var matchPad: MatchPad?

    /// The sports of the watch, in the app's order; the swim is not one yet.
    let sports: [WatchSport] = (try? WatchSports.offered()) ?? []
    /// The units chosen on the phone (part A3), kept for the next time;
    /// until the phone says, as the app does: the watch's own measurement
    /// system.
    @Published private(set) var units: WatchUnits =
        UserDefaults.standard.string(forKey: WorkoutManager.unitsKey).flatMap(WatchUnits.init)
        ?? (Locale.current.measurementSystem == .metric ? .km : .mi)
    /// The heart rate zones of the phone (part B5), kept for the next
    /// time; none until the phone has an age or a max heart rate.
    @Published private(set) var heartZones: HeartZones? =
        (UserDefaults.standard.array(forKey: WorkoutManager.zonesKey) as? [Int])
        .flatMap(HeartZones.init(limits:))

    private let store = HKHealthStore()
    private let phone = PhoneLink()
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var countdownTask: Task<Void, Never>?
    /// Woken by the phone (part B4): the wait for its start message.
    private var wakeTask: Task<Void, Never>?
    /// What the phone is told, and when (TASK-587, ADR-0458).
    private var updates = PhoneUpdates()
    /// The average heart rate of the workout, as Apple Health keeps it
    /// (`averageQuantity`, TASK-587): the one the Health app shows.
    private var heartAverage: Double?
    /// What the track of the workout going on needs (TASK-586, ADR-0457):
    /// a new one at each start, taken out at the end.
    private var record: WorkoutRecord?
    /// The file of the workout going on, for an app that does not live to
    /// its end (TASK-586 part D): what is due to it, and when.
    private var journal = WorkoutJournal()
    /// When the workout on the summary ended (TASK-713): a start the phone
    /// sent before it is an old one, and the summary stays.
    private var finishedAtMs: Int64?
    /// The workouts ended and still saving in Apple Health, by their
    /// session: the track goes to the phone from here, not from the
    /// workout on the screen, which «Done» or a new start change.
    private var endings: [ObjectIdentifier: Ending] = [:]

    /// The seconds of the countdown, as the phone's.
    static let countdownSeconds = 3
    /// How long a workout ended waits for Apple Health to save it before
    /// its track goes to the phone without it (TASK-586 A5): the save
    /// usually takes a second or two.
    static let saveWaitS: UInt64 = 30
    private static let logger = Logger(
        subsystem: Bundle.main.bundleIdentifier ?? "MuW.watch", category: "workout")
    /// Where the phone's units are kept.
    static let unitsKey = "units"
    /// Where the phone's heart rate zones are kept.
    static let zonesKey = "heartZones"

    var phase: WorkoutPhase {
        workout?.phase ?? .ready
    }

    /// Where the routes the phone sends are kept (part B3a).
    private let routes: RouteStore?
    /// The guidance along a route, on a run with one (part B3b).
    let guide = GuideSession()
    /// The positions of a workout with the GPS, for the phone and Apple
    /// Health (part B3c).
    private let recorder = TrackRecorder()
    /// The line, the arrow and the climb on the wrist (part B5).
    let live = LiveRun()

    init(routes: RouteStore? = nil) {
        self.routes = routes
        super.init()
        phone.onMessage = { [weak self] message in
            self?.receive(message)
        }
        recorder.onFix = { [weak self] fix in
            guard let self else {
                return
            }
            self.guide.follow(fix)
            if self.phase == .running {
                self.live.follow(fix)
            }
        }
        recorder.onTick = { [weak self] in
            self?.keepJournal()
        }
        closeLeftSession()
    }

    /// The average heart rate of the workout so far.
    var heartAvgBpm: Int? {
        heartAverage.map { Int($0.rounded()) }
    }

    /// The zone of the heart rate now, 1 to 5, when the phone sent zones.
    var heartZone: Int? {
        guard let heartRate, let heartZones else {
            return nil
        }
        return heartZones.zone(of: heartRate)
    }

    func movingMs(at date: Date) -> Int64 {
        workout?.movingMs(at: Self.ms(date)) ?? 0
    }

    /// Seconds a kilometre over the last 200 m, as the app's "Pace now".
    func recentPaceS(at date: Date) -> Double? {
        paces.recentPaceS(
            movingNowMs: movingMs(at: date),
            standingSPerKm: sport?.pace == .swim
                ? WatchPaces.swimStandingSPerKm : WatchPaces.standingSPerKm)
    }

    /// The top speed and the waves so far, on the water (TASK-533 part F).
    var water: WaterLive {
        recorder.water
    }

    /// The last whole kilometre (mile, 500 m on the water, 100 m swimming),
    /// as the app's "Last km".
    var lastSplit: WatchSplit? {
        paces.lastSplit(unitM: splitM)
    }

    var splitM: Double {
        switch sport?.pace ?? .km {
        case .km:
            return units.metres
        case .paddle:
            return 500
        case .swim:
            return 100
        }
    }

    /// What the watch asks of Apple Health, once.
    func authorize() async {
        guard HKHealthStore.isHealthDataAvailable() else {
            return
        }
        let quantities = Self.distanceTypes.union([
            HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned),
        ])
        // The workout's line too (part B3c): HKWorkoutRouteBuilder.
        let share: Set<HKSampleType> = Set(quantities.filter { $0 != HKQuantityType(.heartRate) })
            .union([HKObjectType.workoutType(), HKSeriesType.workoutRoute()])
        let read: Set<HKObjectType> = Set(quantities).union([HKObjectType.workoutType()])
        try? await store.requestAuthorization(toShare: share, read: read)
    }

    // MARK: From the wrist and from the phone

    /// A workout of `sport`, along `route` when there is one (part B3b).
    func start(_ sport: WatchSport, route: WatchRoute? = nil) {
        wakeTask?.cancel()
        wakeTask = nil
        var next = Workout(activity: sport.activity)
        guard phase == .ready, next.apply(.start, at: Self.now()) else {
            return
        }
        if let route {
            guide.begin(route)
        }
        // A record of its own for every sport (TASK-586 A1).
        record = WorkoutRecord(activity: sport.activity, startedAtMs: Self.now(), route: route)
        journal = WorkoutJournal()
        heartAverage = nil
        live.begin()
        recorder.prepare(
            store: store, gps: sport.gps, ride: (route?.ride ?? false) || sport.speed != nil,
            air: sport.activity == "paragliding", waves: sport.waves)
        self.sport = sport
        workout = next
        matchPad = WatchMatchSport(activity: sport.activity).map {
            MatchPad(sport: $0, startedAtMs: Self.now())
        }
        distanceM = 0
        heartRate = nil
        kcal = 0
        paces = WatchPaces()
        prepareSession(for: sport)
        countdown = Self.countdownSeconds
        countdownTask = Task { [weak self] in
            for left in stride(from: Self.countdownSeconds, to: 0, by: -1) {
                self?.countdown = left
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                if Task.isCancelled {
                    return
                }
            }
            self?.countdownDone()
        }
        changed()
    }

    func pause() {
        guard apply(.pause) else {
            return
        }
        session?.pause()
    }

    func resume() {
        guard apply(.resume) else {
            return
        }
        session?.resume()
    }

    /// The phone woke the app for a workout (part B4): its start message,
    /// with the app's sport, follows once the app is up. Without it within
    /// `WatchWake.waitS`, the sport of the configuration starts; a workout
    /// already on lets it go, as a second start.
    func wake(_ configuration: HKWorkoutConfiguration) {
        // Apple wakes the app as the phone's workout starts: a summary left
        // on the screen makes room for it (TASK-713).
        if phase == .finished {
            done()
        }
        guard phase == .ready, wakeTask == nil else {
            return
        }
        updates.phoneWoke()
        let appleWorkout = Int(configuration.activityType.rawValue)
        let outdoor = configuration.locationType != .indoor
        wakeTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(WatchWake.waitS * 1_000_000_000))
            guard let self, !Task.isCancelled else {
                return
            }
            self.wakeTask = nil
            guard self.phase == .ready,
                let sport = WatchWake.sport(
                    appleWorkout: appleWorkout, outdoor: outdoor, among: self.sports)
            else {
                return
            }
            self.start(sport)
        }
    }

    /// The end; during the countdown it stops it, and nothing is recorded.
    func end() {
        if phase == .countdown {
            guard apply(.cancel) else {
                return
            }
            countdownTask?.cancel()
            countdownTask = nil
            guide.stop()
            recorder.discard()
            builder?.discardWorkout()
            session?.end()
            session = nil
            builder = nil
            record = nil
            sport = nil
            workout = nil
            updates.workoutOver()
            return
        }
        guard apply(.end), let ending = close(at: Date()) else {
            return
        }
        // The builder saves the workout when the session says it ended, and
        // the track goes to the phone then; without Apple Health, now.
        if let session = ending.session {
            endings[ObjectIdentifier(session)] = ending
            session.end()
        } else {
            deliver(ending, endedAt: ending.endedAt)
        }
    }

    /// The summary seen: ready for the next workout.
    func done() {
        guard apply(.reset) else {
            return
        }
        workout = nil
        sport = nil
        updates.workoutOver()
    }

    private func receive(_ message: WatchMessage) {
        // A watch left on the summary takes the phone's next workout
        // (TASK-713). Before the phone is heard: leaving the summary stops
        // the updates, and the start heard after it starts them anew.
        // The workout on the summary is not touched: its record, session
        // and builder left with `close`, and its track goes from `endings`.
        // Only for a sport this watch offers: any other starts nothing
        // here, and the summary stays.
        if case let .start(activity, .phone, at) = message,
            sports.contains(where: { $0.activity == activity }),
            SummaryLeave.leaves(phase, startAt: at, finishedAtMs: finishedAtMs)
        {
            done()
        }
        // Before the start below, which tells a phone that follows.
        updates.heard(message, during: workout != nil)
        switch message {
        case let .start(activity, .phone, _):
            // A sport this watch does not offer (a newer phone's) is left
            // out: the phone records it on its own.
            if let sport = sports.first(where: { $0.activity == activity }) {
                start(sport)
            }
        case let .command(command, .phone, _):
            switch command {
            case .start:
                break
            case .pause:
                pause()
            case .resume:
                resume()
            case .end:
                end()
            }
        case let .settings(chosen, zones, _):
            units = chosen
            UserDefaults.standard.set(chosen.rawValue, forKey: Self.unitsKey)
            // A phone with no age and no max heart rate says no zones.
            heartZones = zones
            UserDefaults.standard.set(zones?.limits, forKey: Self.zonesKey)
        case .route, .routes:
            routes?.receive(message)
        case let .match(card, _):
            matchPad?.apply(card)
        default:
            break
        }
    }

    // MARK: The match from the wrist (TASK-552 part F, ADR-0436)

    /// A button of the match: counted on the wrist at once, sent to the
    /// phone (now, or as soon as it is near), with a short tap on the wrist.
    func matchTap(_ key: String) {
        guard workout != nil, var pad = matchPad,
            let message = pad.tap(key, id: UUID().uuidString, atMs: Self.now())
        else {
            return
        }
        matchPad = pad
        phone.sendMatch(message)
        WKInterfaceDevice.current().play(.click)
    }

    /// «Undo»: the wrist's last tap taken back.
    func matchUndo() {
        guard var pad = matchPad, let message = pad.undo(at: Self.now()) else {
            return
        }
        matchPad = pad
        phone.sendMatch(message)
        WKInterfaceDevice.current().play(.click)
    }

    // MARK: The end (TASK-586, ADR-0457)

    /// The workout just ended: its record, with the log and the line the
    /// recorder hands over, leaves the screen's workout with its session
    /// and builder. A wait starts: without Apple Health's answer within
    /// `saveWaitS`, the track goes without it.
    private func close(at date: Date) -> Ending? {
        guard var record, let workout else {
            return nil
        }
        record.arrived = guide.arrived
        guide.stop()
        let handed = recorder.handOff()
        record.log = handed.log
        record.distanceM = distanceM
        record.kcal = kcal
        record.heartAvgBpm = heartAvgBpm
        self.record = nil
        let ending = Ending(
            record: record, workout: workout, endedAt: date, session: session,
            builder: builder, routeBuilder: handed.routeBuilder)
        ending.matchTaps = matchPad?.taps ?? []
        session = nil
        builder = nil
        if ending.session != nil {
            Task { [weak self] in
                try? await Task.sleep(nanoseconds: Self.saveWaitS * 1_000_000_000)
                guard let self, !ending.trackTaken else {
                    return
                }
                Self.logger.error("Apple Health did not save the workout in time")
                self.deliver(ending, endedAt: ending.endedAt)
            }
        }
        return ending
    }

    /// The session of `ending` ended: Apple Health saves the workout, then
    /// its line, then the track goes.
    private func save(_ ending: Ending, endedAt date: Date) {
        guard let builder = ending.builder else {
            deliver(ending, endedAt: date)
            return
        }
        builder.endCollection(withEnd: date) { _, _ in
            builder.finishWorkout { saved, error in
                let totals = Self.totals(of: builder)
                let failure = error?.localizedDescription
                Task { @MainActor [weak self] in
                    if let failure {
                        Self.logger.error("Workout not saved: \(failure)")
                    }
                    ending.finishRoute(with: saved)
                    ending.record.distanceM = max(ending.record.distanceM, totals.metres ?? 0)
                    ending.record.kcal = max(ending.record.kcal, totals.kcal ?? 0)
                    if let heart = totals.heartBpm, heart > 0 {
                        ending.record.heartAvgBpm = Int(heart.rounded())
                    }
                    self?.deliver(ending, endedAt: date)
                }
            }
        }
    }

    /// The finished workout to the phone, as a file (part B3c), once: the
    /// phone shows it until it is saved or let go of. A workout without the
    /// GPS has no line, but its time, calories and heart all the same.
    private func deliver(_ ending: Ending, endedAt date: Date) {
        let endedAtMs = Self.ms(date)
        guard
            var track = ending.record.takeTrack(
                endedAtMs: endedAtMs, movingMs: ending.workout.movingMs(at: endedAtMs))
        else {
            return
        }
        // The match's taps (TASK-552 part F): the phone counts them at the
        // match's end when it did not record the match itself.
        track.matchTaps = Array(ending.matchTaps.suffix(WatchTrack.maxMatchTaps))
        phone.sendTrack(track)
    }

    // MARK: The phases

    private func countdownDone() {
        countdownTask = nil
        guard apply(.countdownDone) else {
            return
        }
        paces.add(movingMs: 0, metres: 0)
        recorder.start()
        // Under sail, on a board, surfing (TASK-533 part F): the water lock,
        // so the sea does not tap the screen; the Digital Crown lifts it.
        if sport?.speed != nil {
            WKInterfaceDevice.current().enableWaterLock()
        }
        let date = Date()
        session?.startActivity(with: date)
        builder?.beginCollection(withStart: date) { _, _ in }
    }

    /// Applies `event` to the workout and tells the phone; false when it
    /// does not apply in this phase.
    @discardableResult
    private func apply(_ event: WorkoutEvent) -> Bool {
        let at = Self.now()
        guard var next = workout, next.apply(event, at: at) else {
            return false
        }
        workout = next
        if event == .end {
            finishedAtMs = at
        }
        // The track leaves out the pauses, as the phone's (part B3c).
        if event == .pause {
            recorder.pause(at: at)
        } else if event == .resume {
            recorder.resume(at: at)
        }
        keepJournal()
        changed()
        return true
    }

    private func changed() {
        let at = Self.now()
        guard let workout, updates.phaseChanged(at: at) else {
            return
        }
        phone.send(workout.stateMessage(from: .watch, at: at, distanceM: distanceM))
    }

    private func prepareSession(for sport: WatchSport) {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType =
            HKWorkoutActivityType(rawValue: UInt(sport.appleWorkout)) ?? .other
        configuration.locationType = sport.gps ? .outdoor : .indoor
        if sport.pace == .swim {
            configuration.swimmingLocationType = .openWater
        }
        do {
            let session = try HKWorkoutSession(healthStore: store, configuration: configuration)
            let builder = session.associatedWorkoutBuilder()
            builder.dataSource = HKLiveWorkoutDataSource(
                healthStore: store, workoutConfiguration: configuration)
            session.delegate = self
            builder.delegate = self
            self.session = session
            self.builder = builder
            session.prepare()
        } catch {
            // No Apple Health (or not allowed): the clock still runs.
            session = nil
            builder = nil
        }
    }

    private func collected(
        from collecting: HKLiveWorkoutBuilder, metres: Double?, bpm: Double?,
        heartAverage average: Double?, energy: Double?
    ) {
        // An ended workout's builder still collecting (TASK-586 A2): its
        // totals are read when it is saved, not shown on the next workout.
        guard collecting === builder else {
            return
        }
        if let metres {
            distanceM = metres
            if let workout {
                paces.add(movingMs: workout.movingMs(at: Self.now()), metres: metres)
            }
        }
        if let energy {
            kcal = energy
        }
        if let bpm {
            heartRate = Int(bpm.rounded())
        }
        if let average, average > 0 {
            heartAverage = average
        }
        // Nothing to a phone that does not follow (TASK-587, ADR-0458).
        let at = Self.now()
        let due = updates.collected(
            at: at, bpm: bpm.map { Int($0.rounded()) }, during: workout != nil)
        if let rate = due.heartBpm {
            phone.send(.heartRate(bpm: rate, at: at))
        }
        if due.state, let workout {
            phone.send(workout.stateMessage(from: .watch, at: at, distanceM: distanceM))
        }
    }

    /// The system paused or resumed the session (the two buttons pressed
    /// together): the same as from the screen. A session of a workout
    /// already ended saves it; the session of the workout going on ended by
    /// the system (another workout app, an error) ends it as «Finish» does,
    /// and saves it (TASK-586 A5). Any other session is an old one: nothing.
    private func sessionChanged(
        _ changed: HKWorkoutSession, to state: HKWorkoutSessionState, at date: Date
    ) {
        if state == .ended, let ending = endings.removeValue(forKey: ObjectIdentifier(changed)) {
            save(ending, endedAt: date)
            return
        }
        guard changed === session else {
            return
        }
        switch state {
        case .paused where phase == .running:
            _ = apply(.pause)
        case .running where phase == .paused:
            _ = apply(.resume)
        case .ended:
            Self.logger.notice("The system ended the workout's session")
            endFromSystem(at: date, sessionEnded: true)
        default:
            break
        }
    }

    /// The session failed: the workout ends as with «Finish», and the track
    /// goes once Apple Health answers, or after `saveWaitS`.
    private func sessionFailed(_ failed: HKWorkoutSession, failure: String) {
        Self.logger.error("Workout session failed: \(failure)")
        guard failed === session else {
            return
        }
        endFromSystem(at: Date(), sessionEnded: false)
    }

    private func endFromSystem(at date: Date, sessionEnded: Bool) {
        guard phase == .running || phase == .paused, apply(.end),
            let ending = close(at: date)
        else {
            return
        }
        if sessionEnded {
            save(ending, endedAt: date)
        } else if let session = ending.session {
            endings[ObjectIdentifier(session)] = ending
            session.end()
        } else {
            deliver(ending, endedAt: date)
        }
    }

    // MARK: An app that does not live to the end (TASK-586 part D)

    /// The workout as it is now to its journal, when a block is due.
    private func keepJournal() {
        guard var record, let workout else {
            return
        }
        record.log = recorder.log
        record.distanceM = distanceM
        record.kcal = kcal
        record.heartAvgBpm = heartAvgBpm
        if let entry = journal.entry(
            of: record, workout: workout, taps: matchPad?.taps ?? [], at: Self.now())
        {
            phone.keep(entry)
        }
    }

    /// The session of a workout the app did not live to end: watchOS keeps
    /// it open for some minutes, for the app to take up again. Ended here at
    /// once, or it would go on under the next workout. None left, nothing.
    private func closeLeftSession() {
        let openedAt = Date()
        store.recoverActiveWorkoutSession { [weak self] left, error in
            let failure = error?.localizedDescription
            Task { @MainActor [weak self] in
                if let failure {
                    Self.logger.error("Session not recovered: \(failure)")
                }
                guard let self, let left else {
                    return
                }
                let cutAt = await withCheckedContinuation { answer in
                    self.phone.askCutAt { answer.resume(returning: $0) }
                }
                // Never the session of a workout started since the opening.
                guard left.startDate.map({ $0 < openedAt }) ?? (self.session == nil) else {
                    return
                }
                self.close(left, cutAt: cutAt)
            }
        }
    }

    /// Apple Health saves the workout of `left`, since the phone never
    /// writes a workout of the watch (TASK-321): up to `cutAt`, where the
    /// track the phone gets ends, or up to now without one. A session left
    /// in its countdown has nothing to save.
    private func close(_ left: HKWorkoutSession, cutAt: Date?) {
        Self.logger.notice("A session left open ends")
        let builder = left.associatedWorkoutBuilder()
        guard left.startDate != nil || builder.startDate != nil else {
            builder.discardWorkout()
            left.end()
            return
        }
        // The session last: it keeps the app running while Apple Health
        // saves, but no longer than `saveWaitS`.
        builder.endCollection(withEnd: cutAt ?? Date()) { _, _ in
            builder.finishWorkout { _, error in
                let failure = error?.localizedDescription
                Task { @MainActor in
                    if let failure {
                        Self.logger.error("Workout not saved: \(failure)")
                    }
                    left.end()
                }
            }
        }
        Task {
            try? await Task.sleep(nanoseconds: Self.saveWaitS * 1_000_000_000)
            if left.state != .ended {
                left.end()
            }
        }
    }

    // MARK: Units and clock

    /// The distance, the energy and the average heart rate `builder`
    /// collected so far.
    nonisolated static func totals(
        of builder: HKLiveWorkoutBuilder
    ) -> (metres: Double?, kcal: Double?, heartBpm: Double?) {
        var metres: Double?
        for type in distanceTypes {
            if let sum = builder.statistics(for: type)?.sumQuantity()?.doubleValue(for: .meter()) {
                metres = max(metres ?? 0, sum)
            }
        }
        let kcal = builder.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?
            .doubleValue(for: .kilocalorie())
        let heartBpm = builder.statistics(for: HKQuantityType(.heartRate))?.averageQuantity()?
            .doubleValue(for: Self.bpm)
        return (metres, kcal, heartBpm)
    }

    /// Beats a minute.
    nonisolated static var bpm: HKUnit {
        HKUnit.count().unitDivided(by: .minute())
    }

    /// The distances the watch may collect: one per kind of sport.
    nonisolated static var distanceTypes: Set<HKQuantityType> {
        var types: Set<HKQuantityType> = [
            HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling),
            HKQuantityType(.distanceSwimming), HKQuantityType(.distanceDownhillSnowSports),
        ]
        if #available(watchOS 11.0, *) {
            types.formUnion([
                HKQuantityType(.distanceCrossCountrySkiing), HKQuantityType(.distancePaddleSports),
            ])
        }
        return types
    }

    static func ms(_ date: Date) -> Int64 {
        Int64((date.timeIntervalSince1970 * 1000).rounded(.down))
    }

    static func now() -> Int64 {
        ms(Date())
    }
}

extension WorkoutManager: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
        from fromState: HKWorkoutSessionState, date: Date
    ) {
        Task { @MainActor in
            self.sessionChanged(workoutSession, to: toState, at: date)
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        let failure = error.localizedDescription
        Task { @MainActor in
            self.sessionFailed(workoutSession, failure: failure)
        }
    }
}

extension WorkoutManager: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(
        _ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>
    ) {
        var metres: Double?
        var bpm: Double?
        var heartAverage: Double?
        var energy: Double?
        let distances = Self.distanceTypes
        for case let type as HKQuantityType in collectedTypes {
            guard let statistics = workoutBuilder.statistics(for: type) else {
                continue
            }
            if type == HKQuantityType(.heartRate) {
                bpm = statistics.mostRecentQuantity()?.doubleValue(for: Self.bpm)
                heartAverage = statistics.averageQuantity()?.doubleValue(for: Self.bpm)
            } else if type == HKQuantityType(.activeEnergyBurned) {
                energy = statistics.sumQuantity()?.doubleValue(for: .kilocalorie())
            } else if distances.contains(type),
                let sum = statistics.sumQuantity()?.doubleValue(for: .meter())
            {
                metres = max(metres ?? 0, sum)
            }
        }
        Task { @MainActor in
            self.collected(
                from: workoutBuilder, metres: metres, bpm: bpm, heartAverage: heartAverage,
                energy: energy)
        }
    }
}

/// A workout ended and on its way to the phone (TASK-586, ADR-0457): its
/// record, its workout as it ended, the session and builders of Apple
/// Health. Each wait (the save, `saveWaitS`) holds it; the record gives the
/// track once.
@MainActor
private final class Ending {
    var record: WorkoutRecord
    let workout: Workout
    /// «Finish», or when the system ended the session.
    let endedAt: Date
    let session: HKWorkoutSession?
    let builder: HKLiveWorkoutBuilder?
    private var routeBuilder: HKWorkoutRouteBuilder?
    /// The match's taps on the wrist (TASK-552 part F), for the file.
    var matchTaps: [MatchTapRecord] = []

    init(
        record: WorkoutRecord, workout: Workout, endedAt: Date, session: HKWorkoutSession?,
        builder: HKLiveWorkoutBuilder?, routeBuilder: HKWorkoutRouteBuilder?
    ) {
        self.record = record
        self.workout = workout
        self.endedAt = endedAt
        self.session = session
        self.builder = builder
        self.routeBuilder = routeBuilder
    }

    var trackTaken: Bool {
        record.trackTaken
    }

    /// The line added to the workout Apple Health saved, once; none when
    /// it saved none.
    func finishRoute(with saved: HKWorkout?) {
        guard let routeBuilder else {
            return
        }
        self.routeBuilder = nil
        if let saved {
            routeBuilder.finishRoute(with: saved, metadata: nil) { _, _ in }
        } else {
            routeBuilder.discard()
        }
    }
}
