# UI layout review — 16 November 2026

The review covered every current page template and shared form component. Branding, the approved header artwork, staffing badges and existing scheduling data were preserved.

| Area | Findings and changes |
| --- | --- |
| Accounts overview | Removed the oversized invitation/access cards. Existing accounts and invitations are visible first. A right-aligned **+ Invite Adult** opens the shared dialog. Account guidance lives in the title information popover. |
| Invitation form | Stacked labels, borderless fieldsets, responsive name columns, compact submit action, email focus, optional collapsed sender-name settings, and shared X. Submission disables controls and shows progress; success closes the dialog and focuses the created-link heading. |
| Shared page forms | Canonical `.form` rules in `globals.css` set field spacing, labels above controls, minimum 44px controls, full-width fields and compact right-aligned actions. Specialized Mass/date/search layouts retain their own structure. |
| Content grids | Ordinary panels align to their contents instead of stretching to the tallest sibling. Comparable overview statistics retain equal-height tiles. Metadata wraps within narrow panels. |
| Server details | Profile and qualifications use readable columns, stacking on mobile; contact follows. Removed repeated phone values and qualification abbreviations. Status has an accessible label, and dates use the shared parish format. |
| Household settings | Removed duplicate contact values and the repeated schedule preview. Date-specific availability appears before the collapsed weekly rules. Weekly controls use aligned rows, Monday–Sunday order and a narrow-screen stack. Unlinked setup has direct actions without nested cards or an empty Availability panel. |
| Rota, Mass and calendar pages | Checked list, month creation, month editing, Mass positions and calendar layouts. Shared form fixes also apply to empty-rota forms; calendar rota labels now stack above their controls. |
| Public/enrollment pages | Reviewed sign-in, public rota, enrollment and unavailable-invitation templates. Local sign-in and invitation acceptance use the shared form layout. Legacy administration URLs redirect to Accounts. |

## Validation

- 44 administrator route/viewport combinations at 1440px and 393px: no page overflow, off-screen controls or application-error pages.
- 21 server/family/public combinations at 1440px, 393px and 320px: no page overflow or off-screen controls.
- Invitation account-only, existing-server and new-server form layouts checked on desktop/mobile, with screenshots inspected.
- A temporary new-server invitation verified email autofocus, X cancellation, pending feedback, saving, dialog dismissal and result focus. Original database records were unchanged after cleanup.
- Expanded weekly rules checked separately at 1440px, 393px and 320px, including readable time controls and unchanged weekday values (Monday=1 through Sunday=0).
- TypeScript and whitespace checks passed.

Browser coverage uses the locally available records and states; it does not represent every possible account or schedule dataset. Calendar and invitation tables deliberately retain contained horizontal scrolling where necessary.

## Sign-in follow-up

The signed-out landing screenshot exposed a separate sign-in layout problem. `/signin` now uses a compact centered panel, with Local Preview separated from configured Google sign-in. The public rota links to this page rather than launching Google directly. Logout returns to sign-in. Invitation pages use the same compact layout and keep the invitation URL when switching identities.

Runtime inspection confirmed Google credentials were absent from the app container. Unconfigured Google sign-in is no longer offered; actual Google authentication requires the documented client setup. An end-to-end temporary invitation test covered wrong-account switching, wrong-email rejection, local acceptance, profile linking, non-administrator permissions, reused-link rejection, subsequent local login and 320/393/1440px layouts. Original records were unchanged after cleanup. Production guards and Google configuration checks are covered by regression tests.

## Serving-page action follow-up

The settings action now has a secondary-button appearance with `LoadingLink` pending feedback and a Household & Settings loading boundary. The availability action opens a shared native dialog instead of expanding a disclosure. Start/end dates and optional notes stay visible; a same-day end follows changes to the start. Individual Mass actions were subsequently separated from this date/range dialog (see the Mass-only update below).

Temporary browser fixtures verified date validation with retained values, single-day defaults, inclusive range saving, pending close guards, focus return, refreshed unavailable-date lists, household selection and 320/393/1440px sizing. A delayed settings request verified visible progress before navigation completed. Investigation also corrected a pre-existing confirmation-message bug: the string `"false"` had incorrectly selected the “Available dates saved” message, although the record itself was stored as unavailable. TypeScript and whitespace checks passed; original data was unchanged after cleanup.

## Mass administration follow-up — 17 November 2026

