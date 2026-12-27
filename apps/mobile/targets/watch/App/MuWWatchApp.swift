import SwiftUI
import WatchKit
import WatchCore

/// The MuW app on the Apple Watch (TASK-370 part A2, ADR-0314): choose the
/// sport, start, the numbers, pause, resume, end; from part B3a, the routes
/// the phone sent. The watch never draws a route; following one is part B3b.
@main
struct MuWWatchApp: App {
    /// Woken by the phone (part B4): the workout's configuration arrives here.
    @WKApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var workouts: WorkoutManager
    @StateObject private var store: RouteStore

    init() {
        let store = RouteStore()
        let workouts = WorkoutManager(routes: store)
        _store = StateObject(wrappedValue: store)
        _workouts = StateObject(wrappedValue: workouts)
        AppDelegate.workouts = workouts
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(workouts)
                .environmentObject(workouts.guide)
                .environmentObject(workouts.live)
                .environmentObject(store)
                .task {
                    await workouts.authorize()
                }
        }
    }
}

/// One screen per phase of the workout.
struct RootView: View {
    @EnvironmentObject private var workouts: WorkoutManager

    var body: some View {
        switch workouts.phase {
        case .ready:
            RoutesView()
        case .countdown:
            CountdownView()
        case .running, .paused:
            WorkoutView()
        case .finished:
            SummaryView()
        }
    }
}

/// The heart of the app's icon and the name, as at the top of the app.
struct LogoView: View {
    var body: some View {
        HStack(spacing: 6) {
            Image("MuWHeart")
                .resizable()
                .frame(width: 24, height: 24)
                .clipShape(RoundedRectangle(cornerRadius: 24 * 0.22, style: .continuous))
            // The name is the middle band of a square picture: cut to it.
            Image("MuWName")
                .renderingMode(.template)
                .resizable()
                .frame(width: 88, height: 88)
                .frame(width: 72, height: 22)
                .clipped()
        }
        .accessibilityElement()
        .accessibilityLabel(Text(verbatim: "MuW"))
    }
}

/// The sports of the watch, for a run without a route: a tap starts one.
struct SportListView: View {
    @EnvironmentObject private var workouts: WorkoutManager

    var body: some View {
        List {
            Section {
                // The others follow a route sent from the phone.
                ForEach(workouts.sports.filter(\.free), id: \.activity) { sport in
                    Button {
                        workouts.start(sport)
                    } label: {
                        HStack(spacing: 10) {
                            // The name says the sport: VoiceOver leaves the
                            // emoji out (TASK-587).
                            Text(sport.emoji)
                                .font(.title2)
                                .accessibilityHidden(true)
                            Text(tr(sport.name))
                                .font(.headline)
                        }
                        .padding(.vertical, 6)
                    }
                }
            } header: {
                LogoView()
                    .padding(.bottom, 4)
            }
        }
    }
}

struct CountdownView: View {
    @EnvironmentObject private var workouts: WorkoutManager

    var body: some View {
        VStack(spacing: 4) {
            Text(verbatim: "\(workouts.countdown)")
                .font(.system(size: 76, weight: .bold, design: .rounded))
                .monospacedDigit()
                .contentTransition(.numericText(countsDown: true))
                .animation(.default, value: workouts.countdown)
            Text(tr("Get ready"))
                .font(.headline)
                .foregroundStyle(.secondary)
        }
    }
}

/// The workout: the numbers, the map with the GPS, the details, and a
/// swipe to the controls; a match's buttons first (TASK-552 part F).
struct WorkoutView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    @EnvironmentObject private var guide: GuideSession
    @State private var page = 1

    var body: some View {
        TabView(selection: $page) {
            ControlsView().tag(0)
            // Along a route the arrow comes first, then the small map, then
            // the numbers (part B3b, «Freccia prima»).
            if workouts.matchPad != nil {
                // A match (TASK-552 part F): its buttons first, then the
                // numbers, as the arrow comes first along a route.
                MatchView().tag(1)
                MetricsView().tag(2)
                if workouts.sport?.gps == true {
                    LiveMapView().tag(3)
                    DetailsView().tag(4)
                } else {
                    DetailsView().tag(3)
                }
            } else if guide.route != nil {
                GuideView().tag(1)
                RouteMapView().tag(2)
                MetricsView().tag(3)
                DetailsView().tag(4)
            } else if workouts.sport?.gps == true {
                // Without a route the map comes after the numbers (part B5).
                MetricsView().tag(1)
                LiveMapView().tag(2)
                DetailsView().tag(3)
            } else {
                MetricsView().tag(1)
                DetailsView().tag(2)
            }
        }
        .tabViewStyle(.page)
    }
}

