# SJHN Scheduler application

This is the portable application layer for the altar-server scheduler. It is
deliberately independent of AWS, Azure, DigitalOcean, and Weebly.

See the [product roadmap](../docs/scheduler-roadmap.md) for Home Screen installation, email, Web Push and urgent SMS.

## Local development

Requirements: Docker Desktop.

PowerShell:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

POSIX shells:

```bash
cp .env.example .env
docker compose up --build
```

The application container uses a Linux Node.js image. The host operating
system is not part of the application contract; Docker, PostgreSQL, and the
Terraform CLI are the portability boundaries.

Docker's PostgreSQL is available only to the host at `127.0.0.1:5433`; the
application itself always connects over Docker's internal `db:5432` network.
This avoids conflicting with a separately installed PostgreSQL service on port
5432.

The application is then available at `http://localhost:3000` and its health
endpoint is `http://localhost:3000/api/health`.

Compose automatically loads `compose.override.yaml` for local development. This
starts the Next.js development server and shares the source files with the
container, so saving a page, component, or stylesheet updates the browser without
rebuilding the image. Dependencies and build output stay inside the Linux
container.

After the first build, start with `docker compose up -d` and stop with
`docker compose stop`. Rebuild with `docker compose up --build -d` when changing
`package.json`, `package-lock.json`, or the Dockerfile. After changing the Prisma
schema or adding migrations, run `docker compose restart app` to regenerate the
client and apply migrations. Create new development migrations with
`docker compose exec app npm run db:migrate`, then use
`docker compose exec app npm run db:generate` to regenerate the client.

To test the production image locally, omit the development override explicitly:

```bash
docker compose -f compose.yaml up --build -d
```

For local development, Compose enables **Local Preview** at `/signin`. Use
`russ.haley@gmail.com` for the configured administrator. Local email sign-in is disabled when either `APP_ENV=production` or `NODE_ENV=production`. Production
deployments should provide `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
and `ADMIN_EMAILS` through their secret configuration.

To test ordinary server and family access locally, create the demo accounts once:

```bash
docker compose up -d
docker compose exec app npx tsx scripts/seed-demo-accounts.ts
```

Sign out, enter `server@example.test` or `family@example.test` on `/signin` in the
email form, and select **Sign In**. Neither account has
administrator access. The first account has an adult server profile; the second
manages a minor profile. Signing in opens **My serving schedule**, grouped into
**This week** (Monday–Sunday in parish local time), **Next week**, and **Later assignments**.
Each upcoming published assignment appears once with its exact Mass time and
role; household members at the same Mass share one date/time entry. An empty
week is clearly identified, and future assignments remain visible below it.
Servers can save unavailable days or inclusive date ranges directly
from this page. Existing assignments remain visible when they overlap an
unavailable date, with a reminder to contact the scheduler. **Household & settings**
retains contact details and recurring weekly availability. The parish calendar
remains available through **Parish rota**. Demo accounts start without qualifications or assignments; an
administrator can grant roles and assign them to services normally.

The local Compose override supplies these suggested emails through `AUTH_DEV_EMAILS`.
With `APP_ENV=local` and `AUTH_DEV_MODE=true`, Local Preview can also sign in existing parish accounts by email. A new person can sign in through a valid, email-matched invitation before accepting it; no parish account is created until acceptance. This local test mode does not verify email ownership and must not be used for public hosting. Outside explicitly enabled local mode, only configured development identities are eligible; all development login is disabled in a production runtime. Sign-in never grants administrator access beyond configured administrators. The demo seed is safe to rerun and
does not replace existing profiles or contact details.

Authentication is handled by Auth.js with Google OAuth. Google stores and
verifies passwords; this application does not store local password hashes. The
application stores Auth.js identity rows plus a parish `UserAccount` record for
domain permissions and contact details. Account contact details currently include
email, primary phone, and secondary phone; street addresses are intentionally not
stored.

Access is invitation-gated. A Google sign-in alone is not enough to create
parish access. A person can use the scheduler only when their email already has
a `UserAccount`, their email is listed in `ADMIN_EMAILS` as a bootstrap
administrator, or an administrator creates an enrollment invitation for that
email. Until an outbound email provider is configured, administrators create a
manual enrollment link from `/admin/accounts` and send it themselves. The raw
invitation token is shown once; only its SHA-256 hash is stored in the database.

The first schema is intentionally small but establishes the core relational
objects: accounts, server profiles, roles, qualifications, rotas, services,
position slots, and assignments. Authentication, availability, volunteer
requests, audit events, and the scheduling engine are the next implementation
layers.

Production deployments run `prisma migrate deploy` from the Linux container
entrypoint before starting the web service. The container must remain stateless.

On a new database, open **Rotas & Masses** and choose **Load starter
templates**. This creates the starter roles and service templates required to
add individual services. The page explains missing configuration and disables
service creation until a usable template exists.

The same setup can also be run from the terminal:

```bash
docker compose exec app npm run db:seed
```

Both paths share the same initializer. Repeating setup adds missing starter
records without overwriting existing role names, template settings, position
counts, rotas, accounts or assignments.

The **Rotas & Masses** overview is a searchable, sortable table. Select a rota name to review it or its date range to open the calendar; publication and deletion controls stay aligned in their own columns. Individual Mass positions are managed inside a rota or from its calendar. **Add Mass** is the primary action; **Custom Rota** opens an empty-draft dialog, and **Import Calendar** opens a JSON file picker (up to 4 MB), validates the file and shows the monthly breakdown before saving one unpublished rota per month. It uses the same importer and replacement protections as the terminal command. Past and closed rotas remain available in expandable sections.

## Release image and SBOM

From the repository root, use Docker and Syft to build the Linux/amd64 runner
and generate a CycloneDX 1.6 SBOM for that exact image ID:

```bash
bash deployment/scripts/build-release.sh sjhn-scheduler:release \
  deployment/artifacts/sjhn-scheduler-release.cdx.json