Replaced the oversized edit disclosure and repeated calendar navigation with a compact Mass header, a shared **Edit Mass** dialog, and a single navigation strip. Altar-server rows align Position / Server / Actions; names and labels are no longer repeated outside their controls. Save remains disabled until a selection changes, and Unassign has persistent row feedback. Keyboard focus returns to the position control after mutations. Clergy is a separate disclosure, collapsed when unassigned; server staffing badges remain governed by the canonical policy.

Temporary browser fixtures verified duplicate-assignment rejection, assignment through the external form-associated action button, pending feedback, unassignment and persistent feedback, Mass name/time editing with assignments retained, locked Mass form, dialog cancellation and 320/393/900/1440px bounds. A real all-qualified-people-already-assigned case was checked read-only after fixture cleanup. TypeScript and whitespace checks passed; original Masses, profiles and assignments were unchanged.

## Assignment Save state follow-up

Removed the global busy cursor from ordinary disabled buttons. An unchanged or reverted assignment selection keeps Save neutral and disabled, with a normal cursor and an explanatory tooltip. A different eligible selection enables the primary action. Progress cursor, spinner and Saving feedback occur only after submission. Candidate eligibility is checked alongside the changed-selection state, and the server still validates qualifications and duplicate assignments.

Temporary browser fixtures verified unchanged, changed, reverted, hovering, submitting and saved states, including confirming that hover did not write an assignment. TypeScript passed and original records were unchanged after cleanup.


### Mass-only availability update

Assignment rows now use a direct **I Can’t Serve This Mass** action, compact persistent **Unavailable** state, and **Undo**. The redundant saved-message panel and repeated unavailable action are removed. A short replacement reminder explains why the assignment stays visible. Existing whole-day blocks are labelled **Whole Day** and offer **Manage Dates**; undoing a Mass flag preserves those blocks.

Temporary browser/database fixtures verified same-day Mass isolation, direct submission without a dialog, pending/refreshed state, Undo, assignment retention, scheduler warnings, authorization, idempotency and unpublished-Mass rejection. Layout checks passed at 1440, 393 and 320 pixels with no horizontal overflow. All fixtures were removed and original account/profile/rota/assignment/date-block records were unchanged. TypeScript and all 46 library tests passed.


### Stable hover cursors

The shared help tooltip and its top-layer backdrop ignore pointer events. This prevents help text from taking hover/click ownership from links or editable fields when viewport-edge placement overlaps a control. Pointer-exit and Escape dismissal remain supported. Browser checks covered Manage Dates hover and navigation, text-field cursor stability under forced overlap, and tooltip dismissal; no application records were changed.


### Availability navigation

Removed the redundant Availability sidebar item (including the shared mobile menu). It linked to the obsolete `/account#availability` anchor rather than a separate page. Mass-only and whole-day controls remain on My Schedule; date/range and recurring weekly controls remain in My Household. No distinct availability workflow required another navigation destination.


### Branded rota calendar

Public and administration calendars now share `RotaCalendar` and calendar-month helpers. The approved navy weekday header, ivory Mass entries, burgundy actions, fine borders and Source Sans typography replace the legacy neutral/teal treatment. A single month toolbar provides 44px previous/next controls with pending feedback. Desktop shows only the complete Monday–Sunday weeks needed; small screens use a dated agenda without horizontal scrolling. Every Mass remains in time order, including multiple Masses on one day, with canonical staffing circles and a short key. Today and selected dates have explicit treatments; empty months show a useful message. Public assignment links now target their detail section.

Browser checks verified public/admin rendering, both directions across a year boundary, December’s five-week grid, preservation of all Masses and no overflow at 1440/1024/393/320px. Desktop and phone screenshots were reviewed. TypeScript and calendar regression tests passed. No scheduling records changed.


### Personal calendar assignments

The shared calendar now identifies the signed-in adult’s assigned dates with a calendar-check icon and marks the specific Mass with a burgundy border and compact **You’re Serving** disclosure. The role is available in a hover/focus tooltip and through native click/tap/keyboard expansion; no role details depend solely on hover. Staffing circles remain separate. Only actual ASSIGNED slots for the linked adult account are marked; other accounts and anonymous visitors receive no personal markers. Existing published/draft access boundaries remain unchanged.

Temporary database/browser checks passed for account isolation, multiple same-day Masses, keyboard disclosure, ordinary/admin/anonymous views and 1440/393/320px layouts; TypeScript passed. The published January 2035 test rota was briefly visible in the shared calendar during testing, then removed along with all temporary records. Original data was preserved. Further fixture tests must run against an isolated database.


