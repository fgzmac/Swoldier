# Workout App — project plan

## 2026-12-30 — Midnight stabilization integrated

[PR #1](https://github.com/fgzmac/Swoldier/pull/1) merged into `main` as [`2fe9f88`](https://github.com/fgzmac/Swoldier/commit/2fe9f888a61507ccf706cbabffd5f4d25685b8b3) after [review #15](https://github.com/fgzmac/Swoldier/issues/15) and owner approval. [Issue #16](https://github.com/fgzmac/Swoldier/issues/16) records the integration results. The signed internal preview and the integrated revision share the same application code. The following older milestone notes describe prior checkpoints.

Next, [#20](https://github.com/fgzmac/Swoldier/issues/20) assesses daily-use MVP gaps before the [#21](https://github.com/fgzmac/Swoldier/issues/21) full workout. Check countdown jumps [#12](https://github.com/fgzmac/Swoldier/issues/12) during that trial. Until [#40](https://github.com/fgzmac/Swoldier/issues/40) is resolved, verify fractional weights in Today. Keep the other iPhone observations (#38, #39, #41, #42) in backlog refinement. Automatic control return (#25) and VoiceOver (#18) remain deferred.

## Midnight status — Sprint 1

[Issue #11](https://github.com/fgzmac/Swoldier/issues/11) published [f5b6785](https://github.com/fgzmac/Swoldier/commit/f5b6785ac0e0d6e2ebd2f3a3740a2112034c3498) on `feat/midnight-ui`. [Independent validation](https://github.com/fgzmac/Swoldier/issues/13) passed on December 29. See the [build log](BUILD_LOG.md#historical-iphone-acceptance--signed-preview-1a96f7a7) for Gio’s separate signed-preview results. Final review and merge approval remain open. The production framework decision remains open.

### Edit Set feedback after navigation

[a48371b](https://github.com/fgzmac/Swoldier/commit/a48371b3fb037f7a3ad1b199b777f5cd4afec6dc) published the Start and Resume warning changes below. The [local Edit Set follow-up](BUILD_LOG.md#2026-12-29--edit-set-publication-after-navigation) uses the same request tracking. Today immediately confirms a committed correction. If its card refresh fails, Today shows “Set saved. Lock Screen couldn’t update.” even after tab navigation. A failed write keeps the editor open. [Phone verification](HANDOFF.md#edit-set-phone-check-for-issue-27) is pending.

### Current follow-up for issue 27

[0cde275](https://github.com/fgzmac/Swoldier/commit/0cde27546f5c129bf13b5fc67878672f83d1af06) published the two corrections described below. [Independent review](https://github.com/fgzmac/Swoldier/issues/15) retained **HOLD** and identified a P3 warning problem. The [local follow-up](BUILD_LOG.md#2026-12-29--issue-27-navigation-warning) passed Windows checks. A signed preview and [physical acceptance](HANDOFF.md#additional-phone-checks-for-issue-27) remain pending.

If the latest workout card update fails while another tab is open, Today shows one retry warning when the user returns to the same active workout. Dismissing it survives navigation. **Resume workout** retries the card for that session. Older responses cannot replace newer results.

### Local Midnight corrections awaiting validation on iPhone

[PR #1](https://github.com/fgzmac/Swoldier/pull/1) remains on **HOLD** after [#15](https://github.com/fgzmac/Swoldier/issues/15) reviewed `a4a0354`. [Windows validation](BUILD_LOG.md#2026-12-29--midnight-blockers-26-and-27) covers the local fixes. The [phone checks](HANDOFF.md#phone-card-for-issues-26-and-27) require a new signed preview.

- **Edit Set** invalidates controls created before a successful correction. An obsolete action returns current values. An identical save retry leaves the current controls usable. Undo and Undo skip continue to target the appropriate sets.
- **Start workout**, **Start new workout** and **Resume workout** show the persisted workout in Today even when the Lock Screen is unavailable. Retry the card with Resume. The routine, task identity, existing history and unfinished-workout protections remain independent of card availability.

### Current workout and planning behavior

- **Today** and **Habit Tracker** share dated **Daily Goals**. **Add Task** opens the form and a final Add Task saves it. Workout goals separately count completed sessions by week, month or year.
- **Remove from date** removes an unstarted assignment or one whose workout was removed. It preserves the routine and completed history. An active or completed linked workout hides this action.
- **Delete routine** removes the template while retaining named tasks and workout snapshots. **Discard** removes the selected unfinished session when starting another routine. **Delete workout** removes one completed session from history and applicable goal totals.
- A deleted or discarded session can leave **Workout removed** on its date. **Start new workout** explicitly creates one replacement for that removed session when the saved routine is available and no unfinished workout blocks it. The original request remains blocked.
- **Edit Set** contains **Show RIR on Lock Screen** and is reachable from Today or Options → Edit set in app. A failed card refresh cannot undo a committed correction. The rest card names the saved set Undo restores. **End Rest** is the current label for the earlier Continue action.

Earlier references to pending deletion tests, Calendar, or an immediate personal scan import are dated checkpoints. Gio reported Delete workout and fictional DXA import passes on `c832451a`. Live BodySpec integration remains last in the [roadmap](NEXT_PHASE.md#roadmap-and-acceptance). Reassess older open questions against [#20](https://github.com/fgzmac/Swoldier/issues/20) before treating them as current gaps.

## 2026-11-21 — Single-page Options and Lock Screen RIR preference

The single-page design places Show RIR on Lock Screen in Edit Set. It applies to the device across workouts through the existing preference. Turning it off hides RIR controls while preserving recorded and draft values. Clear RIR is available in Options when enabled and clears only the targeted editable draft. The single page keeps Back, the exact-set editor link, Skip set, eligible Undo skip and Finish exercise early together. Today and the renamed Habit Tracker tab share Daily Goals and Add Task for each date. Workout goals retains its weekly, monthly and yearly targets. The earlier two-page design below describes signed preview 33ea9610.

## 2026-11-21 — Live Activity Options

Options separates set editing and RIR visibility from skip and finish actions. The Show RIR control displays its current On/Off state. Back moves one level toward the draft. More actions reserves a full-width row for Finish exercise early, including when Undo skip is available. Gio later confirmed Finish exercise early was reachable with Undo skip visible at larger text on the signed two-page build. Gio subsequently reported that the single-page layout passed its larger-text check on signed build 379c4a14 with Clear RIR and Undo skip visible together.

## 2026-11-20 — Core app refinement takes priority

Gio moved live BodySpec sign-in and personal scan import to the final step of the current roadmap. Refine the existing workout experience first. The fictional preview and manual scan entry remain available.

## 2026-11-20 — Fictional DXA import and Delete workout passed on iPhone

Gio reported that Upgrade, fictional BodySpec DXA import and Delete workout each passed on iPhone build `c832451a-1988-46fd-9d35-ff0037610114`.

Today → Accountability supports previewing and saving a fictional BodySpec scan alongside manual entries. The journal identifies an imported scan by provider and result ID, allowing separate scans on the same date. Missing measurements stay blank. Live BodySpec sign-in is pending, including client and callback confirmation, consent and token handling, and mapping a personal scan to the provider’s report.

The owner reported that the scheduled workout loop passed on signed Midnight preview c0bb769c. The [handoff](HANDOFF.md) records the observed workout outcome and remaining device checks.

## 2026-11-20 — Midnight acceptance candidate

The signed internal iOS preview c0bb769c contains the A–J workout and planning flows and the Midnight revisions through 70d997f. These include Today and Routines artwork, labeled Calendar entries and responsive agenda actions, and the single-row exercise/set widget header. The Windows checkout also contains completed-workout deletion. Its native compilation and device behavior are pending. Use the [candidate phone card](HANDOFF.md#midnight-phone-test-card) before advancing the roadmap.

## 2026-11-20 — Delete a completed workout

A user can permanently delete one completed workout from Today after reviewing its name and completion time when available. This removes its recorded sets from workout history and goal totals. The saved routine and scheduled entries stay available. Fictional sessions are selected manually.

## 2026-11-20 — Product sequence after Midnight

The owner prioritizes verification of the existing iPhone experience, followed by importing one personal DXA scan. Longer-term requirements are a Swoldier workout-planning and accountability assistant, calorie tracking with scan or manual context, private coach-led communities with messaging and moderated media, and history-based load suggestions. Suggested sequence after DXA is progression analytics, nutrition, AI, then private coaching. Model selection, calorie methodology and community access policy remain open decisions.

The [next-phase roadmap](NEXT_PHASE.md) defines the acceptance evidence, owners and dependencies for each milestone.

## 2026-11-20 — Lock Screen header and control spacing

The Lock Screen card places the exercise name and set count on one row. Extra spacing separates the header, adjustment controls and workout actions.

## 2026-11-20 — Training Week selected for Calendar

The selected Calendar hero is option 3, Training Week, with the enamel clip, paper schedule and lifting strap.

## 2026-11-20 — Calendar hero and dated task labels

The Calendar month shows dated routine, supplement-group and water labels. Days display up to three entries ordered by time slot, with a count of additional entries. Selecting a date opens its complete agenda. Desk planner is the provisional header artwork pending selection.

## 2026-11-20 — Routines journal artwork

The selected artwork for the Routines library header is the training journal. It sits beside the title and routine count, above New routine.

## 2026-11-20 — Midnight visual corrections after installation

Today and Calendar follow the approved Midnight reference artwork, date typography and action placement. Both surfaces use one responsive agenda heading. The date takes the available space and the add action wraps to a separate line when needed. The local correction is awaiting iPhone visual verification.

## 2026-11-20 — Midnight app and Live Activity

Today presents the active set, a direct Resume action, independent local weekly, monthly and yearly workout-count targets, and the shared daily agenda. Weekly targets count Monday through Sunday. The accountability journal and completed history remain accessible. Routines appear individually or inside named categories. The Calendar month marks dates with entries, with one add menu and dated occurrence options.

Resume republishes the current stored session after checking its identity. The Lock Screen card gives the exercise name its own width, separates set progress, and places optional RIR beside pounds and reps. Show RIR defaults off and is saved as a display preference. The workout database retains its existing representation for blank, zero and recorded RIR.

The local regression results and pending phone checks are in the [handoff](HANDOFF.md). Framework selection remains open.

## 2026-11-19 — Corrected A–J preview compiled and signed

[Install build 3e11df7b](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/3e11df7b-346a-4408-b099-08a78fb3cf2d). Before submitting, compared the new 23-file EAS archive and live source with the failed build's manifest. Only ProofWidget.swift differed, exactly matching the recorded relocation of @ViewBuilder to countdown. Xcode archived successfully and Fastlane exported the signed IPA. Expo Doctor reported the existing Expo patch-version warning (57.0.32 versus expected ~57.0.33). One medium iOS preview consumed $2 included credits. The balance went from $39 to $37 with $0 overage.

Installation and A–J device checks await the [upgrade-in-place phone checklist](../proofs/lock-screen/README.md#november-19-upgrade-first-phone-checklist). Capture current data before upgrading. Earlier build evidence and troubleshooting items retain their recorded scope.

## 2026-11-19 — Today, Accountability and routine organization

**Build failed.** The [one A–J build](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/f645e5c0-65ce-4128-a428-0a08edc97dc6) reached Xcode. ProofWidget.swift:298 failed with “function declares an opaque return type, but has no return statements in its body from which to infer an underlying type.” The new header had taken the existing countdown's @ViewBuilder annotation. Locally restored the annotation to countdown, regenerated and verified the extension source and all ten native copies. This single annotation relocation is the only build-input difference after submission. Its native compile and signing remain pending. No IPA or installation URL was produced. Expo Doctor also flagged locked Expo 57.0.32 versus expected ~57.0.33. All A–J requirements preceded submission. No second build was submitted.

Two post-failure usage queries showed $6 of $45 used, $39 remaining and $0 overage, unchanged from preflight. Recorded credit delta at the last query was $0. A new build would require separate authorization.

Today rotates one starter quote per local date, shows a collapsible Accountability tracker and shares the Calendar agenda, including the existing Night slot displayed as Evening. An unfinished workout remains independently accessible. Completed Workouts opens a counted history list, with the existing per-workout details and edit permissions.

Accountability stores metric or habit goals, dated check-ins and manual dated/source-labeled scan observations in an additive revision-checked organizer table. Estimated RMR is displayed in kcal/day. Blank measurements stay blank. Routine groups use a separate revision in that table. Membership and order reference routine IDs. Group removal returns members to Ungrouped.

The routine editor uses exercise-owned Rest settings and Set settings, Move up/down/top/bottom, conditional rest seconds, optional targets and secondary configuration buttons. Today, Calendar and editor cards use stronger outlines. The Live Activity adds a bold exercise header, labeled set count and a static dark rest panel with a luminous outline. The existing deadline, action identities and End Rest/Undo behavior supply its state.

## Calendar and workout presentation — 2026-11-18

[Install Calendar preview 5a6419aa](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/5a6419aa-4eda-4022-a5e4-af52c29e6f68). EAS FINISHED. Xcode archived the app and extension and Fastlane exported the signed IPA. Exactly one internal preview used $2 included medium-worker credits. Starter balance moved from $41 to $39, with $0 overage. Expo Doctor passed 20/21 and flagged locked Expo 57.0.32 against expected ~57.0.33. Installation and device acceptance remain pending.

Calendar replaces This week. A local date owns scheduled routine occurrences, supplement groups and water portions. Each occurrence has a stable identity and an optional time slot. Starting a scheduled routine uses its occurrence ID as the durable Start request ID. Completed workout snapshots determine its status. Supplement entries support free-text name, amount, unit and notes. Checked quantities determine water progress. An editable goal overrides the sum of planned portions. Reaching it combines the portions into a single expandable card. Empty dates remain neutral.

Today starts with collapsed workout summaries. Edit Set opens the existing exact-set editor. End Rest dismisses the post-set rest. Resume workout uses blue styling. Start conflicts and expanded Discard choices scroll into view. Required fields give inline feedback while optional targets may stay blank. Food remains deferred, including calorie, protein, carbohydrate and fat tracking. Nutrition sources, entry and integrations remain undecided.

The earlier weekly-planner phone persistence check was paused for this change. Prior device evidence retains its original scope. See the [Calendar phone checklist](../proofs/lock-screen/README.md#calendar-upgrade-and-phone-checks).

## Usability native-build checkpoint — 2026-11-16

[Preview b329ba8c succeeded](HANDOFF.md#usability-preview-compiled-and-signed--2026-11-16) with native compilation and signing passed for the reviewed usability patch. Exactly one build used $2 included credits; $41 remain, no overage. Upgrade/runtime/layout/accessibility/device checks remain Not run. Begin the preservation-first phone checklist; no additional feature or production-framework decision.

## Build preparation checkpoint — 2026-11-16

[Final local preflight](HANDOFF.md#final-local-usability-build-preflight--2026-11-16) verifies the 22-input archive against reviewed source, existing EAS signing metadata and current included credits. Ready for a separately authorized preview; none submitted. All new native/runtime/device checks remain Not run. No implementation or production-framework change.

## Usability review checkpoint — 2026-11-16

Reviewed the accumulated 27-path patch against **7a6fbad** and corrected three confirmed issues: exact-set buffer retargeting, link navigation bypassing unsaved-edit guards, and stale Finish/Discard confirmation becoming ordinary Start after completion. Original workout/set identities, rest/skip semantics, migration, routine snapshots and history remain unchanged. [Findings and validation](HANDOFF.md#usability-review-corrected-and-rechecked--2026-11-16).

152 local tests, TypeScript, JS export, generated-native/configuration and documentation checks pass. No remaining confirmed source blocker found; ready for build preparation. This is not native/runtime verification. New native compilation, installed migration, older content, link delivery, layout/accessibility and device trials remain Not run. Both deferred issues, separate sleep investigation, historical phone evidence and reflections are preserved. No upload/build/publication/spending.

## Adopted ten-note usability pass — local implementation, 2026-11-16

Baseline **7a6fbad35645f21f5a9ba8873ca3cc9214b4e229** is verified locally on main; no fresh remote verification. All ten notes and the routine-library screenshot are now supplied. The prior missing-notes/partial checkpoint remains historical below.

Adopted and prepared locally: Skip set/Finish exercise early with separate skipped state and an Undo path; explicit unfinished-workout resolution; routine deletion without workout deletion; Log as you go with optional targets collapsed; exact actual-value editing from a Live Activity link; RIR blank → 0 → 1…10 and separated Clear; named Next/Finish; distinct library, editor, active workout and finished-summary layouts. The supplied design informs warm/green colors, spacing and clear containers; community/progress features pictured are not implemented. Production framework remains open.

A bounded weekly planner assigns saved routines to dates, supporting manually named Push/Pull/Legs splits. It keeps scheduled plans separate from completed workouts and does not auto-start sessions. One routine per date, last explicit reassignment wins; no cloud or recurrence. Actual completion status uses workout snapshots, not the current routine contents. Older unknown start dates remain unassigned.

Data safeguards: additive v8, no retrospective 0×0 conversion; saved plans/actuals/snapshots and rest semantics preserved. Skip marks only unperformed drafts; latest skip/early-finish batch can be undone before exercise advancement. Exact-edit requests intentionally open the app, use revision checks and preserve routine targets; current saved-record corrections are explicit, archived older summaries read-only. Finish-and-keep marks remaining drafts skipped; confirmed discard removes only that active session. Both resolve/start atomically with repeated-request and stale-confirmation protection. [Implementation choices and acceptance checklist](../proofs/lock-screen/README.md#ten-note-usability-implementation--2026-11-16).

Local tests/typecheck/export/native-generation/packaging checks passed; all new Swift compilation, installed upgrade, native runtime/old-content decoding, rendered UI/accessibility and device checks remain **Not run**. Existing build evidence is not extended to this patch. Screen sleep is investigated separately without a fix claim; TS-001/TS-002 remain open. No build/upload/dependency change/publication/spending. Next milestone is a bounded code review, then separately authorized native/device verification, before further features.

Last updated: **2026-11-16**

## Real-workout usability pass — partial local work, 2026-11-16

Published baseline is **7a6fbad35645f21f5a9ba8873ca3cc9214b4e229**, clean at task start. Adopted pass: (1) Skip set, finish exercise early, unfinished-workout resolution, named next actions; (2) routine deletion, Log as you go setup, exact-set editor from the Live Activity; (3) first RIR plus from blank enters 0, separated Clear placement, cleaner presentation. Skips must be distinct from completed zero-valued actuals; never automatically rewrite existing 0×0 records. Preserve snapshots/history, nullable/decimal values, rest and action/retry guards.

Named next action, blank-RIR-plus-to-0 and separated Clear are prepared locally. Other requested features are **not implemented** while the referenced ten notes are missing; unfinished-workout resolution, Log as you go semantics and editor scope need clarification. Source checks, 123 SQL-wrapper/model tests and TypeScript passed; this is not Swift/runtime/rendered/device verification. The full usability task remains incomplete. [Current handoff](HANDOFF.md#usability-pass-started-missing-workout-notes--2026-11-16). Screen sleep remains a separate unresolved investigation; no keep-awake claim, no new build/spending/publication. Historical results and both deferred issues remain intact.

## RIR bounded phone results and publication review — 2026-11-16

Build 2614e927 compiled/signed and now has [scoped phone evidence](../proofs/lock-screen/README.md#rir-phone-results-and-current-checklist--2026-11-16). User-described screenshots support displayed revision-17 upgrade state, blank RIR added to drafts, shown short-name layout fit, reopened RIR 2, distinct saved actuals including 0, retained RIR/timer on Undo, preserved draft after End Rest and missing-reps refusal without a record/rest. User-reported passes cover adjustments/Clear/bounds, optional blank completion, corrected Undo/re-completion, new/Add Set blank RIR, Off/zero/positive rest and friendly unfinished-workout Start rejection. Evidence remains distinct from automated checks and c059edb9's historical trials.

No publication blocker found: all 19 inputs match the successful build manifest/archive; source/tests unchanged. [Exact 16 proposed paths and validation](HANDOFF.md#rir-phone-evidence-and-publication-review--2026-11-16). Broader recovery/concurrency, older-history/all-settings preservation, isolated older ActivityKit decoding, long names/larger text/all layouts, accessibility, fully locked interaction and deliberate failure/stale/duplicate trials remain Not run. Shown upgrade/layout states do not pass those cases. Original blank → 0 remains inconclusive/not reproduced; TS-001/TS-002 stay open. Production framework undecided. No new build/spending/publication in this review; last verified credit $43, usage overage $0. Earlier dated checkpoint statements below are historical.

## RIR preview compiled; phone verification pending — 2026-11-16

Exactly one authorized preview, [2614e927-835b-4180-a588-d326d043c282](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/2614e927-835b-4180-a588-d326d043c282), finished successfully. Native compilation/signing Passed for reviewed RIR, restored symbols and the existing Start-message correction. Source remains HEAD 23e8cf2 plus seven reviewed uncommitted build inputs; no new commit/push. Fresh archive hashes matched all 19 reviewed inputs. Starter is verified; this medium build consumed $2 included credit, leaving $43 and $0 additional usage charges. The user reports $19 subscription total including tax and no other purchases, within the $50 cap. [Build provenance, warnings and next task](HANDOFF.md#rir-preview-compiled-and-signed--2026-11-16).

Installation, native/installed migration, older-content decoding, rendered fit, accessibility and device behavior remain **Not run**. Start-message wording is compiled but device-unverified. Dense RIR/context layout requires phone verification; original blank → 0 remains inconclusive/not reproduced, and TS-001/TS-002 stay open/deferred. Earlier dated unbuilt/exhausted-Free-plan statements below remain historical, superseded by this build and the verified Starter allowance.

## RIR publication checkpoint reviewed — 2026-11-16

No publication blocker found in the complete 14-file diff against 23e8cf2. Reviewed scope is RIR source/tests/documentation; restored symbols match baseline and the existing Start-message correction is not newly changed. All 19 preflight build-input hashes still match; unchanged source/test hashes support reusing the prior 122 passing wrapper/model tests, TypeScript/export and native-generation inspections. No source edits or new native/device validation. [Exact paths, preserved local evidence and next task](HANDOFF.md#rir-publication-review--2026-11-16).

c059edb9's historical results remain separate from **unbuilt/device-unverified** RIR and Start-message changes. RIR native compilation, native/installed migration, older-content decoding, rendered fit, accessibility and device behavior remain **Not run**. Dense RIR/context row and both deferred troubleshooting issues remain documented/open; initial blank → 0 remains inconclusive/not reproduced. The ignored preflight evidence records exhausted free iOS allowance and $0 charges; no billing change/build authorized. Publication is pending separate authorization.

## RIR symbol correction accepted in source review — 2026-11-16

The 14 restored symbols across 13 lines match baseline 23e8cf2 exactly. Whole-file comparison with the saved pre-correction source confirms no other change: RIR additions, actions/IDs, retries, storage, timers, accessibility wording/meaning and layout modifiers are preserved. UTF-8/code-point and generated-widget equality checks passed. No further correction required; no unrelated suites repeated. [Focused review and remaining limits](HANDOFF.md#rir-symbol-restoration-review-passed--2026-11-16).

The dense RIR/context row remains pending rendered verification. Native compilation/decoding, installed migration, device behavior and accessibility remain unverified, as does the published Start-message correction. Both troubleshooting issues remain open; original blank → 0 is inconclusive/not reproduced. No build authorization or paid usage; last verified free allowance exhausted.

## RIR correction review checkpoint — 2026-11-16

Review against 23e8cf2 found a blocking text-encoding regression in the prepared card source: existing checkmarks, minus symbols and feedback/separators were garbled. A narrow correction restores 14 symbols across 13 lines to their exact baseline text, without changing behavior. **Awaiting correction review; no build readiness claimed.** Nullable data/migration/action review found no additional blocker. 122 wrapper/model tests, TypeScript and ten fresh native-copy/target checks Passed; none establishes Swift compilation, old-content decoding, installed migration, rendered fit or accessibility. The dense context/RIR row remains a device-layout risk. [Review details and next task](HANDOFF.md#rir-review--encoding-correction-awaiting-review--2026-11-16).

The Start-message correction remains unbuilt/device-unverified; initial blank → 0 remains inconclusive/not reproduced. Both troubleshooting issues stay open. No cloud activity or publication; last verified free allowance exhausted, no paid build authorized.

## Adopted per-set RIR — 2026-11-16

RIR means reps in reserve: estimated additional reps. Adopted actual-only optional whole numbers 0–10, blank distinct from explicit zero, first plus from blank 1, minus from blank unchanged, clamped adjustments and an explicit Clear action. Missing RIR does not block Complete; reps validation remains. Undo preserves RIR for correction; re-completion saves it. Every new planned/today-only set starts blank RIR, including Add Set; no routine targets, RPE conversion or recommendations.

Implemented locally from verified published 23e8cf2: native nullable draft/record/bridge/activity fields, guarded background adjustments/clear and additive v7 migration. Existing completion/rest transactions and action identities stay intact. Compact three-row draft controls preserve existing button sizes; rendered fit is not established. 122 SQL/TypeScript-wrapper tests, TypeScript, JavaScript export and ten regenerated native-copy/target checks Passed; Swift compilation/runtime, native old-content decoding, installed migration and phone RIR behavior **Not run**. [Implementation and planned acceptance checks](../proofs/lock-screen/README.md#optional-rir-implementation--2026-11-16).

Start-message correction remains unbuilt/device-unverified despite publication. Initial blank → 0 remains inconclusive/not reproduced; bounded c059edb9 evidence is preserved below. TS-001/TS-002 stay open, production framework undecided. Next: bounded RIR source/layout review; no build authorized and last verified allowance 15/15 used. Earlier dated sections retain their historical scope, including former “RIR later” statements.

## Blank-value repeats and publication review — 2026-11-15

c059edb9's bounded fresh-start pounds-minus, Complete/Undo/minus and direct blank-plus-after-Undo repeats **Passed — user-reported**, with screenshot-supported card/app states. Blank remained blank on minus; direct plus produced 5 lb × 1 while the blank plan and zero-record/one-request state remained. Fresh-start revision 17 had blank pounds/reps, zero records/requests and no rest. Initial blank → 0 remains **inconclusive / not reproduced**, not fixed; no adjustment correction was established. Prior reports below remain intact.

The Start-message correction review found no blocker, but its four changed build inputs remain unbuilt/device-unverified. c059edb9's compile/device evidence is separate. Both deferred troubleshooting issues and untested cases remain open. [Current review, evidence limits and proposed publication list](HANDOFF.md#start-integration-publication-review--2026-11-15).

## Goal and status

Build an iPhone-first workout tracker that makes it easy to log actual sets, adapt a routine during a workout, and review progress. Start small enough to understand and maintain the code yourself.

| Area | Status |
| --- | --- |
| Current phase | RIR milestone published at 7a6fbad. Usability pass partially prepared locally; missing ten workout notes block remaining interaction/data decisions. New native/rendered/device checks Not run; both deferred issues open. |
| Product notes | Adopted scope and planned checks recorded below. |
| GitHub repository | [fgzmac/Swoldier](https://github.com/fgzmac/Swoldier), published [23e8cf2](https://github.com/fgzmac/Swoldier/commit/23e8cf2d3928bd3fc2ade9b8e6586e7e3cc82b25), local/remote main verified matching before work on 2026-11-16. |
| Application code | Two fictional exercises, planned and today-only sets in the [Lock Screen proof](../proofs/lock-screen/README.md#current-three-set-proof--prepared-locally); production app not started. |
| Development stack | Proposed options only; not selected. |
| Local persistence | Native SQLite proof: prior 29 SQL-wrapper checks Passed (not Swift execution). Current migrated expired-rest sequence preserves supplied data/deadline and reported ordinary-reopen acknowledgement; other migration/lifecycle cases remain Not run. |
| Lock Screen experience | Essential first-version requirement; Face ID allowed while Lock Screen remains visible. Current Continue reveal interactions Passed — user-reported for the migrated-record sequence below. Earlier named one-set/rest/compact passes remain build-scoped. No new broad layout or lifecycle pass; blackout cause unconfirmed. |
| Earlier interactive screen | Illustrative mockup only. |

## 2026-11-15 Start device results and issue investigation

Recorded the [build-scoped evidence](../proofs/lock-screen/README.md#start-device-evidence-and-two-issues--2026-11-15): displayed completed-workout upgrade preservation, saved-revision isolation, unsaved/unfinished Start refusal, decimal/nullable/zero values, positive/zero/Off rest, Undo/re-completion and the reported zero-valued Add Set sequence. Screenshot-supported states remain distinct from user-reported interactions. Counts do not prove duplicate execution; no broad concurrency/retry/recovery/accessibility or older-session history pass is inferred.

Pounds minus after Off completion/Undo reportedly changed a blank card to zero; only the Lock Screen was checked before plus. The persisted value is unknown, and direct blank plus remains phone-unverified. Shipped SQL with native-style TEXT binding preserves blank on minus, including Undo/reopen, and blank reps passes the equivalent local check. No root cause or adjustment fix established. Next: inspect the app's fresh value immediately after minus, before plus/Complete. Existing data/action protections and both deferred issues stay unchanged.

The expected unfinished-Start rejection exposed Expo developer details. A narrow typed native rejection/bridge outcome now produces friendly resume wording without weakening the guard or suppressing unrelated exceptions. This correction is **unbuilt and device-unverified**; 110 SQL/TypeScript-wrapper checks, TypeScript, JS export and generated-native checks Passed separately. No cloud upload/build, staging, commit or push. [Current handoff and limits](HANDOFF.md#start-device-results-and-narrow-wording-correction--2026-11-15).

## 2026-11-15 saved-routine preview result

Exactly one authorized [preview and installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/c059edb9-035e-44fa-adc2-b5291b038cf9), c059edb9-035e-44fa-adc2-b5291b038cf9, FINISHED. Reviewed source unchanged; 19 isolated archive inputs/hashes and ten generated native copies/target membership verified. Native compilation and signed IPA export Passed; no source/dependency/signing change or retry. Free iOS usage 14/15 → 15/15, zero remaining/$0 overage. [Warnings, source provenance and upgrade-first next task](HANDOFF.md#saved-routine-start-preview-ready--2026-11-15).

No installed preservation, migration, ActivityKit decoding, native runtime/concurrency, layout or device pass is inferred. All new phone trials remain Not run. Historical review/implementation statements below retain their original unbuilt status; both troubleshooting issues and known retry-token/history-browser limitations remain open.

## 2026-11-15 adopted blank values and implemented Start

**Confirmed decisions:** preserve blank versus zero end-to-end; allow blank pounds for reps-only completed records; require entered reps for Complete, retaining explicit-zero validity. Preserve decimal pounds. First + on blank enters 5 lb/1 rep; minus leaves blank. Workout edits never alter routine targets.

**Implemented locally, unbuilt:** Start saved routine captures a saved revision's order/names/stable source identities/plans/rest into fresh workout identities. Dirty/new edits require explicit Save before Start. Native duplicate-request persistence, unfinished-session rejection, archived completed session metadata and retained rows protect existing work. v6 preserves installed values/action identities/rest metadata while supporting nullable decimal actuals and no-deadline acknowledgement. Off has no countdown/wait, with saved confirmation/Undo/Continue; On/0 shows 0:00 with the same acknowledgement opportunity. Existing guarded Undo/Add/Next/Finish behavior is retained. No templates, history browser, dependencies, production framework adoption or RIR implementation.

**Validation:** 107 TypeScript/SQL-wrapper checks, TypeScript, JS export and ten regenerated native-file comparisons Passed. Wrappers are separate JS orchestration, not Swift/runtime tests. Native compilation/signing, installed migration/decoding, new phone interactions/layout/accessibility and broader lifecycle/failure checks remain Not run. Prior device passes do not cover these changes; both troubleshooting issues remain open. [Current implementation and focused checklist](../proofs/lock-screen/README.md#saved-routine-start-integration--2026-11-15).

**Review outcome — 2026-11-15:** no blocking defect found against e985675; no source correction made. Re-ran all 107 tests and TypeScript, checked three additional v5 expired/skipped/finished migration fixtures and ten existing generated-copy hashes/target wiring. Start retries retain their UUID while the editor remains mounted; after reopening, unfinished-session protection requires resume instead of silently replacing the session. Rejected Complete may count as a received request while saving no record/rest. Actual native recovery, old-content decoding and layout remain unverified. [Review evidence and next task](HANDOFF.md#saved-routine-start-review--2026-11-15).

## 2026-11-15 routine-to-workout integration — earlier assessment

**Adopted scope, implementation pending:** start from a saved routine revision with explicit unsaved-edit handling. Copy ordered exercise identities/names, planned sets and per-routine rest settings into an independent workout snapshot with fresh action identities. Routine edits must never change that workout. Preserve installed routines, unfinished sessions and completed history; repeated Start must not create duplicates or silently replace active work. Reuse existing Complete/Undo/Add Set/Next Exercise/Finish behavior.

**Compatibility decision pending:** current workout actuals and activity state cannot represent blank pounds/reps, and native integer reads cannot preserve routine decimal pounds. Do not coerce blanks to zero, invent values or round/truncate weights. Requested nullable/decimal model extension and explicit rules for Complete with blank reps and the first adjustment of a blank field. Recommendation only: permit reps-only sets with blank pounds and require entered reps before completion. No fallback implemented. [Source evidence and next task](HANDOFF.md#routine-to-workout-integration-assessment--2026-11-15).

**Rest distinction:** disabled tracking must have no countdown/wait, while preserving saved confirmation and Undo before Continue. Tracked zero must likewise impose no elapsed-time wait, but remain explicitly tracking-enabled and preserve the normal confirmation/acknowledgement flow. This integration is not implemented or tested; existing fixed-fixture behavior is unchanged. Independent routine plans, workout drafts and completed actuals remain separate concepts. Both troubleshooting issues remain open.

## 2026-11-14 optional routine rest

**Current result:** [Preview 1a119269](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/1a119269-ecca-4cce-962d-5bf4d7d10e9a) FINISHED; native compilation/signing Passed, zero errors/eight warnings. Exactly one build; last verified free iOS usage afterward was 14/15, one remaining, $0 overage (not freshly queried in publication review). Scoped device evidence is recorded below. Earlier source review found an initialization risk; the reviewed decoder-local correction now compiles without changing defaults/validation. No compiler failure of the original version was reproduced. [Current publication review](HANDOFF.md#routine-editor-publication-review--2026-11-14).

**Adopted and implemented locally:** Track rest is optional per exercise within each routine. Require a valid duration only when enabled and preserve entered text through toggles/save/reopen; disabled entries have no active duration. Preserve legacy routines as tracking-enabled with their saved duration; no reset or automatic rewrite. New entries default on with no guessed duration as a provisional UI choice. Routine settings remain independent. 89 TypeScript/SQL-wrapper tests and TypeScript Passed again in publication review; earlier export and ten generated-copy checks remain applicable because source hashes are unchanged. Native compilation/signing Passed in 1a119269; reported device checks are limited below. This patch is not included in earlier e7194787.

**Future workout behavior — adopted, not implemented:** disabled tracking creates no countdown or waiting requirement. Keep durable saved confirmation and an Undo opportunity before Continue advances; never auto-advance. Start remains disconnected from saved routines. Later independent workout snapshots must include the tracking choice and active duration, without treating remembered disabled text as a deadline.

**Device evidence for 1a119269:** workout preservation is supported by supplied before/after screenshots, recorded from the user's evidence summary without independently re-inspecting images in this task. Routine preservation, tracking Off persistence, remembered **60-second** duration, blank accepted Off, blank rejected On without losing edits, On/0 persistence and routine independence are **Passed — user-reported**. Earlier missing-set observation remains inconclusive; subsequent blank-versus-zero tests passed, with no confirmed bug/fix. No broad native-validation, failure injection/conflict, lifecycle/recovery/migration, accessibility/layout or wording pass inferred; unreported cases remain Not run. Both troubleshooting issues stay open. [Current evidence checklist](../proofs/lock-screen/README.md#current-optional-rest-preview--2026-11-14).

## 2026-11-13 adopted routine-editor direction

Manual exercise names with reuse of previously entered identities now; prebuilt routines/templates later after core functionality. Local proof editor creates/names/saves/reopens/edits routines, reorders/removes membership, gives new entries three blank editable planned sets, allows planned-set add/remove and explicitly configures rest per routine-exercise. Stable exercise identities do not share routine settings. Removing membership does not delete identities/history. Blank pounds/reps differ from zero; no equipment-name guessing. RIR remains a required later logging task.

Separate native routine storage preserves installed proof workout data and all current Lock Screen behavior. Save commits a revision-checked, ordered routine document; settings are independent per routine. This pass does not connect Start to saved routines. A later integration must durably snapshot routine revision, exercise identities/names, plans and rest into independent workout data; routine edits cannot rewrite active or completed workouts.

[Provisional defaults/limits and device checklist](../proofs/lock-screen/README.md#routine-editor-proof--2026-11-13) are proof choices, not production requirements. Focused Unicode-name correction review Passed without further source changes; storage/schema/workout behavior unchanged. One [routine-editor preview](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/e7194787-c08c-47bb-89a7-e5ef547b26bd) FINISHED, native compilation/signing Passed. 84 tests Passed (production TypeScript and SQL wrappers, not Swift runtime), TypeScript/export, ten generated-file checks and 19 current upload-input hashes Passed. Installation/bridge/runtime validation/persistence/UI/device checks Not run. One authorized upload/build, no retry/staging/commit/push; free iOS usage 13/15, zero overage. Both troubleshooting issues remain open; Complete Set / End Rest labels compiled in this preview but remain device-unverified.

## 2026-11-13 adopted two-exercise proof

**Guided results for a6785cf2:** supplied upgrade screenshots preserve one legacy session’s records/draft/plans/counts/rest timestamps. Fresh sequence: Add Set copies 45 × 11 into a today-only draft without changing plans/three saved records; added-set Undo/edit return is user-reported; corrected Set 4 screenshot shows 45 × 12 and four records/five requests without proving interaction timing. Next loads B’s own 15 × 12 then 20 × 10; final choices keep Add Set above Finish Workout. Finish on the authenticated Lock Screen is user-reported. Final screenshot supports A actuals 40 × 8, 50 × 8, 45 × 11, added 45 × 12; B 15 × 12, 20 × 10; both exercises/workout finished, six records/seven requests, final rest Skipped/Dismissed. [Evidence distinctions and unrun cases](../proofs/lock-screen/README.md#guided-two-exercise-device-evidence--2026-11-13). No duplicate/stale/competing, retry, accessibility or broader recovery device pass inferred.

**2026-11-13 local wording decision:** Undo-rest editing uses **Complete Set** and **End Rest**; normal saved-set rest retains **Continue**. End Rest dismisses rest without saving the draft; Complete Set retains native gating and starts fresh rest only after saving. Labels/accessibility/instruction presentation only; storage and exact actions unchanged. This patch postdates preview a6785cf2; new compilation, rendered fit and device behavior Not run. [Current wording checklist](../proofs/lock-screen/README.md#local-undo-rest-wording-refinement--2026-11-13).

After final completion keep saved confirmation/countdown/Undo/Continue; only after Continue show **Add Set** above **Next Exercise**, or **Finish Workout** on the last exercise. Exactly two vertical actions, no automatic advance/finish. Add copies the current exercise's most recent completed actual values to a today-only editable draft with no routine target, saved record or rest; normal completion/Undo/acknowledgement repeats. Next atomically finishes/advances once using independent planned defaults and exercise-linked history. Finish atomically marks the workout complete while retaining records.

New/reset fixtures: A retains 40 × 8, 50 × 8, 45 × 10; clearly fictional B has 15 × 12 and 20 × 10. Both rest 20 seconds; these are tests, not production recommendations. Installed sessions migrate to a single legacy exercise without appending B, using Add Set / Finish Workout after final acknowledgement. v5 copies stored sets/IDs/values/plans/counts to an exercise-linked table while retaining old rows and rest metadata; no deletion/reset required for preservation. Future production framework remains undecided.

**Implemented locally; native compilation/signing Passed; scoped guided device evidence recorded:** Add/Next/Finish and exact retries, exercise identity, additive v5 tables/session metadata and transactional copy, UI ordering/finished state, added-set Undo integration. Review found no blocker or source correction; exactly one [two-exercise preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/a6785cf2-13ea-4384-985d-065fc0051ea2) FINISHED on November 13 local. Free iOS usage 11/15 → 12/15; zero overage/$0 estimated charges. 71 SQL-wrapper tests and TypeScript re-run Passed; eight generated-file matches and fresh 15-file archive/hash verification Passed. Earlier export remains a preparation check. Wrappers do not execute Swift; a successful native compile does not verify runtime migration, old-content decoding, UI fit or physical actions. Source remains uncommitted; no staging/commit/push. [Current implementation, limits and device plan](../proofs/lock-screen/README.md#two-exercise-proof--prepared-locally-2026-11-13). Older Add Set-unimplemented/fixed-three-set paragraphs below are historical decisions superseded by this bounded scope. Both troubleshooting issues remain open.

## Verified foundation status — 2026-11-09

- Working folder: D:\SwoldierApp. Source preserved at C:\Users\bbdaw\OneDrive\Desktop\WorkoutApp\workout-app-starter.
- All 8 relative filenames and SHA-256 hashes matched immediately after copying and before editing. README and AGENTS are at the root; no nested starter folder.
- Earlier local inspection verified Windows 11 Home, native PowerShell, and 32 GB installed RAM.
- During foundation setup, the tool versions were: Git 2.55.0.windows.4; Node.js v24.19.0; npm 11.17.0; VS Code 1.145.2 x64; Codex CLI 0.167.0-alpha.3.2.
- During foundation setup, D: was rechecked as exFAT, Healthy / OK. The user supplied diagnostic results reporting no problems and exit 0. Separately, the earlier assistant-run /markclean check returned 0 and cleared the dirty flag. The original cause remains unknown. No repair was repeated during migration.
- Foundation publication was verified previously. On 2026-11-10, a fresh read-only remote check confirmed that remote main matches local HEAD at 75a4c62aefeb27dfdfbb7c3b5e87ad307115cbd4. Local main tracked origin/main and was clean before this checkpoint.
- Framework remains undecided. iPhone 15 Pro / iOS 26.6.1 is user-reported and has not been device-verified. App, persistence, and Lock Screen tests have not run.
- Local files, GitHub, and ChatGPT uploads do not synchronize automatically.

## 2026-11-13 immediate-edit device result and publication review

The five focused device-checklist steps for build **74c497a5-308e-4f0d-bee7-53152648eed5** are **Passed — user-reported**, confirmed 2026-11-13. This covers displayed data preservation across upgrade, immediate Undo editing with preserved rest, edits surviving early Complete rejection, edited early Continue followed by corrected completion/new rest, completion after zero without Continue or opening the app, and readable/reachable controls with plans/other records unchanged. No new screenshots, exact entered values, aggregate counts or timestamps were supplied; none were independently observed or inferred.

Failure/retry injection, deliberate stale requests, duplicate execution, VoiceOver/larger text and broader lifecycle/migration/decoding checks remain **Not run**. This report does not establish that countdown jumps are fixed. TS-001 delayed automatic reveal and TS-002 countdown jumps remain open; Add Set remains adopted, unimplemented. The earlier b035cb35 final-set correction is separate; final-set completion without Continue on this newer build was not separately evidenced.

Publication review against 3f0874507b2fb5e713b09226c04dddea101d2e11 found no blocker; 15 paths proposed in the [handoff](HANDOFF.md#next-task--publish-the-reviewed-undo-checkpoint-when-authorized). 51 SQL-wrapper tests and TypeScript rerun Passed; uploaded source hashes unchanged, links/whitespace checked. This documentation task made no source edits and performed no upload/build/staging/commit/push. [Detailed evidence](../proofs/lock-screen/README.md#immediate-edit-device-results--2026-11-13).

## 2026-11-13 adopted immediate-edit Undo refinement

Successful committed Undo now immediately exposes its restored pounds/reps and adjustment controls alongside the original bounded countdown. Continue is not needed to edit. Changes preserve plans, other records, later drafts and the saved deadline. Complete stays tappable: native SQL rejects it before the deadline unless Continue explicitly ended rest early; at/after the saved deadline, only the matching undone draft can complete without acknowledgement. The instruction “Complete at zero or Continue” is timeless; there is no isStale, disabled-button clock gate, timer callback or promised exact redraw. Normal completed-set rest keeps confirmation/countdown/Undo/Continue until acknowledgement. Continue preserves edits; re-completion atomically saves corrected actuals and starts a fresh rest identity/deadline.

This supersedes the previous requirement to Continue merely to see/edit an undone draft and the requirement to acknowledge that specific rest before completing after expiry. Normal rest and its Continue requirement are unchanged. Completion remains limited to the current matching session/set/rest under the SQLite write transaction. No new schema, timer, dependency or production feature. Add Set remains unimplemented.

**Earlier Undo evidence — Passed — user-reported, recorded 2026-11-13:** final-set Undo at zero; corrected re-completion at 45 lb × 11 with its plan still 45 lb × 10; and active-rest Undo preserving the draft/deadline. These reports concern the earlier Undo flow associated with build b035cb35-659a-4782-a7b7-3e5d0125be89 in this session, not the new immediate-edit refinement. No new screenshots or device instrumentation were independently inspected. Do not extend these results to upgrade preservation, duplicate/stale dispatch, exact failure/retry, force-quit, termination, accessibility or other unreported trials.

**Current validation:** 51 production-SQL wrapper tests Passed (seven new targeted checks; existing early-Continue re-completion test adjusted for the superseded expiry rule), TypeScript Passed, eight regenerated native-file comparisons Passed, and Markdown links/whitespace/history checks Passed. SQL is executed by a separate JavaScript wrapper, not Swift. The review reran the 51 SQL-wrapper tests and TypeScript, verified eight generated-file matches and a fresh 15-file archive, and found no blocking issue or source correction. Exactly one [immediate-edit Undo preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/74c497a5-308e-4f0d-bee7-53152648eed5) **FINISHED** at 2026-11-13T17:45:38.671Z (November 13 local). **Native compilation/signing Passed**: Xcode archive succeeded with zero errors and eight warnings; signed IPA exported. The focused upgrade/immediate-edit/Continue/expiry/control-layout sequence is now **Passed — user-reported**, recorded 2026-11-13; dedicated migration/decoding, failure/retry, stale/duplicate, accessibility and broader lifecycle checks remain **Not run**. [Focused next task and device checklist](HANDOFF.md#immediate-edit-phone-checklist--all-not-run).

## 2026-11-12 adopted Undo and separate Add Set decision (earlier decision)

**Earlier decision/build:** native compilation/signing Passed in b035cb35; limited later user-reported results and the superseding refinement are recorded above. The paragraph below preserves the earlier interaction decision. Show Undo beside Continue during current unacknowledged rest, including zero. Restore the completed set for that rest to its editable entered values, preserving plans/later drafts/unrelated actuals/counts and original deadline. Undo never acknowledges, restarts or cancels rest. After commit show Set returned to draft instead of Set saved, while rest stays visible. Continue reveals the restored draft (early Continue marks skipped). Final-set Undo restores Set 3; re-completion saves exactly one current record and starts normal new rest. No fourth set/automatic finish.

Safety: each successful completion now gets a fresh rest UUID, with explicit rest-to-set association. This prevents a prior Undo targeting a later re-completion of the same stable set. Duplicate/stale/acknowledged Undo is harmless; failed retries retain exact identities. Additive v4 undone_at metadata preserves existing rows. 44 SQL-wrapper tests passed, not Swift execution. [Implementation and migration](../proofs/lock-screen/README.md#undo-proof--prepared-locally-2026-11-12). The compact row now has two actions; actual fit and phone behavior remain Not run. TS-001/TS-002 stay open.

**Add Set — adopted, not implemented:** copy the last completed set's pounds/reps for the same exercise to an editable today-only draft; do not change the routine's set count. The no-prior-completed-set case remains an open detail for that later task. Existing proof remains capped at three planned sets; no Add Set control or fourth-set persistence is introduced here.

The older Continue/saved-confirmation evidence below retains its build scope. Current Undo requirements supersede the prior single-button rest layout, without changing its persisted Continue semantics.

## 2026-11-12 adopted Continue interaction

**Adopted 2026-11-12 — Continue; native compilation/signing Passed; migrated-record and separate fresh-fixture sequences Passed — user-reported, remaining checks unrun.** Show countdown and one button labeled exactly **Continue** on the rest card, plus compact confirmed-save/failure feedback adopted below. Before zero, Continue ends rest early and reveals the next existing draft. At/after zero, Continue reveals that draft without saving a set or restarting rest. Preserve prior draft edits, planned targets, completed records, and duplicate/stale-action guards; keep the authenticated Lock Screen visible. After the third rest, Continue reveals **Planned sets recorded**, with no fourth set or automatic exercise finish. Keep editing/Complete hidden on the rest card; do not adopt the earlier visible-controls recommendation.

Continue supersedes automatic return as a first-version requirement. Prompt automatic reveal is deferred, not fixed or proven impossible. The implementation must not depend on delayed system staleness to make controls available. See [TROUBLESHOOTING_BACKLOG.md](TROUBLESHOOTING_BACKLOG.md): TS-001 tracks delayed reveal; TS-002 separately tracks countdown pauses/jumps. Future investigations in the supplied backlog are proposals, not work authorized by this documentation task.

Earlier assessment retained: repeated reported delays made staleDate/isStale unsuitable as the sole prompt-reveal gate. The proposed always-visible controls were not adopted; the user instead chose Continue. The root cause remains unknown.

## 2026-11-12 saved-set visual feedback

**Adopted; corrected preview 33cfa887 compiled/signed; bounded upgrade and Set 1 confirmation sequence Passed — user-reported, remaining device checks Not run.** During the resulting rest show **✓ Set saved** only from durable confirmation that its corresponding set completed. Keep it through zero until Continue dismisses rest; hide values, adjustments and Complete. Save-failure/retry feedback must remain readable and take precedence over success. No tap/pending-write success claim. Keep the card compact and accessible, with no timer, animation, haptic or screen-wake change. Storage, acknowledgement, plans/actuals, deadlines, migration and guards stay unchanged.

The optional confirmed-set ID comes from the committed snapshot and matches the current rest's established identity; older content without it shows no guessed success. The widget renders the status without changing storage. [Implementation and planned device checks](../proofs/lock-screen/README.md#saved-set-visual-feedback--prepared-locally-2026-11-12). Local SQL-wrapper/type/configuration checks are not Swift execution or device proof. Repeat-tap observation must distinguish physical taps from received intent requests; two taps alone do not prove two executions. Earlier user-reported passes remain scoped to build 41621efa; TS-001/TS-002 stay open.

**Earlier review correction — 2026-11-12:** a generic rest error could tell the user to retry Continue when Complete or an edit had failed. Build withheld. The corrected optional failure payload carries the original action and identities; an error card supersedes normal rest/draft/final content and retries only that operation. Unknown older retry metadata requests reopening to check saved state. This recovery card is an exception to normal timer-only rest, not an acknowledgement or automatic next-draft reveal. Durable success mapping, transactions and action guards stay unchanged. The subsequent corrected review passed and one [saved-confirmation preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/33cfa887-8f9f-46cd-a5d8-95d88dd3e31f) compiled/signed successfully. Failure/retry, isolated older-payload decoding and untested device checks remain Not run; [handoff](HANDOFF.md) records the publication checkpoint.

**Device evidence recorded 2026-11-12 — build 33cfa887:** user-described before/after screenshots preserve actuals 40 × 8, 50 × 8, 45 × 10, plans, three records/requests, Expired/Dismissed rest and deadline/acknowledgement timestamps. No screenshots independently inspected or exact timestamps supplied here. Separate fresh trial after reset: user completed Set 1 at 40 × 8 and reports prompt unclipped ✓ Set saved through 0:00, then Continue removed it/revealed Set 2 at 50 × 8 on the authenticated Lock Screen; ordinary reopen showed one record/request and Expired/Dismissed. **Passed — user-reported for this bounded sequence**, not a full three-set rerun, duplicate/stale or failure/retry test. VoiceOver, larger text and broader recovery remain Not run. [Evidence types and limits](../proofs/lock-screen/README.md#saved-confirmation-device-results--2026-11-12). Ten-file publication review found no blocker; nothing staged, committed or pushed. Both troubleshooting issues remain open.

## Confirmed first-version scope

Latest existing-proof result: ordinary active-rest background/resume **Passed — user-reported**. Remaining time stayed accurate and saved values/counts were unchanged. This does not pass force-quit, system termination, or upgrade preservation. New three-set implementation/native/device checks are separate.

The goal is quick preparation in the app and minimal distraction during training. Build for iPhone first, with essential Lock Screen interactions as a release requirement. Technical feasibility and release timing are still open.

| Area | Adopted decision |
| --- | --- |
| Routine preparation | Create and edit routines in the app. Configure exercises, set counts, rep targets for each set, and rest times. |
| Saved settings | The same exercise can have different settings in different routines. A newly added exercise starts with 3 sets; users can change the count. |
| Initial testing | Test one complete routine first, then support full-week use shortly afterward. The first test routine is not yet selected. |
| Set preparation and advancement | Each next set uses its own stored plan. Completion saves actuals, starts rest, and prepares the next draft. The rest card shows countdown, Continue and confirmed-save/failure feedback; values and editing/Complete remain hidden. Before zero Continue ends rest early; at/after zero it reveals the existing draft without saving a set or restarting rest. Preserve draft edits and never reload defaults on transition. Prompt automatic return is deferred; controls must not depend on delayed staleness. |
| Starting | Open the app, select a routine, and start the workout before locking the phone. |
| Lock Screen | While the Lock Screen remains visible, adjust pounds, reps, and optional RIR, complete a set, display or skip rest, add a set, and finish an exercise and advance. Face ID is acceptable. Swiping into or opening the foreground app fails the requirement. Reaching the planned set count does not automatically finish the exercise. |
| Rest | Completing a set starts that exercise’s configurable countdown. Bench press defaults to 3 minutes; cable exercises to 90 seconds. Allow skipping the countdown and stop it at zero. Undoing completion does not cancel or reset rest. |
| Entries | RIR (repetitions in reserve) is optional. Bodyweight sets can use reps alone. Blank and zero remain distinct. |
| Recovery | Automatically save drafts and completed sets separately. On resume, restore the current workout position and correct rest timing. |
| Swaps | Swap in the app, including partway through an exercise. Keep completed sets under the original exercise; remaining sets belong to the replacement and use its own history. Remember swaps, but apply the active swap to today’s workout only. |
| History | Review exercises and actual completed set values. Keep finished exercises available for review when collapsed. Edits to planned routine settings affect intended work; they never rewrite previously completed records. |

### Current bounded three-set proof

Current Continue source adds nullable continued_at (schema version 3), independent of running/expired/skipped rest. Both early and expired taps acknowledge without completing/counting/reseeding; only an early tap marks skipped. Existing skipped rows retain dismissal through backfill; unskipped active/expired rows require Continue. Complete retains native deadline/identity checks and now requires acknowledgement. D1 labels are removed from the normal card, and nil staleDate removes expiry selection. [Implementation, compatibility, and device checklist](../proofs/lock-screen/README.md#continue-implementation--2026-11-12). 29 SQL-wrapper checks, TypeScript, JS export, and generated-source inspection Passed; the separately authorized Continue preview also passed native compilation/signing. The expired-rest migrated-record sequence now has the scoped device evidence below. The fresh-fixture flow also has the separate result below; other migration cases, duplicate/stale Continue, lifecycle recovery and dedicated layout checks remain Not run. Prior-build evidence below is historical.

**Continue evidence — 2026-11-12:** for build 41621efa-1d34-4af1-8860-804b7eb01b5d, user-described before/after screenshots preserve Set 1 actual 135 lb × 10, drafts 50 × 8 and 45 × 10, all plans, counts 1/1 and exact expired deadline 1794515816.494715. Continue on that migrated rest promptly revealed Set 2 on the authenticated visible Lock Screen — Passed — user-reported; reopened app showed Expired/dismissed with saved acknowledgement and unchanged data/counts/deadline. After Set 2 at 50 × 8, early Continue revealed Set 3 at 45 × 10; screenshot-supported state is Skipped/dismissed, counts 2/2. After Set 3 at 45 × 10, the user confirmed final expiry/Continue; final screenshot shows Planned sets recorded, three actuals/three requests, Expired/dismissed and saved acknowledgement. This is a migrated-record sequence, not a fresh three-set trial or an independently observed phone session. No other migration, duplicate/stale request, force-quit or termination pass is inferred. See the [evidence and remaining checks](../proofs/lock-screen/README.md#continue-device-results--migrated-record-sequence-2026-11-12).

**Fresh-fixture regression — 2026-11-12: Passed — user-reported**, separately on the same Continue build after resetting the fictional fixture. Actual sets: 40 lb × 8, 50 lb × 8, 45 lb × 10. Described final screenshot: three records/three completion requests, Planned sets recorded, Expired rest, Dismissed rest screen and saved Continue timestamp. Prompt Continue before/after zero and required actions staying on the authenticated visible Lock Screen are user-reported, not independently observed. This does not pass duplicate/stale Continue, duplicate Complete, force-quit, termination or other migrations. No new reopen/layout pass inferred. [Separate evidence and remaining checks](../proofs/lock-screen/README.md#continue-fresh-fixture-regression--2026-11-12). Checkpoint now published at 92da1c915ff702941fcc8b00003dd3f0caf2933e; the saved-feedback patch is now reviewed for separately authorized publication; production framework remains open.

**Historical pre-Continue evidence follows.** Later evidence above does not rewrite earlier build outcomes.

Temporary D1 observation UI compiled/signed in the [D1 preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/22e675fd-8642-4faf-88d5-aa254129f6c5): raw stale/selected layout/publication ID on the Lock Screen and manually read publication/deadline times in the app. Exactly one preview submitted using existing frozen signing; no source correction needed during review. No expiry/timer/storage behavior changed. D1 device evidence is now partial/user-reported: matching publication 1E9DB281, equal published/carried deadline, stale:T with CTRL/Set 2/3/50 × 8/one displayed record, and approximate 1–2-minute automatic reveal. There is no exact-timing recording or fresh database read. Upgrade preservation, fit, and broader functional trials remain unverified; see the [evidence assessment](HANDOFF.md#d1-evidence-and-assessment--2026-11-12). The earlier delayed outcome is unchanged; the newer Continue decision supersedes the no-extra-tap requirement.


**Automatic reveal observed, unacceptable delay — user-reported** for comparison build 9510b48e-aea0-4f67-b724-6e46ff4ee9ae. First untouched expiry revealed controls roughly 1–2 minutes after zero. A subsequent rest hid controls throughout its countdown, then revealed them 1 minute 40 seconds after zero, timed by the user. This later observation does not erase the earlier absence at the initial observation point. Countdown pauses/jumps remain unresolved. No final-set, saved-values/counts, or upgrade-preservation result is inferred. See the [timing assessment, diagnostic, and alternatives](../proofs/lock-screen/README.md#delayed-comparison-results-and-timing-assessment--2026-11-12). No source change or alternative interaction was adopted during that historical investigation; Continue has since compiled/signed and the bounded migrated-record results are recorded above; remaining checks stay Not run.


Adopted 2026-11-11: one fictional exercise, exactly 40 lb × 8, 50 lb × 8, and 45 lb × 10 planned sets; 20-second testing rest. The adopted Continue interaction keeps the final rest card focused on countdown/Continue. Continue reveals **Planned sets recorded** after the third set, including ending its rest early; no fourth set or automatic exercise finish. Native compilation/signing Passed; migrated-record sequence reported above, remaining trials pending. Add Set and Finish Exercise remain later tasks. The proof's ±5 lb / 0–200 lb and ±1 rep / 0–30 limits are fixture settings only; production limits remain open. No routine editor or RIR controls.

Historical pre-Continue source kept immutable plan values, editable drafts/frozen actuals, and explicit session/set/rest IDs. Native completion still checks the actual saved deadline/skip state at execution; old Complete and Skip cannot affect later sets/rest. The new presentation attaches the unskipped saved deadline as ActivityContent.staleDate and selects timer-only versus draft/summary using context.isStale. The local candidate removes the extra wall-clock guard from f55 because it could mask a stale presentation evaluated before the deadline, without a later refresh; this is a hypothesis, not an established cause. Successive-rest presentation still needs testing; native saved-deadline/action-ID guards are unchanged. Skip clears staleness only after commit. Even failed-save publications retain the deadline. No background timer, callback at zero, push infrastructure, or Date.now refresh assumption was added; this is a documented system-rendering mechanism, not a demonstrated exact-time guarantee on this phone. See [official evidence and minimal test](../proofs/lock-screen/README.md#automatic-expiry-assessment--official-evidence-and-limits). Native compilation/signing now Passed in [timer-only preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/f55d4dff-e9ef-475d-ad7e-9f501a7e65db). For build f55d4dff-e9ef-475d-ad7e-9f501a7e65db, automatic reveal at expiry **Failed — user-reported**: the described screenshot shows 0:00 and Skip rest with no next-set controls. Countdown pauses/jumps are reported and remain unexplained. Skip during active rest and Skip at displayed 0:00 each revealed expected controls: **Passed — user-reported, UI reveal only**. These results do not verify saved-record counts, draft preservation, final-set behavior, or exact stored-deadline accuracy. The newer guard-free comparison compiled/signed in [isStale comparison preview / installation page](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/9510b48e-aea0-4f67-b724-6e46ff4ee9ae); later automatic reveal was observed with unacceptable delay — user-reported; final-set behavior, saved values/counts, and upgrade preservation remain unverified. See the [focused diagnostic](../proofs/lock-screen/README.md#timer-only-device-investigation--2026-11-12).

Latest supplied evidence is limited: the user describes before/after screenshots preserving 40 lb × 10, one saved record, two requests, and expired rest through the latest upgrade. The old exact deadline was not visible, so exact deadline preservation is unverified; earlier upgrade attempts remain inconclusive. Next draft 50 lb × 8 appearing during rest and early Complete showing “Rest active—wait or skip” while leaving one saved record are Passed — user-reported on the previous three-set UI. The next-draft-during-rest behavior is now superseded; its earlier pass is retained as history. Do not pass the remaining three-set trials, full three-record completion, new timer-only UI, or final-rest automatic summary without evidence. Production framework remains open.

Older activity publications had nil staleDate. Ordinary foreground read now serializes with mutations and resyncs saved content/transition date only when different, without resetting data or repeatedly publishing identical polls. This upgrade/resume metadata repair does not implement expiry. The former untouched-expiry investigation is deferred under TS-001; Continue now uses acknowledgement, with the current next task in HANDOFF.

**Recommendation:** Consider the documented Push routine for the first test. The first routine remains open; Push/Pull/Leg is the longer-term training direction.

### User-supplied Push routine

Use these names and this order:

1. Incline Bench Press
2. Regular Bench Press
3. Machine Chest Fly
4. Seated Machine Dips
5. Overhead Dumbbell Triceps Extensions

Template-specific settings have not been supplied. New exercises default to 3 sets; see the adopted rest defaults above.

**Reference UI scenario — sample data only:**

| Incline Bench Press set | Weight | Reps | Actual RIR |
| --- | --- | --- | --- |
| 1 | 135 lb | 10 | 2 |
| 2 | 135 lb | 10 | 1 |
| 3 | 135 lb | 6 | 2 |

These values illustrate how the logger should capture different results across sets. They are not verified completed workout records or prescribed targets.

## Core workout flow and planned acceptance checks

Prepare a routine → start in the app → show the Lock Screen → authenticate with Face ID as needed and stay on the Lock Screen → adjust and complete sets → rest → finish the exercise → finish the workout → review history.

| Planned check | Expected result |
| --- | --- |
| Configure Bench Press differently in two routines | Each routine retains its own settings. |
| Log on the visible Lock Screen | After Face ID as needed, adjust pounds, reps, and optional RIR, complete a set, view and skip rest, add a set, and finish an exercise. Each action leaves the Lock Screen visible. The app stays out of the foreground. |
| Complete a set and run rest | Save exactly one record with the edited values and start one rest countdown. Repeated taps preserve that record and its deadline. Rest stops at zero or stays stopped when skipped. |
| Advance with Continue | Show countdown, Continue and compact confirmed-save/failure feedback. Verify before-zero early rest end and at/after-zero reveal of the unchanged draft, with no additional saved record or restarted rest. Repeated/stale taps cannot alter a newer set/rest. After the final rest, Continue shows Planned sets recorded with no fourth set or automatic exercise finish. Keep the authenticated Lock Screen visible. Bounded migrated expired-rest / early Continue / final expired Continue sequence Passed — user-reported; separate fresh-fixture default-value sequence also Passed — user-reported; duplicate/stale checks remain Not run. Previous Skip UI observations alone do not pass Continue. |
| Finish an exercise | Advance exactly once and persist the next exercise. Earlier records retain their original exercise and values. |
| Undo completion | Undo the set associated with the current unacknowledged rest, preserve values/deadline and keep rest visible. Continue reveals that draft; repeated/stale Undo cannot affect a later re-completion. Commit before feedback. Local SQL-wrapper checks Passed; new native/device checks Not run. |
| Interrupt and resume | Restore drafts, completed records, current position, and correct timer state. |
| Swap after two Leg Press sets | Keep those sets under Leg Press. Subsequent Hack Squat sets use Hack Squat identity and history. The change applies only to today. |
| Edit the routine afterward | Previously completed workout records remain unchanged. |

Except for the explicitly scoped proof results above, these broader product checks remain **Not run**. The separate one-set M0 sequence has user-reported pass evidence below; that does not pass the wider product checks.

### M0 — Research and define the Lock Screen proof

Apple documents an unlock gate for buttons and toggles embedded in widgets and Live Activities. The general App Intent authentication policy does not establish an override. A Live Activity can still display session data, and WidgetKit documents dynamic timer display without continuous extension execution. [WidgetKit interactivity](https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities) · [App Intent authentication](https://developer.apple.com/documentation/appintents/appintent/authenticationpolicy) · [Dynamic dates](https://developer.apple.com/documentation/widgetkit/displaying-dynamic-dates)

The adopted scope allows Face ID while the Lock Screen remains visible. The proof checks whether actions work in that state without bringing the app to the foreground and whether their results persist. It retains a closed-padlock trial for comparison. The guided one-set sequence and limited later relaunch/countdown observations are **Passed — user-reported**. The named rest/Skip observations below are also Passed — user-reported for the installed rest build. The display comparison did not reproduce the original immediate blackout; cause unconfirmed. Compact draft, active-rest, zero, and skipped layouts are **Passed — user-reported** for the compact build only; no full functional rerun is inferred. Upgrade preservation is inconclusive because before-values were not recorded. [Capability map and proof plan](LOCK_SCREEN_FEASIBILITY.md)

The first proof is implemented in [proofs/lock-screen](../proofs/lock-screen/README.md) using Expo SDK 57, a Swift Live Activity, background App Intents, and app-local SQLite. It starts at 40 lb × 8 reps. The original trial checks +1 rep and two Complete requests while the authenticated Lock Screen remains visible, then reopens to see exactly one 40 lb × 9 record. The rest extension adds a 20-second countdown and Skip rest. After a missing-Date failure, two Foundation imports were the only corrections in successful preview `aec6ed60-6c49-4883-9f53-9f3513ae4333`: native compilation and signing passed. Its limited rest results are below. The subsequent compact widget layout compiled and signed successfully in preview cacac282-0ac2-43d5-9c66-70ebd3479ae6; its draft/rest/zero/skipped layout fit and reachable controls are Passed — user-reported. Upgrade preservation is inconclusive because before-values were not recorded. Full workout controls remain outside this proof.

The user reports iPhone 15 Pro, iOS 26.6.1 (23G83), and working Face ID. Apple’s published version/build pairing agrees; the phone was not independently inspected. Both targets use iOS 26.0 as the minimum for explicit background intent mode. On Windows, Expo dependency validation, TypeScript, the iOS JavaScript bundle, three file-backed SQLite tests, and generated native configuration inspection passed. The separately authorized one-line import patch compiled and signed successfully in the next preview build. Installation and the guided one-set interaction/reopen sequence are **Passed — user-reported**, not independently observed. That result covers the original one-set build and sequence; the later rest evidence is recorded below. The Expo account and proof project are now linked, and the local upload archive was verified. On 2026-11-11, Apple provisioning access and both ad hoc signing profiles were verified. The first preview failed on the inline module import; patched [preview 2a692799-0280-4f0c-b7f7-1f65b65c1149](https://expo.dev/accounts/fgzmacaraeg/projects/swoldier-lock-screen-proof/builds/2a692799-0280-4f0c-b7f7-1f65b65c1149) finished successfully. The user-reported result below covers only that build and sequence.

### First one-set milestone — user-reported evidence

On 2026-11-11, the user reported installation and the guided one-set test passed on EAS build `2a692799-0280-4f0c-b7f7-1f65b65c1149`. Face ID authenticated while the Lock Screen stayed visible; +1 rep and both Complete taps did not open the foreground app. Deliberately reopening showed 40 lb × 9 reps, one saved record, and two received completion requests. This is user-reported evidence, not independent observation. Only this sequence is marked passed.

The rest milestone extends published baseline `73b277dee50af3286380084a49b3f071dd111b97`. For installed build `aec6ed60-6c49-4883-9f53-9f3513ae4333`, record these as Passed — user-reported: rest starts on completion; duplicate Complete does not restart rest; zero holds; Skip stops rest on the authenticated visible Lock Screen; Skipped remains saved after closing/reopening. The earlier relaunch preserved the 40 lb × 9 record and six requests, but later taps may have changed counts. In the display comparison, no-tap went black within five seconds and a later duplicate-Complete comparison stayed visible: the original immediate blackout was not reproduced there. Cause unconfirmed; no fix claimed. Original upgrade preservation remains inconclusive after a possible earlier reset. The only source difference in successful compact preview `cacac282-0ac2-43d5-9c66-70ebd3479ae6` versus that installed rest build is ProofWidget.swift presentation; storage, timer, and intents are unchanged. Nine SQL-wrapper tests do not execute Swift; the new preview separately passed native compilation/signing. The user now reports draft, active-rest, zero, and skipped layouts on the compact build fit without clipping and controls remain reachable: Passed — user-reported, not independently observed. These layout observations do not repeat every earlier functional test. Compact-upgrade preservation is inconclusive because before-values were not recorded; the earlier upgrade remains inconclusive too. Milestone publication is authorized; Git history/session report identify the resulting commit and push status. That ordinary active-rest background/resume check has since Passed — user-reported for accurate remaining time and unchanged values/counts only. Force-quit, system termination, and upgrades remain separate/unverified. Current next task is review of the local Undo proof, as [specified in the handoff](HANDOFF.md#next-task--review-undo-before-one-separately-authorized-device-build); automatic reveal is observed but unacceptably delayed, and its cause remains uncertain. Automatic expiry remains a failed acceptance trial, not a passed capability. Production framework remains open.

### M1 — Log one exercise, run rest, and recover an interrupted workout

Continue compiled/signed and the migrated-record sequence has user-reported early/expired/final results. The separate fresh-fixture default-value sequence also Passed — user-reported. The checkpoint is published; the saved-feedback publication scope is recorded in HANDOFF; duplicate/stale device guards and broader recovery remain unverified. Automatic reveal research is deferred in [TS-001](TROUBLESHOOTING_BACKLOG.md#ts-001--delayed-automatic-return-of-controls); countdown jumps remain TS-002. The comparison-build observations below predate Continue.

The three-set store retains independent defaults, preserved drafts, native completion gating, and bounded count. The prior rest-only presentation used system staleness to reveal the existing draft/final summary; Continue now uses stored acknowledgement instead; no database or default reload occurs at that transition. Earlier native compilation passed for f8955622-dd9c-4e10-8eac-39c120a55890; the subsequent f55 timer-only patch compiled/signed but automatic expiry Failed — user-reported. Skip reveal passed only visually. The newer guard-free comparison has now compiled/signed; later automatic reveal was observed with unacceptable delay — user-reported; final-set behavior, saved values/counts, and upgrade preservation remain unverified. Undo is now prepared locally as described above; Add Set (adopted copy-last-completed rule), Finish Exercise, wider recovery, and optional/blank production inputs remain later implementation work.

### M2 — Edit routines and test one complete workout

Verify that routine settings save independently. Select one routine, run the complete flow, and use the planned swap and history checks above. The first routine remains open.

### M3 — Support and test full-week use

After one-routine testing, extend to full-week use. Define the week’s test coverage once the multiple-routine versus calendar decision is made. The required actions on the visible Lock Screen must pass the physical-device checks for release. Face ID is acceptable. Release timing remains open.

## Open questions

- Which saved routine will be the first test?
- Which widget or Live Activity controls reliably handle the required actions on the visible Lock Screen after Face ID? Which surface has room for usable numeric editing and the workout controls?
- Which remaining actions and recovery states work reliably beyond the user-reported one-set pass? Expo compilation/signing is verified for the successful build; the production framework remains open.
- How should users populate a routine's initial planned pounds/reps (including any later history suggestions), and how should unknown RIR appear? Each next draft already uses its own plan; this does not decide how that plan is initially authored.
- What input limits, weight increments, and assisted-exercise recording rules should apply?
- How should users finish a workout and correct its history?
- What are the remaining rest defaults and notification preferences?
- Does initial full-week use mean multiple selectable routines or a calendar schedule?
- What release timing is realistic once Lock Screen feasibility has been tested?

## Decision log

| Date | Choice | Status and reason |
| --- | --- | --- |
| 2026-11-12 | Undo the current rest's completed set | Adopted and prepared locally: preserve values/deadline, no acknowledgement/count increment, keep rest visible, Continue reveals restored draft; fresh completion/rest identity rejects stale Undo. Native/device checks Not run. |
| 2026-11-12 | Add Set copies the same exercise's last completed values | Adopted, not implemented: editable today-only pounds/reps draft; routine count unchanged. No-prior-completion fallback remains open. |
| 2026-11-12 | Record bounded saved-confirmation result and publication review | Build 33cfa887: screenshot-supported preservation as described; separate fresh Set 1 confirmation through zero, Continue and reopen Passed — user-reported. Failure/retry, duplicate/stale, accessibility and broader recovery remain Not run. Ten-file checkpoint reviewed for separately authorized publication; both troubleshooting issues stay open. |
| 2026-11-12 | Show durable saved-set confirmation during rest | Adopted: compact ✓ Set saved until Continue, only for the completed set associated with that rest. Failure/retry feedback takes precedence; no pending/tap success. Values/edit/Complete stay hidden. Prepared locally; native/device tests Not run. |
| 2026-11-12 | Record separate fresh-fixture Continue regression | Passed — user-reported on build 41621efa: actuals 40 × 8, 50 × 8, 45 × 10; three records/requests; Expired/Dismissed with acknowledgement. Prompt early/late Continue stays on authenticated Lock Screen. No duplicate/stale, lifecycle or other migration pass inferred; TS-001/TS-002 stay open. |
| 2026-11-12 | Record bounded Continue device evidence | Migrated expired-rest preservation and subsequent early/final expired Continue sequence Passed — user-reported, with screenshot-supported app states as supplied. Not a fresh three-set trial; other migrations, duplicate/stale actions and lifecycle cases remain Not run. Continue decision unchanged; TS-001/TS-002 stay open. |
| 2026-11-12 | Countdown and Continue; defer prompt automatic reveal | Adopted by user. Before zero end rest early; at/after zero reveal existing draft without saving/restarting. Final Continue reveals Planned sets recorded. Supersedes earlier automatic-return release requirement; always-visible controls were not adopted. Implementation/device checks pending; TS-001 and TS-002 remain unresolved. |
| 2026-11-12 | Investigate timer-only expiry failure without broadening scope | f55 automatic reveal Failed — user-reported; two Skip reveals are UI-only passes. Prepare a guard-free isStale candidate, not a proven fix. Countdown cadence remains open; required no-tap transition and production framework decision are unchanged. |
| 2026-11-12 | Timer-only rest; automatic draft/final-summary reveal after Skip or natural expiry | Adopted UI change, superseding the 2026-11-11 editing-during-rest presentation. Implemented locally with documented staleDate/isStale rendering, unchanged storage/guards. Timing reliability and new native/device checks Not run; no extra tap or app-opening substitute adopted. |
| 2026-11-11 | Own-plan defaults, immediate next draft during rest, native rest gate, and no automatic exercise finish | Adopted by the user. Implement only three fictional planned sets now; Add Set/Finish Exercise, routine editing, RIR, and production validation settings remain later/open. New native/device checks Not run. |
| 2026-11-05 | iPhone first; start small and add features | User direction. Keep the first project manageable. |
| 2026-11-05 | Push-only first usable version | Earlier proposal. Push is a candidate for the first test; the routine is still unselected. |
| 2026-11-05 | Expo / React Native / TypeScript with cloud builds | Proposed. Evaluate against the current Windows setup and native-widget needs. |
| 2026-11-09 | Use `D:\SwoldierApp` as the working folder | Adopted by the user. Prefer the external SSD; verify its local mapping and contents before setup changes. |
| 2026-11-09 | Use `fgzmac/Swoldier` as the project repository | User-specified. At adoption, the public repository was empty and the local connection had not been checked. |
| 2026-11-09 | Complete organization before app planning and coding | User direction. At the time, the next task was a read-only local setup check. |
| 2026-11-09 | Copy foundation contents and establish local Git | Authorized; 8 files hash-verified before editing. Source and discovery agenda preserved. Local foundation history established. |
| 2026-11-10 | Create and edit routines with settings saved per routine and exercise | Adopted. New exercises start with 3 editable sets. |
| 2026-11-10 | Start in the app; log and advance from the Lock Screen | Adopted release requirement. Exact actions are listed above; native feasibility is unverified. |
| 2026-11-10 | Separate drafts and completed records; restore interrupted workouts | Adopted. Undo returns a set to draft while rest continues. |
| 2026-11-10 | Configure rest per exercise | Adopted. Bench press defaults to 3 minutes and cable exercises to 90 seconds; support skip and stop at zero. |
| 2026-11-10 | Allow optional RIR and reps-only bodyweight sets | Adopted. Blank remains distinct from zero. |
| 2026-11-10 | Remember in-app swaps and apply them to today only | Adopted. Support swapping mid-exercise while preserving completed original sets. |
| 2026-11-10 | Test one routine before full-week use | Adopted test order. First routine and full-week format remain open. |
| 2026-11-10 | Allow Face ID while the Lock Screen remains visible | Supersedes the earlier strict no-unlock criterion. Required actions must work while the user stays on the Lock Screen, with Face ID allowed. Swiping into or opening the foreground app fails the requirement. The genuinely locked trial is a comparison. |
| 2026-11-10 | Use Expo SDK 57 and Swift for the one-set proof | Adopted for proof tooling only. Source and Windows checks are complete; the signed iPhone build and trial remain open. |

Add adopted decisions and their reasons here as work progresses. Update the open questions when an answer is known.

## Later features and idea inbox

| Later feature | Direction |
| --- | --- |
| Remembered swaps from the Lock Screen | In-app swaps and remembering them are first-version requirements; applying remembered swaps from the Lock Screen is later. |
| Broader replacement suggestions | Explore options beyond remembered swaps, including available equipment. |
| Progress charts and goals | Define useful measures and goals after the core workout flow. |
| BodySpec progress | Explore scan checkpoints alongside workout history. Entry or import method is open. |
| Weekly progression suggestions | Review proposed changes before applying them to future plans. Completed records stay intact. |
| Beginner routine templates | Retain as a longer-term idea; template contents and timing are open. |
| Account login and workout-data sync | Separate later product decisions. |
| Your idea here | Add an idea and the problem it solves. |

## Next task and handoff

Read [HANDOFF.md](HANDOFF.md) for the current phase, single active task, and exact next-session prompt. Keep that file as the current resume record instead of copying its task text into multiple documents.

Before starting each session, name one small task and its acceptance check. At the end, record whether it is planned, implemented, or verified, and refresh the handoff when the task permits file changes.
