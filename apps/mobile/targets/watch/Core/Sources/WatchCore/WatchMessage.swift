import Foundation

/// The version of the messages between the phone and the watch (TASK-370
/// part A1). Every message says its `v`; a side reads the versions up to its
/// own and refuses a newer one, since the watch app is not updated by an
/// OTA. A later version only adds fields: the ones a side does not know are
/// left out. The phone has the same rules (src/watch/watchMessages.ts), and
/// both read Fixtures/messages.json.
public let watchProtocolVersion = 1

/// Who sent a message.
public enum WatchSide: String, Sendable {
    case phone
    case watch
}

/// What either side asks of the workout.
public enum WatchCommand: String, CaseIterable, Sendable {
    case start
    case pause
    case resume
    case end
}

/// A message between the phone and the watch, as WatchConnectivity carries
/// it: a dictionary of JSON values. Times are milliseconds since 1970,
/// distances metres.
public enum WatchMessage: Equatable, Sendable {
    /// A start says the sport: an activity of the app ("running"), which a
    /// watch older than the phone may not know.
    case start(activity: String, from: WatchSide, at: Int64)
    case command(WatchCommand, from: WatchSide, at: Int64)
    /// Where the workout of `from` is, sent at each change and now and then.
    case state(
        phase: WorkoutPhase, activity: String, from: WatchSide, at: Int64,
        movingMs: Int64, distanceM: Double)
    /// The heart rate the watch measures, beats per minute.
    case heartRate(bpm: Int, at: Int64)
    /// What the runner chose on the phone, for the watch to keep (part A3):
    /// it comes with transferUserInfo, so also when the app was closed.
    /// From part B5 the heart rate zones too, when the phone has them (an
    /// age or a max heart rate): an older phone sends none.
    case settings(units: WatchUnits, heartZones: HeartZones?, at: Int64)
    /// A route to follow on the watch alone (part B3a), from «Send to
    /// watch» or among the favorites.
    case route(WatchRoute, favorite: Bool, at: Int64)
    /// The keys of all the favorites: the others are let go of.
    case routes(favorites: [String], at: Int64)
    /// The match on the phone (TASK-552 part F), for the wrist's buttons:
    /// the phone sends it at each change. A type an older watch leaves out.
    case match(WatchMatchCard, at: Int64)
    /// A button pressed on the wrist: `id` names it once, `atMs` is when.
    case matchTap(id: String, key: String, atMs: Int64, at: Int64)
    /// «Undo» on the wrist: the tap `id`, if it is still the last.
    case matchUndo(id: String, at: Int64)
}

/// Why a message was not read: the same codes as the phone's.
public enum WatchMessageError: String, Error, Sendable {
    case notAnObject
    case unsupportedVersion
    case unknownType
    case invalidField
}

extension WatchMessage {
    /// The message in `object`, a dictionary from WatchConnectivity or from
    /// JSONSerialization.
    public static func decode(_ object: Any) throws -> WatchMessage {
        guard let fields = object as? [String: Any] else {
            throw WatchMessageError.notAnObject
        }
        guard let version = integer(fields["v"]), version >= 1 else {
            throw WatchMessageError.invalidField
        }
        guard version <= Int64(watchProtocolVersion) else {
            throw WatchMessageError.unsupportedVersion
        }
        guard let type = fields["type"] as? String else {
            throw WatchMessageError.invalidField
        }
        switch type {
        case "command":
            let from = try side(fields["from"])
            let at = try time(fields["at"])
            guard let name = fields["command"] as? String,
                let command = WatchCommand(rawValue: name)
            else {
                throw WatchMessageError.invalidField
            }
            if command == .start {
                return .start(activity: try activity(fields["activity"]), from: from, at: at)
            }
            return .command(command, from: from, at: at)
        case "state":
            guard let name = fields["phase"] as? String,
                let phase = WorkoutPhase(rawValue: name),
                let movingMs = integer(fields["movingMs"]), movingMs >= 0,
                let distanceM = real(fields["distanceM"]), distanceM >= 0
            else {
                throw WatchMessageError.invalidField
            }
            return .state(
                phase: phase, activity: try activity(fields["activity"]),
                from: try side(fields["from"]), at: try time(fields["at"]),
                movingMs: movingMs, distanceM: distanceM)
        case "heartRate":
            guard let bpm = integer(fields["bpm"]), bpm > 0, bpm <= 300 else {
                throw WatchMessageError.invalidField
            }
            return .heartRate(bpm: Int(bpm), at: try time(fields["at"]))
        case "settings":
            guard let name = fields["units"] as? String, let units = WatchUnits(rawValue: name)
            else {
                throw WatchMessageError.invalidField
            }
            return .settings(
                units: units, heartZones: try heartZones(fields["heartZones"]),
                at: try time(fields["at"]))
        case "route":
            guard let favorite = boolean(fields["favorite"]) else {
                throw WatchMessageError.invalidField
            }
            return .route(
                try WatchRoute.decode(fields["route"]), favorite: favorite,
                at: try time(fields["at"]))
        case "routes":
            guard let keys = fields["favorites"] as? [Any] else {
                throw WatchMessageError.invalidField
            }
            let favorites = try keys.map { key -> String in
                guard let key = key as? String, !key.isEmpty else {
                    throw WatchMessageError.invalidField
                }
                return key
            }
            return .routes(favorites: favorites, at: try time(fields["at"]))
        case "match":
            return .match(try matchCard(fields), at: try time(fields["at"]))
        case "matchTap":
            guard let key = fields["key"] as? String, !key.isEmpty else {
                throw WatchMessageError.invalidField
            }
            return .matchTap(
                id: try tapId(fields["id"]), key: key, atMs: try time(fields["atMs"]),
                at: try time(fields["at"]))
        case "matchUndo":
            return .matchUndo(id: try tapId(fields["id"]), at: try time(fields["at"]))
        default:
            throw WatchMessageError.unknownType
        }
    }