```

To generate an SBOM and a Grype JSON report for an existing local image, install
Docker, Syft and Grype, then run:

```bash
bash deployment/scripts/scan-image.sh sjhn-scheduler:release \
  deployment/artifacts/sjhn-scheduler-release
```

The output prefix produces `.cdx.json` and `.grype.json` files. Keep both with
the release image. The production container calls Prisma
directly on startup. For manual startup data or calendar imports in that
container, run `./node_modules/.bin/tsx prisma/seed.ts` or
`./node_modules/.bin/tsx scripts/import-calendar.ts` with the calendar file and
any importer flags.

## Adding a month of Masses

Open **Rotas & Masses → Add a New Month**. The confirmed parish defaults
are prefilled: Monday–Thursday 9:30 am, Friday 10:00 am, Saturday morning
9:30 am, Sunday Low Mass 7:30 am, and Sunday Solemn Mass 2:30 pm (3:30 pm
on the first Sunday). Review any exceptions and add the month as a draft.

Dates and times can be edited independently in the preview or after saving.
Use **Add an extra Mass** for special occasions. Add/Edit Mass and extra-Mass dialogs allow a **Liturgical Colour** and **Cotta Style** (Plain/Lace), or **Not specified**. These are saved per Mass and displayed beside its colour strip; date/time-only changes retain existing values. Extra-Mass choices survive configuration downloads and reloads without becoming recurring defaults. Date/time edits keep existing
server assignments. Re-adding an existing month preserves its services and edits.

JSON configuration can be loaded and downloaded from the UI. Regular patterns
carry forward to the next month; dated exceptions do not. See
[`monthly-mass-scheduling.md`](../docs/monthly-mass-scheduling.md) for the file
format, default rules and editing behaviour.

## Importing a liturgical calendar

The scheduler imports the canonical JSON schedule produced by Calendarium
Anglicum. It does not import the CSV or PDF. Each imported service keeps its
stable calendar source ID, local `America/Vancouver` time, liturgical title and
colour, Mass form, cotta style, and the calendar rule/override audit trail.

In the website, open **Rotas & Masses → Import Calendar**, choose the JSON file, then select **Review Calendar**. Review each month and whether it creates a new rota or replaces an unassigned import, then select **Import Rotas**. Imported rotas remain unpublished until explicitly published. The terminal workflow below remains available.

After starting the application and loading templates, validate an import first.
The container accepts the JSON through standard input, so the generated file
does not need to be copied into the image:

```bash
docker compose exec app npm run db:seed
docker compose exec -T app npm run calendar:import -- - --dry-run \
  < /path/to/schedule-sjhn-2026-2027.json
```

Then perform the import:

```bash
docker compose exec -T app npm run calendar:import -- - \
  < /path/to/schedule-sjhn-2026-2027.json