### Return to the current month

Both calendar views provide a visible **This Month** secondary action beside the month heading. It uses parish local time, shared pending feedback and a 44px target. The reset URL clears stale rota, selected Mass and selected-day parameters; administration selects a current-month rota when one exists. At narrow widths the action stacks beneath the month heading while previous/next remain on either side. If no Masses are listed for the current month, the calendar still shows the correct month and its existing empty-state message.

Read-only browser checks passed for recovery from January 2035 with stale rota/Mass/day parameters, both calendar views and 1440/393/320px widths. Phone layout reviewed; no horizontal overflow. TypeScript and whitespace checks passed. No fixtures or application records were created.


### Visible personal role labels

Replaced the expandable **You’re Serving** row with the shared person icon and an immediately visible assigned-role label. The compact row wraps long roles and retains a screen-reader prefix identifying the role as the user’s own. The date marker and distinct staffing circles remain. No expansion or hover is needed. TypeScript passed; verification uses existing records only.


### Actionable staffing circles, withdrawal and stable global help

Numbered staffing circles on saved Masses now have transparent 44px button targets around the small visible circle. They open a single shared volunteer dialog rather than following a surrounding Mass link. Calendar and list markup keeps badges outside links. Role choices contain only the signed-in adult’s qualified OPEN positions at upcoming published Masses. Invalid or stale submissions retain feedback in the dialog; successful volunteering refreshes the user’s role and staffing counts.

A person-minus action beside the calendar role opens shared-format withdrawal confirmation with safe Cancel focus, top-right X, progress and close guards. It verifies ownership and the expected assignment before removing that assignment and reopening the position. Other assignments and availability records remain. Both dialogs share loading, retry, stale-request protection and focus restoration through `useMassActionDialog`. An observed delayed native close event after immediate reopening is ignored, preventing it from invalidating the new request.

The global tooltip no longer opens hover popovers or modifies native title attributes. A mouse-transparent fixed portal is placed inside the active dialog layer when necessary. Rota-state information now uses this same implementation. Explicit control cursors remain stable across icons/text; editable fields keep their text cursor. Escape, pointer exit and input dismiss help.

TypeScript and all 48 library tests passed. Separate `scheduler_volunteer_test` data and an app on port 3001 were used for race/ownership/eligibility and browser checks; no fixtures entered the shared calendar. Tests covered two volunteers targeting one slot, qualified-only role selection, already-assigned/unavailable/inactive/unlinked and unpublished/past cases, withdrawal Cancel/confirm/stale/foreign checks, preservation of another assignment, focus return, rapid reopen and 1440/393/320px modal layouts. Hover tests sampled badge and text-field cursors while help was displayed and overlapping a field. Phone withdrawal layout was visually reviewed.

A final read-only smoke check in the shared app passed for parish calendar, administration calendar and rota-list badge dialogs, including non-nested buttons and no unintended navigation. The isolated test app was stopped and its test database removed after validation.


### Replacement selection and durable withdrawal Undo

The withdrawal dialog now offers optional active/qualified/available replacements who have no position at the Mass, with an explicit agreement checkbox and **Confirm Replacement** action. No replacement is selected by default. Without one, the reopened position gains a compact **Withdrawn · Role / Undo** row on the calendar. This state persists through reloads. Filled positions permanently close old Undo opportunities and the calendar checks status while visible/on focus; server-side locks prevent Undo from overwriting a subsequent assignment. Fresh role choices can be loaded after validation errors.

The new isolated integration script passed replacement filtering, consent, minor-name privacy, stale choice rollback, owner checks, exact-position restoration, permanent expiry after fill/clear, availability rechecks and a race with another volunteer. Browser checks passed immediate replacement, checkbox gating, reload persistence, Undo/focus restoration, expiry, both calendar views and 1440/393/320px layout. TypeScript and all 48 library tests passed; phone screenshots were visually reviewed. No test records were created in the shared calendar.


### Sunday-first phone agendas and month-return action

At phone widths (760px and below), both calendar agendas default to Sundays. A native **Show All Days** checkbox reveals weekday and holy-day Masses immediately, with a 44px label target and keyboard support. The chosen view stays in component state during calendar navigation; desktop and larger tablet views continue showing all days. A short conditional notice points out personal assignments or Undo actions on hidden days. An explicit empty state handles months with Masses but no Sunday Masses.

