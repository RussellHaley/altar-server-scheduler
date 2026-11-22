# Altar-server staffing rules

Confirmed parish scheduling requirements, November 2026. These are parish staffing rules, not a statement of universal liturgical law.

## Default preferred team

| Mass form | Acolytes | Thurifer | Crucifer | Torchbearers | MC | Boat bearer | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Daily / Low | 2 | — | — | — | — | — | 2 preferred; 1 minimum |
| Sung / Solemn | 2 | 1 | 1 | 2 | 1 | 1 | 8 |
| Solemn High | 2 | 1 | 1 | 4 | 1 | 1 | 10 |

The full team applies to Sunday Sung/Solemn Masses and the corresponding Masses on holy days of obligation. Sunday morning Low Mass and a morning Daily/Low Mass on a feast day retain their Daily/Low staffing rule: the Mass form determines the team. Extra holy-day Masses default to Solemn High, therefore four torchbearers.

Celebrant, deacon and subdeacon are clergy positions and do not count toward altar-server vacancy badges. Mitre/crozier bearers are bishop-specific duties, not part of the ordinary full team. Existing clergy and bishop-specific slots and assignments are retained. Custom Mass forms use their configured non-clergy requirements; existing higher counts for the ordinary roles on known full forms are also respected. Requiem Mass continues to use its configured template.

## Badge rules

| Situation | Badge | Number |
| --- | --- | ---: |
| Daily/Low: no servers | Error | 2 missing preferred positions; at least 1 must be filled |
| Daily/Low: exactly 1 server | Warning | 1 preferred position unfilled; minimum met |
| Daily/Low: 2 or more servers | No badge | 0 |
| Full Mass: any required role unfilled | Error | Total unfilled positions in the preferred team |
| Full Mass: only boat bearer missing, thurifer assigned | Warning | Number of unfilled boat-bearer positions |
| Boat bearer missing plus any other missing role | Error | All missing positions, including the boat bearer |
| Full required team assigned | No badge | 0 |

A thurifer can do their own boat work, but a separate boat bearer is preferred. This exception does not create a duplicate assignment: the thurifer stays assigned only to the Thurifer position, and Boat Bearer stays unfilled with a warning. A missing thurifer cannot be covered by a boat bearer.

Counts concern assigned positions, not training qualifications, availability conflicts or clergy coverage. A server profile is counted once per Mass, even if legacy data contains duplicate assignments. Cancelled slots do not count as filled. The existing one-position-per-server-per-Mass rule remains in force. A fully staffed Mass shows no vacancy badge.

## Displays and implementation

Show shortage badges only for upcoming Masses. Once the Mass start time has been reached, hide both error and warning badges on every display, including saved lists and unsaved previews. Compare editor date/time values in parish local time. Historical staffing calculations and assignments remain unchanged.

The same count and severity are used on public/admin calendars, service details, saved month lists, new-month previews, rota service links, household schedules/settings and individual server assignment lists. Badges are small circles at the top right of the Mass entry: red for errors and amber for preferred-staffing warnings. They contain only the number, with no visible text or icon. Layouts reserve room so badges do not cover content. Their accessible description and tooltip explain the missing roles or minimum/preference rule. New unsaved Masses have no assignments and therefore show their initial shortage.

- Canonical preferred teams: `scheduler-app/prisma/staffing-rules.ts`.
- Shared calculation: `scheduler-app/src/lib/mass-staffing.ts`.
- Shared badge: `scheduler-app/src/components/staffing-badge.tsx`.
- Regression tests: `scheduler-app/src/lib/mass-staffing.test.ts`.
- Data migration: `20261116000000_altar_server_staffing` adds missing template requirements and position slots on editable rotas, without deleting existing positions or changing any assignments. Daily/Low gets a second acolyte; Solemn gets its full serving team. Higher configured counts remain intact. Closed rotas are not rewritten.

Mass administration's team summary uses the same credited roles and team target as the badge. Duties outside a known form's ordinary team appear in a separate expandable group with their own assigned/total count; clergy keep their own separate count. Custom Mass forms retain their configured non-clergy requirements. Badges are informational; they do not block draft creation, editing or publication.


## Unavailability and replacements