/// What the app writes where a number is not there yet (RunPanel's).
let noNumber = "–"

/// The numbers that change all the time: the clock, the distance, the pace
/// now and the heart.
struct MetricsView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    @Environment(\.isLuminanceReduced) private var isLuminanceReduced

    var body: some View {
        TimelineView(.periodic(from: .now, by: isLuminanceReduced ? 60 : 1)) { context in
            VStack(alignment: .leading, spacing: 0) {
                if workouts.phase == .paused {
                    Text(tr("Paused"))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Text(verbatim: WatchFormat.clock(ms: workouts.movingMs(at: context.date)))
                    .font(.system(size: 40, weight: .semibold, design: .rounded))
                    .foregroundStyle(workouts.phase == .paused ? .secondary : .primary)
                    .monospacedDigit()
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                if let sport = workouts.sport, sport.gps, let speed = sport.speed {
                    // On the water (TASK-533 part F, the user's choice «Velocità,
                    // onde live»): surfing, the waves so far; else the distance
                    // and the top speed held ten seconds.
                    if sport.waves {
                        MetricRow(
                            label: tr("Waves"), value: "\(workouts.water.surf.waves.count)",
                            tint: .yellow)
                    } else {
                        Text(verbatim: WaterText.distance(sport, metres: workouts.distanceM, units: workouts.units))
                            .font(.system(.title2, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.yellow)
                    }
                    MetricRow(
                        label: tr("Speed now"),
                        value: WaterText.speedNow(
                            speed, paceS: workouts.recentPaceS(at: context.date), units: workouts.units),
                        tint: .cyan)
                    if !sport.waves {
                        MetricRow(
                            label: tr("Top speed"),
                            value: WaterText.top(speed, water: workouts.water, units: workouts.units),
                            tint: .cyan)
                    }
                } else if let sport = workouts.sport, sport.gps {
                    Text(verbatim: WatchFormat.distance(metres: workouts.distanceM, units: workouts.units))
                        .font(.system(.title2, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(.yellow)
                    MetricRow(
                        label: tr("Pace now"), value: paceNow(sport, at: context.date), tint: .cyan)
                } else {
                    MetricRow(label: tr("Calories"), value: calories, tint: .orange)
                }
                HeartRow(bpm: workouts.heartRate, zone: workouts.heartZone)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func paceNow(_ sport: WatchSport, at date: Date) -> String {
        guard let pace = workouts.recentPaceS(at: date) else {
            return noNumber
        }
        return WatchFormat.pace(perKmS: pace, pace: sport.pace, units: workouts.units)
    }

    private var calories: String {
        workouts.kcal > 0 ? "\(Int(workouts.kcal.rounded())) kcal" : noNumber
    }
}

/// The numbers of the whole workout, as the second row of the app's panel:
/// the average pace, the last kilometre; from part B5 the metres climbed,
/// the average heart rate, the calories and the time of day too.
struct DetailsView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    @EnvironmentObject private var live: LiveRun
    @Environment(\.isLuminanceReduced) private var isLuminanceReduced

    var body: some View {
        // With the screen dimmed, once a minute, as MetricsView (TASK-587).
        TimelineView(.periodic(from: .now, by: isLuminanceReduced ? 60 : 5)) { context in
            ScrollView {
                VStack(alignment: .leading, spacing: 6) {
                    if let sport = workouts.sport, sport.gps, let speed = sport.speed {
                        // On the water (TASK-533 part F): speeds, and the waves.
                        let ms = workouts.movingMs(at: context.date)
                        WaterRows(
                            sport: sport, speed: speed, water: workouts.water,
                            metres: workouts.distanceM, ms: ms, units: workouts.units,
                            distance: sport.waves)
                    } else if let sport = workouts.sport, sport.gps {
                        let ms = workouts.movingMs(at: context.date)
                        MetricRow(
                            label: averageLabel(sport), value: average(sport, ms: ms), tint: .cyan)
                        MetricRow(label: splitLabel(sport), value: split(sport), tint: .cyan)
                        // The run screen's metres climbed, metres in miles too.
                        if sport.pace == .km {
                            MetricRow(
                                label: tr("Elev. gain"),
                                value: live.climb.metres.map { "\(Int($0.rounded())) m" } ?? noNumber,
                                tint: .green)
                        }
                    }
                    MetricRow(
                        label: tr("Avg heart rate"),
                        value: workouts.heartAvgBpm.map { "\($0) bpm" } ?? noNumber, tint: .red)
                    MetricRow(
                        label: tr("Calories"),
                        value: workouts.kcal > 0 ? "\(Int(workouts.kcal.rounded())) kcal" : noNumber,
                        tint: .orange)
                    Label {
                        Text(context.date, format: .dateTime.hour().minute())
                            .monospacedDigit()
                    } icon: {
                        Image(systemName: "clock")
                    }
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func averageLabel(_ sport: WatchSport) -> String {
        switch sport.pace {
        case .km:
            return tr("Avg pace")
        case .paddle:
            return tr("Avg /500 m")
        case .swim:
            return tr("Avg /100 m")
        }
    }

    /// On the water the unit is in the name, as in the app.
    private func average(_ sport: WatchSport, ms: Int64) -> String {
        guard
            let pace = WatchFormat.pace(
                metres: workouts.distanceM, ms: ms, pace: sport.pace, units: workouts.units)
        else {
            return noNumber
        }
        return sport.pace == .km ? pace : String(pace.prefix { $0 != " " })
    }

    private func splitLabel(_ sport: WatchSport) -> String {
        switch sport.pace {
        case .km:
            return workouts.units == .mi ? tr("Last mi") : tr("Last km")
        case .paddle:
            return tr("Last 500 m")
        case .swim:
            return tr("Last 100 m")
        }
    }

    private func split(_ sport: WatchSport) -> String {
        guard let split = workouts.lastSplit else {
            return noNumber
        }
        let clock = WatchFormat.paceClock(split.seconds)
        return sport.pace == .km ? "\(clock) /\(workouts.units.rawValue)" : clock
    }
}

/// The numbers of an outing on the water (TASK-533 part F, ADR-0428), as
/// the app's end of it writes them (src/water/WaterEnd.tsx): the distance,
/// in nautical miles under sail; the average speed and the top one held ten
/// seconds, in knots under sail and on a board, in km/h or mph surfing; and
/// surfing the waves and the longest.
struct WaterRows: View {
    let sport: WatchSport
    let speed: WatchSpeed
    let water: WaterLive
    let metres: Double
    let ms: Int64
    let units: WatchUnits
    /// With the distance: the summary's, and surfing's details.
    let distance: Bool

    var body: some View {
        if distance {
            MetricRow(
                label: tr("Distance"),
                value: WaterText.distance(sport, metres: metres, units: units), tint: .yellow)
        }
        if sport.waves {
            MetricRow(label: tr("Waves"), value: "\(water.surf.waves.count)", tint: .yellow)
            MetricRow(label: tr("Longest wave"), value: WaterText.longest(water), tint: .yellow)
        }
        MetricRow(
            label: tr("Avg speed"),
            value: WaterText.average(speed, metres: metres, ms: ms, units: units), tint: .cyan)
        MetricRow(
            label: tr("Top speed"), value: WaterText.top(speed, water: water, units: units),
            tint: .cyan)
    }
}

/// How the water numbers are written (TASK-533 part F).
enum WaterText {
    static func distance(_ sport: WatchSport, metres: Double, units: WatchUnits) -> String {
        sport.nauticalMiles
            ? WatchFormat.nauticalMiles(metres: metres)
            : WatchFormat.distance(metres: metres, units: units)
    }

    /// The speed of "Pace now", the same 200 m behind.
    static func speedNow(_ speed: WatchSpeed, paceS: Double?, units: WatchUnits) -> String {
        guard let paceS, paceS > 0 else {
            return noNumber
        }
        return WatchFormat.speed(mps: 1000 / paceS, speed: speed, units: units)
    }

    /// None for a way too short to tell, as a pace (`minPaceM`).
    static func average(_ speed: WatchSpeed, metres: Double, ms: Int64, units: WatchUnits) -> String {
        guard metres >= WatchFormat.minPaceM, ms > 0 else {
            return noNumber
        }
        return WatchFormat.speed(mps: metres / (Double(ms) / 1000), speed: speed, units: units)
    }

    static func top(_ speed: WatchSpeed, water: WaterLive, units: WatchUnits) -> String {
        water.top.topMps.map { WatchFormat.speed(mps: $0, speed: speed, units: units) } ?? noNumber
    }

    static func longest(_ water: WaterLive) -> String {
        water.surf.longestM.map { "\(Int($0.rounded())) m" } ?? noNumber
    }
}

/// A number with its name above it, small.
struct MetricRow: View {
    let label: String
    let value: String
    /// The colour of the number (part B5): each kind of number its own.
    var tint: Color = .primary

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(label)
                .font(.caption2)
                .foregroundStyle(.secondary)
                .lineLimit(1)
            Text(verbatim: value)
                .font(.system(.title3, design: .rounded))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(tint)
        }
        // One element for VoiceOver: the name, then the number (TASK-587).
        .accessibilityElement(children: .combine)
    }
}

/// The heart rate the watch measures, beats a minute, in red; with the
/// phone's zones (part B5) its zone too, «Z3», and a bar of the five zones
/// with the one now lit.
struct HeartRow: View {
    let bpm: Int?
    let zone: Int?

    /// The zones' colours, from the easy blue to the red of the max.
    static let zoneColors: [Color] = [.blue, .cyan, .green, .orange, .red]

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Image(systemName: "heart.fill")
                    .foregroundStyle(.red)
                Text(verbatim: bpm.map(String.init) ?? noNumber)
                    .monospacedDigit()
                    .foregroundStyle(.red)
                Text(verbatim: "bpm")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                if let zone {
                    Text(verbatim: "Z\(zone)")
                        .font(.system(.footnote, design: .rounded).bold())
                        .foregroundStyle(Self.zoneColors[zone - 1])
                }
            }
            .font(.system(.title3, design: .rounded))
            if let zone {
                HStack(spacing: 2) {
                    ForEach(1...Self.zoneColors.count, id: \.self) { each in
                        Capsule()
                            .fill(Self.zoneColors[each - 1].opacity(each == zone ? 1 : 0.3))
                            .frame(height: each == zone ? 6 : 4)
                    }
                }
                .accessibilityHidden(true)
            }
        }
        // One sentence for VoiceOver (TASK-587): «Heart rate, 142 bpm, Zone 3
        // Tempo», the app's own words; not the heart, «bpm» and «Z3» apart.
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: spoken))
    }

    private var spoken: String {
        [tr("Heart rate"), bpm.map { "\($0) bpm" }, zone.flatMap(WatchSpeech.zone).map(tr)]
            .compactMap { $0 }
            .joined(separator: ", ")
    }
}

struct ControlsView: View {
    @EnvironmentObject private var workouts: WorkoutManager

    var body: some View {
        VStack(spacing: 10) {
            if workouts.phase == .paused {
                Button {
                    workouts.resume()
                } label: {
                    Label(tr("Resume"), systemImage: "play.fill")
                }
            } else {
                Button {
                    workouts.pause()
                } label: {
                    Label(tr("Pause"), systemImage: "pause.fill")
                }
            }
            Button(role: .destructive) {
                workouts.end()
            } label: {
                Label(tr("Finish"), systemImage: "stop.fill")
            }
        }
    }
}

/// What the workout was, until it is seen: Apple Health already has it.
/// In the colours of the numbers during the workout (part B5).
struct SummaryView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    @EnvironmentObject private var live: LiveRun

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                LogoView()
                if let sport = workouts.sport {
                    Text(verbatim: "\(sport.emoji) \(tr(sport.name))")
                        .font(.headline)
                }
                let ms = workouts.movingMs(at: Date())
                MetricRow(label: tr("Time"), value: WatchFormat.clock(ms: ms))
                if let sport = workouts.sport, sport.gps, let speed = sport.speed {
                    // On the water (TASK-533 part F): its distance, its speeds,
                    // surfing its waves.
                    WaterRows(
                        sport: sport, speed: speed, water: workouts.water,
                        metres: workouts.distanceM, ms: ms, units: workouts.units, distance: true)
                } else if let sport = workouts.sport, sport.gps {
                    MetricRow(
                        label: tr("Distance"),
                        value: WatchFormat.distance(metres: workouts.distanceM, units: workouts.units),
                        tint: .yellow)
                    MetricRow(
                        label: tr("Avg pace"),
                        value: WatchFormat.pace(
                            metres: workouts.distanceM, ms: ms, pace: sport.pace, units: workouts.units)
                            ?? noNumber,
                        tint: .cyan)
                    if sport.pace == .km, let climbed = live.climb.metres {
                        MetricRow(
                            label: tr("Elev. gain"), value: "\(Int(climbed.rounded())) m", tint: .green)
                    }
                }
                if let average = workouts.heartAvgBpm {
                    MetricRow(label: tr("Avg heart rate"), value: "\(average) bpm", tint: .red)
                }
                if workouts.kcal > 0 {
                    MetricRow(
                        label: tr("Calories"), value: "\(Int(workouts.kcal.rounded())) kcal",
                        tint: .orange)
                }
                Button(tr("Done")) {
                    workouts.done()
                }
                .padding(.top, 6)
            }
        }
    }
}