    /// The message from the bytes of a JSON object.
    public static func decode(json data: Data) throws -> WatchMessage {
        guard let object = try? JSONSerialization.jsonObject(with: data) else {
            throw WatchMessageError.notAnObject
        }
        return try decode(object)
    }

    /// The message as a dictionary of JSON values, for WatchConnectivity.
    public func encoded() -> [String: Any] {
        var fields: [String: Any] = ["v": watchProtocolVersion]
        switch self {
        case let .start(activity, from, at):
            fields["type"] = "command"
            fields["command"] = WatchCommand.start.rawValue
            fields["activity"] = activity
            fields["from"] = from.rawValue
            fields["at"] = at
        case let .command(command, from, at):
            fields["type"] = "command"
            fields["command"] = command.rawValue
            fields["from"] = from.rawValue
            fields["at"] = at
        case let .state(phase, activity, from, at, movingMs, distanceM):
            fields["type"] = "state"
            fields["phase"] = phase.rawValue
            fields["activity"] = activity
            fields["from"] = from.rawValue
            fields["at"] = at
            fields["movingMs"] = movingMs
            fields["distanceM"] = distanceM
        case let .heartRate(bpm, at):
            fields["type"] = "heartRate"
            fields["bpm"] = bpm
            fields["at"] = at
        case let .settings(units, heartZones, at):
            fields["type"] = "settings"
            fields["units"] = units.rawValue
            if let heartZones {
                fields["heartZones"] = heartZones.limits
            }
            fields["at"] = at
        case let .route(route, favorite, at):
            fields["type"] = "route"
            fields["route"] = route.encoded()
            fields["favorite"] = favorite
            fields["at"] = at
        case let .routes(favorites, at):
            fields["type"] = "routes"
            fields["favorites"] = favorites
            fields["at"] = at
        case let .match(card, at):
            fields["type"] = "match"
            fields["sport"] = card.sport.rawValue
            fields["keys"] = card.keys
            fields["counts"] = card.counts
            fields["phase"] = card.phase.rawValue
            fields["period"] = card.period
            fields["periodFromMs"] = card.periodFromMs.map { $0 as Any } ?? NSNull()
            fields["baseMinutes"] = card.baseMinutes
            fields["scoreUs"] = card.scoreUs
            fields["scoreThem"] = card.scoreThem
            fields["games"] =
                card.games.map { ["us": $0.us, "them": $0.them] as Any } ?? NSNull()
            if let points = card.points {
                fields["points"] = ["us": points.us, "them": points.them]
            }
            fields["at"] = at
        case let .matchTap(id, key, atMs, at):
            fields["type"] = "matchTap"
            fields["id"] = id
            fields["key"] = key
            fields["atMs"] = atMs
            fields["at"] = at
        case let .matchUndo(id, at):
            fields["type"] = "matchUndo"
            fields["id"] = id
            fields["at"] = at
        }
        return fields
    }
}

// JSONSerialization and WatchConnectivity give numbers as NSNumber, and a
// JSON true is one too: it is not a number here.
func number(_ value: Any?) -> Double? {
    guard let value = value as? NSNumber,
        CFGetTypeID(value) != CFBooleanGetTypeID()
    else {
        return nil
    }
    let real = value.doubleValue
    return real.isFinite ? real : nil
}