A server can mark one published Mass unavailable without blocking other Masses that day. Whole-day/date-range blocks remain separate. On My Schedule, the Mass-only action opens a confirmation dialog offering an agreed replacement or No replacement arranged. With no replacement, the assignment remains marked Unavailable for the scheduler to resolve. Choosing a replacement requires explicit agreement and rechecks qualifications, active status, availability, the exact assignment and household ownership before atomically handing over the position and marking the original server unavailable. Parents/guardians can use this flow for managed minors. Whole-day blocks never clear assignments. Undo removes only the Mass-only flag and never reverses a replacement handover. Mass administration highlights unavailable assignees and excludes unavailable candidates. Vacancy badges continue to count unfilled positions under the staffing policy above; an availability conflict is shown separately. Undo removes only the selected Mass flag and preserves any overlapping date block.


## Self-service filling and reopening positions

A shortage badge on a saved Mass opens volunteering. Only active linked adult servers may claim their own positions, limited to active altar-server roles they are qualified for and that are OPEN with no existing assignment. Masses must be upcoming and published. A person already assigned to the Mass or marked unavailable for its date/Mass cannot claim another position. Clergy positions are excluded from this volunteering flow. A confirmed volunteer fills the position immediately; the vacancy count recalculates through the shared staffing policy.

An adult may confirm withdrawal from their own calendar assignment at an upcoming published Mass. This deletes only the checked assignment, reopens its position, and recalculates staffing. Existing availability records and other assignments remain. All eligibility checks are repeated server-side, with a shared Mass lock and audit records for successful volunteer/withdrawal actions.


## Agreed replacements and withdrawal Undo

Withdrawal may name a replacement who has already agreed. Candidates must be active, qualified for the exact role, available for that Mass/date and not assigned elsewhere at the same Mass. The withdrawing server must explicitly confirm the agreement. Selection is rechecked on submission; a failed or stale replacement leaves the original assignment intact. Confirming a replacement hands over the exact position atomically, so no Undo is offered for the withdrawing server once the replacement fills it.

A withdrawal without a replacement creates an owner-scoped Undo record for the exact position. Undo survives reloads and restores only that position, subject to current qualifications, availability, one-position-per-Mass and upcoming/published checks. Every subsequent fill permanently closes prior Undo records for the position; clearing it later does not revive them. Undo and competing assignment changes use the same Mass lock and cannot overwrite each other. Calendar Undo availability refreshes while visible and on return to the page; the server always rechecks before restoring.


## Torchbearer pairs per Mass

Torchbearer positions are configured as either **2 or 4**, changed only as a pair. Sung/Solemn Masses start with two and Solemn High Masses start with four; an administrator may add the extra pair to a two-position Mass or remove it from a four-position Mass. Daily/Low Masses without a torchbearer requirement do not offer this control. The first pair (positions 1 and 2) is retained. Individual servers are still assigned one position at a time; unfilled positions continue to affect staffing badges.

The Mass administration page groups the torchbearer positions with **Add Two Torchbearers** or **Remove Extra Pair**. Removal requires confirmation and lists any assignments in positions 3 and 4 that will be cleared. A stale assignment list is rejected so newly changed assignments cannot disappear without review. Other serving assignments remain intact. Closed rotas cannot be changed. Date/time edits retain the chosen pair count. A Mass-form change follows the existing rebuild rules for that form.

The removed pair is retired together using CANCELLED slots, preserving stable position IDs and distinguishing the explicit per-Mass reduction from legacy missing slot data. Shared staffing counts subtract the retired pair from the effective torchbearer requirement, including on a Solemn High Mass. Retired positions are hidden from serving-position lists and cannot be assigned, volunteered for or restored through Undo. Any old Undo opportunities for those positions are closed; re-adding the pair reopens both positions together without reviving old Undo.

Template-based creation and calendar import reject odd/unsupported torchbearer counts. Pair edits, scheduler assignments, unassignments and Mass edits share the Mass lock. The pair operation is transactional and audited; concurrent adds cannot duplicate the extra positions.

- Pair validation and defaults: `scheduler-app/prisma/staffing-rules.ts`.
- Pair mutation: `scheduler-app/src/lib/torchbearer-pairs.ts`.
- Isolated integration checks: `scheduler-app/scripts/test-torchbearer-pairs.ts` (requires a migrated database ending in `_test`).
