# Scheduler MCP interface

**Status** Implemented locally. Deployment awaits approval.

The interface would let a scheduler prepare the server roster, add a month of Masses, and fill its serving positions. An administrator reviews the exact changes once per batch and can leave the rota unpublished for further review.

- **Server roster setup** creates adult and minor server profiles and grants specific role qualifications to new or existing profiles.
- **Ordo bulk import** creates Masses and their configured positions from the parish calendar export.
- **Rota bulk import** assigns specified people to positions on saved Masses. This is for a rota already drawn up elsewhere.
- **Fill vacancies** proposes eligible assignments for open positions. This is for requests such as “assign the rest of December.”
- **Schedule changes** records temporary unavailability, retires a server profile, or previews changes to specific Masses.
- **Scheduling reports** lists Masses and their cotta styles, and shows who had an opportunity to serve but received no assignment.
- **Rota repairs** finds cover, moves or swaps assignments, shows staffing gaps, and summarizes changes after publication.

## Tools

| Tool | Required input | Result |
| --- | --- | --- |
| `list_rotas` | `from`, `to` | Rota IDs, names, date ranges and publication state. |
| `get_rota` | `rotaId` | Masses, local dates and times, position IDs, role codes, current assignments and staffing totals. An optional `from` and `to` limit the view. |
| `list_slots` | `from`, `to` | Compact position rows with `slotId`, parish-local date/time, Mass, role code/name, position number, state, and assigned server. Filter by rota, role, or state. |
| `list_masses` | `from`, `to` | Mass IDs, dates, times, names, forms, cotta styles and publication state. Accepts optional `rotaId`, `cottaStyle`, `includeUnpublished` and `includeCancelled` filters. |
| `get_serving_coverage` | `from`, `to` | Per-server counts of eligible Masses, past assignments credited, upcoming assignments, and availability exclusions. Accepts optional `rotaId`, `includeUnpublished` and `roleScope`. |
| `find_servers` | `nameQuery` | Matching server profile IDs, display names, status, and qualified role codes. |
| `list_servers` | None | Paginated roster with profile ID, name, kind, status and qualified role codes/names. Filter by role code or active status. |
| `list_roles` | None | Active role codes and their labels, including clergy roles. |
| `list_eligible_servers` | `slotId` | Eligible profile IDs and display names for the selected position. |
| `list_staffing_gaps` | `from`, `to` | Open positions, assignments needing cover, and minimum/preferred staffing by Mass. Accepts an optional `rotaId`. |
| `get_rota_changes` | `rotaId` | Changes since the latest publication, or since an explicitly selected publication revision. |
| `preview_server_import` | `document` | Profiles to create, qualifications to grant, unchanged grants, and issues by source row. Supports one profile or a batch. |
| `preview_ordo_import` | `document` | Monthly rotas and Masses to create, unchanged records, and conflicts. |
| `preview_rota_import` | `document` | Assignments to insert, unchanged rows, and errors identified by row. |
| `validate_rota_import` | `document` | The same assignment validation without creating a saved preview or approval item. |
| `preview_fill_vacancies` | `rotaId`, `from`, `to` | Exact proposed assignments, remaining vacancies and reasons. Optional `includeClergy` defaults to `false`. |
| `preview_unavailability` | `profileId`, `from`, `to` | Proposed whole-day block and assignments affected. |
| `preview_server_deactivation` | `profileId` | Proposed inactive status and upcoming assignments that need coverage. |
| `preview_assignment_changes` | `rotaId`, `changes` | Exact replacements, moves or swaps, with positions filled or reopened and any conflicts. |
| `preview_mass_changes` | `changes` | Masses to add, cancel or reschedule, before/after details, affected assignments, and conflicts. |
| `preview_rota_publication` | `rotaId` | Masses and assignments that would become visible, with staffing and availability warnings. Uses a separate batch approval. |
| `apply_batch` | `previewId`, `idempotencyKey` | The result of applying the approved batch, including counts, saved IDs, and review links for affected profiles or rotas. |
| `get_batch` | `previewId` | Status and summary for an owned batch, including the committed result if a network failure interrupted the original request. |
| `list_batches` | None | Paginated batches for the authenticated administrator and environment, with optional status filter, compact counts and review path. Use `get_batch` for a specific receipt. |
| `reject_batch` | `previewId` | Reject an owned pending batch and clear its staged input. Rejected batches cannot be approved or applied. |