The ambiguous bordered **This Month** control is now an underlined **Go To This Month** navigation action with a calendar icon. It is omitted entirely when the displayed month matches the current parish-local month. Existing loading feedback and stale-parameter reset behavior remain. Isolated browser checks passed both calendars, Sunday default, click/Space toggling, hidden assignment guidance, desktop behavior, current-month recovery/hiding and 393/320px layouts. Phone screenshots reviewed; TypeScript passed.

Final shared-app smoke checks passed read-only for both Sunday-first phone calendars after the migration. No replacement, withdrawal or Undo was submitted against shared data. The isolated test app and database were removed after validation.


### Native day toggle, semantic colours and compact progress

Reproduced a checked checkbox with the heading/filter still on Sundays before page hydration. The phone view now uses the native checkbox state as the single source for CSS filtering, heading visibility and hidden-day guidance; it no longer waits for React state. Real touch taps on both input and label passed in public/admin calendars at 393/320px, including with application bundles blocked while streamed server HTML remained available. This keeps view labels synchronized even before hydration.

Personal serving borders, role text/background and serving-date icons now use shared green success tokens (text contrast 5.82:1). Withdrawal icons have a visible navy outline, white background, hover/focus feedback and 44px target. Today’s circle/label use brand navy to distinguish them from error badges. Staffing errors and warnings retain canonical red/amber. The chosen **Return To Current Month** link uses a separate centered row on phones and remains absent on the current month.

Reproduced the shared loading ring shrinking to 4×18px in a narrow Undo row. The shared spinner is now inline-block and cannot flex-shrink. Undo’s pending button uses a compact ring and accessible restoring text, preserving its touch target without long visual text overflowing the row. Browser checks confirmed 18×18px rings contained within buttons and rows at 90/120/160px widths. TypeScript and whitespace checks passed; final phone layout reviewed. All checks were read-only against shared data.


### Chronological administration rota list

Changed the administration rota query from descending dates to ascending start date, then end date and ID for deterministic ties. The list and its Add Mass selector now place November before December regardless of creation time. Calendar default-selection behavior remains scoped to its existing queries.


### Current-month administration calendar default

Fixed the sidebar-entry fallback that only looked for a current-month rota when a month query parameter was already present. Administration Calendar now matches the requested/current parish-local month against date-only rota bounds, including empty and multi-month rotas. Explicit rota selection retains its own starting-month behavior; explicit month navigation remains honored.


### Shared dropdown chevron spacing

Single-selects now share `--control-inline-padding`, chevron dimensions and one SVG background in global CSS. The chevron’s right inset matches the content’s left inset, and the text reserves a separate arrow/gap area. Native selection menus, labels and keyboard behavior remain intact; multi-select/list controls retain their native appearance. Forced-colour mode restores the system arrow. Page-level select rules continue to set only layout and sizing.

Browser checks passed 150 single-select assertions across calendar, month-builder and household pages at 1440/393/320px, plus forced-colour fallback and no page overflow. The phone rota picker was visually reviewed. No records changed.


### Torchbearer pair controls and new approved artwork

Mass administration groups torchbearers in a dedicated section with a right-aligned pair action. Two-position Masses offer **Add Two Torchbearers**; four-position Masses offer **Remove Extra Pair**. Removal uses the shared dialog/X/busy behavior, lists affected assignments, and rejects a changed assignment list before mutation. The first pair and other roles are retained. Successful edits update counts, role lists and keyboard focus. Retired slots stay cancelled and hidden; shared vacancy counts respect the reduction, including four-torchbearer defaults.

All 49 library tests and isolated integration tests passed for pair changes, invalid/odd creation rollback, assignment-preserving stale confirmation, retained first pair, volunteer/Undo exclusion, stable slot reactivation, concurrent additions, closed rotas, high-Mass badge counts and date/time preservation. Browser screenshots cover confirmation/cancel/removal, focus return and 1440/393/320px sizing. A misplaced server-action directive was caught by runtime compilation and corrected; final runtime checks follow.

The latest supplied coat-of-arms PNG replaces the application and branding-source files unchanged as `ordinariate-coat-of-arms.png`. SHA-256 equality was checked against the supplied file. The shared header imports the new 390×502 artwork and retains native proportions with object-fit contain. Desktop and phone rendering was checked and the phone header reviewed.

Final read-only shared-app checks passed after directive correction: runtime pages load, the latest image dimensions are in use, existing Masses all have paired active torchbearer counts, and administration controls render. The isolated test app/database were removed after validation.


