import Foundation
import WatchConnectivity
import WatchCore
import os

/// The phone, through WatchConnectivity (TASK-370 part A2): WatchCore's
/// messages both ways. A command the phone sends while the app is open
/// arrives as a message; where the workout is goes as a message when the
/// phone is reachable, and otherwise as the application context, which the
/// phone reads when it next opens. The phone's side is part A3: it sends
/// every message waiting for a reply (react-native-watch-connectivity
/// 2.0.0), so those are answered with an empty one, and its units come as
/// user info.
final class PhoneLink: NSObject, WCSessionDelegate {
    /// What the phone asked, already read: a message that does not read is
    /// left out, as WatchCore's rules say.
    var onMessage: (@MainActor (WatchMessage) -> Void)?

    /// The finished workouts waiting for the phone (TASK-586 B, ADR-0457):
    /// in Application Support, which watchOS does not empty as it may the
    /// caches; one queue for the files, whoever calls.
    private let outbox = Outbox()
    private let files = DispatchQueue(label: "PhoneLink.outbox")
    /// Where the last track made from a journal at this opening of the app
    /// ends (TASK-586 part D); nil without one. On the files' queue.
    private var cutAt: Date?
    private static let logger = Logger(
        subsystem: Bundle.main.bundleIdentifier ?? "MuW.watch", category: "phone")