/// A whole number, also when written as 12.0, as the phone's
/// Number.isInteger reads it.
func integer(_ value: Any?) -> Int64? {
    guard let real = number(value), real.rounded() == real,
        abs(real) < 9_007_199_254_740_992
    else {
        return nil
    }
    return Int64(real)
}

func real(_ value: Any?) -> Double? {
    number(value)
}

private func time(_ value: Any?) throws -> Int64 {
    guard let at = integer(value), at >= 0 else {
        throw WatchMessageError.invalidField
    }
    return at
}

private func side(_ value: Any?) throws -> WatchSide {
    guard let name = value as? String, let side = WatchSide(rawValue: name) else {
        throw WatchMessageError.invalidField
    }
    return side
}

private func activity(_ value: Any?) throws -> String {
    guard let activity = value as? String, !activity.isEmpty else {
        throw WatchMessageError.invalidField
    }
    return activity
}

/// The zones of a settings message: none when the field is not there, and
/// six whole limits in order when it is.
private func heartZones(_ value: Any?) throws -> HeartZones? {
    guard let value else {
        return nil
    }
    guard let list = value as? [Any] else {
        throw WatchMessageError.invalidField
    }
    let limits = try list.map { item -> Int in
        guard let bpm = integer(item) else {
            throw WatchMessageError.invalidField
        }
        return Int(bpm)
    }
    guard let zones = HeartZones(limits: limits) else {
        throw WatchMessageError.invalidField
    }
    return zones
}

/// A JSON true or false; a number is not one.
func boolean(_ value: Any?) -> Bool? {
    guard let value = value as? NSNumber, CFGetTypeID(value) == CFBooleanGetTypeID() else {
        return nil
    }
    return value.boolValue
}

/// A count of the match: whole, from 0 to `most`.
private func count(_ value: Any?, most: Int = WatchMatchCard.countMax) throws -> Int {
    guard let count = integer(value), count >= 0, count <= Int64(most) else {
        throw WatchMessageError.invalidField
    }
    return Int(count)
}

private func tapId(_ value: Any?) throws -> String {
    guard let id = value as? String, !id.isEmpty, id.count <= MatchTapRecord.idMax else {
        throw WatchMessageError.invalidField
    }
    return id
}

/// A count for each side: the games of a set, the points of a game.
private func pair(_ value: Any) throws -> MatchPair {
    guard let sides = value as? [String: Any] else {
        throw WatchMessageError.invalidField
    }
    return MatchPair(us: try count(sides["us"]), them: try count(sides["them"]))
}

/// The card of a match message, with the phone's rules: one count for each
/// button, no button twice, the games there (null outside tennis). A phone
/// that counts games alone says no points (part F6).
private func matchCard(_ fields: [String: Any]) throws -> WatchMatchCard {
    guard let sportName = fields["sport"] as? String,
        let sport = WatchMatchSport(rawValue: sportName),
        let phaseName = fields["phase"] as? String,
        let phase = WatchMatchPhase(rawValue: phaseName),
        let keyList = fields["keys"] as? [Any], !keyList.isEmpty,
        keyList.count <= WatchMatchCard.keysMax,
        let countList = fields["counts"] as? [Any], countList.count == keyList.count
    else {
        throw WatchMessageError.invalidField
    }
    let keys = try keyList.map { key -> String in
        guard let key = key as? String, !key.isEmpty else {
            throw WatchMessageError.invalidField
        }
        return key
    }
    guard Set(keys).count == keys.count else {
        throw WatchMessageError.invalidField
    }
    // An empty field may not be there at all: React Native leaves out the
    // nulls of what the phone sends (TASK-552 part F6).
    var periodFromMs: Int64?
    if let from = fields["periodFromMs"], !(from is NSNull) {
        periodFromMs = try time(from)
    }
    var games: MatchPair?
    if let value = fields["games"], !(value is NSNull) {
        games = try pair(value)
    }
    var points: MatchPair?
    if let value = fields["points"], !(value is NSNull) {
        points = try pair(value)
    }
    return WatchMatchCard(
        sport: sport, keys: keys, counts: try countList.map { try count($0) }, phase: phase,
        period: try count(fields["period"], most: 99), periodFromMs: periodFromMs,
        baseMinutes: try count(fields["baseMinutes"]), scoreUs: try count(fields["scoreUs"]),
        scoreThem: try count(fields["scoreThem"]), games: games, points: points)
}