### Left medal placement

Removed the header identity row’s 1600px centering cap, which had placed the medal’s visible left edge approximately 515px into a 2560px viewport. The row now spans the header. Measured visible-artwork bounds compensate for the approved image’s transparent canvas, aligning the medal to responsive 24/16/12px gutters and reserving its actual visible width before the gold divider. Artwork bytes, scale, native proportions and vertical anchoring are retained. Browser measurements at ten widths (320–2560px) passed gutter/divider alignment and no clipping/overflow; desktop and phone screenshots reviewed.

### Household date dialog and cross-month rota selection

Household availability now uses the shared MarkUnavailable dialog instead of a second inline form. Each profile heading has a secondary Add Unavailable Dates action. Existing date entries, removal actions and weekly rules remain in place. The obsolete AvailabilityOverrideForm component was removed; both entry points now share date validation, optional notes, pending close protection and focus restoration.

Investigating the reported missing December records found that Next changed the displayed month but retained November's rota ID. The published data was intact: December had 36 Masses and three Craig assignments. Shared selectCalendarRota now resolves a rota covering the requested month, using UTC date-only bounds, before loading Masses and personal markers. Both calendars use it. Explicit rota picker submissions omit the previous month; existing pinned navigation URLs also recover correctly.

Validation: TypeScript and all 50 library tests passed, including regression coverage for forward/backward cross-rota month selection, partial-month bounds, explicit selection, absent months and empty rotas. Read-only browser checks exercised November→December→November in parish/admin calendars, confirming 36 December entries and three personal markers. Settings checks at 1440/393/320px verified the form stays hidden until requested, both date fields are visible in the dialog, Cancel/Escape close, focus returns, unsaved notes reset and there is no horizontal overflow. No shared fixture or schedule mutations were made.

### Parish household filter and visible calendar legend

The Parish Rota heading now contains a compact All Masses / My Household segmented navigation control. It replaces the redundant rota dropdown and View Rota submission, which previously reloaded the already-selected rota. The shared administration picker remains necessary and in use; its status ID now uses useId. Removed the obsolete picker-submit CSS rule.

Household calendar data is constrained to the signed-in adult and managed minors. Family markers display first name/last initial and role. Adult withdrawal controls remain separate. Household mode retains Masses with staffing gaps and available Undo actions, and explains the volunteering inclusion. The query-string scope survives month navigation, return to current month and Mass detail navigation. On phones this mode defaults to all days; the native checkbox and CSS still control the Sunday/all-days view without hydration-dependent filtering.

The shared legend now precedes calendar dates, explaining red required staffing gaps, yellow preferred additional servers, counts and clickable volunteering. Text accompanies the colours. Existing calendar styling and staffing policy remain shared.

Validation: TypeScript, whitespace checks and an isolated household database integration test passed. Read-only Chrome verification covered scope/navigation/empty state, retained badges and three personal serving markers, anonymous isolation, 1440/393/320px responsive sizing, and legend presence. Desktop/phone screenshots reviewed. No shared fixtures or schedule mutations were used; the temporary test database was dropped.

### Separate calendar scopes and right-edge alignment

Updated the heading control to All Masses / Needs Servers / My Household. Shared CalendarScope/filterCalendarMasses now separates all entries, policy-calculated staffing gaps, and household assignments/available Undo. Removed the former combined-mode note and stale empty-state wording. The selected scope remains in calendar navigation and Mass-detail URLs. Household mode retains all-days phone default; other scopes retain Sunday default and the optional all-days control.

The control uses three equal columns with a visible current selection, native link keyboard semantics, route pending feedback and contextual help. Its right edge aligns with the calendar border; on phones the control occupies a full row with compact labels and 44px minimum targets.

Validation: TypeScript, whitespace checks and a regression covering fully staffed household Masses, understaffed family/unrelated Masses, unrelated fully staffed Masses and withdrawal Undo passed. Read-only browser checks confirmed household filtering, staffing badges/volunteer dialog, navigation persistence and All restoration. Measured right-edge alignment within 1px with no overflow at 1440/768/393/320px; phone screenshot reviewed. No schedule records changed.

### Guild page loading and occupied-month prevention

