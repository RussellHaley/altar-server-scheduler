# Full change-list review — 22 November 2026

Baseline: local `master` and `origin/master` both point to `178e3bb5b21c902e21a1ea5fe4276add0c729070`. Scope includes the tracked working-tree diff and untracked application code, migrations, tests, documentation and assets. No commits, remote updates or parish business-data mutations were performed. Personal IDE state is outside application behavior.

The interrupted reload/publication refinements were completed first: stationary reload-button content, a persistent live region outside the busy button, no nested recovery announcements, and a non-shrinking publication track. Browser checks confirmed feedback before document navigation, 3.2-second rotation, reduced-motion behavior and equal Published/Unpublished widths.

## Three rounds of three reviews

| Round | Review | Coverage and outcome |
| --- | --- | --- |
| 1 | 1. Authorization and privacy | Reviewed authentication/dev-mode gates, per-page admin checks, server-action checks, household ownership, abbreviated minor names, volunteer return URLs, uploads and enrollment. Restricted profile-link return navigation to its known local profile route; bounded account names on both server save paths and their browser fields. |
| 1 | 2. Transactions and concurrency | Reviewed Mass creation/editing, imports, monthly reservation, publishing, deletion, qualifications, replacements and Undo. Reproduced duplicate concurrent Mass creation in an isolated database. Serialized duplicate checks under the parent rota lock and made invitation cancellation compete atomically with acceptance. |
| 1 | 3. Scheduling and data meaning | Reviewed parish-local dates, staffing minima and clergy exclusions, liturgical metadata, household grouping, monthly splitting and last-served aggregation. Reproduced whole-day unavailability being counted as service; corrected the query to compare parish-local Mass dates. |
| 2 | 1. Interaction and state lifecycle | Checked delayed reload navigation, repeat-click prevention, controlled saves, picker entry, parent-driven date changes and request/dialog guards. Fixed stale date validity and reproduced/fixed an invalid draft returning when an earlier value is revisited. Applied the same draft correction to shared time entry. |
| 2 | 2. Accessibility and motion | Checked native controls, stable switch labels/checked state, hidden sizing copies, persistent reload announcements outside busy regions, keyboard date/time entry, dialog focus/busy behavior, tooltip dismissal, touch targets and reduced-motion suppression. No further required change after the earlier refinements. This does not substitute for manual screen-reader testing. |
| 2 | 3. Responsive layout and presentation | Read-only browser checks covered nine active pages at desktop/tablet/phone widths; checked publication width equality and track geometry, stationary reload content, shared input sizes, sidebar behavior and approved artwork references. Replaced sidebar flex `start` with equivalent `flex-start` to remove the portability warning. |
| 3 | 1. Regression and integration | Applied all nine migrations to a clean isolated database, ran 75 library tests and 11 database integration suites, including new duplicate-creation/edit and enrollment-race regression cases and whole-day serving-history coverage. Rechecked date/time controls and navigation without saving parish data. |
| 3 | 2. Source consistency and cleanup | Rechecked lock order (rota before Mass), transactional invitation audit, helper reuse, shared spinner timing, calendar/date/time formatting, asset references, controlled forms and documentation. Preserved specific invitation cancellation errors after helper extraction. Removed the permanently hidden signed-in calendar header/navigation branch and its dead CSS; updated stale README guidance. |
| 3 | 3. Deployment and final re-review | Checked production authentication gates, migration/deployment wiring, strict TypeScript/unused-symbol checks, whitespace and a disposable production build. Rechecked the fixes against existing monthly-import, assignment, withdrawal, deletion and appearance behavior. No production schema change was needed for the review fixes. |

## Required fixes completed

1. **Duplicate Mass race:** two concurrent creates both passed the duplicate query and saved identical Masses. A deterministic isolated test failed with two successes before the fix and passed with exactly one afterward. General Mass edits use the same parent-first lock so two edits cannot converge on an identical Mass either.
2. **Invitation cancellation race:** a cancellation could mark an invitation cancelled after acceptance had already won. Conditional updates now make acceptance and cancellation mutually exclusive; cancellation and its audit event share a transaction. Concurrent/stale attempts are covered by the new integration suite.
3. **Serving-history inconsistency:** whole-day unavailability was ignored by Last served, despite Mass-only unavailability being excluded. Added a parish-local-date exclusion; regression cases cover a late UTC-night Mass and distinguish unavailable from available date overrides.
4. **Date validation state:** a valid parent-synchronized date could retain an earlier custom browser validation error. The shared field now recomputes validity when its displayed date or bounds change.
5. **Discarded input drafts:** revisiting a previous date could resurrect its invalid draft. Shared date and time fields discard superseded drafts while preserving current user edits.
6. **Return URL and name limits:** profile linking now permits only its known profile return route. Own-account and administrator contact saves use the shared account-name limit, matched by their form controls.
7. **Reload geometry and announcements:** reserved pending content prevents width changes; a persistent external live region avoids nesting announcements inside busy regions. The hidden sizing spinner does not animate.
8. **Publication geometry and dead presentation:** switch tracks cannot shrink; the sizing label remains excluded from accessible text. Removed a redundant, permanently hidden calendar header branch and obsolete rules, while preserving a visible page heading for a signed-in empty calendar. Consolidated the new switch rule into its shared definition and removed the sidebar CSS portability warning.

## Remaining options and tradeoffs

These are improvements or policy choices, rather than reproduced failures left unfixed.

| Option | Pros of implementing | Cons / reason to defer |
| --- | --- | --- |
| Durable background import jobs with progress and retry IDs | Better feedback for genuinely large imports; a reconnect can recover job status rather than relying on a page reload. | Requires persistent job state, worker/deployment support and explicit retry/cancellation policy. Current imports remain atomic; the existing preview recovery does not claim that an unknown mutation failed or offer unsafe automatic retries. |
| Fetch calendar Masses by visible month plus adjacent calendar days | Reduces database work and response size as years of rotas accumulate; may improve cold navigation. | Needs coordinated changes to rota status, adjacent-month dates, household scopes and navigation. Existing correct all-rota behavior is retained; no scale benchmark established a current failure requiring that redesign. |
| Record attendance separately from assignments | Makes Last served represent actual attendance rather than the best available assignment record. | Adds an after-Mass recording workflow and historical backfill decisions. The existing tooltip explicitly states that attendance is not recorded; unavailable assignments are now consistently excluded. |

## Verification limits

Browser checks use Chromium with responsive/touch emulation. Physical-phone Safari, VoiceOver narration and real Google OAuth were not exercised. Local-development login remains gated off in production by the existing tested configuration. Review and automated coverage reduce risk; they do not prove the absence of every possible defect.

Final results: 75 library tests, all 11 isolated integration suites, strict TypeScript/unused-symbol checks, whitespace checks and the final disposable production build passed. Browser regressions passed shared reload announcements/geometry, date validity and discarded drafts, custom time entry, publication widths, sidebar animations, nine active responsive pages, signed-in/signed-out empty-calendar headings and server rejection of an overlong account name. The final build emitted no CSS portability warning. Temporary test infrastructure was cleaned up afterward.
