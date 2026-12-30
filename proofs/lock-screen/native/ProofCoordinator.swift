import ActivityKit
import Foundation

struct ProofPublicationDiagnostic: Sendable {
    let publicationID: String?
    let publicationTime, publishedStaleDate, savedRestDeadline: Date?
    let setNumber: Int?
    let saveFailed: Bool

    var dictionary: [String: Any] {
        ["publicationID": publicationID.map { $0 as Any } ?? NSNull(),
         "publicationTime": publicationTime.map { $0.timeIntervalSince1970 as Any } ?? NSNull(),
         "publishedStaleDate": publishedStaleDate.map { $0.timeIntervalSince1970 as Any } ?? NSNull(),
         "savedRestDeadline": savedRestDeadline.map { $0.timeIntervalSince1970 as Any } ?? NSNull(),
         "setNumber": setNumber.map { $0 as Any } ?? NSNull(),
         "saveFailed": saveFailed]
    }
}

actor ProofCoordinator {
    static let shared = ProofCoordinator()

    // Keep database commits and ActivityKit publishes ordered even across await.
    private var busy = false
    private var waiting: [CheckedContinuation<Void, Never>] = []

    func start() async throws -> ProofSnapshot {
        await acquire()
        defer { release() }

        guard let snapshot = try ProofStore().start() else { throw ProofError.storage }
        try await show(snapshot)
        return snapshot
    }

    func resume(sessionID: String) async throws -> ProofSnapshot {
        await acquire()
        defer { release() }
        guard let snapshot = try ProofStore().read(), snapshot.sessionID == sessionID,
              !snapshot.workoutFinished else {
            throw ProofError.input("This workout is no longer active. Check Today.")
        }
        try await show(snapshot)
        return snapshot
    }

    func newStartRequest() -> String { UUID().uuidString }

    func startRoutine(id: String, revision: Int, requestID: String, resolution: String? = nil, expectedSession: String? = nil, expectedToken: String? = nil) async throws -> ProofSnapshot {
        await acquire()
        defer { release() }
        let snapshot = try ProofStore().startRoutine(id: id, revision: revision, requestID: requestID, resolution: resolution, expectedSession: expectedSession, expectedToken: expectedToken)
        try await show(snapshot)
        return snapshot
    }

    func restartScheduledWorkout(day: String, taskID: String, removedSessionID: String, id: String, revision: Int) async throws -> Bool {
        await acquire()
        defer { release() }
        guard let snapshot = try ProofStore().restartScheduledWorkout(day: day, taskID: taskID, removedSessionID: removedSessionID, id: id, revision: revision),
              !snapshot.workoutFinished else { return false }
        try await show(snapshot)
        return true
    }

    func scheduledWorkoutStates() throws -> [String: [String: String]] {
        try ProofStore().scheduledWorkoutStates()
    }

    private func show(_ snapshot: ProofSnapshot) async throws {
        // Storage has committed before any display/publication. Old sessions' actions stay guarded.
        for old in Activity<ProofActivity>.activities where old.attributes.sessionID != snapshot.sessionID {
            await old.end(nil, dismissalPolicy: .immediate)
        }
        if let existing = activities(snapshot.sessionID).first {
            await existing.update(publication(content(snapshot)))
        } else if !snapshot.workoutFinished {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { throw ProofError.activitiesDisabled }
            _ = try Activity.request(
                attributes: ProofActivity(sessionID: snapshot.sessionID, setID: snapshot.setID),
                content: publication(content(snapshot)), pushType: nil
            )
        }
    }

    func read() async throws -> ProofSnapshot? {
        await acquire()
        defer { release() }
        let snapshot = try ProofStore().read()
        if let snapshot {
            let savedContent = content(snapshot)
            for activity in activities(snapshot.sessionID) {
                // Upgrade/resume repair includes persisted Continue acknowledgement.
                // Compare first: foreground polling must not republish unchanged content.
                if activity.content.state.withoutPublicationDiagnostics() != savedContent.state || activity.content.staleDate != savedContent.staleDate {
                    await activity.update(publication(savedContent))
                }
            }
        }
        return snapshot
    }

    // LiveActivityIntent runs in the host, which also constructs every new publication.
    private let rirPreference = "swoldier.widget.showRIR"
    var lockScreenRIRVisible: Bool { UserDefaults.standard.bool(forKey: rirPreference) }

    func setLockScreenRIRVisible(_ visible: Bool) async {
        await acquire()
        defer { release() }
        await publishRIRVisibility(visible)
    }

    private func publishRIRVisibility(_ visible: Bool) async {
        UserDefaults.standard.set(visible, forKey: rirPreference)
        for activity in Activity<ProofActivity>.activities {
            let current = activity.content
            var state = current.state
            state.showRIR = visible
            await activity.update(publication(ActivityContent(state: state, staleDate: current.staleDate,
                                                              relevanceScore: current.relevanceScore)))
        }
    }

    // Previously rendered widget toggles still carry their original workout identities.
    func setRIRVisibility(_ visible: Bool, sessionID: String, setID: String, restID: String, token: String) async throws {
        await acquire()
        defer { release() }
        guard let snapshot = try ProofStore().read(), !snapshot.workoutFinished,
              snapshot.sessionID == sessionID, snapshot.setID == setID,
              snapshot.restID == restID, snapshot.actionToken == token else { return }
        await publishRIRVisibility(visible)
    }

    func apply(sessionID: String, setID: String, restID: String, actionToken: String = "legacy", action: ProofAction) async {
        await acquire()
        defer { release() }
        if action == .clearRIR && !lockScreenRIRVisible { return }
        do {
            let result = try ProofStore().apply(sessionID: sessionID, setID: setID,
                                               restID: restID, actionToken: actionToken, action: action)
            guard let snapshot = result.snapshot, snapshot.sessionID == sessionID else { return }
            for activity in activities(sessionID) {
                let options = result.notice == nil && (action == .options || action == .moreOptions)
                await activity.update(publication(content(snapshot, notice: result.notice,
                    showOptions: options)))
            }
        } catch {
            for activity in activities(sessionID) {
                var lastDisplayed = activity.content.state
                lastDisplayed.saveFailed = true
                lastDisplayed.failedAction = ProofFailedAction(
                    sessionID: sessionID, setID: setID, restID: restID, action: action, actionToken: actionToken)
                // Keep the exact failed request; the view must not present old state as success.
                await activity.update(publication(content(lastDisplayed)))
            }
        }
    }

    func editSet(_ json: String) async throws -> ProofSnapshot {
        await acquire(); defer { release() }
        return try ProofStore().editSet(json)
    }

    func refreshEditedWorkoutCard(sessionID: String) async throws {
        await acquire()
        defer { release() }
        // Another action may have run since the edit committed. Publish only current data.
        guard let snapshot = try ProofStore().read(), snapshot.sessionID == sessionID else { return }
        try await show(snapshot)
    }

    func deleteCompletedWorkout(sessionID: String) async throws {
        await acquire()
        defer { release() }
        try ProofStore().deleteCompletedWorkout(sessionID: sessionID)
        for activity in activities(sessionID) {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
    }

    func history() throws -> [[String: Any]] { try ProofStore().history() }

    func reset() async throws {
        await acquire()
        defer { release() }

        try ProofStore().reset()
        for activity in Activity<ProofActivity>.activities {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
    }

    private func content(_ snapshot: ProofSnapshot, notice: String? = nil, showOptions: Bool = false) -> ActivityContent<ProofActivity.ContentState> {
        // The next editable draft and the record Undo would restore can be different sets.
        let savedSet = snapshot.sets.first {
            $0.completed && snapshot.restUndoneAt == nil && $0.setID == snapshot.restSetID
        }
        return content(ProofActivity.ContentState(
            pounds: snapshot.displaySet.pounds, reps: snapshot.displaySet.reps, rir: snapshot.displaySet.rir, completed: snapshot.completed,
            restDeadline: snapshot.restDeadline.map { Date(timeIntervalSince1970: $0) },
            restStartedAt: snapshot.restStartedAt.map { Date(timeIntervalSince1970: $0) },
            awaitingContinue: snapshot.awaitingContinue,
            restSkippedAt: snapshot.restSkippedAt.map { Date(timeIntervalSince1970: $0) },
            restContinuedAt: snapshot.restContinuedAt.map { Date(timeIntervalSince1970: $0) },
            savedRestSetID: savedSet?.setID,
            savedRestSetPosition: savedSet.map { set in
                ProofActivity.SavedSetPosition(number: set.ordinal,
                    count: snapshot.sets.filter { $0.exerciseID == set.exerciseID }.count)
            },
            restSetID: snapshot.restSetID,
            restUndoneAt: snapshot.restUndoneAt.map { Date(timeIntervalSince1970: $0) },
            setID: snapshot.setID, restID: snapshot.restID,
            setNumber: snapshot.displaySet.ordinal, recordCount: snapshot.recordCount, notice: notice,
            exerciseID: snapshot.currentExercise.exerciseID, exerciseName: snapshot.currentExercise.name,
            exerciseNumber: snapshot.currentExercise.ordinal, exerciseCount: snapshot.exercises.count,
            setCount: snapshot.currentSets.count, canChooseNext: snapshot.canChooseNext,
            hasNextExercise: snapshot.hasNextExercise, nextExerciseName: snapshot.nextExerciseName, actionToken: snapshot.actionToken, undoSkipToken: snapshot.undoSkipToken, restSetSkipped: snapshot.sets.first(where: { $0.setID == snapshot.restSetID })?.skippedAt != nil, showRIR: lockScreenRIRVisible, showOptions: showOptions, workoutFinished: snapshot.workoutFinished
        ))
    }

    private func content(_ state: ProofActivity.ContentState) -> ActivityContent<ProofActivity.ContentState> {
        // Expiry changes elapsed time only. Continue acknowledgement selects the card.
        ActivityContent(state: state, staleDate: nil)
    }

    private func publication(_ content: ActivityContent<ProofActivity.ContentState>) -> ActivityContent<ProofActivity.ContentState> {
        var state = content.state
        state.diagnosticPublicationID = String(UUID().uuidString.prefix(8))
        // Submission time, not acknowledgement, display time, or a stale-event timestamp.
        state.diagnosticPublicationTime = Date()
        return ActivityContent(state: state, staleDate: content.staleDate,
                               relevanceScore: content.relevanceScore)
    }

    // Manual D1 inspection only: no ProofStore read, foreground repair, or publication.
    func readPublicationDiagnostics() async -> [ProofPublicationDiagnostic] {
        await acquire()
        defer { release() }
        return Activity<ProofActivity>.activities.map { activity in
            let current = activity.content
            return ProofPublicationDiagnostic(
                publicationID: current.state.diagnosticPublicationID,
                publicationTime: current.state.diagnosticPublicationTime,
                publishedStaleDate: current.staleDate,
                savedRestDeadline: current.state.restDeadline,
                setNumber: current.state.setNumber,
                saveFailed: current.state.saveFailed
            )
        }
    }

    private func activities(_ sessionID: String) -> [Activity<ProofActivity>] {
        Activity<ProofActivity>.activities.filter { $0.attributes.sessionID == sessionID }
    }

    private func acquire() async {
        if !busy {
            busy = true
        } else {
            await withCheckedContinuation { waiting.append($0) }
        }
    }

    private func release() {
        if waiting.isEmpty {
            busy = false
        } else {
            waiting.removeFirst().resume()
        }
    }
}