The Add a new month entry was a plain anchor with no immediate pending state or destination loading boundary. It now uses LoadingLink with contextual feedback. GuildPageLoading is the shared visual: approved unchanged medal held still inside burgundy/gold rotating rings, ivory panel, fine gold border and navy text. Reduced motion stops both rings. LoadingLink and sidebar pending states expose a mouse-transparent visual portal; existing inline live statuses announce navigation without moving focus. Root and month-builder loading boundaries plus existing calendar/settings boundaries use the same component. Replaced obsolete loading/skeleton CSS.

Month-builder default selection formerly always advanced one month from today, while duplicate detection only recognized the monthly source ID. The builder now finds the next uncovered month using all rota date-only ranges, including draft, published, partial-month and multi-month records. Selecting an occupied month displays its existing rota link, disables Add Month and provides a next-unscheduled-month action. Server creation checks source ID and overlapping dates inside a per-month advisory-locked transaction, preserving existing rotas and preventing simultaneous builder submissions from duplicating a month.

Validation: TypeScript, all 52 library tests and whitespace checks passed. Isolated PostgreSQL integration confirmed manual published/draft partial ranges and concurrent creation yielding one rota. Chrome request interception proved immediate themed loading feedback; screenshots reviewed at 1440/393/320px, with reduced motion and cleanup on arrival verified. Read-only builder checks confirmed January 2027 default, December conflict notice, disabled submission, existing-rota link and recovery action. Shared schedule data was unchanged. Existing duplicate records were preserved; the isolated test database was removed.

### Continuous loading overlay across streamed navigation

The initial page-navigation portal and the destination's standalone loader previously rendered in different locations and restarted the visual. A persistent root PageLoadingProvider now owns the single Guild overlay. NavigationLoadingFeedback registers pending sources from links/sidebar and PageLoadingScreen route boundaries; it no longer creates its own portal. During the handoff, the original label and emblem/ring DOM remain mounted. Source cleanup waits through the destination's first painted frame, while a new fallback registration cancels removal. All four route boundaries use the same registration-only loading screen.

Validation: TypeScript and whitespace checks passed. Browser request interception plus a DOM mutation audit observed the real destination fallback: exactly one overlay node, no missing-overlay frames while the fallback existed, and no removal before destination month-builder content. Verified 1440/393/320px layout and cleanup during later calendar query navigation. No schedule mutations were made.

### New-month week accordions

MonthlyServiceList now supports opt-in collapsible weeks, enabled by the new-month builder. Native details/summary preserves keyboard interaction and keeps form fields mounted. Each navy header displays the date range, right-aligned Sunday & holy-day Masses label when applicable, and a stateful chevron. The redundant subheading is removed in this mode; phone headers wrap the label beneath the date within the same navy area. Existing rota editing retains its previous section layout.

Validation opens collapsed week/daily sections before focusing invalid fields. Adding an extra Mass opens its ancestor sections before scrolling to the row. Browser checks verified click/Enter interaction, retained unsaved edits, actual closed-section visibility, invalid-field reveal and extra-row reveal without submitting. TypeScript and whitespace checks passed; screenshots at 1440/393/320px reviewed with no horizontal overflow. No schedule records were changed.

### Independent daily section and shared section casing

The service-week border now groups sibling Sunday/holy-day and Daily Masses sections. Only the highlighted portion collapses under the navy date header; the Daily Masses summary remains available and expands independently. Validation opens the relevant section only. Weeks with no highlighted Masses retain a plain date header without an empty disclosure.

massSectionLabels in ui-labels.ts is the source for the reused section names. Accordion summary controls and the existing editor's section heading follow --action-label-case, shared with buttons/navigation, instead of having an inconsistent casing treatment. The canonical labels are Sunday & Holy-Day Masses and Daily Masses.

Validation: TypeScript and whitespace checks passed. Chrome verified sibling containment, actual daily-summary visibility under a collapsed featured section, independent expansion/validation, Enter activation, no duplicated label and 1440/393/320px layouts. Phone screenshot reviewed. All changes remained unsaved previews; no scheduling records changed.

### Accordion header order

Moved the disclosure chevron and Sunday & Holy-Day Masses label to the header's left edge and made the date range secondary and right-aligned. Phones keep the title/chevron together and place the date on a second right-aligned line. Native disclosure behavior and the independent Daily Masses section remain intact.

Validation: TypeScript and whitespace checks passed. Read-only browser checks measured correct icon/title order and date alignment within 1px of the header's right padding at 1440/393/320px, with no overflow. Verified click expansion and visible Daily Masses while collapsed; phone screenshot reviewed. No rota saved.

### Shared accordion disclosure icon