```

For this workspace, the current source file is:

```text
/home/osboxes/git/calendarium-anglicum/output/schedules/sjhn-2026-2027/schedule-sjhn-2026-2027.json
```

The importer creates a separate `GENERATED` rota for each calendar month containing Masses, named for that month and year with full-month date bounds. Each Mass remains in its parish-local month, even when its UTC instant falls in the next month. Source identifiers, colour/cotta values and provenance are preserved. Mass-form requirements become open serving positions. The dry run lists every proposed month.

A re-import reuses the same monthly rotas and preserves manually added Masses. It can replace imported Masses only while every affected rota is `DRAFT` or `GENERATED` and none of those imported Masses has assignments. The entire batch is transactional; one protected month prevents all changes. Existing imports stored as a single whole-year rota are kept intact and block re-import of that source until deliberately resolved. This prevents a corrected calendar import
from silently deleting work already assigned to servers. A rota under review or
published must be handled deliberately rather than re-imported in place.

The required template keys are `daily-mass`, `low-mass`, `sung-mass`,
`solemn-mass`, and `solemn-high-mass`. `npm run db:seed` supplies all five,
including the newly added Low Mass template.

The **Published** switch on the **Rotas & Masses** overview shows publication and private draft/review state in one control. It opens a confirmation before changing visibility; the rota review page also offers **Unpublish Rota**. Unpublish confirmation returns the rota to **Under Review** and hides its Masses from Parish Rota and My Schedule. Masses, serving assignments and availability records are retained, and administrators can continue editing or publish again. A publication timestamp guard rejects stale confirmations; successful unpublishing is audited. No notifications are sent.

The repository includes a GitHub Actions validation workflow. It runs on Ubuntu
to keep the canonical CI environment aligned with the production container.

### Names on invitations

Invitation creators are shown by their saved account name, linked adult profile name or Google name. If no personal name is recorded, the creator’s email identifies the account. In **Accounts → Create invitation**, use **Your name → Save name** once to replace that fallback on existing and future invitations. Saving a name does not change administrator access, contact details or profile links.

The **Existing accounts** header includes an instant search by name, email or linked adult server. Search ignores case and accents; multiple words narrow the results. The match count and empty state update as typing occurs, and the search field’s **X** or Escape restores the full list without reloading the page.


### Server profiles and invitations

Use **+ Server** beside **Server Administration** to add a profile in the shared dialog. Child profiles require a parent or guardian account. Adult profiles can link an existing account or choose **Link Later**; linking enables access to that server’s schedule and availability, without granting administrator access. The information icon explains the choice. Validation keeps entered values available for correction. New profiles still need qualifications before assignment.

The **All Servers** list uses the same search header, native X and Escape clearing as **Existing Accounts**. Invitations use a table with invited person, creator, status and expiry. The rightmost trash button asks for confirmation before removing an invitation; it keeps accounts and profiles.

A Next.js development warning about an effect dependency array changing size can occur after a live edit changes that array. Refresh the browser to reset the development session. The current InvitationsTable uses fixed-length dependencies; fresh-load and invitation-action browser checks produce no such warning.

### Combined account and server setup

In **Accounts → Create Invitation**, choose whether the adult will serve. **Existing Server Profile** attaches an unlinked adult profile to the invitation; **New Server** collects the server’s name and birth date and creates the profile with the invitation. Accepting the email-bound invitation connects that profile automatically, in the same transaction as account enrollment. Account-only invitations remain available for parents and administrators. Qualifications are still granted separately.

An older, unlinked account shows **Connect Your Serving Schedule** with an account-specific administrator setup link. Other parish users can copy a request containing their login email to send to the scheduler; the button does not send a message automatically. Administrators can link an existing profile on the account detail page or use **+ Server**, which preselects Adult and that account and creates the link immediately.

The account detail page groups contact/access fields separately from serving profiles and children. Panels size to their content, action buttons align right, history is collapsed, and fields/panels stack on small screens. Contact and profile-link actions provide inline results and saving feedback.

### Shared page layout

Accounts begins with the searchable list and Invitations table. **+ Invite Adult** opens a shared-format dialog; account guidance is available from the title’s information icon. Ordinary page forms share label, fieldset, spacing, control-size and action alignment rules in `globals.css`. Use `.form-fields-two` and `.field-full` for responsive field groups. Content grids size panels independently; summary statistics are the exception. Household settings puts date-specific changes before the collapsed usual-weekly rules. See [the layout audit](../docs/ui-layout-audit.md) for reviewed areas and browser coverage.

After creating an invitation, **Copy Link** copies its complete URL. Success is announced beside the field. If clipboard access is blocked, the field is focused and selected for manual copying. The shared `CopyLink` component handles this behavior and responsive layout.


### Google sign-in configuration

The Google button is displayed only when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` contain configured credentials rather than empty/example values. This is a configuration check, not verification that Google still recognizes the client. Google’s **401 invalid_client** indicates a client configuration problem, not an invitation or server-profile problem.

To enable actual Google sign-in:

1. Create an OAuth client of type **Web application** in Google Cloud. Set its authorized redirect URI to `http://localhost:3000/api/auth/callback/google` for local use, and use the actual HTTPS origin for deployment.
2. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `scheduler-app/.env`. Compose forwards these variables to the app container.
3. Run `docker compose up -d --no-deps app` to recreate the app with the new environment. No image rebuild is needed for credential changes.