    override init() {
        super.init()
        // Before anything goes to the phone: a track in the outbox says that
        // its journal is not to be sent, and leaves it once delivered.
        files.async { [self] in
            takeJournals()
        }
        guard WCSession.isSupported() else {
            return
        }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func send(_ message: WatchMessage) {
        guard WCSession.isSupported() else {
            return
        }
        let session = WCSession.default
        guard session.activationState == .activated else {
            return
        }
        let fields = message.encoded()
        let isState: Bool
        if case .state = message {
            isState = true
        } else {
            isState = false
        }
        if session.isReachable {
            session.sendMessage(fields, replyHandler: nil) { _ in
                if isState {
                    try? session.updateApplicationContext(fields)
                }
            }
        } else if isState {
            try? session.updateApplicationContext(fields)
        }
    }

    /// A tap of the match or its «Undo» (TASK-552 part F): now when the
    /// phone is near, else with transferUserInfo, which WatchConnectivity
    /// hands over in order as soon as it can (the user's choice of
    /// 2026-12-16: the taps wait for the phone, with their minute).
    func sendMatch(_ message: WatchMessage) {
        guard WCSession.isSupported() else {
            return
        }
        let session = WCSession.default
        guard session.activationState == .activated else {
            return
        }
        let fields = message.encoded()
        if session.isReachable {
            session.sendMessage(fields, replyHandler: nil) { _ in
                session.transferUserInfo(fields)
            }
        } else {
            session.transferUserInfo(fields)
        }
    }

    /// A block of the workout going on, added to its journal (TASK-586 part
    /// D) and put on the disk at once: the battery may be the next to go.
    /// None comes after the workout's track, which removes the journal.
    func keep(_ entry: WorkoutJournal.Entry) {
        files.async { [self] in
            guard let outbox = outbox.folders else {
                return
            }
            let journal = outbox.journal.appendingPathComponent(
                TrackOutbox.name(startedAtMs: entry.startedAtMs))
            do {
                guard FileManager.default.fileExists(atPath: journal.path) else {
                    try entry.data(making: true).write(to: journal, options: .atomic)
                    return
                }
                let data = try entry.data(making: false)
                let file = try FileHandle(forWritingTo: journal)
                defer {
                    try? file.close()
                }
                try file.seekToEnd()
                try file.write(contentsOf: data)
                try file.synchronize()
            } catch {
                Self.logger.error("Journal not written: \(error.localizedDescription)")
            }
        }
    }

    /// The journals found at the opening of the app (TASK-586 part D): what
    /// a workout cut short has goes to the outbox, unless its own track is
    /// there already. A journal that cannot be read or passed on now stays
    /// for the next opening. On the files' queue.
    private func takeJournals() {
        guard let outbox = outbox.folders else {
            return
        }
        let manager = FileManager.default
        let names = { (folder: URL) in outbox.entries(in: folder).map(\.name) }
        let found = WorkoutJournal.found(
            names(outbox.journal), pending: names(outbox.pending), sent: names(outbox.sent))
        for name in found.spent {
            try? manager.removeItem(at: outbox.journal.appendingPathComponent(name))
        }
        for name in found.cut {
            let journal = outbox.journal.appendingPathComponent(name)
            do {
                if let track = WorkoutJournal.track(in: try Data(contentsOf: journal)) {
                    Self.logger.notice("A workout cut short goes to the phone")
                    let end = Date(timeIntervalSince1970: Double(track.endedAtMs) / 1000)
                    cutAt = max(cutAt ?? end, end)
                    try track.data().write(
                        to: outbox.pending.appendingPathComponent(name), options: .atomic)
                }
                try manager.removeItem(at: journal)
            } catch {
                Self.logger.error("Journal not taken: \(error.localizedDescription)")
            }
        }
    }

    /// `cutAt`, once the journals were looked at.
    func askCutAt(_ answer: @escaping @Sendable (Date?) -> Void) {
        files.async { [self] in
            answer(cutAt)
        }
    }

    /// A finished workout, as a file (part B3c): WatchConnectivity keeps it
    /// until the phone takes it, also when it is away now. The file is
    /// named by its start; the metadata says what it is. It waits in the
    /// outbox, also without a session now, and goes as soon as there is one
    /// (TASK-586 B).
    func sendTrack(_ track: WatchTrack) {
        let data: Data
        do {
            data = try track.data()
        } catch {
            Self.logger.error("Track not written: \(error.localizedDescription)")
            return
        }
        files.async { [self] in
            guard let outbox = outbox.folders else {
                Self.logger.error("No outbox for the track")
                return
            }
            let name = TrackOutbox.name(startedAtMs: track.startedAtMs)
            do {
                try data.write(
                    to: outbox.pending.appendingPathComponent(name), options: .atomic)
            } catch {
                Self.logger.error("Track not written: \(error.localizedDescription)")
                return
            }
            // The workout is safe: its journal goes, before the track does.
            try? FileManager.default.removeItem(at: outbox.journal.appendingPathComponent(name))
            flush()
        }
    }

    /// The outbox to the phone, with an active session: what is pending
    /// goes, what is too old goes away, as `TrackOutbox` says. On the files'
    /// queue.
    private func flush() {
        guard WCSession.isSupported(), let outbox = outbox.folders else {
            return
        }
        let session = WCSession.default
        guard session.activationState == .activated else {
            return
        }
        let outstanding = Set(
            session.outstandingFileTransfers.map { $0.file.fileURL.lastPathComponent })
        let nowMs = Int64((Date().timeIntervalSince1970 * 1000).rounded(.down))
        let plan = TrackOutbox.plan(
            pending: outbox.entries(in: outbox.pending), sent: outbox.entries(in: outbox.sent),
            outstanding: outstanding, nowMs: nowMs)
        let manager = FileManager.default
        for name in plan.dropPending {
            try? manager.removeItem(at: outbox.pending.appendingPathComponent(name))
        }
        for name in plan.dropSent {
            try? manager.removeItem(at: outbox.sent.appendingPathComponent(name))
        }
        for name in plan.send {
            let sent = outbox.sent.appendingPathComponent(name)
            try? manager.removeItem(at: sent)
            do {
                try manager.moveItem(at: outbox.pending.appendingPathComponent(name), to: sent)
            } catch {
                Self.logger.error("Track not moved to sent: \(error.localizedDescription)")
                continue
            }
            session.transferFile(sent, metadata: ["type": "track", "v": WatchTrack.version])
        }
        // The files of before TASK-586, in the caches: never sent again.
        if let caches = manager.urls(for: .cachesDirectory, in: .userDomainMask).first,
            let names = try? manager.contentsOfDirectory(atPath: caches.path)
        {
            for name in TrackOutbox.oldCachesToDrop(names, outstanding: outstanding) {
                try? manager.removeItem(at: caches.appendingPathComponent(name))
            }
        }
    }

    /// The session is up, at each opening of the app: what waits goes.
    func session(
        _ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {
        if let error {
            Self.logger.error("Session not active: \(error.localizedDescription)")
        }
        guard activationState == .activated else {
            return
        }
        files.async { [self] in
            flush()
        }
    }

    /// A transfer ended: the file goes away once the phone has it; after an
    /// error it is pending again, and goes at the next opening or the next
    /// workout, not at once.
    func session(_ session: WCSession, didFinish fileTransfer: WCSessionFileTransfer, error: Error?) {
        let name = fileTransfer.file.fileURL.lastPathComponent
        let failure = error?.localizedDescription
        files.async { [self] in
            guard TrackOutbox.isTrack(name), let outbox = outbox.folders else {
                return
            }
            let sent = outbox.sent.appendingPathComponent(name)
            let manager = FileManager.default
            guard manager.fileExists(atPath: sent.path) else {
                return
            }
            if let failure {
                Self.logger.error("Track not transferred: \(failure)")
                let pending = outbox.pending.appendingPathComponent(name)
                if !manager.fileExists(atPath: pending.path) {
                    try? manager.moveItem(at: sent, to: pending)
                    return
                }
            }
            // First its journal (part D), if it could not go before, as on a
            // full disk: this file is what says that the phone has the
            // workout, and stays as long as the journal does.
            let journal = outbox.journal.appendingPathComponent(name)
            try? manager.removeItem(at: journal)
            if !manager.fileExists(atPath: journal.path) {
                try? manager.removeItem(at: sent)
            }
        }
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        receive(message)
    }

    /// A message that waits for a reply, as the phone sends them: without
    /// this the phone's send fails.
    func session(
        _ session: WCSession, didReceiveMessage message: [String: Any],
        replyHandler: @escaping ([String: Any]) -> Void
    ) {
        receive(message)
        replyHandler([:])
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
        receive(userInfo)
    }

    private func receive(_ fields: [String: Any]) {
        guard let message = try? WatchMessage.decode(fields) else {
            return
        }
        Task { @MainActor [weak self] in
            self?.onMessage?(message)
        }
    }
}

/// The folders of the outbox in Application Support (TASK-586 B):
/// `pending`, not handed to WatchConnectivity yet, `sent`, handed over, and
/// `journal`, the workout going on (part D).
private struct Outbox {
    struct Folders {
        let pending: URL
        let sent: URL
        let journal: URL

        /// The workouts' files of `folder`, with when they were written.
        func entries(in folder: URL) -> [TrackOutbox.Entry] {
            let manager = FileManager.default
            let urls = (try? manager.contentsOfDirectory(
                at: folder, includingPropertiesForKeys: [.creationDateKey])) ?? []
            return urls.map { url in
                let created =
                    (try? url.resourceValues(forKeys: [.creationDateKey]))?.creationDate ?? Date()
                return TrackOutbox.Entry(
                    name: url.lastPathComponent,
                    createdAtMs: Int64((created.timeIntervalSince1970 * 1000).rounded(.down)))
            }
        }
    }

    /// nil when the folders cannot be made: the track is then lost, as
    /// before TASK-586, and the log says so.
    let folders: Folders?

    init() {
        let manager = FileManager.default
        guard
            let support = manager.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        else {
            folders = nil
            return
        }
        let root = support.appendingPathComponent("outbox", isDirectory: true)
        let made = Folders(
            pending: root.appendingPathComponent("pending", isDirectory: true),
            sent: root.appendingPathComponent("sent", isDirectory: true),
            journal: root.appendingPathComponent("journal", isDirectory: true))
        do {
            try manager.createDirectory(at: made.pending, withIntermediateDirectories: true)
            try manager.createDirectory(at: made.sent, withIntermediateDirectories: true)
            folders = made
            // Without it the finished workouts still go.
            try? manager.createDirectory(at: made.journal, withIntermediateDirectories: true)
        } catch {
            folders = nil
        }
    }
}