The blue featured-Mass header and attached Daily Masses summary now use the same AccordionChevron, built from the existing NavigationIcon chevron. Shared accordion-summary/accordion-chevron CSS controls marker removal, 18px size, focus treatment and native details open-state rotation. Both icons sit on the same left alignment; the daily copy/count layout no longer depends on a browser-native triangle.

Validation: TypeScript and whitespace checks passed. Browser measurements at 1440/393/320px verified matching 18px dimensions, left edges within 1px, identical transforms in both states, hidden native markers, working click controls and no horizontal overflow. Phone screenshot reviewed. No rota saved.

### Site-wide accordion source of truth

Every details disclosure now uses AccordionSummary, which composes the single AccordionChevron and supports an optional right-aligned detail. Migrations cover monthly setup/configuration, featured/daily Masses, schedule overflow, weekly availability, invitation sender details, account history, empty-rota setup and clergy positions. Only this shared component renders the summary element.

CSS tokens --accordion-icon-size and --accordion-inline-gap control all chevrons and their label spacing. Shared rules provide layout, responsive detail wrapping, marker suppression, focus outline and expanded/collapsed state. Contextual colours and panel padding remain in the existing page styles; redundant per-component icon/grid rules were removed.

Validation: TypeScript and whitespace checks passed. Static source search confirmed full summary coverage. Browser checks verified all rendered summaries in rota, household, builder, Mass-detail and account-detail pages use shared markup and rotate correctly. Changing the central size token to 24px resized every visible chevron, then restoring it returned the approved 18px size. No overflow at 1440/393/320px; phone screenshot reviewed. No database records changed.

### Central accordion chevron motion

Added transform-only rotation transitions to the shared accordion-chevron styling, controlled by --accordion-chevron-duration (180ms) and --accordion-chevron-easing. Every AccordionSummary inherits this behavior; native details state still controls orientation. Reduced motion disables the transition centrally.

Validation: Whitespace check passed. Browser animation inspection confirmed both featured/daily chevrons interpolate in both directions between -90 and 0 degrees, share 180ms timing and finish at the exact expected states. Reduced-motion emulation produced immediate orientation changes with no active animations. No schedule mutations.

### Brave motion diagnostics and native disclosure state

The earlier animation check manually set transition playhead time, proving interpolation but not normal visible playback. Added development-only opt-in diagnostics (append debugAccordions=1) that record actual pointer-triggered transition events, frame angles, DOM connectivity, computed duration/easing and reduced-motion preference. Console entries use [Guild accordion]; tables and a guild:accordion-diagnostics event expose the same measurements. Production does not render the diagnostic component.

The usual-times details controlled its open state with onToggle, which triggered a full month-builder rerender during disclosure. Removed that redundant state update; native details state now changes without rerendering all preview rows. Generated-error reveal and file-import closing remain supported. Shared timing is now 240ms with cubic-bezier(.4,0,.2,1), retaining the central reduced-motion override.

Validation: TypeScript and whitespace checks passed. Real pointer clicks in an isolated Brave profile confirmed intermediate orientations and transition-end events for opening/closing featured, daily and usual-times accordions. CPU profiles also identified idle automated-browser pauses, so background throttling was disabled for final frame verification. Reduced-motion changes remain instant; editing defaults retains the open section. No database writes.

### Stable loading-overlay position when scrollbars change

Reproduced the reported final sideways movement in Brave with classic scrollbars: the existing long page had a 16px scrollbar, the shorter route loading screen did not, and the long month-builder restored it. The centred emblem moved 8px right and then 8px left. Shared html scrollbar-gutter: stable now reserves the same layout gutter throughout the transition.

Validation: Real navigation with held/released requests observed the streamed fallback and final content. Before: emblem x656/x664/x656; after: x656 in all three states, with the panel fixed at x532 across 213 sampled frames. Phone checks at 393/320px showed no horizontal overflow. Whitespace checks passed; no scheduling records changed.

### Header/sidebar axis and removal of temporary spinner preview

The header's first gold divider now shares the sidebar's right-edge axis through --sidebar-width (224px desktop, 190px at 761–1100px). The first header grid track subtracts its existing responsive gap so the divider lands exactly on that axis. The medal's approved visible alpha bounds are centred within the resulting left region; original artwork, scale and vertical overhang are preserved. Existing phone gutters remain when the sidebar becomes the horizontal Menu.