See the [Auth.js Google provider setup](https://authjs.dev/getting-started/providers/google) and [Google OAuth error guidance](https://developers.google.com/identity/oauth2/web/guides/error).

Invitation pages offer **Switch Account** when a different person is signed in. Signing out through that action returns to the same invitation. Google sign-in requests an account chooser; Local Preview instead offers the invitation’s email and token. Wrong-email, cancelled, expired and already-used invitations cannot enroll an account. Local invitation acceptance is disabled in production. Logout returns to the compact `/signin` page; the public rota is accessible separately.

### Serving-page availability and settings

**I Can’t Serve This Mass** first opens a confirmation dialog for that household member. Choose a qualified, available replacement who has agreed to cover the role, or **No replacement arranged**. An agreed replacement takes over the exact position atomically; without one, the assignment remains marked **Unavailable** with **Undo** for its Mass-only flag. Cancelling the dialog changes nothing. Success is announced to assistive technology without a separate saved-message panel. When no replacement is selected, existing assignments remain until the scheduler arranges a replacement; the Mass administration page highlights unavailable assignees and prevents assigning an unavailable person. Other Masses on the same date are unaffected.

**Mark Dates Unavailable** in the page heading opens the shared date/range dialog. Both dates stay visible and notes are optional. These blocks apply to every Mass on the selected dates. Existing day/range records remain unchanged; **Manage Dates** leads to their controls. Undoing a Mass-only flag never removes a separate date block.

Mass-only availability uses the internal `setMassUnavailability` server action and the `ServiceUnavailability` database table, uniquely keyed by profile and Mass. Apply migrations with `npm run db:deploy` and regenerate Prisma with `npm run db:generate` when deploying this change. Ownership and published-Mass checks run on the server; writes are idempotent, audited and serialized with assignment changes. No existing public REST endpoint changes are required.

Contact details and recurring weekly availability are available through **My Household** in the sidebar or mobile Menu. My Schedule omits a duplicate settings button. Sidebar and calendar links provide immediate pending feedback, and Household & Settings has its own loading boundary.

Mutating dialogs share `busyDialogProps`: native close requests and Escape are blocked while saving, in addition to disabling close/cancel controls. This accounts for [native cancel events that may be non-cancelable](https://html.spec.whatwg.org/multipage/interactive-elements.html#dialog-close-watcher).

### Mass administration

The Mass page keeps its name, parish date/time and **Edit Mass** action together. Previous Mass / Next Mass controls sit beside the calendar return link and visit every Mass in the rota in date/time order, including additional Masses on the same day. Equal start times use a stable ID order. **Edit Mass** opens the shared dialog with independent date/time fields, Cancel/X, progress feedback and assignment preservation.

**Altar Servers** uses aligned Position, Server and Actions columns, stacking on mobile. Each person’s name appears in the selector rather than being repeated beside it. Save is enabled only after a selection changes. **Unassign** removes the assignment without deleting the person, and row feedback/focus remain after the action. Unavailable candidates are identified in the options; when everyone is already assigned, direct links lead to their current positions. A lack of qualified people leads to **Review Qualifications**.

The staffing count/badge belongs to the altar-server panel. **Clergy** is separate and starts collapsed unless someone is assigned. Existing qualification, one-position-per-Mass and clergy-exclusion rules remain unchanged. Assignment guidance is available from the information icon beside Altar Servers.

Assignment Save/Assign actions stay disabled until a different eligible person is selected. Reverting the selection disables the action again. Disabled actions use a normal cursor; only buttons marked `aria-busy="true"` use a progress cursor. Save tooltips explain the current state, and submission provides a spinner until completion.


### Shared rota calendar

Parish and administration calendars use `RotaCalendar`, with a Monday–Sunday month grid on large screens and a chronological agenda at narrower widths. Parish Rota combines all published rotas, so an imported year-long rota cannot hide Masses in an overlapping monthly rota. Administration combines all active rotas; closed rotas remain available from Rotas & Masses for review. The centered month/year picker and Previous/Next controls change dates without retaining a hidden rota filter. Existing rota links choose an initial month only. The admin status beside the month reflects that month’s active rotas: one rota shows its status, while overlapping rotas use a compact count that opens a named status list. Every calendar status pill links to its rota review page. Status tooltips separate the state, visibility summary and brief guidance. Each Mass retains its original rota and assignments. Multiple Masses retain their time order and the shared staffing badges. Month navigation includes pending feedback; the public view only exposes published rotas and retains existing sign-in requirements for assignments. Calendar-month helpers generate only the weeks needed and handle year boundaries.

Signed-in users see a calendar-check icon on dates they serve and a compact person icon beside their visible serving role on each assigned Mass. Role labels wrap when needed; no expansion or hover is required. The lookup matches only the signed-in adult’s linked profile and assigned slots. Other Masses and other people’s assignments are not marked as the user’s own.

**This Month** in the shared calendar toolbar returns to the current parish-local month and clears stale rota/Mass/day selections. It remains available on phone layouts and uses shared loading feedback.


### Volunteering and withdrawing

Shortage circles on persisted Masses are buttons opening a shared volunteer dialog. An active signed-in adult with a linked profile can choose only an unfilled, active, qualified altar-server position at an upcoming published Mass. Existing assignments and Mass/day unavailability block volunteering; clergy roles are excluded. Confirming assigns the position immediately and refreshes schedules and vacancy counts. Server-side checks and the shared Mass row lock prevent duplicate roles and overwriting another assignment. Preview-only badges remain informational.

The person-minus icon beside a calendar serving role opens a withdrawal confirmation. It removes only that signed-in adult’s confirmed assignment for the selected upcoming published Mass and reopens the position. It preserves other assignments and existing availability records. Ownership, the expected assignment ID and current Mass state are checked within the transaction; both actions are audited. The date/Mass unavailable controls remain available for recording availability separately.

Floating help uses one mouse-transparent fixed tooltip, including rota visibility help. Tooltips are rendered in the active dialog layer when necessary, without opening hover popovers or changing native title attributes. Native links, buttons and disclosures retain stable pointer cursors; editable fields retain their text cursor.


### Agreed replacements and Undo

The withdrawal dialog offers an optional qualified/available replacement and requires confirmation that the person has agreed. Confirming transfers the exact position immediately; stale or invalid choices preserve the original assignment. Without a replacement, the calendar shows **Withdrawn · Role** and **Undo** until that position is filled. Undo survives reloads and is permanently closed by any subsequent fill, including scheduler assignments. Clearing a filled position later does not bring the old Undo back. The visible calendar checks Undo status every 15 seconds and when focus returns; restoration always revalidates on the server.

The `AssignmentWithdrawal` migration stores these opportunities. Deploy with `npm run db:deploy` and regenerate the client with `npm run db:generate`. Run `npx tsx scripts/test-withdrawal-actions.ts` only with `DATABASE_URL` pointing to a migrated isolated database whose name ends in `_test`. The integration script rejects other database names and removes its fixtures after checking eligibility, agreement, atomicity, durable Undo and concurrency.

Phone agendas default to Sundays, with **Show All Days** to reveal weekday/holy-day Masses. Conditional guidance points out personal assignments or Undo actions on hidden days. Desktop calendars show every day. **Go To This Month** is an explicit navigation link and appears only when the displayed month differs from the current parish-local month.

The phone day filter follows the checkbox’s native checked state for both labels and CSS visibility, so it works before hydration. Personal serving markers are green; Today uses brand navy. Withdrawal actions are outlined icon buttons. **Return To Current Month** appears only away from the current month and occupies a separate phone toolbar row. Undo progress uses a fixed-size, non-shrinking shared ring with accessible restoring text.

Single-select dropdowns use shared CSS for chevron artwork, dimensions and symmetric content/arrow edge insets. Change `--control-inline-padding` in `globals.css` to adjust the inset consistently. Native menus/keyboard behavior and forced-colour fallback are retained.


### Torchbearer pairs

On Mass administration, Torchbearers has **Add Two Torchbearers** for two-position Masses and **Remove Extra Pair** for four-position Masses. The removal dialog lists affected assignments and preserves the first pair and other roles. Only complete 2↔4 changes are accepted; stale confirmations and closed rotas are rejected. Retired slots are omitted from visible position lists, volunteer choices and Undo, and vacancy badges use the selected active pair count. Date/time edits preserve it. Run `npx tsx scripts/test-torchbearer-pairs.ts` against a migrated isolated database ending in `_test` for mutation/concurrency regression checks.

Accordion motion diagnostics (development only): append `?debugAccordions=1` to an affected page (or `&debugAccordions=1` when it already has query parameters), reload, and click an accordion normally. Filter the browser console for `[Guild accordion]`. Each click records the motion preference, computed transition timing, transition events, per-frame angles and whether the icon stayed mounted. Diagnostics are disabled without the query flag and are not rendered in production.

The development compose override sets `NODE_OPTIONS=--max-old-space-size=6144` by default for the local 8GiB Docker VM. `SCHEDULER_DEV_HEAP_MB` can override this budget. Inactive development page entries are retained for two minutes, with eight recent pages buffered to avoid repeated compilation during sidebar navigation. This retains compiled code rather than schedule data; a first visit can still compile a route. Apply a changed budget with `docker compose up -d --no-deps app`. This recreates the app container without recreating PostgreSQL. A shared page error boundary provides a reload action if a streamed page request is interrupted.


Dialog footer actions share the available width equally through `.app-dialog .dialog-actions`, including on phones. Cancel precedes the primary action; page forms retain compact actions. On My Schedule, cards show the date first, then serving roles, then Mass time and remaining details, with shared left alignment, separate from availability controls.


Public shortage badges retain the chosen Mass through sign-in via a validated `/volunteer/[id]` return destination. The focused page displays the date/time, feast/Mass title, rank, liturgical colour, cotta and currently assigned servers before offering eligible roles. An already-assigned adult can use the same withdrawal/replacement/Undo control as the public calendar. The calendar badge legend sits below the calendar with an explicit volunteering instruction for each badge colour.

My Schedule groups assignments into navy keyboard-accessible accordions for This Week, Next Week and Later Assignments. Both week ranges follow parish-local Monday–Sunday dates; later assignments begin after next Sunday. This/next week start expanded, later assignments collapsed. Every Mass reserves the same colour-strip inset, even without a specified colour.

The rota list and rota review page reuse the same publication switch, displaying Published or Unpublished. Draft, Generated and Under Review are all represented as Unpublished, with workflow detail in the tooltip. Archived, Cancelled and Replaced remain explicit read-only closed states. Its state-specific tooltip explains parish visibility, private workflow status and the next action; supporting descriptions remain available to assistive technology. Confirmation is required before the saved state changes.

Rota heading actions are ordered Import Calendar, Custom Rota, Add Mass, then Add a New Month in one responsive action group. Both Add actions use the burgundy primary style. The Invitations table uses the same search header as Existing Accounts, filtering by invited name/email, creator, status and expiry date.


Administrators can use Delete Rota on any rota overview or review page, including published and closed rotas. The confirmation shows the Mass and assignment counts, explains published visibility and retained account/profile data, and requires the exact word `delete` before Delete becomes enabled. The server validates the same confirmation and rejects changed rota versions/counts under database locks. Deletion removes Masses, slots, assignments and Mass-specific availability/withdrawal records, retains accounts/profiles/qualifications/whole-day blocks and an audit event, and cannot be undone. Run `npx tsx scripts/test-rota-deletion.ts` only against a migrated isolated database ending in `_test`.

On editable rotas, administrators can delete an individual Mass from its details page or its saved rota row. The confirmation lists affected assignments and Mass-specific availability and withdrawal records. A published Mass or one with related records requires typing `delete`. Run `npx tsx scripts/test-mass-deletion.ts` only against a migrated isolated database ending in `_test`.


Mass administration exposes an inline Liturgical Details editor above Altar Servers. Choose colour and cotta, then Save Liturgical Details; Reset discards unsaved choices. Only those two fields change, and closed rotas show read-only controls. The team assignment summary uses the same staffing-policy total as the badge, with bishop-specific duties and clergy counted separately.

The Guild navigation loader uses the approved medal with circular animation on a page-wide ivory scrim, without a rectangular panel border, background or shadow. Reduced-motion settings suppress the ring animation.


The shared Guild header fills the available viewport width while its inner content and all page layouts use one shared width calculation. The browser's scrollbar width is measured once and observed for changes, supporting classic and overlay scrollbars without a fixed platform-specific width. This reserves content alignment space without leaving a blank stripe in the burgundy header on short pages. The exact approved artwork, background texture and responsive layout are preserved.


Rota review places the shared Add Mass dialog action and publication switch at the upper right, with typed-confirmation Delete Rota after the Mass list. Its editor shows the shared liturgical colour strip and colour/cotta metadata; rows without colours retain the same alignment. The inline creation form and extra-Mass anchor are removed.

Rota date fields show a weekday-inclusive, day-first written date (Sunday, 6 December 2026), shortened on phone widths (Sun, 6 Dec 2026). They retain a single shared date parser/formatter and canonical ISO values. Typing a changed day automatically recomputes its weekday; calendar selection, date limits and assignment preservation remain intact. The duplicate readable date label is omitted in this mode. The save bar groups unsaved-change status and the publication warning beside Save Changes, including on phones. Publication tooltips share the structured state/visibility/guidance/action presentation across overview and detail pages.


The rota overview uses a shared table ordered by start date: review-linked rota name, calendar-linked dates, publication control, and Delete action. Name, Calendar and Publication headings toggle ascending/descending sorting with an accessible active-sort indicator; calendar order is the default and search preserves the selected sort. Current & Upcoming includes the shared search header for names, dates and publication status; filtering preserves calendar order and exact Published/Unpublished queries remain distinct. Narrow screens scroll within the table with the rota name column fixed in view. Past and closed rotas remain in collapsed sections in reverse calendar order. Summary statistics are omitted. Individual rota titles also link to the calendar. Colour/cotta details sit below each row's date control; duplicate time helper text is omitted. The editing toolbar aligns Delete left and Save right, with status before Save (above the equal-width actions on phones). Independent forms preserve safe deletion and normal Save submission.

Add Mass confirmations appear in the shared page-level live notice area below each heading. Open Mass uses immediate route-loading feedback, and creating a Mass keeps heading action geometry unchanged. The loading arcs use brand navy on the inner ring’s base segments and soft cream on the outer arc. Sidebar/footer branding repeats and redundant rota page instructions are omitted.


The server administration directory uses a sortable qualification matrix with linked server names, Last served dates and one text-free checkbox column per qualification. Deacon and Subdeacon are the final two columns. Assignments, Type, Status and Celebrant columns are omitted. Selecting a qualification header sorts qualified/unqualified servers; toggling a checkbox saves immediately with per-cell saving guards and shared live feedback. The administrator-only transaction records an audit event, rejects stale changes and preserves Mass assignments. Last served is the latest past assigned Mass regardless of publication status, excluding cancelled/replaced rotas, cancelled slots and Mass-only or whole-day unavailability; it uses parish-local dates and is based on assignments rather than attendance. Empty histories sort last in either direction. It shares navy headings, cream row highlights and contained responsive scrolling with rota tables. The name column remains visible while scrolling; profile links provide immediate loading feedback. Server/rota search counts sit beside their filter fields.


Qualification/history fixture verification requires an empty isolated database whose name ends in `_test`. Run `npx tsx scripts/test-qualification-matrix.ts`, then `npx tsx scripts/test-server-history.ts` against that database. These scripts create only test accounts/rotas and must never target the shared parish database.


Add Server uses large Day/Month/Year birth-date fields instead of a compact calendar popup, with 48px controls, direct numeric year/day entry and canonical ISO submission. The Server Qualifications heading includes an accessible information icon whose structured guidance appears on hover, focus or tap; the former How Qualifications Work card is removed.


Add Server groups names, birth date/profile type, and account access into aligned responsive sections. Account detail/profile-link forms dispatch controlled saves in transitions to prevent native resets restoring old dropdown values; both use shared spinner spacing. The Guild header medal has a bounded 160px HTML fallback so temporary stylesheet replacement cannot expose its original 1122px canvas; normal responsive CSS sizing is preserved.


Server table help uses structured non-interactive tooltips for column sorting, profile links and qualification state/actions, with full accessible role names and keyboard support. The root tooltip handler cancels stale exit timers before scheduling the next hover target. Existing Accounts and Invitations use the shared administration table primitives (`.admin-data-table`, `.admin-table-scroll`, `.admin-table-name-link`) for navy headers, cream row highlights, borders, sticky names, scroll containment and blue links. Account columns separate email/access/profile/managed-child counts; invitation columns include creation/expiry dates, status, creator and existing actions. Both live result counts sit immediately left of their independent search fields.

Frontend maintenance: `/admin` redirects to Rotas & Masses; the Overview screen and obsolete frontend styles/helpers are removed. Administration tables and sortable headers share components, controlled saves share their dispatch helper, and validation, date/time and staffing values use named shared definitions. Accordions share a plus-to-× indicator with native keyboard behavior and reduced-motion support. Button spinners use the supplied circular-plus SVG through one colour-inheriting CSS mask, preserving existing sizes and spacing.
Accordion drawers animate native content height in browsers supporting `::details-content` and intrinsic-size interpolation, with native disclosure as the fallback. Desktop navigation collapses to an accessible icon rail using the same animated +/× control as the phone Menu; the branded header remains stable. Both behaviors respect reduced-motion preferences.

Shared UI motion uses CSS timing/easing tokens and `src/lib/ui-motion.ts` for imperative effects. Dialogs and popovers retain native top-layer semantics; `afterDialogExit` delays conditional cleanup until exit finishes. Save feedback, incoming calendar months and shared table bodies animate without delaying navigation or resetting forms. Publication thumbs, tooltips and button paint states share reduced-motion support; imperative effects also cancel if that preference changes while running.

Current UI conventions: field examples come from input-placeholders.ts, the Delete Rota confirmation hint is delete, and shared date/time controls retain explicit labels and format guidance. Text links use restrained underline motion; sidebar actions share one interaction palette and compact Admin section label. Auth panels center across the whole page, including the measured header, and remain safely below the header and scrollable on short screens. Canonical website insignia live in src/assets/branding; shared icon artwork lives in src/assets/icons and ButtonSpinner supplies the common mask asset.


Month selection uses `MonthPicker` in both calendar navigation and new-month setup. It provides a shared month/year dialog with touch-sized controls, keyboard navigation and focus return; the calendar only enables available months. New-month defaults use navy accordion headers, and the sticky footer groups the Mass count with save actions and offers Undo Removal after a local preview removal. `TrashButton` supplies consistent icon actions for rota deletion, invitations, preview Mass removal and whole-day unavailability removal. Calendar withdrawal uses the shared navy secondary feedback palette; staffing badges use a severity-tinted circular halo while their transparent touch target stays flat.

Mark Dates Unavailable uses the shared large date calendar for both ends of the range. End dates cannot precede the start; changing a single-day block's start keeps it a single day. Trash icon controls inherit the same quiet-button secondary rest/hover/pressed styles as text actions, with only their square touch target and icon geometry defined separately.

Button feedback uses the root `ButtonRipples` component for native buttons and button-styled links. Pointer/touch ripples start at the contact point; keyboard and assistive-technology activation starts at the center. The clipped decoration inherits the control's text color, so primary actions receive a light ripple and secondary actions a ripple in their text colour. The shared 420ms motion token and opacity token keep the effect restrained. It does not delay actions, change hit targets, clip focus rings or add accessible content. Disabled/busy controls, badge counters and switches keep their existing behavior, and reduced-motion preferences suppress/cancel the effect. Animation, observer and event-listener cleanup remain centralized, including pending-label replacements.

Primary actions share one CSS foundation across native buttons and button-styled links: approved burgundy/white palette, Source Sans 3 600, minimal corner radius, common spacing and touch target. `serving-button` adds layout only; its former separate hover palette and secondary variant have been removed. Use `quiet-button` for secondary variants. Specialized navigation, calendar and table controls retain their dedicated layout. Dialog openers receive the same ripple as dialog actions, but a quick activation immediately places the dialog/scrim over the opener; opening is never delayed to finish decoration.


Calendar secondary actions use `quiet-button-navy`, which changes the shared secondary ink variables while retaining the same cream hover/pressed surfaces; calendar withdrawal and month-picker year arrows never switch to primary burgundy. Scope-filter links use the shared ripple handler and retain a navy selected-hover state. Ripple visibility uses a small initial disc with tint held during expansion before fading, so fast dialog opening does not consume its faintest frames. Month trigger alignment is independent of appended decorative children. Household date-specific availability uses the same `TrashButton` as schedule removal. New-month preview rows omit repeated date/time and generated status captions while preserving editable values, metadata and liturgical details; responsive weekday formatting is shared with rota editing.


All time entry now uses `TimeField`: a readable 48px field with a 44px clock trigger, explicit labels and controlled/uncontrolled value support. Every clock opens the same app-styled dialog with large numeric hour/minute entry and AM/PM buttons. Keyboard entry accepts 12-hour or 24-hour times; no browser-native time popup remains. Values and server field names remain in HH:mm form. Month defaults, preview/editing, extra/add/edit Mass dialogs and weekly availability use this same implementation, with shared time-column sizing. `MassRowActions` aligns preview trash and secondary Serving Positions links with the control row rather than the full labelled field block. Status-pill feedback is clipped to the pill itself while keeping its larger hit target. Sidebar links and Sign out share icon/label markup and explicit start alignment to preserve icon positions and collapsed text clipping.


Custom Rota date ranges use the shared large calendar controls. Status pills tune the shared ripple's starting size and expansion easing for their smaller surface, making the circle visibly grow while preserving status colours and immediate navigation. Shared sticky-footer spacing aligns month and rota actions with the surrounding panel edges. Time-entry parsing/validation is centralized in time-input.ts, including noon/midnight, optional blanks and range checks; choosing presets clears stale validity without marking unchanged values as edits.

**Help** in the signed-in sidebar provides the parish's server resource website, Basics and Roles PDFs, and thurifer guide. Resource URLs live in `src/lib/server-resources.ts`; `ExternalResourceLink` opens references safely in another tab, preserving schedule context. Thurifer assignments on My Schedule use the same guide URL.

All add-circle button spinners use `ButtonSpinner` and the single `button-spin` keyframe. `--motion-button-spin` controls the shared rotation period (3200ms); reduced-motion preferences suppress rotation. Import review displays a Reload Page recovery action after a 15-second delay, only while checking without saving changes.

Reload Page actions share `ReloadPageButton`: show the pending label, shared spinner and disabled state before starting a full document reload. Publication switches reserve the actual font width of the longer Unpublished label, keeping both states aligned without a fixed pixel width.

Review safeguards: Mass creation and date/name/form edits share the parent rota lock before duplicate checks. Invitation cancellation and acceptance use competing conditional writes with transactional audit events. Last served excludes Mass-only and whole-day unavailability using the Mass’s parish-local date; it remains an assignment history, not an attendance register.

Ordinary text-entry forms share `TextField`: persistent labels float slightly within their reserved row, focus styling leaves controls stationary, contextual hints fade into reserved space, and decorative examples slide a short distance aside on focus. The native placeholder remains available as the accessible/no-CSS fallback; the decorative copy is pointer-inert and hidden from assistive technology. Input values, autocomplete and validation stay native. Specialized date/time, birth-date and search controls retain their dedicated layouts. Reduced-motion preferences suppress movement and transitions; forced-colors mode restores native placeholders.

`FormFeedback` reserves a consistent message row with persistent error/status live regions and shared `animateUi` fades. Errors and confirmations remain visible until replaced; existing save feedback also fades non-hidden status messages. The approved medal is `src/assets/branding/saint-stephen-medal.avif`, shared by the header and loading screen without duplicate insignia assets.

`TextField` also supports native text areas with `multiline`, retaining rows, maximum length, multiline values and vertical resizing. Shared search headers use its `hideLabel` mode: accessible labels stay hidden, search icons remain fixed, and the same focus and slide-away placeholder effects apply. Placeholder text aligns with the first line of multiline entry and uses the search control's text inset. Switch thumbs use shared `.switch-thumb` styling for a decorative + when on and − when off, with a reduced-motion-aware stroke transition tied to the confirmed `aria-checked` state.

Shared placeholders return when a focused field is cleared, including native search clearing and controlled Escape resets. A fresh focus still plays the slide-away effect. This behavior lives in TextField and the shared placeholder CSS rather than individual search implementations.

All checkbox controls use `Checkbox`, preserving a native input for keyboard focus, validation, labels, form submission and saving state. Its decorative continuous SVG path draws the tick and then traces the square border. Unchecking erases along the same path direction. `--motion-checkbox` owns the duration through `animateUi`; initial states remain settled, failed saves restore the real state, and reduced-motion changes cancel active traces. Controls retain 44px hit targets; forced-colors mode displays the native checkbox. Calendar day visibility, one-off Mass exceptions, replacement agreement and qualification cells share this implementation.

Position-assignment forms preserve unsaved selections when another position is saved or cleared. Only a change to a row's own saved assignee resynchronizes its selection. Assign/Save/Unassign dispatch through the shared controlled-form helper, avoiding managed native form resets; eligibility and duplicate-assignment guards still update from refreshed server data.

Assignment actions reserve pending label/spinner width through `PendingButtonContent` (also shared by Reload Page). Save, profile navigation and Unassign stay in a single action row while requests are pending. The action column allows intrinsic content width; phone layouts use compact typography/spacing while retaining 44px targets. Profile links retain their icon during pending navigation.

Shared field focus distinguishes populated/autofilled labels from their resting raised position, so saved contact values receive a visible focus lift too. Ordinary text entry, read-only copy links and typed-delete confirmation use TextField; specialized date/time/birth-date controls keep their dedicated layouts. Date-calendar navigation uses the shared navy secondary-button styling, including the shared muted disabled state at range boundaries.

Telephone inputs share PhoneField and the libphonenumber-js-backed formatPhoneNumber helper. Canadian/NANP numbers display nationally; explicit international prefixes and foreign dialing prefixes display with the country code. Existing values format on display and edits format on blur, preserving raw typing/caret behavior, incomplete entries and extensions. Both controlled administrator forms and default-value settings/enrollment fields retain the TextField animations, telephone keyboard and autocomplete semantics. Formatting does not modify stored parish records until an existing contact form is saved.

The header coat of arms links to https://sjhn.ordinariate.ca/ using ExternalResourceLink. It preserves the approved artwork and responsive geometry, announces the new tab, uses safe external-link attributes and provides a visible keyboard focus ring.