Dates are inclusive parish-local dates in `YYYY-MM-DD`. Date/time results carry local date, local time, and the stored instant in UTC. IDs are opaque strings; assignment inputs may instead identify one position with a parish-local `date`, `time`, `roleCode`, and `number`, optionally adding `massName`. That address must match exactly one position. Read tools return a `nextCursor` when needed. Each tool defines a strict JSON Schema for inputs and a structured output schema. Registration, tool discovery and response envelopes follow the MCP revision supported by the chosen client and server. [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)

Apply any needed server and qualification changes before planning assignments. For a new month, apply the Ordo import and use the returned rota ID with `list_slots` to inspect compact position rows. `preview_rota_import` accepts either returned slot IDs or exact human-readable position addresses; call `validate_rota_import` first when you want to check the document without creating a saved preview. Ask for a vacancy proposal if assignments still need to be drawn up.

## Server profiles and qualifications

`preview_server_import` accepts a version 1 document with `profiles` and `qualifications` arrays. Either array can be empty. Each profile row supplies a unique document-local `rowId`, `firstName`, `lastName`, `dateOfBirth` in `YYYY-MM-DD`, and `kind` as `ADULT` or `MINOR`. A minor needs the `managerId` of an existing parent or guardian account. An adult profile can be created before account enrollment. When birth dates or guardian selections are left for the signed-in review page, the tool returns a link to the incomplete batch with `canApply: false`. The page generates the final preview after those details are supplied. [Existing profile creation flow](../scheduler-app/src/app/actions.ts#L90)

```json
{
  "schemaVersion": 1,
  "profiles": [
    {
      "rowId": "new-adult-1",
      "firstName": "Sample",
      "lastName": "Server",
      "dateOfBirth": "1990-01-01",
      "kind": "ADULT"
    }
  ],
  "qualifications": [
    { "rowId": "grant-1", "profileRowId": "new-adult-1", "roleCode": "AC" },
    { "rowId": "grant-2", "profileId": "example-existing-profile", "roleCode": "MC" }
  ]
}
```

- Each qualification row targets exactly one new `profileRowId` or existing `profileId`, and names one active role code from `list_roles`. The batch review lists every grant, including clergy roles, for the administrator’s approval. A server’s name, age, or previous assignments do not establish a qualification.
- Flag possible duplicate profiles for an administrator to resolve. To use a person already on the roster, drop the proposed creation and target their existing profile ID. Reject unrecognized or inactive roles and missing, inactive, or ambiguous target profiles. An existing qualification is unchanged, retaining its original grant details. This operation grants qualifications only.
- Apply profile creation and grants in one transaction using shared, validated profile and qualification operations. Recheck duplicate candidates, guardian links, and the current role and profile state at commit. The receipt maps source rows to profile IDs and lists grants and unchanged qualifications. A subsequent rota preview uses those IDs and rechecks eligibility. Keep birth dates and guardian account details out of MCP results and audit summaries. [Qualification management](../scheduler-app/src/lib/qualification-management.ts)

## Ordo bulk import

`preview_ordo_import` accepts the existing version 1 calendar JSON emitted by the parish calendar workflow. It contains the Ordo provenance, schedule identity, time zone, date range, and expanded Mass rows with stable source IDs, local dates and times, Mass-form keys and liturgical details. A raw Ordo PDF would still need to be converted into this calendar export. The existing application calls this workflow **Import Calendar**. [Calendar import implementation](../scheduler-app/src/lib/calendar-import.ts)

- Group Masses by parish-local calendar month. Resolve each active Mass form and show its generated positions in the preview, including separate clergy roles. Retain liturgical details and source provenance. The initial parish defaults continue to come from the canonical [monthly template](../scheduler-app/prisma/monthly-template.json).
- New months start unpublished. A new Mass may be inserted into the corresponding unpublished monthly rota for that source. Conflicts with another existing rota for the same month require review before applying. Preview flags collisions by stable source ID and parish-local date/time, including collisions with manually added Masses.
- An equivalent existing source row is unchanged. A row with changed values is a conflict for this insert workflow, including dates, times, forms, and liturgical details. An omitted row causes no deletion. Apply preserves existing Mass IDs, assignments and availability records. The current importer's replace-and-recreate mode needs a separate insert-only path before it can back this tool.
- Validate the complete import before applying it. Show counts by month, new versus existing months, conflicting rows, and source row IDs. Use the existing 4 MiB calendar document cap as the starting limit. Also bound the expanded rows, month span and request size. A multi-month batch commits as a unit.

## Rota bulk import

The v1 rota document targets one saved, unpublished rota. Each row identifies a saved position and server. A row may use the existing opaque `slotId`, or `target` with a parish-local `date`, `time`, `roleCode`, and `number`; add `massName` if simultaneous Masses would otherwise make the address ambiguous. The server resolves readable addresses exactly and reports missing or ambiguous matches as row issues. Use `list_slots` to check the address and `list_eligible_servers` to check candidate IDs.

```json
{
  "schemaVersion": 1,
  "rotaId": "example-rota",
  "assignments": [
    { "rowId": "1", "slotId": "example-acolyte-1", "profileId": "example-server-a" },
    { "rowId": "2", "target": { "date": "2026-12-20", "time": "10:00", "roleCode": "AC", "number": 1 }, "profileId": "example-server-b" }
  ]
}
```

- Insert only into open positions on upcoming Masses. A row matching an existing assignment is unchanged. A different occupant, a position that is no longer open, an ambiguous input mapping, or a repeated slot within the document blocks the batch. An open slot with an outstanding withdrawal Undo can be filled. The preview identifies that effect.
- Check the exact active qualification, profile status, recurring availability, date and Mass-specific blocks, and existing or proposed assignments. Enforce one position per person per Mass and reject simultaneous Mass starts for the same person. Apply reuses the shared assignment mutation and its Undo closure behaviour. [Assignment management](../scheduler-app/src/lib/assignment-management.ts) · [Mass availability](../scheduler-app/src/lib/mass-availability.ts)
- Report each issue with a source row ID, stable issue code and an actionable message. Preview lists the named assignee, Mass date and time, and position for each proposed change. Apply is all-or-nothing. A missing Mass or slot is resolved through an Ordo import or ordinary Mass editing before retrying the rota import.

## Fill vacancies

Use the same eligibility and insert checks as the rota import. CP-SAT starts from a constrained-first assignment, gives priority to meeting minimum staffing, and balances workload and repeated assignments on a day. Include clergy only when requested and qualified for that exact position. Report unfilled positions separately from clergy shortages. If the time limit is reached, expose the solver status and return a feasible proposal or the baseline. A new preview can produce a different proposal. Apply uses the exact approved plan, allowing an administrator to leave unavoidable vacancies open. [Altar-server staffing rules](altar-server-staffing-rules.md)

## Calendar and serving reports

`list_masses` treats “this month” as the current parish-local calendar month. Show published Masses by default. Administrators can request unpublished Masses explicitly and the result identifies their rota state. Filter “Lace” using the saved `cottaStyle` value `lace`. A missing style remains unspecified. Cancelled Masses are excluded by default and can be requested explicitly for review.

`get_serving_coverage` reports separately on past and upcoming Masses in a requested date range, using parish-local dates. Use published Masses by default, with an explicit option for administrators to include unpublished rotas. For “Who didn’t get to serve this month?”, the main past result is **eligible for at least one past Mass, with zero credited assignments**. Count an opportunity once per Mass when the server is qualified for at least one active role with a position in the report’s scope and available at that Mass. Use recurring weekday and time rules, whole-day blocks, and Mass-specific unavailability. A filled position still counts as an opportunity for workload reporting. Exclude cancelled Masses and positions. Report servers with no opportunity separately, with aggregate reasons such as unavailable throughout the relevant Masses or no matching qualified positions. The default scope covers altar servers. Clergy coverage can be requested separately.

For past credit, use recorded assignments and recorded unavailability. The scheduler’s history tracks assignments, so report “no recorded serving assignment” for the past. A future assignment receives a separate planned count. Prefer historical qualification and availability data where retained. When evaluating past opportunities with current configuration, label that limitation in the result. [Existing assignment history](../scheduler-app/src/lib/server-history.ts)

## Availability and schedule changes

- **Temporary absence.** Record a whole-day block for the confirmed inclusive date range. For “Phillip is in Portugal,” resolve the profile and get the dates before applying. If the request says “Steve will be out for six weeks,” the client can propose today through the 42nd day inclusive and show both dates for approval. The preview lists existing assignments that fall inside the block. Apply records unavailability, preserves those assignments for scheduler review, and excludes the profile from subsequent vacancy proposals. Keep travel or medical details out of tool results and use a generic reason in the schedule.
- **Leaving the Guild.** Resolve the exact profile and preview setting it to inactive. Preserve the account, profile, qualifications, and historical assignments. Show future assignments that need coverage and exclude the inactive profile from future assignment proposals. Reassigning or clearing an existing position is a separate reviewed decision. [Existing profile status action](../scheduler-app/src/app/actions.ts#L444)
- **Mass cancellation.** A confirmed instruction that no Mass will be held can target a specific Mass ID. A priest’s absence by itself is recorded separately from cancellation. If several Masses match a date, show their times and names and ask which to cancel. Add a Mass-level cancellation state and audit entry that preserve the Mass and its assignments for history. Stop counting that Mass in active schedules, vacancies, and serving opportunities. Show affected assignees and the visibility impact before applying, especially for a published Mass.
- **Batch rescheduling.** For “All weekday Masses for week X will be at 8:30 instead of 9:30,” resolve a parish-local Monday–Sunday week. Preview changing Monday–Friday Masses at 09:30 to 08:30, and call out any weekday Mass at a different time for clarification. Keep the same Mass IDs, dates, forms, slots, and assigned people. Check time collisions and report newly unavailable or double-booked assignees. Apply the confirmed changes only to the selected week. Recurring defaults carry forward under the existing monthly workflow. [Existing monthly Mass editing](monthly-mass-scheduling.md)

Mass changes use explicit rows in `changes`, with an operation of `add`, `cancel` or `reschedule`. Adding an extra Mass supplies a target `rotaId`, name, active Mass-form key, and proposed parish-local date and time. The preview shows generated positions and any scheduling collision. Cancellation and rescheduling supply the existing `massId` and expected current date, time and state. Rescheduling also includes the proposed local date and time. Resolve date ranges and filters to those rows before approval. Recheck collisions, staffing effects and visibility at apply. The preview identifies changes to published rotas that affect the parish calendar immediately after commit.

## Rota repairs and publication

- **Find cover.** Resolve the Mass and exact slot, then use `list_eligible_servers` to check active qualifications, recurring and date-specific availability, Mass-only flags, and other assignments at that Mass or simultaneous Masses. Treat results as candidates. For an agreed replacement, preview the departing and incoming servers and any effect on the staffing count. Apply only after the scheduler confirms the agreement and the preview.
- **Move or swap assignments.** A replacement supplies a slot, the expected assignment and assignee, and the incoming profile ID. A move or swap supplies the source and destination slots for the same Mass, their expected occupants or empty state, and the proposed occupants. Validate qualifications, availability, and the one-position-per-person rule against the final state. Apply the combined change atomically under the Mass lock. The preview identifies positions left open and any withdrawal Undo that will close when a slot is filled. [Existing assignment management](../scheduler-app/src/lib/assignment-management.ts)
- **Check shortages.** Use the shared staffing policy for baseline vacancy severity, including the Daily/Low minimum and the boat-bearer warning. Show open positions alongside occupied positions that need cover because an assignee is inactive or unavailable. Show the ordinary team and clergy separately. [Altar-server staffing rules](altar-server-staffing-rules.md)
- **Review changes since publication.** Compare the current rota with a stored snapshot of the selected publication. Report added or cancelled Masses, changed Mass times or details, and added, removed or changed assignments. Group the differences by Mass so the scheduler can see whom to tell. If a past publication lacks a snapshot, report the baseline as unavailable. Capture publication snapshots before offering this report as complete.
- **Publish explicitly.** Publication has its own batch preview and approval. It shows the selected rota, the Masses that will become visible, assignment counts, and staffing and availability warnings. The commit rechecks the reviewed schedule. Both publishing paths capture a publication snapshot. [Rota publication logic](../scheduler-app/src/lib/rota-publication.ts)

## Acceptance scenarios

| Example request | Expected behaviour |
| --- | --- |
| “What are the Masses for this month?” | List the current parish month in date and time order. Identify any unpublished rota included at the administrator’s request. |
| “Please create the rota assignments for January.” | Resolve the month and year, find the saved rota, and preview eligible assignments. If January has no Masses yet, prepare the Ordo import or use the ordinary month setup first. |
| “Who didn’t get to serve this month? Take scheduled unavailability into account.” | Report eligible but unassigned servers separately from those with no eligible Mass, and show future assignments separately. |
| “Phillip is in Portugal, so he can’t serve.” / “Steve broke his wrist and will be out for six weeks.” | Confirm the person and dates, preview the block and any assignments needing coverage, then apply once approved. |
| “I want to assign the roles for this month’s Masses.” | Use a bulk rota import when the administrator provides assignees. Offer a vacancy proposal when the administrator wants the scheduler to choose. |
| “Which Masses are Lace this month?” | List Masses whose saved cotta style is Lace, with parish-local dates and times. |
| “Please remove X. They are no longer with the Guild.” | Confirm the exact profile, preview deactivation, and flag upcoming assignments for review. |
| “Father ABC will be away, so there is no Mass on this date.” | Resolve the affected Mass, preview cancellation and its impact, and require approval before applying. |
| “All weekday Masses in week X will be at 8:30 instead of 9:30.” | Preview the matching Masses as a batch, show exact dates and time changes, and check assignments at the earlier time. |
| “Please add this server and give him qualifications for A, B and C.” | Create the profile and grant the specified active roles in one approved batch. |
| “Please add this server’s son, X.” | Resolve the parent or guardian account and collect the minor’s required profile details before applying. |
| “Please give this person a new qualification.” | Resolve the profile and role, then preview a grant to the existing profile. Return unchanged if the qualification already exists. |
| “Here is the new calendar for 20XX. Please upload it.” | Validate the Ordo export, preview months and Masses to insert, and apply the approved import with the new rotas unpublished. |
| “Who can cover for Steve this Sunday?” | Find eligible candidates for Steve’s exact position at the specified Mass. |
| “James has agreed to cover for Steve.” | Preview the handover and confirm the expected assignment before committing it. |
| “Which Masses still need servers this weekend?” | Show open roles, assignments needing cover, and preferred staffing versus minimum coverage. |
| “Move Alex from torchbearer to acolyte.” | Show the source and destination together and apply the approved move as a unit. |
| “Add a Requiem Mass next Thursday at 10.” | Show the date, proposed Mass form, generated positions, and any collision. |
| “What changed since we published January?” | Compare the current rota with the January publication and summarize changes by Mass. |
| “January is ready. Publish it.” | Show the intended publication and its impact for explicit approval. |

## Preview, approval and commit

1. **Validate or preview.** `validate_rota_import` checks the document and eligibility without persisting a batch. `preview_rota_import` stores an expiring plan linked to the requesting account and environment and returns a `previewId`, `expiresAt`, counts, planned changes, and issues. Use `list_batches` to find owned previews, including their status and review path.
2. **Approve or reject.** The signed-in scheduler review page shows the exact plan. **Approve Batch** records approval and leaves the batch ready to apply; it does not apply the schedule. **Apply Batch** is a separate action. Rejecting through the review page or `reject_batch` closes the batch without applying changes. An approval can also be withdrawn before commit. A chat message or an MCP tool annotation alone does not establish approval.
3. **Apply.** Check account, environment, approval and expiry again. In the same transaction, acquire the relevant month, Mass or profile locks in a consistent order, recheck the input and saved state, and apply the approved changes. Include expected absences and current records that the plan depends on. Changes affecting the plan yield `STALE_PREVIEW` and require a fresh preview. Two concurrent applies must neither duplicate records nor overwrite work.
4. **Return the receipt.** Persist the result and a batch audit event in the transaction with the writes. A repeated key for the same account, environment and preview returns the original result, even if the preview has since expired. Reusing the key for a different preview returns `IDEMPOTENCY_CONFLICT`. Audit actor and approver, operation, affected IDs, counts and the source or plan fingerprint. Refresh the same views as normal scheduler edits.

Use predictable issue codes such as `INVALID_DOCUMENT`, `MASS_CONFLICT`, `POSITION_OCCUPIED`, `INELIGIBLE_SERVER`, `AVAILABILITY_CONFLICT`, `STALE_PREVIEW`, `APPROVAL_REQUIRED` and `PREVIEW_EXPIRED`. A valid preview can contain warnings and blocking row errors. A failed apply returns a structured tool error with the next action. Keep raw uploads and unnecessary personal data out of logs.

### Follow-up after v2026.12.2

Review whether the scheduler can offer a single **Apply Changes** action for
Mass changes when the administrator reviews and applies the batch on the same
page. Record the explicit approval and apply the exact reviewed plan in one
transaction, preserving the stale-preview checks and audit log. The separate
approval step supports applying a batch later through the scheduling assistant.

## Access and deployment

Proposed endpoint for a remote client is authenticated Streamable HTTP over HTTPS, with the trial and production configured separately. Choose the target MCP client, supported protocol revision and authorization provider before deploying it. For remote HTTP authorization, follow the MCP discovery and access-token requirements for that revision. Each request must resolve to an enrolled scheduler account and pass the same administrator authorization used by the app. Bind credentials, previews and idempotency records to the target environment. [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

The server exposes named scheduler operations only. Read results show the display names and role information needed for scheduling. For minors, use the existing abbreviated display convention. Exclude contact details, dates of birth, household contact information and private unavailability reasons. Enforce authorization and validation inside the application service, even when a client marks a tool read-only or presents a confirmation. Account changes, destructive imports and unrestricted database access are outside this interface.

### Local setup and client requirements

The endpoint is `/mcp`. It supports the 2026-07-28 protocol and stateless 2025-era Streamable HTTP clients through the MCP SDK. OAuth is the default mode and requires all four settings below.

| Setting | Expected value |
| --- | --- |
| `SCHEDULER_MCP_ORIGIN` | The scheduler origin, such as `https://scheduler.example.test`. The token audience is this origin plus `/mcp`. |
| `SCHEDULER_MCP_ISSUER` | The authorization server's exact issuer identifier. |
| `SCHEDULER_MCP_JWKS_URL` | The authorization server's public signing-key endpoint. |
| `SCHEDULER_MCP_SUBJECTS` | A JSON object mapping verified issuer subjects to existing scheduler `UserAccount.id` values. |

In OAuth mode, the client acquires a signed access token from the configured issuer. `scheduler:read` enables reads and `scheduler:write` additionally enables batch preparation and apply. The scheduler checks that the mapped account is still an administrator on each request. OAuth metadata is available at `/.well-known/oauth-protected-resource/mcp`. An existing scheduler sign-in is used on the linked review page. Use separate authorization and account mappings for trial and production. Local development can use loopback HTTP. Remote endpoints require HTTPS.

For a Compose deployment, set the four variables in the environment file passed to Compose. Leave `SCHEDULER_MCP_AUTH` unset or set it to `oauth`. Leave `SCHEDULER_MCP_ORIGIN` blank to keep the endpoint disabled.

### Trial password file

Set `SCHEDULER_MCP_AUTH=trial-file` and `SCHEDULER_MCP_ORIGIN` on the trial app to reuse the existing `AUTH_TRIAL_ACCOUNTS_FILE`. The client sends an HTTP Basic Authorization header with the existing trial email and passcode. The scheduler verifies the passcode against the saved digest and resolves the email to an existing administrator. That account can read and prepare batches, and the scheduler review page still controls approval.

Use HTTPS for a hosted trial. For a private tunnel, bind the trial listener to loopback and use the same loopback origin for MCP and browser sign-in. Keep the header in the client's secret configuration. The original trial's public HTTP URL cannot be used for this mode. OAuth stays available for clients that require its sign-in flow.

The app stores a preview for 30 minutes. After signing in, the administrator can approve it for the MCP client to apply, or apply it from the same page. Applied batches retain their receipt for idempotent retries. Expires-at and retry handling are server-side. [Batch operations](../scheduler-app/src/lib/mcp/batches.ts)

The solver runs locally in a worker through `cp-sat-wasm`. The app builds eligible candidate pairs and protects existing assignments. It prioritizes Daily/Low minimum coverage, ordinary positions, requested clergy coverage and the thurifer when the alternative is leaving that role uncovered. It then penalizes repeat service on a day and uneven workload. A bounded solve can return a feasible proposal with vacancies and a status warning. Apply checks the approved assignments against the current schedule. [Solver](../scheduler-app/src/lib/mcp/solver.ts)

## Implementation decision

| Option | Delivers | Decision it helps answer |
| --- | --- | --- |
| Shared bulk operations and scheduler review UI | Server creation and qualification grants, Ordo insert, and rota assignment insert with one review per batch. The same services can be used by a later MCP adapter. | Does bulk entry solve the monthly manual work? |
| Read-only MCP trial | Lets a chosen client inspect Masses, cotta styles, serving coverage, profiles and roles while validating identity and client compatibility. | Is working with the rota through chat worth maintaining an endpoint? |
| MCP bulk writes | Adds server roster setup, both imports, vacancy proposals, and later schedule changes through the shared review and commit flow. | Is the end-to-end chat workflow used often enough to justify operating it? |

### Trial rollout sequence

1. **Verify the intended client.** Configure the trial identity provider, connect the client with read access, and check Mass lists, staffing gaps and replacement candidates.
2. **Exercise batch writes.** Use the fictional roster to test solver proposals, Ordo and rota imports, profile creation, qualification grants, and a reviewed move or swap.
3. **Exercise published changes.** In an isolated test rota, confirm absence reporting, rescheduling, cancellation and publication diffs. A rota published before snapshot support will report that its baseline is unavailable.

The solver, candidate lookup and assignment write path use the same eligibility checks for exact roles, weekly availability and recorded blocks. The assignment write path serializes simultaneous bookings per person. The MCP adapter applies reviewed batches and records the outcome in the scheduler audit trail. [Assignment management](../scheduler-app/src/lib/assignment-management.ts) · [Mass availability](../scheduler-app/src/lib/mass-availability.ts)

Before enabling writes outside the trial, replay server setup, calendar and rota imports in an isolated database. Verify a profile can be created and qualified in one batch, existing grants survive a retry, a missing guardian or inactive role blocks the server batch, and the profile becomes eligible for the next rota preview. Verify duplicate submissions return the same result, an imported month stays unpublished, existing Masses and assignments survive, blocked rows prevent partial writes, and concurrent edits invalidate stale previews. Use the December scenario to verify the allocator can fill eligible positions while reporting unfilled clergy roles for review.

For the operational tools, test serving coverage with one available but unassigned server, one unavailable throughout, and one with an upcoming assignment only. Verify temporary blocks and deactivation flag existing assignments, a cancelled Mass leaves the active rota while retaining history, and a week of time changes leaves dates and assignments intact while reporting any new conflicts.

For rota repairs, test a replacement who becomes unavailable before apply, a move with an occupied destination, a successful atomic swap, and a publication diff with a changed assignee and rescheduled Mass. Verify the shortage view distinguishes open roles from existing assignments needing cover.
