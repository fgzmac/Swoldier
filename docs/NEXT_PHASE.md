# Swoldier next phase
November 20, 2026 • Product plan and Codex handoff

## Sprint 1 — Review and readiness

The [handoff](HANDOFF.md) identifies the validated application revision and signed phone evidence. Earlier checkpoints below retain the November release plan and its original estimates.

1. [#15](https://github.com/fgzmac/Swoldier/issues/15) reviews the final PR head against live main after documentation. Record GO or HOLD for the exact revision.
2. [#16](https://github.com/fgzmac/Swoldier/issues/16) requires both a GO for that head and separate owner authorization before merging.
3. [#20](https://github.com/fgzmac/Swoldier/issues/20) assesses daily-use readiness. Map each requirement to a build or revision, acceptance check, evidence, gap and priority. Separate intentional Edit Set navigation from unwanted foreground transitions.
4. Only after that assessment, [#21](https://github.com/fgzmac/Swoldier/issues/21) checks one full routine on iPhone before expanding to a week. Use fictional data, multiple exercises and different rest modes. Record device, iOS, build, authentication, Live Activities setting and persisted results. In W-04 use **End Rest**. Observe [countdown timing](https://github.com/fgzmac/Swoldier/issues/12) separately.

### Scrum responsibilities

| Team member | Responsibility |
| --- | --- |
| Gio | Scrum Master and physical iPhone tester. Coordinate the sprint, surface impediments and report build-specific observations. |
| Wardell | Product Owner. Prioritize the backlog, define product outcomes and plan UX and QA acceptance criteria. |
| Codex | Developers. Implement authorized changes, run engineering checks and automated tests, and document evidence and limits. |

The historical team table and paste-ready prompt below are superseded. Use **Habit Tracker → Daily Goals → Add Task** for current planning. The deletion change has already shipped in an internal preview. Live BodySpec import remains the final roadmap step.

## November 2026 archive

The following plan records what was known on November 20. Its branch, test counts, billing figures and instructions are historical. Follow the [current handoff](HANDOFF.md) for the next action.

## Where to resume

Current priority: refine the existing workout experience. Live BodySpec sign-in and personal scan import are the final step. The original acceptance plan below is retained for reference. See the [handoff](HANDOFF.md) for current device results.

Use the signed Midnight preview for the first phone pass. The first release decision is whether a person can plan a workout, log it from the Lock Screen, and trust what appears in history after reopening. A signed build answers whether the app compiled. The phone pass answers whether that loop works.

| Checkpoint | Evidence as of November 20 |
| --- | --- |
| GitHub | PR #1 open against main. Feature head 70d997f682c4cacebf60228340dbb9c1776831d1. Main at 7a6fbad35645f21f5a9ba8873ca3cc9214b4e229. |
| Signed candidate | Codex reported c0bb769c compiled and signed, 33 archive files matched the feature commit, and 164 local tests, TypeScript and whitespace checks passed. Last reported EAS charge was $2, with $33 included credits remaining and $0 overage. |
| Windows-only work | The latest supplied Codex journal reports Delete workout under Today → Completed Workouts, with 167 passing tests plus TypeScript and native file checks. Reconcile against the Windows working tree before editing. This feature needs a candidate containing it for a phone check. |
| Device evidence | Earlier builds have scoped device results. The current candidate still needs the acceptance pass below. Record the build actually installed, especially if already upgraded. |
| DXA | Manual dated entries are available. Automatic BodySpec import is planned. Swoldier's own client registration, redirect and permitted read access still need confirmation. |

[Signed preview](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/c0bb769c-7b91-4c49-ae27-ee6de42d92ca) · [PR #1](https://github.com/fgzmac/Swoldier/pull/1) · [BodySpec API reference](https://app.bodyspec.com/docs)

## Release one — trust the workout loop

Gio runs the physical checks. Codex prepares a short test card, runs reproducible local checks, and fixes one confirmed issue at a time. Record build, device/iOS, steps, expected result, actual result and status for each group. Use Passed, Failed, Blocked or Not run. If the upgrade already happened without a before capture, mark that comparison unverified and use the next in-place upgrade to test it.

| Check | What a pass looks like |
| --- | --- |
| Upgrade and reopen | Before installing, capture existing routine order, active session and set, recorded versus draft values, rest deadline, goals, and dated agenda totals. Install over the app. Reopen before entering test data and compare the same dates and records. |
| One complete workout | On fictional data, start or resume the same session from Today, Routines and a linked Calendar occurrence. Edit reps/load, double-tap Complete, Undo, then finish. Each intended set and session appears once. Drafts and skipped sets stay distinct from recorded sets. |
| Lock Screen | Test Face ID while staying on the Lock Screen. Toggle RIR, exercise blank/zero/nonzero values, try a long exercise name, a multi-digit set count, larger text and VoiceOver. Check original deadline after reopening, Undo, End Rest and expiry. Verify both visible controls and saved values. |
| Planning and accountability | Compare Today and Calendar on the same date in both directions. Check water and supplements, a crowded agenda and a six-week month. Reorder and remove a named group and verify its members appear once. Check independent weekly/monthly/yearly targets, a dated check-in and a fictional manual scan after reopen. |
| Delete workout on a build containing it | Cancel once, then confirm deletion of one fictional completed session. Reopen. Its sets and contribution to the applicable goals are gone. Other history, the routine, and the active session remain intact. Record separately from tests on c0bb769c. |

Triage delayed controls (TS-001), countdown jumps (TS-002), and display sleep separately. Record visible timing alongside persisted state. Prioritize data loss, duplicate writes, wrong-session edits and inability to finish above visual polish. Move on when the core loop passes on the candidate and each remaining issue has an owner and an explicit impact decision. Repeat the changed paths on the exact candidate proposed for merge. Use existing credits only for a build that answers an identified device question.

## Roadmap and acceptance

| Order | Deliverable | What unlocks the next milestone |
| --- | --- | --- |
| 1. Stabilize Midnight | Finish the release-one checks. Review the local deletion change separately and capture its exact source before packaging. | Gio accepts the evidence on the chosen release candidate and decides when to merge. |
| 2. Explain training progress | Show comparable completed sets for the exact exercise variation, weight unit, reps and optional RIR. Offer hold, increase or insufficient history, with evidence and an editable next target. | On fictional histories the rule explains its decision, handles gaps/changed targets, ignores deleted/skipped sets, and preserves past actuals when a suggestion is accepted or dismissed. |
| 3. Track calories and goals | Start with a simple food log, portions and an editable daily target. Add weekly intake trends. Use dated DXA or manually recorded stats as optional context. Add activity data only when its source and coverage are known. | Missing log days stay missing. Show intake, target, resting estimate and estimated exercise output separately. A user can see why a trend was flagged, correct an entry and see the result change. |
| 4. Add a Swoldier AI coach | Start with a general-purpose model plus Swoldier's exercise catalog, workout rules, goal periods and verified metrics. Draft a routine for the user's available days, equipment and goals. Explain progress and suggest one accountability action. | Evaluate on fictional beginners, sparse histories, missed sessions, unavailable equipment and contradictory goals. Suggestions reference the right records and units. Users review a plan before saving. Track latency and cost per accepted plan. |
| 5. Pilot private coaching groups | Introduce identity and membership. Authorized creators can start a group and invite or provision members who activate their own accounts. Add coach-assigned routines and a bulletin for techniques and updates, then private member–coach chat, then images/video. | Test owner/member/outsider permissions and revoked membership. Before opening uploads, test restricted delivery, moderation before display, reporting, blocking, human review and removal for both posts and chats. |
| 6. Connect live BodySpec | After the app refinements and other planned milestones, connect a personal account and select one DXA scan. The fictional import already passed on iPhone. | Gio compares a consented import with the report, reopens the app and repeats the import to verify a single saved entry. |

### DXA engineering brief

1. Map scan-local date, provider, provider result ID, whole-body fat percentage, lean mass and estimated RMR. Compare the labeled body-fat definition with a report. Keep the original measurement units/precision and RMR formula when available. Display lean mass in lb and estimated RMR in kcal/day. Leave unavailable measurements blank.
2. Exercise the existing scan storage with fictional records first. Test retry, two different results on one date, missing fields, unit conversion, cancel, interrupted save and reopening. Bind imports to the connected user and provider result ID. Preserve existing manual entries and flag suspected overlap for the user.
3. Confirm BodySpec's supported sign-in flow for Swoldier, registered callback, allowed fields and token lifecycle. Use the scan owner's consent. Keep credentials and real results out of source, logs and screenshots shared for debugging.
4. Pilot explicit selection → preview → confirm → save. Test disconnect, revoked access and reconnect. Define separately whether the user also wants to delete previously imported observations. Background sync can follow a successful one-scan pilot.

### Decisions to make when their milestone opens

- **Progression.** Start with a transparent rule. Example for product testing: when the user reaches their chosen rep range across comparable sessions, suggest a user-configured increment and show the supporting sets. Choose thresholds and equipment increments during that milestone. Low confidence should produce a plain explanation.
- **Nutrition.** Begin with a user-set goal and descriptive flags such as “two days logged this week.” Before giving personalized targets, validate the estimation method and its limits. Treat estimated RMR as one input. Address overlapping activity sources and avoid counting a workout twice. Avoid diet or recovery conclusions when the data is incomplete.
- **AI.** Compute metrics in code and let the model explain them. Minimize the records sent, make permission clear and keep suggestions reversible. Decide later whether evaluation results justify a custom-trained model.
- **Community.** Begin with small invite-only groups. Members explicitly choose which progress a coach can see. Define prohibited content, age policy, reviewer responsibility and response process before a media pilot. Use automated screening and a human path for mistakes and appeals. Keep scan/nutrition details private by default.

## How the team works

**Historical roles.** The Sprint 1 responsibilities above replace this earlier assignment.

| Owner | Responsibility | Output |
| --- | --- | --- |
| Gio, product owner and iPhone tester | Pick the outcome, try the actual workout flow, decide acceptable remaining issues and approve a release. | One decision or a build-specific phone report. |
| Wardell, product and QA lead | Keep scope small, turn observations into acceptance checks, review evidence, prioritize the next task. | One Codex prompt and the reason this task comes next. |
| Codex, engineering | Inspect the actual working tree, preserve local work, implement the scoped change when requested and run relevant checks. | Exact branch/SHA, changed files, check results, journal updates and one next action. |

Use HANDOFF.md for the current checkpoint, PROJECT.md for decisions, BUILD_LOG.md for dated evidence and TROUBLESHOOTING_BACKLOG.md for reproducible defects. Only advance status when evidence exists. Keep private health data and personal screenshots outside the repository. Start each new conversation with the latest handoff plus the last Codex return.

## First prompt to paste into Windows Codex

**Archived prompt.** The Windows reconciliation is complete. Do not repeat this request.

> Prepare the Midnight release acceptance pass in D:\SwoldierApp. This is a QA and documentation task. Read AGENTS.md, docs/HANDOFF.md, docs/PROJECT.md, the newest BUILD_LOG.md entry and docs/TROUBLESHOOTING_BACKLOG.md. If supplied, incorporate the accompanying next-phase documentation patch after checking its contents against local edits. Preserve newer journal entries and uncommitted Delete workout work. Inspect branch, local/remote HEAD and working tree. Identify what is in signed build c0bb769c from 70d997f and what only exists locally. Run the existing tests and TypeScript checks in proofs/lock-screen on the current tree, and identify the environment used. Give Gio a phone test card starting with upgrade preservation and one complete Lock Screen workout. Separate Delete workout into a check for a candidate containing it. Keep all unobserved device results marked Not run. Update the build log, project plan and handoff with actual evidence. Leave feature implementation, merge and EAS submission for separate tasks. Return the exact commit, local-only changes, commands and results, open blockers and the first phone action. Use fictional data in anything tracked.

## Return from Codex to Wardell

Copy the Codex result back with the build/commit, tested environment, pass/fail/not-run checks, local-only changes, and any phone observations. For a failure, include the shortest repeatable steps, expected and actual result, and what persisted after reopening. Wardell then writes one focused fix or verification prompt. When the core passes, the next prompt covers the fictional DXA import and its duplicate/reopen tests.
