import Foundation

/// How the pace of a sport is written on the watch, as in the app: per km
/// (or mile), per 500 m on the water, per 100 m swimming.
public enum WatchPace: String, Codable, Sendable {
    case km
    case paddle
    case swim
}

/// Speeds in place of a pace, on the water (TASK-533 part F, ADR-0428): in
/// knots always under sail, on a windsurf and with a kite; in km/h or mph,
/// as the phone's units, surfing.
public enum WatchSpeed: String, Codable, Sendable {
    case knots
    case units
}

/// A sport as the watch knows it (TASK-370 part A1). The table is
/// Resources/sports.json, generated from the app's sport registry
/// (src/watch/watchSports.ts, scripts/watch-sports.sh); a jest test keeps
/// the two the same.
public struct WatchSport: Codable, Equatable, Sendable {
    /// The activity of the app: "running", "cycling", …
    public let activity: String
    /// In English, as the app names it; translated by the watch app.
    public let name: String
    public let emoji: String
    /// HKWorkoutActivityType, Apple's own number.
    public let appleWorkout: Int
    public let pace: WatchPace
    /// On a lake or the sea: no climb to speak of.
    public let onWater: Bool
    /// The app draws routes for it, so the watch can follow one; false, it
    /// only records.
    public let guided: Bool
    /// Outdoors with the watch's GPS; false indoors (the gym).
    public let gps: Bool
    /// Offered on the watch: the open-water swim is not, until it is tried
    /// in the water.
    public let onWatch: Bool
    /// Its speeds in place of `pace` (TASK-533 part F); nil, the pace.
    public let speed: WatchSpeed?
    /// Its distance in nautical miles: a boat's.
    public let nauticalMiles: Bool
    /// It counts its waves while it is recorded: surfing.
    public let waves: Bool
    /// It may start on the watch without a route; false, only along one sent
    /// from the phone (MuW for routes only, TASK-726).
    public let free: Bool
    /// The other activities whose routes it follows: a walk a hike's (MuW for
    /// routes only, TASK-726).
    public let follows: [String]

    private enum CodingKeys: String, CodingKey {
        case activity, name, emoji, appleWorkout, pace, onWater, guided, gps, onWatch
        case speed, nauticalMiles, waves, free, follows
    }

    public init(
        activity: String, name: String, emoji: String, appleWorkout: Int, pace: WatchPace,
        onWater: Bool, guided: Bool, gps: Bool, onWatch: Bool, speed: WatchSpeed? = nil,
        nauticalMiles: Bool = false, waves: Bool = false, free: Bool = true,
        follows: [String] = []
    ) {
        self.activity = activity
        self.name = name
        self.emoji = emoji
        self.appleWorkout = appleWorkout
        self.pace = pace
        self.onWater = onWater
        self.guided = guided
        self.gps = gps
        self.onWatch = onWatch
        self.speed = speed
        self.nauticalMiles = nauticalMiles
        self.waves = waves
        self.free = free
        self.follows = follows
    }

    /// Whether a route made for `activity` is followed with it.
    public func takes(_ activity: String) -> Bool {
        self.activity == activity || follows.contains(activity)
    }

    /// The three keys of the water sports, `free` and `follows` may be
    /// missing, as in a sports.json written before them: then a pace,
    /// kilometres, no waves, a start of its own and its own routes only.
    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            activity: try values.decode(String.self, forKey: .activity),
            name: try values.decode(String.self, forKey: .name),
            emoji: try values.decode(String.self, forKey: .emoji),
            appleWorkout: try values.decode(Int.self, forKey: .appleWorkout),
            pace: try values.decode(WatchPace.self, forKey: .pace),
            onWater: try values.decode(Bool.self, forKey: .onWater),
            guided: try values.decode(Bool.self, forKey: .guided),
            gps: try values.decode(Bool.self, forKey: .gps),
            onWatch: try values.decode(Bool.self, forKey: .onWatch),
            speed: try values.decodeIfPresent(WatchSpeed.self, forKey: .speed),
            nauticalMiles: try values.decodeIfPresent(Bool.self, forKey: .nauticalMiles) ?? false,
            waves: try values.decodeIfPresent(Bool.self, forKey: .waves) ?? false,
            free: try values.decodeIfPresent(Bool.self, forKey: .free) ?? true,
            follows: try values.decodeIfPresent([String].self, forKey: .follows) ?? [])
    }
}

/// The sport table of the watch.
public enum WatchSports {
    /// The version of sports.json this code reads.
    public static let version = 1

    private struct File: Decodable {
        let version: Int
        let sports: [WatchSport]
    }

    /// Every sport of the app, in its order; the ones off on the watch too.
    public static func all() throws -> [WatchSport] {
        guard let url = Bundle.module.url(forResource: "sports", withExtension: "json")
        else {
            throw CocoaError(.fileNoSuchFile)
        }
        return try read(Data(contentsOf: url))
    }

    /// The sports in `data`, the bytes of a sports.json.
    public static func read(_ data: Data) throws -> [WatchSport] {
        let file = try JSONDecoder().decode(File.self, from: data)
        guard file.version == version else {
            throw CocoaError(.fileReadCorruptFile)
        }
        return file.sports
    }

    /// The sports the watch offers, in their order.
    public static func offered() throws -> [WatchSport] {
        try all().filter(\.onWatch)
    }
}