Read-only Brave measurements passed at fifteen widths from 2560 down to 320px: divider/sidebar edges match; medal visible centre is within 0.2px of the left region's midpoint; no header text overlap or horizontal overflow. Desktop/tablet screenshots reviewed. TypeScript and whitespace checks passed.

After the user completed spinner review, removed all temporary minimum-duration code/timestamps/timers and restored the pre-preview provider. The persistent overlay and stable scrollbar-gutter fix remain. No scheduling records changed.

### Extra-Mass preview dialog and date-picker limits

The month-builder footer formerly inserted an extra Mass at the automatically selected holy-day/start date. It now opens ExtraMassDialog with date, time, form and name. Canonical evening/form defaults are reused; date defaults to today when inside the month, otherwise its start, and subsequent additions remember the selected date. Confirmation validates using the existing plannedMassSchema and adds only to local preview rows, sorted chronologically. The new row's section opens, scrolls into view and receives focus. Cancel/Escape preserve preview rows and restore trigger focus. The dialog form is a sibling of the month form; nested date-calendar close events cannot close the parent, and queued development-mode close events are ignored after reopening.

Date-picker month buttons were disabled when min/max constrained the entire rota to one month. This now shows the month and explicit allowed date range without unusable arrows. Multi-month ranges retain shared chevron controls and use calendar-month shiftMonth for year-safe navigation, with disabled boundary controls.

### Structured staffing-badge tooltip

massStaffing now supplies structured shortage rows alongside its existing accessible description, preserving a single policy calculation. StaffingTooltip renders a short total and role/count list rather than a comma-separated paragraph. Daily/Low minimum/preferred explanations and the thurifer/boat exception remain concise notes. Only actionable badges include volunteering guidance; tooltips contain no interactive controls and retain the shared positioning/dismissal behavior.

Validation: TypeScript, all 53 library tests and whitespace checks passed. Browser checks verified extra-dialog defaults, cancellation/focus, nested calendar, later-week chronological insertion/reveal, remembered date and Escape without saving a month. Screenshots reviewed at 1440/393/320px. The ten-position tooltip displayed six rows summing to ten and four torchbearers; keyboard dismissal and volunteer guidance passed. An isolated database-free component harness verified real previous/next clicks across December 2026, January 2027 and February 2027, including min/max controls. No shared calendar fixtures, rotas or assignments were created.

### Sidebar network-error crash and recovery

Server logs showed the development worker restarting at its used-memory threshold immediately after compiling the parish calendar, interrupting the browser's streamed navigation response. Installed Next 15.5.22 source checks used heap against 80% of its limit; the running worker had a 3968MiB old-space setting derived from the local Docker VM's memory.

Development compose configuration now uses an explicit 6144MiB heap budget, configurable through SCHEDULER_DEV_HEAP_MB, and supported onDemandEntries settings release inactive compiled routes sooner. Only the app container was recreated; PostgreSQL remained running. The equivalent flex-end spelling removes an autoprefixer warning that caused a Webpack cache entry to be skipped.

A shared app error.tsx now offers a concise branded recovery page with a native Reload Page action and My Schedule link, preserving surrounding navigation. Browser-only Flight response fault injection verified this boundary catches a calendar-module network-style error and reload restores normal content.

Validation: TypeScript and whitespace checks passed. Two passes through eight sidebar destinations completed without runtime errors. Recovery screenshot reviewed. Worker PID stayed unchanged through the regression run, the intended heap setting was verified and post-test app memory was about 2.1GiB. No database fixtures or scheduling writes were used.

### Development route retention and availability confirmation

Development request logs distinguish compilation time from warm navigation: Servers took approximately 5.1s initially versus 0.5s warm; Household & Settings took 4.0s versus 0.8s. The initial memory mitigation's 15-second/two-page retention was too aggressive. Retain inactive compiled entries for two minutes with eight recent pages buffered; schedule queries remain live. First development visits still compile, and production performance has not been benchmarked.

My Schedule's Mass availability action intentionally preserves the assignment and changes only its Mass-specific availability flag. Its persistent replacement notice now reads “Still assigned for this Mass. Contact the scheduler to arrange a replacement.” Unavailable/Undo and the screen-reader-only action announcement remain. This differs from the calendar withdrawal action, which releases the role. TypeScript and whitespace checks passed; no scheduling records changed.

Read-only Brave timing check: after warming eight sidebar routes and waiting twenty seconds, revisits to the first seven routes took 0.21–0.62s with no error screens. No schedule data was modified.
