# UI work queue

Queued tasks are authorized work to implement in order after the current task finishes; recording an item does not defer implementation indefinitely.

Current work:
- [x] Consolidate administration navigation in the sidebar.
- [x] Add a Mass dialog with a + Add Mass submit button and X close control; use Mass terminology throughout visible UI.
- [x] Explain rota visibility with state tooltips and a publication confirmation; right-align Publish Rota.
- [x] Centralize button label styling and help tooltips for interactive controls.
- [x] Use one shared search header/filter implementation for Existing accounts and All servers.
- [x] Use one shared close control and dialog formatting source for every custom dialog/information popover.

Queued in requested order:
1. [x] Show Invitations as a table: invited person, creator, appropriate status/date columns, and a rightmost trash button with confirmation.
2. [x] Remove separate Clear buttons from the shared Accounts/Servers list searches; retain the native search-field X and Escape shortcut everywhere those shared filters are used.
3. [x] Replace Add server profile with a right-aligned + Server button beside Server administration. Open a shared-format dialog with grouped fields, inline validation, + Add Server, shared top-right X, keyboard access and mobile layout.
4. [x] Verify the reported Next.js useEffect dependency-size warning on InvitationsTable after a fresh load and invitation actions. The screenshot matches the live edit from [deletion] to the current fixed [deletion, id] dependency list; fix any reproducible runtime issue.
5. [x] Add confirmed deletion for Draft rotas on administration pages. Explain removal of contained Masses/assignments, preserve server/account data, and reject deletion after publication.

Already implemented during this work:
- Account searching, simplified Accounts guidance, title information popover, personal-name handling for invitation creators, and removal of the non-interactive welcome greeting.
- Compact numbered red/amber staffing circles at the top right of their Mass entries.
- + Add a new month aligned beside the rota administration title.

Validation completed:
- TypeScript check and all 39 library regression tests passed.
- Browser checks passed for invitation deletion, shared search X clearing, Adult/Child profile creation, validation retries, mobile dialogs, and fresh-load React errors.
- Draft deletion passed confirmation/cancellation, progress, mobile sizing, published-state and concurrent-publication guards, cascading removal, audit and redirect checks using temporary data. Original records were unchanged after cleanup.

New account setup work:
- [x] Offer actionable recovery on unlinked schedule/settings pages, with an account-specific administrator link and copyable scheduler request for other users.
- [x] Combine server creation/selection with invitations and automatically link on acceptance; keep account-only enrollment available.
- [x] Improve the individual account detail layout shown in the screenshot: clear hierarchy, aligned responsive fields/actions, compact metadata, and useful profile setup controls.

Account setup validation:
- TypeScript and 39 existing regression tests passed.
- Temporary database fixtures verified automatic linking, email matching, single-use acceptance, ownership conflict rollback and account-only enrollment.
- Browser checks verified invitation choices, combined server invitation creation, account recovery, aligned detail layout, compact actions, collapsed history, preselected account/server creation, contact-save feedback and mobile stacking. Original records were unchanged after cleanup.

Site-wide layout review:
- [x] Replace the Accounts overview creation/information cards with a page-heading Invite Adult dialog and account lists first.
- [x] Centralize label/control/fieldset/action layout across ordinary page forms.
- [x] Remove stretched content panels; improve server detail columns, readable metadata and labels.
- [x] Streamline household settings, remove duplicate contact/schedule content, prioritize date availability and collapse usual weekly rules.
- [x] Complete desktop/mobile/public/household browser verification and record the audit results in `docs/ui-layout-audit.md`.

Sign-in and invitation repair:
- [x] Replace the oversized signed-out test form with a compact `/signin` page.
- [x] Gate Google sign-in on configured credentials and forward Google environment variables through Compose.
- [x] Preserve invitation URLs through account switching; request Google account selection when configured.
- [x] Support email-matched local invitation testing and existing-account sign-in only in explicitly enabled local mode; block local sign-in in production runtime.
- [x] Verify wrong-email rejection, invitation acceptance/linking, ordinary-account permissions, one-time acceptance, logout/re-login and desktop/mobile layout with temporary data.
- [x] Document Google setup and container recreation without an image rebuild. TypeScript and all 42 regression tests passed.

Serving-page controls:
- [x] Replace the availability disclosure with a shared-format dialog, visible start/end dates, optional note, validation and save feedback.
- [x] Present contact/weekly settings as a secondary navigation button with shared loading feedback and a route loading boundary.
- [x] Centralize pending-dialog dismissal behavior to handle non-cancelable native close requests.
- [x] Verify saved-date wording, dialog saves/focus/mobile layout and delayed settings navigation with temporary records. TypeScript passed and original records were unchanged after cleanup.

Mass administration redesign:
- [x] Compact the Mass heading/date/time and navigation; open editing in the shared dialog.
- [x] Align assignment rows and actions, remove repeated labels/names, preserve progress and inline feedback.
- [x] Replace empty disabled controls with qualification/current-position links.
- [x] Separate clergy from altar-server staffing and place the badge/count on the relevant panel.
- [x] Complete final keyboard-focus verification and record responsive/assignment/edit validation. TypeScript passed; temporary assignment/edit fixtures and a read-only existing busy-server case passed; original records were unchanged after cleanup.

Mass-only availability:
- [x] Separate individual Mass unavailability from whole-day/date-range blocks, including household ownership validation and an audited database migration.
- [x] Replace the per-Mass dialog/repeated action/saved panel with direct submission, pending feedback, Unavailable and Undo.
- [x] Highlight unavailable assignees for schedulers and reject unavailable assignment candidates.
- [x] Preserve existing assignments and date blocks; verify same-day isolation, Undo, authorization, responsive layouts and fixture cleanup. TypeScript and all 46 tests passed.

Personal assignments in the calendar (completed):
- [x] Clearly mark the exact Masses and corresponding days where the signed-in user is assigned, using a compact branded marker with a text/icon cue rather than colour alone. Keep staffing badges distinct.
- [x] Make the user’s serving role easy to discover without repeating long role labels throughout the grid. Use a compact person icon with the assigned role visible beside it; no expansion is required.
- [x] Use the shared calendar implementation for consistent parish/admin views and mobile agendas, while respecting existing published/draft access permissions. Mark each Mass individually when several occur on one date.
- [x] Verify correct account/profile matching, multiple Masses on the same day, users without assignments, keyboard/touch access and uncluttered desktop/mobile layouts.

Validation: TypeScript passed. Temporary fixtures verified adult account matching, assigned/unassigned Masses on the same date, ordinary/admin/anonymous visibility, keyboard expansion and desktop/phone layouts. Fixtures were removed and original records were preserved. No queued tasks remain. Future fixture-based tests must use an isolated database rather than exposing test rotas in the shared calendar.

Completed volunteering and cursor work:
- [x] Make persisted Mass shortage badges open a qualified-role volunteering dialog, with server-side eligibility and concurrency checks.
- [x] Replace tooltip popover hover behavior with one stable, mouse-transparent implementation across the website.

Completed next queued task:
- [x] Beside the personal role in calendar Mass entries, add an intuitive withdrawal icon with an accessible label and tooltip. Confirm removal in the shared dialog style, then remove only that user’s assignment at that Mass, refresh the schedule/staffing count and handle errors safely. Reuse an existing removal dialog if suitable; otherwise share the confirmation implementation.

Validation: TypeScript and 48 library tests passed. Isolated database/browser checks covered eligible-only roles, inactive/unlinked/unavailable/already-assigned cases, draft/past Masses, concurrent volunteers, confirmation/cancellation, rapid dialog reopen, stale/foreign withdrawal protection, exact-Mass removal, schedule/count refresh, focus restoration and desktop/phone sizing. Hover sampling verified stable badge/text cursors and shared rota-state help. No shared-calendar test records were created. No queued tasks remain.

Current withdrawal enhancements:
- [x] Offer optional qualified/available replacement selection with explicit agreement confirmation.
- [x] Persist exact-position Undo after withdrawal without a replacement, and close it permanently when that position is filled.
- [x] Verify ownership, stale choices, restore/fill races, reload persistence and responsive calendar/dialog behavior using an isolated database.

Withdrawal enhancements validation: TypeScript, 48 library tests and the isolated `scripts/test-withdrawal-actions.ts` regression checks passed. Browser tests verified agreement gating, immediate replacement, reload-persistent Undo, restored role/focus, automatic expiry after filling, no revival after later clearing, both calendars and 1440/393/320px layouts.

Next queued task:
- [x] Default phone calendar agendas to Sundays, with an accessible Show All Days control.
- [x] Replace the ambiguous This Month treatment with an explicit return action, hidden when viewing the current parish-local month.

Phone-calendar validation: Both views passed Sunday default, click/keyboard Show All Days, hidden weekday-assignment notice, unchanged desktop days, current-month action/visibility and 393/320px overflow checks. Screenshots reviewed. No queued tasks remain.

Current calendar polish:
- [x] Keep Show All Days checkbox, view label and day visibility synchronized before hydration and with iPhone touch input.
- [x] Use green for personal serving borders/role/date indicators; make withdrawal icons visibly interactive.

Next queued task:
- [x] Change the current-day circle and Today label to brand navy so they cannot be mistaken for a staffing-error badge.

Calendar-return wording selected by the user: Return To Current Month. Implemented with a separate centered row on phones; hidden when already viewing the current month.

Spinner follow-up:
- [x] Prevent shared spinner flex compression and keep the Undo restoring state compact; verify the ring remains circular within narrow calendar entries.

Calendar polish validation: Real Chrome iPhone touch checks passed at 393/320px in both calendars, including with application bundles blocked before hydration. Native checked state now drives both headings and filtering. Personal serving markers use accessible green; withdrawal controls are outlined 44px buttons. Current-day indicators are navy, and the chosen Return To Current Month action fits on its own phone row and hides on arrival. The reproduced 4×18px spinner compression is corrected; rings remain 18×18px inside 90/120/160px Undo rows. TypeScript and whitespace checks passed. Read-only verification changed no records. No queued tasks remain.

Completed rota ordering task:
- [x] Display administration rotas and its Add Mass choices by ascending calendar start date, with stable end-date/ID tie-breaks, regardless of creation order.

Completed administration calendar default repair:
- [x] Select the current parish-local month’s rota on sidebar entry without query parameters. Match rota date bounds so empty/new rotas work; honor explicit rota/month selections.

Dropdown spacing task:
- [x] Centralize single-select chevron artwork, dimensions, text inset and arrow inset in shared CSS. Reserve text clearance, retain native menus/keyboard behavior and preserve system arrows in forced-colour mode.

Completed torchbearer pairs and artwork update:
- [x] Add two/remove the extra pair on Mass administration, with shared-format confirmation listing affected assignments.
- [x] Enforce 2↔4 configuration changes, preserve the first pair, retire removed positions consistently and update shared staffing counts.
- [x] Guard cancelled positions, volunteer/Undo links, stale confirmations, concurrent pair edits and date/time preservation.
- [x] Replace the coat of arms with the exact approved 390×502 source, stored unchanged as ordinariate-coat-of-arms.png in application/branding assets.

Validation: TypeScript, all 49 library tests and isolated pair integration checks passed, including rejection/rollback of an odd template. Browser artifacts verified add, assigned-pair confirmation/cancel/removal, first-pair preservation, focus return and 1440/393/320px sizing. Approved artwork file hashes match the supplied source. No queued tasks remain.

Completed header alignment task:
- [x] Align the medal’s visible artwork to responsive left gutters, remove excessive wide-screen centering whitespace, preserve the exact asset and verify divider clearance and responsive layouts.

Completed household availability dialog task:
- [x] Replace the inline Add Date Or Range form with a per-profile Add Unavailable Dates button beside the profile heading.
- [x] Reuse MarkUnavailable for the dialog, date range, optional note, validation, saving guard and focus behavior; remove the duplicate inline form component.
- [x] Preserve existing date entries/removal and weekly availability controls.

Completed missing December calendar repair:
- [x] Correct month navigation retaining November's rota while displaying December. Share date-only rota/month selection between parish and administration calendars, including existing pinned URLs and current-month entry.
- [x] Keep explicit rota-picker selections independent of the previously viewed month.

Validation: Read-only database checks confirmed December still contained 36 published Masses and three personal assignments. Browser Next/Previous checks passed in both calendars with all records and serving markers displayed. Household dialog checks passed at 1440/393/320px, including hidden default form, start/end fields, Cancel/reset, Escape and focus return. TypeScript, all 50 library tests and whitespace checks passed. No Mass, availability or assignment records changed. No queued tasks remain.

Completed parish calendar filter, selector cleanup and legend tasks:
- [x] Remove the Parish Rota dropdown, label and View Rota submit button; remove its unused submit-button CSS. Previous/Next remains the month-navigation control. The administration picker remains in use for draft/published rota selection.
- [x] Place All Masses / My Household beside the parish heading, with accessible current state and immediate route-loading feedback. Preserve scope across month navigation, current-month return and Mass detail links.
- [x] Include the linked adult and all managed minors, displaying privacy-preserving family names and roles without adding child withdrawal controls.
- [x] Keep Masses with missing servers and their interactive volunteer badges visible in household mode, alongside household assignments and available Undo actions. Explain this inclusion next to the filter.
- [x] Show all days initially in household mode on phones so weekday assignments remain visible; retain the optional Sunday view.
- [x] Move the shared red/yellow badge legend above the calendar dates, explain preferred versus required staffing and badge numbers, and mention selecting badges to volunteer.

Validation: TypeScript and whitespace checks passed. Read-only Chrome checks passed for heading placement, removal of the old selector, household/All switching, retained volunteer badges, personal serving markers, month navigation/current-month return, empty state, signed-out isolation and 1440/393/320px sizing. Screenshots reviewed. The isolated test-calendar-household.ts integration test passed inclusion of multiple managed minors, exclusion of another household, separate adult assignment controls, missing-account/empty-Mass scope and cancelled-slot behavior. Temporary test data and database were removed. No shared scheduling records changed. No queued tasks remain.

Completed three-view calendar control and alignment follow-up:
- [x] Replace the combined household/opportunities behavior with All Masses, Needs Servers and My Household segmented navigation.
- [x] Household scope contains adult/managed-minor assignments and available withdrawal Undo actions only. Staffing opportunities have their own scope, including required/preferred gaps and existing clickable volunteer badges.
- [x] Keep the selected view across month/current-month/detail navigation, and provide view-specific empty states.
- [x] Right-align the control with the calendar edge; use three equal columns and compact labels on phones. Remove the obsolete combined-view explanatory text/style.

Validation: TypeScript, whitespace check and the mixed staffed/understaffed/household/withdrawn regression test passed. Read-only Chrome checks passed three-option active state, household's three assignments versus 36 staffing opportunities, volunteer dialog opening without submission, month/current-month persistence, All restoration and right-edge alignment within 1px at 1440/768/393/320px without overflow. Phone screenshot reviewed. No shared scheduling records changed. No queued tasks remain.

Completed Guild loading feedback and next-available-month tasks:
- [x] Replace the plain Add a new month link with LoadingLink and immediate contextual pending feedback.
- [x] Add one GuildPageLoading component: exact approved static medal, rotating burgundy/antique-gold rings, ivory panel, readable status and reduced-motion support. Reuse it for the root loading boundary, month-builder boundary, settings/calendar loading screens and shared LoadingLink/sidebar navigation feedback.
- [x] Remove superseded calendar/settings loading CSS.
- [x] Default the builder to the next unscheduled month, checking all existing rota date ranges regardless of state/source, preserving recurring defaults and keeping date-specific exceptions in their month.
- [x] Warn on an already-covered manually selected month, link to its rota, disable duplicate submission and offer Choose Next Unscheduled Month.
- [x] Check overlaps transactionally with a per-month advisory lock so concurrent builder submissions and pre-existing non-builder rotas cannot produce duplicate months. Return the existing rota without modifying it.

Validation: TypeScript, all 52 library tests, whitespace checks and isolated reservation integration checks passed. The integration test verified manual published/draft partial-month rotas and simultaneous monthly submissions. Chrome held the destination request to prove immediate loading feedback, static artwork, animated rings, reduced motion, cleanup and 1440/393/320px layout. Read-only builder checks verified January 2027 default, December warning/disabled save, existing-rota link and next-unscheduled-month recovery. Screenshots reviewed. No shared schedule mutations; test data/database removed. Existing duplicate rotas were not deleted. No queued tasks remain.

Completed continuous page-loading handoff:
- [x] Move the themed overlay into a persistent root PageLoadingProvider. Link/sidebar pending feedback and route fallbacks register loading sources with the same host instead of rendering separate spinners.
- [x] Preserve the overlay DOM, message and ring animation while the destination loading boundary replaces the previous page background.
- [x] Clear the overlay only after the final source finishes and the destination content has had its first painted frame. Replace all standalone route spinners with the shared PageLoadingScreen registration.

Validation: TypeScript and whitespace checks passed. Read-only Chrome interception observed the actual destination fallback with one overlay DOM node, zero gaps, and no overlay removal before the month-builder content appeared. Desktop/phone sizing passed at 1440/393/320px; subsequent household-filter navigation cleared normally. No scheduling records changed. No queued tasks remain.

Completed new-month week accordion task:
- [x] Make each week header a native keyboard-accessible details/summary accordion, initially expanded, with a clear chevron and navy hover/focus treatment.
- [x] Move Sunday & holy-day Masses into the right side of the navy header and remove the duplicate heading below. Wrap within the same header on phones.
- [x] Preserve unsaved fields while collapsed, reveal validation errors in nested daily/week sections and open the containing week for newly added Masses. Keep the existing rota editor's layout unchanged through the shared component's opt-in behavior.

Validation: TypeScript and whitespace checks passed. Browser checks passed click/Enter activation, hidden contents, edit preservation, nested validation recovery, new-Mass reveal, duplicate-heading removal and 1440/393/320px layout. Desktop/phone screenshots reviewed. No rota was saved and no database records changed. No queued tasks remain.

Completed independent Daily Masses section and shared capitalization:
- [x] Keep each week's bordered panel as the visual group; place Daily Masses beside, rather than inside, the Sunday/holy-day accordion so its heading is always available.
- [x] Preserve independent expansion, keyboard controls and validation reveal; weeks with no highlighted Masses keep a static date header.
- [x] Centralize section labels in ui-labels.ts and apply the existing --action-label-case policy to summary controls and the shared noninteractive section label. Use Sunday & Holy-Day Masses and Daily Masses consistently.

Validation: TypeScript and whitespace checks passed. Read-only browser checks confirmed visible attached Daily Masses while highlighted Masses are collapsed, independent expansion and validation, keyboard activation, shared capitalization, no duplicate heading and 1440/393/320px sizing. Phone screenshot reviewed. No month was saved or database record changed. No queued tasks remain.

Completed accordion header order refinement:
- [x] Place the chevron and Sunday & Holy-Day Masses label on the left of the blue disclosure header, with the date range right-aligned. On phones the date wraps onto a second right-aligned line within the same header.

Validation: TypeScript and whitespace checks passed. Read-only browser measurements confirmed icon/title order, date alignment to the right padding, independently visible Daily Masses, click behavior and no overflow at 1440/393/320px. Phone screenshot reviewed. No changes saved. No queued tasks remain.

Completed consistent accordion icons:
- [x] Use one AccordionChevron component and shared disclosure-state styling for blue Sunday/holy-day headers and Daily Masses summaries. Both use the existing 18px chevron, pointing right when closed and down when open, with matching left alignment.
- [x] Remove native triangle markers and duplicated state-specific icon CSS; preserve native summary semantics and shared focus treatment.

Validation: TypeScript and whitespace checks passed. Read-only Chrome checks measured matching size/alignment and open/closed transforms, hidden native markers, click behavior and no overflow at 1440/393/320px. Phone screenshot reviewed. No changes saved. No queued tasks remain.

Completed site-wide shared accordion summaries:
- [x] Introduce AccordionSummary as the only source of summary markup, label/detail placement and chevron composition; migrate every native summary across the site, including setup tools, availability, account history, clergy, invitations and schedule overflow.
- [x] Centralize icon size/spacing in --accordion-icon-size and --accordion-inline-gap, with shared responsive layout, marker suppression, focus treatment and open-state rotation. Keep context-specific panel colours/padding.
- [x] Remove duplicated icon/grid rules from week/daily layouts and obsolete clergy detail-span styling.

Validation: TypeScript and whitespace checks passed. Static search confirms only AccordionSummary emits a native summary. Read-only browser checks across rota, household, month-builder, Mass-detail and account-detail pages confirmed shared markup, native-marker suppression and open-state behavior. A runtime change to the one icon-size token resized all visible chevrons. Responsive checks at 1440/393/320px passed; phone screenshot reviewed. No records changed. No queued tasks remain.

Completed centralized accordion chevron animation:
- [x] Add a transform-only 180ms transition to the shared accordion-chevron rule, with central duration/easing tokens. Native details state drives both directions without per-page JavaScript.
- [x] Respect reduced-motion preferences by switching orientation instantly.

Validation: Whitespace check passed. Read-only Chrome checks sampled genuine intermediate opening/closing rotations for featured and daily accordions, confirmed identical 180ms timing and exact final orientations, and verified zero active transitions under reduced motion. No records changed. No queued tasks remain.

Completed Brave chevron investigation and correction:
- [x] Replace manually positioned animation verification with actual pointer clicks, transition events and frame-by-frame angle sampling.
- [x] Add development-only opt-in AccordionDiagnostics (?debugAccordions=1): motion preference, computed timing/easing, transition lifecycle, frame angles and DOM continuity. No listeners/logging without the flag; no diagnostic component in production.
- [x] Remove the Usual Times details onToggle state update that rerendered the entire month preview. Native disclosure state now handles toggling; error reveal and file-load closing remain supported through the existing prop/ref.
- [x] Use one gentler 240ms shared transition. Preserve reduced-motion behavior.

Validation: TypeScript and whitespace checks passed. Isolated Brave real-click logs confirmed intermediate frames and completed transitions in both directions for featured, daily and usual-times sections, without detached icons. CPU profiling distinguished automated-window idle/throttling pauses from JavaScript activity; final runs disabled background throttling. Reduced-motion and editing-defaults/open-state checks passed. No preview saved or database record changed. No queued tasks remain.

Completed loading-spinner horizontal shift repair:
- [x] Reproduce the current page → loading boundary → long month-builder transition with classic 16px scrollbars. The emblem moved x656 → x664 → x656 (8px sideways).
- [x] Reserve the root scrollbar gutter with shared CSS so the fixed overlay keeps its centre as page height changes; no per-page offsets or JavaScript positioning.

Validation: Read-only Brave coordinate sampling after the fix showed x656 for the emblem and x532 for its panel across all three states (213 samples, zero horizontal movement). Actual streamed fallback was observed. Phone overflow checks at 393/320px and whitespace checks passed. No month saved. No queued tasks remain.

Temporary spinner preview (awaiting completion of visual review):
- [x] Development-only four-second minimum overlay for navigation to /admin/rota/new-month. Content continues loading underneath; unrelated destinations and production have no added delay.
- [x] Reverted the temporary preview code after the user completed visual review, restoring the original provider without the artificial delay.

Validation: TypeScript and whitespace checks passed. Read-only Brave verification measured 4522ms visibility, confirmed builder content loaded underneath and automatic removal, and saved no rota. Temporary implementation is isolated in page-loading-provider.tsx.


Completed header/sidebar alignment and spinner-preview removal:
- [x] Use shared --sidebar-width for the desktop/tablet menu and header-divider axis, including the 224px/190px breakpoints.
- [x] Centre the approved medal’s visible alpha bounds within the region left of the divider, preserving artwork, size/aspect ratio and vertical placement. Retain existing phone gutters when the vertical sidebar becomes the mobile Menu.
- [x] Remove all temporary spinner minimum-time settings, timestamps and timers, retaining the persistent overlay and stable scrollbar gutter.

Validation: Read-only Brave checks passed divider/sidebar alignment, medal centring within 0.2px and no header overlap/overflow at fifteen widths (2560 through 320px). Desktop/tablet screenshots reviewed. TypeScript and whitespace checks passed. Spinner provider exactly matches its pre-preview version; runtime timing verified separately. No database changes. No queued tasks remain.

Completed extra-Mass dialog, scannable staffing tooltip and date-picker navigation tasks:
- [x] Replace the month footer's immediate extra-row insertion with a shared-format dialog for date, time, Mass form and name. Use the existing evening/form defaults, current parish date when within the month (otherwise its start), and remember the last chosen date within the preview.
- [x] Confirm into the unsaved preview only, sort by date/time, reveal the chosen week and focus the added row. Cancel/Escape leave rows unchanged. The dialog uses the shared date field, close button, form layout and planned-Mass validation; its form sits outside the month form.
- [x] Format all staffing-badge tooltips as a short total and role/count list, including the ten-position case. Keep minimum/preferred and boat-cover notes concise, retain accessible descriptions and existing volunteer action.
- [x] Diagnose the apparent dead date arrows as disabled controls on a single-month rota. Hide unavailable month navigation when no other month can be chosen and display the allowed range; use shared calendar month arithmetic and chevrons when ranges span months.

Validation: TypeScript, all 53 library tests and whitespace checks passed. Read-only Brave checks covered dialog defaults, Cancel/focus, nested calendar behavior, later-week insertion (January 21, 19:15), ordering, reveal/focus, remembered date, Escape and 1440/393/320px sizing. Ten-position tooltip checked against six role rows totaling ten, including four torchbearers, with no clergy. Tooltips remain noninteractive and dismiss with Escape; volunteer guidance remains on clickable badges. An isolated React component harness tested real previous/next clicks across December/January/February and date-range boundaries without database fixtures. Screenshots reviewed. No month saved or shared database records changed. No queued tasks remain.

Completed sidebar navigation crash investigation and recovery:
- [x] Correlate the screenshot's calendar network error with the Next development worker's logged memory-threshold restart during navigation. Installed Next source confirms a restart above 80% of its heap limit.
- [x] Configure a development-only 6144MiB compiler heap budget (overridable with SCHEDULER_DEV_HEAP_MB) within the local 7.75GiB Docker VM; release inactive development route entries after 15s while retaining two recent pages. Recreate only the app container.
- [x] Add a shared page error boundary with Reload Page and My Schedule recovery actions, keeping the persistent header/navigation. Correct the equivalent flex-end CSS spelling that prevented a Webpack cache entry from being serialized.

Validation: TypeScript and whitespace checks passed. Read-only Brave tests navigated all eight sidebar destinations twice without runtime errors. Injecting one network-style Flight error into the isolated browser's calendar response displayed the recovery screen; Reload Page restored the calendar. Screenshot reviewed. The worker PID remained 144 through testing, NODE_OPTIONS confirmed the 6144MiB budget, and post-test app usage was about 2.1GiB with no additional memory restart. No schedules or assignments changed. No queued tasks remain.

Completed development route-retention tuning and Mass availability feedback review:
- [x] Replace the aggressive 15-second/two-page compiler retention with two minutes/eight recent pages. Existing development logs show compilation dominating first requests (for example Servers: 5.1 seconds initially versus 0.5 seconds warm). This caches compiled code, not schedule data.
- [x] Confirm My Schedule marks Mass-only unavailability without withdrawing the assignment. Keep persistent Unavailable/Undo and shorten the replacement notice to “Still assigned for this Mass. Contact the scheduler to arrange a replacement.” The success announcement remains screen-reader-only.

Validation: TypeScript and whitespace checks passed. No scheduling records changed. First visits in development can still require compilation.

Read-only Brave timing check: after warming eight sidebar routes and waiting twenty seconds, revisits to the first seven routes took 0.21–0.62s with no error screens. No schedule data was modified.

Completed My Schedule replacement confirmation:
- [x] Open a shared-format dialog from I Can’t Serve This Mass before saving any changes. Offer No replacement arranged or an eligible agreed replacement, with explicit agreement required. Reuse the replacement selector with calendar withdrawal.
- [x] Preserve the assignment marked Unavailable when no replacement is selected. An agreed replacement takes over the exact position atomically; enforce household ownership, current assignment, qualification, availability and published/upcoming checks again on submission. Support guardian-managed minors and retain separate whole-day blocks and Mass-only Undo.

Validation: TypeScript and whitespace checks passed. Extended withdrawal integration checks passed against a newly migrated isolated database, including failed-submission rollback, no-replacement assignment retention, agreed handover and guardian ownership; the temporary database was dropped. Read-only Brave checks passed actual dialog opening, no-replacement default, Cancel/focus return, Escape and desktop/393/320px layout; screenshots reviewed. The checked shared Mass had no eligible replacements, so replacement consent and handover were covered by isolated integration checks. No shared schedule records were changed.

Liturgical colour appearance comparison (awaiting selection):
- [x] Add 1 · Labelled Swatch and 2 · Vertical Strip controls to the shared parish/administration calendar. Switch immediately without duplicating Masses; retain the selected appearance during month navigation.
- [x] Display imported white/red/violet/green/black/rose values per Mass with a visible colour name. Outline white markers, preserve neutral entries without colour data, and keep household borders and staffing badges separate.

Validation: TypeScript and whitespace checks passed. Read-only Brave checks covered all six colours on the imported rota, both treatments at 1440/393/320px without horizontal overflow, retained appearance after month navigation, neutral published Masses without colour data, and no runtime errors. Desktop and phone screenshots reviewed. No schedule records changed.
- [x] Keep the selected vertical strips and remove the comparison control and swatch implementation.

Liturgical colour distinction refinement:
- [x] Remove the shared navy outlines that dominated the thin colour fill. Keep a neutral inset outline only for white.
- [x] Increase swatches from 12px to 16px and strips from 4px to 8px, with appropriate content inset. Use clearer red, green and violet hues, light pink rose and near-black, retaining visible names and both comparison options.

Validation: Read-only Brave checks passed both styles at 1440/393/320px, all six imported values, no horizontal overflow, retained appearance on month navigation, neutral uncoloured Masses and no runtime errors. Updated desktop/phone screenshots reviewed; whitespace checks passed. No schedule records changed.

Completed permanent liturgical strips and expanding calendar width:
- [x] Retain the selected vertical-strip treatment and visible colour names; remove the temporary style switch, client wrapper and swatch markup/styles.
- [x] Remove the 1500px shell cap only on parish/administration calendar pages so seven equal columns use the available workspace width. Keep other page layouts and the mobile agenda unchanged.

Validation: TypeScript and whitespace checks passed. Read-only Brave checks confirmed day columns grow from 161px at 1440px to 230px at 1920px and 321px at 2560px; the sampled title reduced from four lines to two. Both calendars fill the workspace; permanent strips render without comparison controls. No horizontal overflow at 393/320px. Desktop screenshot reviewed. No schedule records changed.

Completed liturgical colours on serving and Mass administration summaries:
- [x] Add the approved calendar palette and vertical-strip treatment to My Schedule Mass headers and administration Mass heading summaries, with a visible Liturgical colour label beside the relevant date/title context. Preserve neutral Masses without imported colour data.
- [x] Share the colour-label component and palette with the calendar; retain separate staffing badges, assignment controls and household grouping.

Validation: TypeScript and whitespace checks passed. Read-only Brave checks used an existing imported White Mass assignment on My Schedule and its administration page at 1440/393/320px, confirming matching fills, outlined white strips, visible labels, no horizontal overflow and no runtime errors. Calendar labels remained present. Desktop/phone screenshots reviewed; no assignment or availability records changed.

Completed cotta style beside liturgical colours:
- [x] Replace the colour-only label with shared MassLiturgicalDetails on parish/administration calendars, My Schedule and Mass administration. Group Cotta: Plain/Lace beside the colour, using compact calendar text and wrapping metadata rows at narrow widths. Keep the permanent colour strip unchanged and omit missing/unsupported values.
- [x] Include cottaStyle in the parish calendar query and CalendarMass data type. Existing full Mass queries already supply it for the other views.

Validation: TypeScript and whitespace checks passed. Read-only Brave checks confirmed Plain and Lace in the administration calendar, cotta data in the parish calendar, and matching colour/cotta summaries on My Schedule and Mass administration at 1440/393/320px without overflow or runtime errors. Screenshots reviewed. No scheduling or availability records changed.

Completed overlapping-rota calendar visibility repair:
- [x] Confirm the custom November 21, 18:30 Mass was saved in the published November rota; month-only rota selection chose the imported year-long rota starting November 29 and hid the original rota's Masses.
- [x] Combine all published rotas in Parish Rota, retaining each Mass ID and original rota links. Administration defaults to All Active Rotas, excludes closed rotas from that combined view, and retains explicit single-rota selection (including historical rotas). Returning to all rotas preserves the displayed month.
- [x] Retain existing month navigation, calendar scopes, public visibility rules and phone Sunday/Show All Days behavior. Distinct Masses sharing a time are retained; only duplicate IDs are deduplicated.

Validation: TypeScript, six calendar regression tests and whitespace checks passed. Read-only Brave checks verified the existing November 21 custom Mass and November 29 imported Masses together in parish/admin calendars, correct original-rota detail link, individual rota filters and All Active reset, combined month navigation, anonymous published visibility and phone Show All Days. Screenshots reviewed. No shared Masses, assignments or rota states changed.

Completed: published rota recovery
- [x] Add an administrator Unpublish action with confirmation, clear visibility consequences, assignment preservation and server-side state validation after completing Mass colour/cotta editing.

Queued next: monthly rotas from multi-month imports
- [x] Split future multi-month file imports into a separate rota per month, with monthly names/date ranges and preserved Mass source identifiers/metadata. Keep re-import protections for published rotas and assigned Masses. Follow the queued Unpublish workflow; do not rewrite the existing imported rota automatically.

Queued after monthly import splitting: My Schedule layout review
- [x] Review the supplied November 19 22:09 screenshot: reduce excessive vertical spacing, improve the grouping of date/time/title/colour/cotta with serving role and availability action, and strengthen hierarchy/alignment across This Week and Later Assignments. Preserve approved branding, household grouping, staffing rules and existing availability/replacement controls; verify desktop and phone layouts.

Completed Mass colour/cotta creation and editing:
- [x] Add shared Liturgical Colour and Cotta Style selects to Add Mass, Edit Mass, the saved-month extra-Mass form and the new-month extra-Mass dialog. Both allow Not specified; editing loads the existing values.
- [x] Validate values server-side and persist them without changing assignments. Omitted fields on date/time-only edits preserve existing values; explicit Not specified clears them. Include appearance changes in the Mass audit.
- [x] Preserve preview colour/cotta selections in date-specific configuration exceptions/extras, downloads/reloads and saved monthly Masses; avoid carrying them into future recurring defaults.

Validation: TypeScript, eight monthly configuration tests and isolated database appearance checks passed. Read-only browser checks covered Add Mass choices/defaults/live labels at desktop/393/320px, imported edit defaults, unsaved extra-Mass metadata and downloaded JSON. No Mass was saved in the shared database. End-to-end Add/Edit saves also passed against the isolated test website.

Queued after My Schedule layout review: rota-to-Mass navigation delay
- [x] Investigate the reported approximately three-second first navigation from an admin/rota Mass link, followed by faster revisits. Use shared LoadingLink feedback for prominent Mass route actions and an appropriate route loading boundary; measure compilation versus data-loading time before further optimisation. Preserve native link semantics and the shared continuous loading overlay.

Completed Unpublish Rota implementation and final verification:
- [x] Place a secondary Unpublish Rota action beside the Published status in the rota list and review page. The shared-format confirmation explains the return to Under Review, parish/My Schedule hiding, preserved Masses/assignments/availability and subsequent Publish recovery.
- [x] Require administrator access, validate the exact publication timestamp, change state atomically and audit the transition. Preserve every Mass, position and assignment; reject stale/repeated/competing confirmations. Use the shared close/Escape saving guard and return focus to the status control.

Validation: TypeScript, all 58 library tests and isolated appearance, unpublish and torchbearer integration checks passed. Isolated browser checks performed actual Add/Edit appearance saves, Unpublish on the list and review page, Cancel/Escape, pending close guards, desktop/393/320px confirmation sizing, public/schedule hiding, administrator retention, Republish restoration and non-admin exclusion. Screenshots reviewed. No parish rota was unpublished and no shared fixtures were created. The temporary test website and database were removed after verification.

Remaining queued order:
1. Split future multi-month imports into monthly rotas.
2. Review/refine My Schedule layout from the supplied screenshot.
3. Investigate first-load rota-to-Mass navigation and add immediate loading feedback.

Queued after rota-to-Mass navigation: redundant settings action
- [x] Check whether Contact & Weekly Availability on My Schedule duplicates the My Household sidebar/mobile destination. If it adds no distinct purpose, remove the redundant page button and preserve access through navigation.

Completed all remaining queued work:
- [x] Multi-month imports now create stable, full-month Generated rotas with parish-local date grouping. Retain source Mass IDs and full schedule provenance. Re-imports preserve manual Masses and reject published/reviewed/assigned imports atomically; advisory/row locks serialize competing imports and assignment changes. Existing whole-year imports are kept and block automatic re-import of that source.
- [x] Compact My Schedule summaries: consistent date/time hierarchy, secondary title/colour/cotta metadata, smaller role typography, tighter padding and a narrower availability sidebar. Preserve household grouping, 44px controls, separate whole-day availability and replacement dialogs.
- [x] Use LoadingLink on rota list Mass links and review-page Positions links, and add an Opening Mass loading boundary. Retain native link semantics and one continuous Guild loading overlay.
- [x] Remove Contact & Weekly Availability because My Household links to the same settings route in desktop/mobile navigation. Omit empty availability sidebars and unnecessary grid gaps.

Validation: TypeScript and all 58 library tests passed. Isolated import regression checks passed local/UTC month boundaries, year changes, dry runs, stable re-imports, provenance, manual assignment preservation, protected-month rollback, legacy protection and concurrent imports. The supplied 427-Mass file imported into 13 monthly rotas in the isolated database only. Read-only browser checks covered My Schedule at 1920/1440/1100/760/393/320px, availability dialogs/focus, desktop/mobile My Household access and no overflow. An isolated adult/minor fixture confirmed one Mass with two role/actions, correct staffing and no empty sidebar. Screenshots reviewed.

Isolated development navigation measurements: first Mass transition 4523ms, warm transition 1390ms; loading feedback appeared after 232/236ms. Server logs showed 1563ms of initial route compilation, first request 3507ms versus 376ms warm. A held browser Flight response confirmed exactly one loading overlay and cleanup on completion. First development requests still compile; production performance was not benchmarked. Shared parish schedules and assignments were not changed. No queued tasks remain.

Next: clarify role-to-Mass grouping on My Schedule
- [x] Replace ambiguous shared-row separators with clearly enclosed Mass panels and spacing between Masses. Group Serving as + role within each panel and reduce standalone labels, preserving household members and availability controls.

Current rota overview refinements:
- [x] Replace separate publication status/publish/unpublish elements with one Published switch and integrated private-state text, retaining confirmations and closed-rota restrictions.
- [x] Remove the redundant Serving as label from My Schedule while keeping household member names and enclosed Mass/role grouping.

Current My Schedule glanceability refinement:
- [x] Group time with date/title, position roles/actions alongside Mass details on larger screens, use navy role text, and place the shortage badge within the related Mass details. Preserve readable phone stacking and household grouping.

Completed rota administration redesign and final schedule refinements:
- [x] Replace arbitrary individual Mass links and detached staffing badges with one aligned rota overview panel: date range, Mass/assignment totals and upcoming staffing text calculated by the shared policy. Keep current/upcoming rotas prominent; put past and closed rotas in expandable sections. Review Rota and Calendar remain direct loading-aware links.
- [x] Make Add Mass the burgundy primary action. Custom Rota opens a shared-format, validated draft-creation dialog and redirects to the new rota for adding Masses. Import Calendar opens instructions on demand rather than occupying a permanent card.
- [x] Consolidate overview publication status and actions into one accessible Published switch, with Draft/Generated/Under Review private-state text and unchanged confirmation/audit/stale-publication guards. Closed rotas show read-only status. Share confirmation content with the review-page publication dialogs.
- [x] Enclose and separate schedule Mass panels, remove Serving as/Your role labels, group date/time/title/colour/cotta and shortage badges together, and place navy serving roles/actions alongside the Mass details on larger screens. Preserve household names, phone stacking and all availability dialogs.

Validation: TypeScript and all 58 library tests passed. Browser checks covered overview actions, accurate isolated staffing totals, absence of Mass snippets/badges, Custom/Import dialog Cancel/Escape/focus, primary button colour, 1920/1440/760/393/320px layouts, and held-response Review loading feedback. Isolated Custom Rota saves verified validation, draft state, zero Masses, redirect and deletion confirmation. Publication switch checks passed keyboard activation, Cancel/focus, actual Unpublish/Republish, updated private/visible state and closed-rota restrictions. Schedule checks passed navy roles adjacent to details above 700px, readable phone stacking, badge containment, unique Mass grouping, retained household roles/actions, and no horizontal overflow/runtime errors. Screenshots reviewed. No shared rota was published/unpublished by tests; all saved fixtures were isolated. No queued tasks remain.

Current dialog simplification and action alignment:
- [x] Remove redundant Mass unavailability prose and combine the no-replacement guidance. Apply shared equal-width footer actions to every dialog, retaining compact page-form actions and specialized date controls.


Completed role proximity and shared dialog footers:
- [x] Move serving roles from the action cluster to the left beneath their Mass details, sharing the same text alignment and tight spacing. Keep navy role text, household names and separate availability actions; wrap actions below on narrow phones.
- [x] Shorten the Mass unavailability dialog by removing redundant instructions and combining empty replacement guidance. Use shared equal-width footer actions across dialogs, including phones; add Cancel to creation/volunteer forms that previously relied only on the close X. Preserve saving guards and compact page-form actions.

Validation: Container TypeScript and whitespace checks passed. Read-only browser checks covered left-aligned role proximity and no overflow at 1440/760/393/320px; equal-width footers and cancellation on Mass unavailability, whole-day availability, Custom Rota, Import Calendar, Add Mass, publication confirmation, Add Server and Invite Adult. No records were saved by these checks. Desktop and phone screenshots reviewed.

Final placement update: serving roles now appear above their Mass details, as subsequently requested, with the same left alignment and separate availability controls. Household names and role/action associations are preserved.

Final requested hierarchy: separate the Mass date at the top, followed by the serving role, then Mass time/title/colour/cotta. Keep each Mass enclosed, its metadata left-aligned and availability controls separate.

Completed public volunteer dialog simplification:
- [x] Signed-out shortage-badge dialogs show one Volunteer For Mass heading, the shared top-right X, and a single Sign In footer action. Remove the generic duplicate heading, sign-in prose and footer Close button. Keep authenticated volunteering and recovery messages intact; use an explicit requiresSignIn result instead of detecting sign-in state from message text.

Validation: TypeScript and whitespace checks passed. Anonymous browser checks at 1440/393/320px confirmed one heading, one Sign In action, no redundant text or footer Close, no overflow/runtime errors, X/Escape dismissal, focus restoration and navigation to /signin. No scheduling records changed.

Completed volunteer navigation dismissal:
- [x] Rename the public volunteer action Go to Sign In and close the root-level dialog when client navigation starts. Add optional onNavigate support to LoadingLink, preserving native modified-click semantics and loading feedback. Close the volunteer dialog on its My Household recovery navigation too.

Validation: TypeScript, whitespace and anonymous desktop/phone browser checks passed. Go to Sign In navigates to /signin with the dialog closed; browser Back retains a closed dialog. X/Escape dismissal and focus restoration still pass. No scheduling records changed.

Completed full-assignment liturgical strip:
- [x] Apply the shared liturgical strip to the complete My Schedule assignment content, starting at the date and extending through the role and remaining Mass details. One shared inset keeps all text aligned; Masses without a colour retain their normal layout.

Validation: TypeScript and whitespace checks passed. Read-only browser geometry checks at 1440/760/393/320px confirmed strip top equals date top and strip bottom equals the final detail edge, with an 8px strip. Date/role/details order, shared alignment, no overflow and availability dialogs remained correct. Screenshots reviewed; no scheduling records changed.


Current volunteer sign-in continuation and Mass details:
- [x] Carry a validated, per-link Mass return destination through local/Google sign-in and failed local login, with a focused volunteering page and loading boundary. Preserve normal schedule and invitation destinations.
- [x] Show the selected Mass/date/time, feast title, rank, shared liturgical colour/cotta styling and current assigned servers with roles before confirmation; abbreviate minors' surnames.
- [x] Reuse the public calendar withdrawal/replacement/Undo control for an already-assigned adult, and revalidate the focused page when assignments change.
- [x] Reserve the shared strip inset on My Schedule even when a Mass has no colour, preserving date/role/details alignment.

Current three-part schedule accordions:
- [x] Split future assignments into parish-local This Week, Next Week and Later Assignments without duplicate household Masses. Use matching navy native accordion headers with shared chevrons/keyboard behavior. Open this/next week initially and collapse later assignments, with a Mass count. Preserve availability controls and aligned colour/no-colour cards.

Queued next: parish badge legend
- [x] Move the legend below the calendar, add an explicit volunteer instruction for each red/yellow badge, and remove the separate Numbers show unfilled positions instruction.

Final validation for these queued changes: TypeScript, whitespace checks and all 62 library tests passed. New schedule tests cover disjoint this/next/later groups, combined household roles, parish-local midnight, historical clock changes and year boundaries. Read-only browser checks verified selected-Mass preservation through sign-in reload/failure/success, correct eligible-role form, Mass colour/cotta/feast context, current server roster, already-assigned withdrawal dialog Cancel/focus, missing-Mass protection, unsafe-return rejection and original-month recovery. Local sign-in was exercised end-to-end; external Google OAuth was not exercised. Schedule checks at 1440/1100/760/393/320px verified three matching navy keyboard-operable accordions, unique Mass entries, matching coloured/neutral text alignment and date/role/details order. Anonymous legend checks verified placement after the calendar, both new instructions, no redundant note, wrapping and retained sign-in destination. Screenshots reviewed; no shared Masses, assignments or rota states changed. No queued tasks remain.

Completed publication-control clarity:
- [x] Replace the constant Published heading with a neutral Parish visibility caption and a prominent state that reads Published or Unpublished. Show Visible to parish for published rotas; retain Draft/Generated/Under Review plus Admins only for private rotas. Keep the switch's accessible name stable and describe its current state separately. Preserve confirmations and server-authoritative state changes.

Validation: TypeScript and whitespace checks passed. Read-only browser checks verified both publication states, matching confirmation actions, keyboard activation, no state changes before confirmation, Cancel/focus restoration, and no overflow at 1920/1440/760/393/320px. Screenshots reviewed; no rota states changed.

Completed Invitations search:
- [x] Use the same ListSearchHeader as Existing Accounts above the Invitations table, including result counts, native search field, Escape clearing and no-match guidance. Filter by invited name/email, creator, status and formatted expiry date. Retain deletion-target/focus behavior and independent account searching. Remove the old 100-row fetch cap so older invitations remain searchable.

Queued next: rota heading actions
- [x] Move Custom Rota and Import Calendar immediately before Add Mass and Add a New Month in the same responsive heading action group.

Completed final rota heading and publication refinements:
- [x] Order one shared heading action group as Import Calendar, Custom Rota, Add Mass, then Add a New Month. Both Add actions use the burgundy primary style. Keep desktop actions on one row with a two-column phone layout; preserve creation/import dialogs.
- [x] Show only Published/Unpublished and the switch on publication controls. Move the neutral visibility description and workflow/access explanation into the shared tooltip, derived from the saved state. Keep a stable accessible name and supporting descriptions for assistive technology, plus existing publication confirmations.

Invitations validation: TypeScript and read-only browser checks passed name/email/creator/status/expiry filtering, case-insensitive multi-term matching, independent account search, no-match feedback, Escape clearing/focus, original deletion target/Cancel, shared search styling and 1440/760/393/320px layouts. Existing records only; no invitations changed.

Rota heading validation: TypeScript and browser checks passed the final button order, equal desktop row alignment, primary burgundy colour on both Add actions, retained dialog cancellation, and 1920/1440/1100/760/393/320px layouts without overflow. No rota states changed.

Publication-tooltip validation: TypeScript and read-only browser checks passed explicit saved states, state-specific tooltip content, keyboard tooltip dismissal, matching Publish/Unpublish confirmations, Cancel/focus restoration, no optimistic changes, and responsive layouts. Supporting descriptions remain available to assistive technology while visually hidden. No rota states changed.

Current typed rota deletion:
- [x] Add a separate Delete Rota action on each overview card and reuse it on the rota review page, including published and closed rotas.
- [x] Require exact typed delete confirmation in the dialog and on the server; preserve shared busy/close guards and equal-width footer buttons.
- [x] Explain Mass/assignment removal and retained accounts/profiles/qualifications/date blocks; warn about published visibility and irreversible deletion.
- [x] Guard the reviewed version and Mass/assignment counts under database locks; cascade Mass-specific records, retain an audit, and refresh affected calendar/schedule/detail pages.
- [x] Complete isolated database and browser verification; shared calendar records remained unchanged.


Rota deletion validation: TypeScript, whitespace checks and all 62 library tests passed. Isolated database regression checks passed exact typed confirmation, stale version/Mass/assignment counts, rollback, cascading removal in all seven states, preserved profiles/accounts/qualifications/date blocks, audit records and competing deletions. An isolated browser website verified Delete on every state, disabled-until-delete gating, invalid-case/whitespace rejection, reset on reopen, counts and published warning, Cancel/Escape/focus, equal-width desktop/393/320px dialog actions, pending Escape/X guards, a forged non-admin POST, actual Published overview deletion and Draft review deletion, redirect/notice, and removal from the public calendar and serving schedule. Database inspection confirmed only the two selected fixtures and their Mass-specific records disappeared. Shared calendar data was not mutated.

Final shared-site read-only checks confirmed Delete on every rota, disabled initial confirmation, Cancel without mutation, right-aligned destructive actions on desktop/393/320px, and no horizontal overflow. The temporary isolated test website and database were removed after verification. All queued tasks are complete; no parish rotas were deleted during tests.


Current inline Mass liturgical editor:
- [x] Add an always-visible Liturgical Details section immediately after the Mass heading, with shared colour/cotta fields, current values, Reset and explicit Save. Preserve saved header metadata and general Edit Mass access.
- [x] Save only appearance fields through an administrator-only action, preserving all other Mass data and assignments. Validate both fields, audit before/after values, refresh related views and disable closed-rota editing.
- [x] Complete isolated save and desktop/phone browser verification; shared Masses were not changed by tests.

Queued after inline-editor verification: consistent staffing counts
- [x] Investigate the Altar Servers summary showing 1 of 12 assigned beside a 9-missing badge on Solemn High Mass. Align the displayed summary with the shared required/preferred/optional staffing policy and retain clergy as a separate group. Preserve Daily/Low minimum and thurifer/boat warning exceptions.

Inline-editor regression correction: confirmed React's managed form-action reset restored the selects' original DOM defaults after a successful database save. The controlled editor now dispatches its action explicitly inside a transition, retaining native submit/validation semantics and pending feedback without automatic reset. The explicit Reset button remains responsible for discarding edits. An isolated reset-event trace confirmed saved values remain selected and no automatic reset fires.

Queued after staffing-count verification: loading-spinner frame
- [x] Inspect the Guild spinner during held navigation and remove the unintended rounded rectangular container/shadow treatment while preserving the approved medal artwork and accessible loading feedback.


Inline-editor verification: TypeScript and isolated database tests passed appearance-only editing/clearing, invalid/missing fields, closed-rota rejection, preserved Mass metadata/positions/assignments and audit records. Browser checks passed current values, dirty/Reset behavior, compact desktop/phone controls, actual saves and clearing, cotta-only changes without refresh, non-admin/closed-rota forged requests, pending-state controls, general Edit Mass synchronization, navigation reset and matching calendar/My Schedule/volunteer displays. The post-save native reset regression was reproduced with an event trace and corrected; no parish Masses were saved by tests.

Staffing-count correction: the 12-position table included two bishop-specific duties, while the shared ordinary Solemn High team contains ten positions. Shared staffing results now expose the same credited team total/assigned count used for the badge, with additional-duty counts separately. Mass administration shows 1 of 10 team positions assigned alongside a 9 badge, and moves bishop-specific duties into a separate expandable group. Clergy remain separate. All 64 library tests passed, including minimum/preference warnings, custom requirements and retired torchbearer pairs. Read-only browser fixtures passed 0/2 and 1/2 bishop duties, 0/3 and 1/3 clergy, unchanged 9-missing badges, retained position controls and desktop/760/393/320px layouts.

Completed loading-spinner frame removal: a held-navigation inspection identified a gold border, opaque ivory panel and rectangular box shadow around the shared Guild loader. Removed those panel treatments and strengthened the page-wide ivory scrim for legibility. The exact approved medal asset, circular animation, loading message, single-overlay handoff and reduced-motion behavior remain intact. Read-only desktop/393/320px checks confirmed zero border/radius/shadow, transparent panel, unchanged medal source, one overlay and cleanup after navigation.

Final verification: the dropdown regression is fixed without requiring a page refresh; cotta-only changes and clearing retain the saved selection. Isolated database inspection confirmed six audited saves and preserved name/date/time/template/feast/source metadata/assignment, with adjacent and closed Masses unchanged. All 64 library tests and final TypeScript/whitespace checks passed. The staffing count and badge are now grouped with consistent spacing, and additional-duty/clergy counts remain separate. No shared parish Masses were edited by tests.

Cleanup complete: the temporary isolated website and scheduler_liturgical_test database were removed after verification. All queued tasks are complete.

Current linked-position highlight:
- [x] Replace the uneven outer outline on targeted Mass positions with an evenly spaced frame that uses row padding and existing side gutters, preserving column alignment and pointer access.
- [x] Complete read-only browser geometry and desktop/phone visual checks.

Queued in order:
1. [x] Redesign the sign-in page with clearer hierarchy, compact spacing, concise copy and a clear primary action; preserve sign-in, invitation and selected-Mass continuation behavior.
2. [x] Remove the blank gutter to the right of the signed-out header so the burgundy header covers the full available width.
3. [x] Route signed-out public shortage-badge clicks directly to sign-in with the selected Mass retained. Remove the redundant signed-out volunteer-dialog branch and unused references, retaining authenticated volunteering.


Highlight verification: an actual qualified-but-assigned link was checked read-only against current records. The target frame has an 8px inner gap on all four sides at 1440/1100/760/393/320px, without changing control widths/column positions, blocking pointer/focus access, causing overflow or saving any records. Screenshot reviewed.

Queued after direct public volunteer navigation: calendar picker consolidation
- [x] Make the displayed month heading provide the rota picker on parish/admin calendars, remove the redundant top-right Rota label/control, and preserve month navigation, filters and selected-day behavior.


Completed calendar refinements:
- [x] Remove the repeated rota/month/context line beneath Administration Calendar and place the selected rota's status beside the month selector. Keep state explanations in the shared tooltip and the selected rota name available in the selector.
- [x] Preserve all-active/all-published default calendars, explicit rota selection, month navigation, parish scope filters and selected-day highlighting. Only published rotas are offered on the parish calendar.
- [x] Remove obsolete standalone picker styles and the unauthenticated volunteer-dialog branch, flag and trigger references. Authenticated volunteering remains available; expired sessions return to sign-in with the Mass retained.

Completed sign-in refinements:
- [x] Use a compact sign-in panel with clear heading, primary sign-in action, separate parish-calendar access and responsive spacing. Preserve Google/local sign-in and invitation handling.
- [x] Keep selected-Mass continuation across reloads and unsuccessful sign-in attempts; successful sign-in returns directly to the Mass details and volunteering page.
- [x] Add an explicit 8px gap and centered icon/text alignment for the pending sign-in button.

Loading overlay refinement:
- [x] Replace the light scrim with translucent brand navy and use ivory loading text. Preserve the approved medal, transparent unframed panel, circular animation and reduced-motion behavior.

Calendar/sign-in validation: all 64 library tests passed. Read-only browser checks passed direct public badge navigation without a dialog, selected-Mass reload/error/success continuation, unsafe-return rejection, authenticated volunteering, header coverage, pending button spacing, public rota visibility filtering, admin status relocation, month/rota and scope retention, all-rota restoration, keyboard focus and desktop/phone layouts from 320px to 1920px. No parish Mass, rota or assignment records changed.

Final checks passed: TypeScript and whitespace validation; held-navigation browser checks confirmed the dark scrim, ivory text, unchanged exact medal asset, no rectangular panel/frame/shadow, stable numeric badge and hit area while pending, reduced-motion support, and overlay cleanup on arrival. Screenshots reviewed at desktop and phone widths. All tasks in this queue are complete.

Calendar navigation follow-up — discussion requested:
- [x] Diagnose the combined month-heading/rota-selector regression: previous/next changes the date but retains an explicit rota filter, leaving the pill tied to the original rota and potentially hiding other months' Masses.
- [x] Implemented correction: make the center control a genuine month/year picker, show active rotas for the displayed month by default, and derive adjacent status information from the displayed rotas. Handle overlapping rotas with named per-rota statuses rather than a misleading single pill. Remove the hidden rota filter; existing rota links anchor the initial date only.

Completed calendar status typography:
- [x] Use a self-contained status-pill style with 14px semibold Source Sans 3, normal tracking, a 20px line height, balanced 4px/12px padding and a consistent 30px visual height. Keep labels on one line and prevent shrinking.
- [x] Preserve high-contrast published/unpublished colours, shared status explanations, 44px interaction targets and a single clear keyboard focus ring.
- [x] TypeScript/whitespace checks and read-only browser checks passed existing Published/Generated records at 1440/760/393/320px, including typography geometry, no overflow, tooltip access and Escape dismissal. No rota records changed.

The separate month/rota navigation correction is completed below.


Completed calendar navigation and status follow-up:
- [x] Replace the combined rota/month control with a native month/year selector grouped by year, including empty months. Previous/Next and Return to Current Month use the same date-only navigation.
- [x] Display all active rotas on administration calendars and published rotas only on parish calendars. Keep overlapping Masses, parish scope filters, selected-day markers, household roles/Undo and public volunteering intact. Existing rota URLs supply an initial month without becoming persistent filters.
- [x] Derive admin statuses from the displayed month, including overlapping date ranges, empty rotas and exceptional Masses moved into a month in parish local time. Multiple rotas open a compact named status list; a single rota uses one status pill; empty months have no misleading status.
- [x] Make calendar status pills native route links to their corresponding rota review pages, including every item in the multiple-rota list. Preserve immediate pending feedback and readable pills, with individual accessible link names.
- [x] Replace status tooltip paragraphs with a clear state heading, short visibility summary, separated concise guidance and link action hint. Keep shared non-interactive tooltip behavior, keyboard access, focus/pointer exit and Escape dismissal, including within the status popover.
- [x] Correct the temporary missing-component build error and confirm successful calendar page loading.

Completed shared header alignment correction:
- [x] Restore and preserve the burgundy header while removing root scrollbar-gutter rules that left an unpainted stripe on short pages.
- [x] Use one measured browser scrollbar allowance for the shared header inner layout and root page wrapper. Keep the header backdrop full width independently, without fixed scrollbar widths, altered native scrolling or page-specific fixes.
- [x] Observe scrollbar size changes and preserve the exact medal/arms assets, fabric texture, gold rule and responsive layout.
- [x] Verify classic and overlay modes at 1440/1100/760/393/320px with short/tall browser-only height fixtures. Pixel checks confirmed the red background reaches the usable viewport edge; coat-of-arms position/size stayed identical when scrolling became necessary, with no horizontal overflow. A simulated classic scrollbar width change from 17px to 19px was detected automatically.

Final verification: TypeScript, whitespace checks and all 66 library tests passed. Read-only browser checks passed Published/Generated transitions in both directions, picker/arrow agreement, legacy link normalization, overlapping Masses/statuses, empty months, public privacy, parish scope retention, selected-day highlighting, structured tooltip readability/Escape behavior, and actual navigation from both single and multiple-rota pills to the correct rota. Desktop/phone screenshots reviewed. No parish rota, Mass or assignment records changed. All queued tasks in this follow-up are complete.

Completed immediate rota-status popover dismissal:
- [x] Close the native multiple-rota popover synchronously when a status link begins same-window navigation, using the shared LoadingLink navigation callback. Preserve native modified-click/new-tab behavior.
- [x] TypeScript and whitespace checks passed. Read-only held-navigation browser checks verified both rota links, desktop mouse and phone keyboard activation, closed popover/cleared expanded state while the destination request remained pending, unobstructed Guild loading feedback, correct destinations and overlay cleanup. No parish records changed.


Completed shared publication control on rota review pages:
- [x] Replace the rota review page's status pill and separate Publish/Unpublish buttons with the same RotaPublicationControl used on overview cards. Keep confirmation dialogs, saved-state rendering, stale-publication checks, focus restoration and busy guards.
- [x] Represent Draft, Generated and Under Review as Unpublished while preserving workflow context in the tooltip. Retain explicit read-only Archived/Cancelled/Replaced states.
- [x] Remove unused standalone publication button components and their obsolete styles/help references.
- [x] TypeScript and whitespace checks passed. Read-only Published/Generated browser checks at 1440/760/393/320px passed switch labels/states, correct confirmation/rota target and publication token, tooltip context, Cancel/Escape/focus, keyboard activation, reload and no overflow. No rota states changed.

Completed rota review layout and shared creation flow:
- [x] Keep publication at the right edge and add a burgundy Add Mass heading action using the existing AddMassDialog scoped to the current editable rota.
- [x] Remove the inline extra-Mass form and redundant sticky-bar anchor; move shared typed-confirmation deletion to a separate footer after the editor.
- [x] Show shared liturgical colour strips and colour/cotta metadata on every existing Mass row. Reserve matching field alignment for rows without colours and keep appearance metadata out of date/time save payloads.
- [x] TypeScript/whitespace checks and read-only browser checks passed 1920/1440/1100/760/393/320px layouts, dialog target/default/reset/Cancel/Escape, preserved unsaved row edits, colour/no-colour rows, footer placement and deletion confirmation. No Masses or rotas were saved by tests.

Completed structured publication-toggle tooltips:
- [x] Reuse the shared status-help typography/layout on both list and detail toggles, with a Published/Unpublished heading, short visibility summary, concise workflow/retention guidance and separate action hint.
- [x] Keep accessible switch names/saved states, non-interactive help and Escape behavior. TypeScript and read-only overview/detail Published/Generated checks passed at 1440/393/320px, with consistent spacing and no tooltip overflow.

Current date/save-bar refinements:
- [x] Move the published-edit warning beside Save Changes, remove the repeated date helper text, and display a weekday-inclusive unambiguous parish date inside the field. Abbreviate on phone widths, preserve ISO storage and typed/calendar editing, and retain assignment/date/time independence.


Date/save-bar verification: all 67 library tests, TypeScript and whitespace checks passed. Read-only browser checks covered 17 widths from 320px to 1920px, including column and phone breakpoints: complete date text fits its control, wider screens show Sunday, 6 December 2026 and phones show Sun, 6 Dec 2026, duplicate date helper labels are absent, and the publication warning stays beside Save Changes. Typed dates, ISO input and calendar choices round-trip to ISO values; stale weekday prefixes are recomputed, invalid/leap dates are validated, and date changes preserve time/name/appearance payload boundaries. Published and unpublished pages retain appropriate warnings, and no edits were saved. Fresh desktop/phone page loads and normal accordion interactions produced no hydration warnings; the initial warning followed test-only DOM expansion before hydration. All queued work in this follow-up is complete.


Completed rota metadata and action-bar follow-up:
- [x] Remove duplicate readable time text from existing rota Mass rows; place the shared colour/cotta details directly under the date control, preserving field alignment and accessible labels.
- [x] Place Delete Rota at the left of the shared bottom action bar, Save Changes at the right, and saved/publication status immediately before Save. On phones, keep equal-width Delete/Save controls on one row and group the status above them.
- [x] Match action heights, widths, type weight, padding and alignment across rota editing toolbars and rota cards. Preserve destructive/primary hierarchy and keep deletion dialogs styled through shared dialog rules.
- [x] Keep editor and deletion forms independent; associate the external Save button with its own form. Empty rotas retain their toolbar and disabled Save state.

Completed page-level creation feedback:
- [x] Move Add Mass success feedback into a shared live notice area below the page heading on rota list/detail pages, keeping heading controls unchanged after creation.
- [x] Use LoadingLink for Open Mass with immediate pending text and Guild loading feedback; preserve native link behavior and the selected Mass destination.
- [x] Verify actual creation on both pages and a real toolbar save against an isolated database, including retained unsaved row edits and success feedback across revalidation.

Completed rota overview simplification and final cleanup:
- [x] Remove Mass/assignment/upcoming-staffing summaries from cards while retaining counts for publication/deletion confirmations. Make each date range the calendar link and remove the duplicate View Calendar action.
- [x] Place Delete at the left and Review Rota at the right of each card's action row; remove the internal horizontal divider and use one consistent spacing gap.
- [x] Make the individual rota title a calendar link with immediate loading feedback and a clear link affordance; remove its duplicate View Calendar link and editing-instruction paragraph.
- [x] Remove the redundant Rotas & Masses subtitle and sidebar parish/Guild text above Sign Out. Keep the approved header identity and navigation behavior.
- [x] Change only the outer Guild spinner arc to the approved navy token, preserving its artwork, inner ring, dark scrim and reduced-motion behavior.

Verification: final TypeScript and whitespace checks passed. Browser checks at 1920/1440/1100/900/760/601/600/393/320px passed metadata placement, no time helper, matched left/right actions, status proximity, independent forms, typed-deletion confirmation/Cancel/focus, native Save form ownership and no overflow. Isolated real browser saves passed Add Mass on detail and overview pages, correctly placed success notices, unchanged heading geometry, retained unsaved edits, immediate Open Mass pending feedback, correct route destinations, empty-rota controls, clickable titles/date ranges, simplified cards and no internal card border. Database inspection confirmed the toolbar save retained the existing date/time, colour/cotta, slot, server profile and assignment; new Masses had the expected rota, appearance and positions, and rota publication states were unchanged. Shared parish records were not mutated by tests.


Completed spinner arc colour swap:
- [x] Swap the existing light and brand-navy arc colours in the shared Guild loader: inner base segments use navy; the outer arc uses the previous soft-cream colour. Preserve burgundy/gold segments, artwork, dimensions, motion and loading behavior. CSS/whitespace verification passed.


Completed searchable rota table:
- [x] Replace overview cards with semantic table rows: rota name, linked dates, publication control, then Review and compact accessible Delete action. Reuse the same table for collapsed past/closed history.
- [x] Place the shared search filter beside Current & Upcoming; match names, dates and publication status, distinguishing Published from Unpublished. Preserve chronological ordering from the server query.
- [x] Keep table columns aligned, controls at least 44px, and narrow-screen scrolling contained with a sticky rota-name column. Anchor absolute accessibility text within the scroll container to prevent page overflow.
- [x] Remove obsolete card markup and CSS; preserve shared publication, deletion, pending-feedback and calendar-link behavior.

Verification: TypeScript and whitespace checks passed. Read-only browser checks at 1920/1440/1100/900/760/600/393/320px passed chronological order, query matching, exact publication filtering, empty results, Escape reset, calendar/review destinations, publication Cancel, typed-delete enablement/Cancel, minimum control sizes, search placement, contained scrolling and fixed rota names. No parish records changed.


Completed sortable rota columns and linked names:
- [x] Make Rota, Dates and Publication headers keyboard-accessible sort controls with ascending/descending indicators and aria-sort. Keep calendar order as the initial sort, with stable chronological ties and natural name ordering. Actions is not a sortable data column.
- [x] Link each rota name to its review page using LoadingLink and remove redundant Review Rota buttons and styling. Preserve the Delete action and calendar date link.
- [x] Keep sort state while searching, including no-match searches; keep history table sorting independent.

Verification: TypeScript/whitespace checks and read-only browser checks cover all three columns in both directions, keyboard activation, aria-sort, search/empty-result persistence, responsive controls and name-link destinations.


Completed rota table colour and heading refinement:
- [x] Use the shared accordion navy/ivory palette for table headers, retaining readable hover/focus states on sortable controls.
- [x] Reuse the previous cream header colour for row hover and keyboard-focus highlights, including the sticky name cell.
- [x] Use navy rota-name links and rename Dates to Calendar while preserving date sorting and calendar destinations.

Verification: whitespace and read-only browser checks passed computed brand colours, complete-row highlights, sorting, keyboard access, filtering, responsive layout and rota navigation.


Completed inline rota search count and server directory table:
- [x] Put the rota result count directly left of its search field on the same row, including phones. Preserve the shared live count and search description.
- [x] Replace admin server list entries with semantic table rows: linked server name, adult/minor type, status, qualifications and right-aligned assignment count. Preserve search, ordering and qualification-review destinations.
- [x] Share navy table headings, cream hover/focus highlights, fine borders and contained scrolling with the rota table. Keep names visible while scrolling and use LoadingLink for profile navigation.
- [x] Group the server result count with search through the shared optional layout; keep other search-header consumers unchanged.

Verification: TypeScript and whitespace checks passed. Read-only browser checks cover server search/empty results/Escape reset, profile destinations, table semantics, brand colours, minimum link targets, sticky names and no page overflow at 320–1920px. Rota count alignment passed at desktop and phone widths.


Completed qualification matrix and serving history:
- [x] Give every displayed qualification its own sortable column, with keyboard-accessible natural-name, date, count and qualification-state sorting. Qualified servers sort first on initial qualification selection.
- [x] Use text-free native checkboxes with server/role accessible names, 44px label targets, per-cell saving feedback, immediate saves and failed-save recovery. Omit Celebrant without changing existing qualifications.
- [x] Add an administrator-only validated save action with a transactional profile lock, stale-state guard and audit event. Preserve existing assignments; invalidate relevant server/assignment views.
- [x] Add sortable Last served from a single database aggregate: most recent past assigned Mass on published/archived rotas, excluding cancelled slots and Mass-specific unavailability. Use parish-local dates, None recorded for empty histories, and sort empty values last. Tooltip clarifies that attendance is not recorded.
- [x] Remove Type and Status columns while retaining profile search data and existing profile/qualification-review navigation.

Verification: TypeScript and whitespace checks passed. Isolated database checks passed grants/revocations, audits, rollback, stale/concurrent writes, inactive-role validation and assignment preservation. Isolated browser checks passed real grant/revoke saves and reloads, text-free cells, omitted Celebrant/Type/Status, failed-network recovery, signed-out/non-admin rejection, qualification and history sorting, parish dates/empty histories, 44px targets and no page overflow at 320–1440px. History fixtures cover archived/published records, future/draft/cancelled/unavailable exclusions and a UTC-to-parish-date boundary. No shared parish records were changed.


Completed server column reordering:
- [x] Place Assignments immediately after Last served in both headings and rows.
- [x] Keep ordinary server qualifications in their configured order, then Deacon and Subdeacon at the far right. Preserve role IDs, checkbox saving and column sorting.

Verification: TypeScript, whitespace and read-only browser checks passed column/header alignment, assignment/qualification sorting and responsive containment. No records changed.


Completed compact qualification headings: MC, Boat, Torch and Mitre / Crozier. Full qualification names remain in sorting accessibility labels, checkbox labels and help. Role IDs, saved data, sorting and other pages retain their existing names. TypeScript, whitespace and read-only browser checks passed.


Completed server matrix horizontal alignment: center Assignments and every qualification heading/cell through Subdeacon, including sorting labels/arrows and checkbox targets. Server and Last served retain left alignment. Whitespace and read-only browser alignment/sorting/responsive checks passed.


Completed Assignments column removal: remove the server-directory heading, cells, sort option, unused assignment count query/prop and column styles. Keep Last served and qualification editing intact. TypeScript and whitespace checks passed.


Completed birth-date controls and qualification guidance:
- [x] Replace Add Server's compact browser date popup with labelled Day, Month and Year controls: 48px height, 16px text, numeric day/year keyboards, birth-date autocomplete and direct year entry. Preserve canonical ISO submission, required/date/future validation and focused server-side errors.
- [x] Rename All servers to Server Qualifications and add the shared information icon beside it. Present the supplied guidance as two concise paragraphs, emphasizing immediate saving. Support hover, keyboard focus and touch through the root non-interactive tooltip system.
- [x] Remove How Qualifications Work entirely.

Verification: TypeScript, whitespace and read-only browser checks passed 320–1440px date targets/containment, leap/invalid/future dates, numeric fields, keyboard order, canonical intercepted form payload, Cancel/reopen reset, title/icon alignment, exact tooltip copy, hover/focus/tap access, Escape/focus dismissal and no redundant card. No server profiles were created in the shared database.


Completed Add Server layout, medal fallback and account-save fixes:
- [x] Align name fields as a pair, birth date/profile type on one desktop row, and account access as its own separated group. Stack on phones, keep 48px controls and equal footer actions, and make account guidance reflect the current selection.
- [x] Trace real isolated checkbox grant/revoke saves: no navigation overlay or oversized medal was observed. Reproduce the header's 1122px image fallback when styles are unavailable; bound its HTML width to 160px while preserving CSS-driven desktop/tablet/phone dimensions.
- [x] Reproduce Account Access saving successfully but reverting visually through a native form reset. Dispatch both account forms explicitly inside a transition, preserving controlled values and unsaved contact edits during profile linking.
- [x] Add consistent 8px spinner/text spacing through the shared account-form action style.

Verification: TypeScript/whitespace checks passed. Read-only responsive birth-date checks and an actual isolated Add Server save passed. Isolated account checks passed Parish User/Administrator changes, names/phones, reload persistence, profile unlink/link, zero native resets, pending guards and measured 8px spinner spacing. Database inspection confirmed birth date, account fields, profile links and existing assignments. Medal fallback checks passed with styles removed and at desktop/tablet/phone sizes.


Completed structured server tooltips and shared accounts/invitations tables:
- [x] Add scannable label/context/state/action/note help to every server-table header, profile link and qualification checkbox. Retain full role names, current approval/sort state and clear immediate-save guidance. Keep tooltips non-interactive and keyboard accessible.
- [x] Fix shared tooltip exit-timer cancellation: an earlier hide timer could cancel help scheduled for the next hovered control. Event/timer tracing identified the stale timer; header, checkbox and link hover/focus/Escape tests now pass.
- [x] Convert Existing Accounts to table rows for Account, Email, Access, Serving Profile and Children Managed, with LoadingLink profile/account navigation.
- [x] Restyle Invitations through the same table primitives, with Invited Person, Status, Created, Expires, Created By and Actions; keep newest-first ordering and existing cancellation/deletion guards.
- [x] Place both result counts immediately left of their search inputs. Preserve independent filtering, empty results and Escape reset.
- [x] Keep navy/ivory headers, cream hover/focus rows, fine borders, sticky first columns, scroll containment and blue name links in shared .admin-data-table/.admin-table-scroll/.admin-table-name-link rules. Remove the previous invitation-specific surface/header/body styling and obsolete list styling.

Verification: final TypeScript/whitespace checks passed. Read-only server tooltip checks passed every header, link/checkbox metadata, full names/states/actions, hover/focus descriptions, Escape and mobile bounds. Isolated accounts/invitations browser checks passed 320–1920px layouts, same-row counts, shared colours, profile/account links, filters/empty results and invitation date/status order. Actual isolated invitation cancellation and deletion persisted after reload; existing account/profile data remained available. A rejected Add Server submission retained day/month/year and profile type. Shared rota sorting/navigation regression checks passed. Temporary test resources were removed after verification; shared parish records were not changed by tests.


Completed compact server table header: replace the former 64px minimum with the shared 44px control height and center labels vertically. Browser checks at 320/393/900/1440/1920px passed a 45px header including its border, 44px sorting targets and no page overflow.

Completed Overview removal and shared-code cleanup:
- [x] Remove the Admin Overview interface and its queries/navigation; retain `/admin` as a compatibility redirect to Rotas & Masses. Remove obsolete frontend helpers, links, selectors and invalidations while preserving active compatibility routes and development diagnostics.
- [x] Share table wrappers/sort headings, controlled-form dispatch, invitation classification, appearance options, parish date formatting and UTC date/month keys. Centralize validation limits, invitation expiry, calendar/time units, staffing counts and control dimensions without changing policy values.
- [x] Replace accordion chevrons with a shared plus indicator rotating 45 degrees into an × on expansion and back on collapse. Preserve native details keyboard behavior and reduced-motion support; update opt-in diagnostics and remove obsolete chevron component/style references.

Verification: strict TypeScript with unused-symbol checks, all 69 library tests and a disposable production build passed. Read-only browser checks covered nine active routes, Overview redirect/access guard, navigation, 320–1920px layouts, sorting, header dimensions, actual intermediate accordion rotations, exact end states, Enter/Space and reduced motion. Isolated database checks passed qualifications/history, staffing pair rules and appearance metadata preservation; real isolated Add Server, account access/contact/profile linking and inline colour/cotta saves retained values without native form resets and persisted after reload. A broader qualification browser script encountered an extra fixture created by the separate Add Server check; database qualification concurrency/rollback checks passed. Temporary test container/database were removed. Shared parish records were not changed.

Completed supplied button-spinner artwork:
- [x] Replace the shared border spinner with the exact supplied add-circle-outline.svg, embedded once as a CSS mask. Inherit the button/control colour and retain existing 18px button, 16px navigation and 14px checkbox dimensions, rotation speed, pending text/spacing and reduced-motion behavior. The full-page Guild medal loading screen remains separate.

Verification: browser checks confirmed the embedded SVG matches the supplied source, 18px button dimensions, inherited colour, changing rotation transforms, reduced-motion suppression and accessible pending markup. The sign-in request was intercepted; no records changed. Whitespace checks passed. All queued tasks are complete.

Completed sliding accordion drawers and collapsible navigation:
- [x] Animate the shared native accordion content from zero to intrinsic height and back, clipping the drawer beneath its header. Keep closing content rendered until the transition ends. Reuse the indicator's shared duration/easing, respect reduced motion, and retain instant native disclosure in browsers lacking intrinsic-size/pseudo-element transition support.
- [x] Add a desktop navigation toggle using the shared animated +/× indicator. Collapse to a 72px icon rail with accessible link names, tooltips, current-page styling and sign-out access; expand to the existing responsive width. Keep the chosen desktop state across route changes, independent of the phone Menu state.
- [x] Update the phone Menu to the same animated indicator, preserving its existing expansion, keyboard operation and automatic close on navigation. Keep the header's dimensions and identities independent of navigation collapse.

Verification: strict TypeScript/unused-symbol checks and whitespace checks passed. Read-only browser checks sampled genuine intermediate drawer heights in both directions across schedule, household, rota editing, month setup and Mass detail; rapid reversals, Space operation, hidden closed content and reduced motion passed. Sidebar checks passed 320/393/760/761/900/1440px layouts, 44px controls, expanded/collapsed widths and reclaimed content, stable header geometry after fonts loaded, route-state persistence, current-page highlighting, Enter/Space operation and independent phone Menu behavior. Desktop/phone screenshots reviewed. No parish records changed. All queued tasks are complete.

Completed sidebar animation and Sign out alignment correction:
- [x] Keep a fixed-width internal navigation layout inside a narrowing clipping viewport. Preserve icon centers and row heights through both animation directions; retain single-line labels and a 12px right gutter instead of switching between hidden labels and centered icons.
- [x] Use `.sidebar-item` as the shared source of navigation/sign-out padding, typography, text alignment, hover treatment and responsive sizing. Remove Sign out's independent font/padding overrides and preserve labelled links/buttons and the mobile Menu.

Verification: frame-by-frame browser checks passed fixed icon centers, stable label heights/positions and intermediate widths while collapsing/expanding at 761/900/1100/1440px. Shared label inset, left alignment, font size and minimum control height passed for all items including Sign out at 320/393/760/761/900/1440px. Mobile navigation and containment passed; desktop screenshots reviewed. Strict TypeScript/unused-symbol and whitespace checks passed. No parish records changed. All queued tasks are complete.

Completed compact sidebar toggle placement and weekly rota disclosures:
- [x] Remove the desktop Menu label and its dedicated row. Position the icon-only 44px toggle beside the medal overhang, moving the navigation up. Keep mobile Menu wording, accessible labels/tooltips and fixed icon alignment.
- [x] Place the toggle above the branded header layer using named layer tokens. Browser hit testing reproduced interception by the header artwork before the correction and verified the corrected target receives pointer input.
- [x] Make every blue week header on individual rota pages a native accordion controlling both highlighted Masses and Daily Masses for that week. Start expanded, reuse shared summary/indicator/drawer motion and keep week state independent. Preserve the month builder's featured-Mass disclosures through an explicit shared component mode.
- [x] Reveal collapsed week and daily accordions when required inputs are invalid; keep local edits across collapse/expand.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks passed icon-only toggle placement, 44px target and pointer hit testing at 761/900/1440px; the stable-icon animation regression passed at 761/900/1100/1440px. Two existing rotas passed complete-week summaries, independent collapse, intermediate drawer heights, keyboard expansion, retained unsaved edits, nested invalid-field reveal, unique Mass rows and 320–1440px containment. The month builder's previous disclosures remained intact. Screenshot reviewed; all post-login mutations were blocked during rota checks. No parish records changed. All queued tasks are complete.

Completed the eight requested motion improvements, implemented and checked in order:
1. Dialogs/scrims: native top-layer entry/exit fades with a small vertical offset. Preserve focus, Escape and busy guards. Shared afterDialogExit cleanup keeps conditional contents mounted until exit finishes, protects reopened state and avoids delayed focus stealing.
2. Successful-save feedback: shared restrained cream highlights for assignment rows, qualification cells, account/profile forms, liturgical details and rota edits. Persistent status/error messages remain; failed saves do not trigger success highlights.
3. Calendar months: fade incoming month content only after ready data replaces the previous month; keep the toolbar stationary, initial hydration immediate and navigation free of artificial delays.
4. Publication switches: transition thumb position and track colour after confirmed saved state changes; Cancel leaves state unchanged.
5. Tables: share AnimatedTableBody across rota, server, account and invitation tables. Animate retained rows into new sort/filter positions and fade returning/new rows without duplicating controls or changing table semantics/focus.
6. Custom pickers/popovers: native information and rota-status popovers use short entry/exit fade/offset motion. Date-picker dialogs share modal motion; platform-native dropdowns remain native.
7. Tooltips: short fade-in after the existing delay, with immediate Escape/focus dismissal and unchanged non-interactive behavior.
8. Buttons: shared hover/press paint transitions without geometry changes; disabled controls are excluded and keyboard focus outlines stay immediate.

Shared CSS timing/easing/brightness tokens and animateUi provide cancellation and reduced-motion behavior. Imperative animations also cancel when reduced motion becomes active.

Verification: every step passed its own browser check before proceeding. Real qualification/account saves and publication confirmation/Cancel checks ran only against scheduler_motion_test through a temporary port-3001 container; both resources were removed. Read-only checks covered genuine dialog/popover/tooltip opacity frames, conditional-dialog exit content, save persistence, switch intermediate/end states, month navigation, table reordering/filtering/focus, button geometry/disabled states and reduced motion. Nine main routes passed desktop/tablet/phone containment and runtime checks. Strict TypeScript/unused-symbol checks, all 69 library tests, whitespace checks and a disposable production build passed. Shared parish records were not changed. All eight motion tasks are complete.

Completed scrollbar, tooltip and button-feedback corrections:
- [x] Reproduce tooltip-induced dialog overflow: the settled translate: 0 state created a containing block for viewport-positioned tooltip portals, increasing Add Server scroll width from 698px to 1341px. Set the settled native-dialog and popover translation to none, retaining entry/exit motion and genuine vertical scrolling.
- [x] Reproduce reused tooltip elements changing help text at full opacity with no active animation. Restart reveal in the root tooltip layout effect through animateUi on every target/content change, using a shared 220ms token. Remove the obsolete mount-only CSS animation. Keep immediate dismissal and reduced-motion cancellation.
- [x] Make button states visibly distinct: brighter hover, darker inset pressed treatment and a faster 80ms press response. Preserve dimensions, disabled-state exclusion, left alignment and immediate keyboard focus indication.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks confirmed unchanged dialog scroll dimensions before/after tooltip appearance, correct fixed tooltip coordinates and no horizontal overflow for Add Server at 1440/393/320px and Add Mass/nested date pickers at 1440/320px. Required phone-form vertical scrolling remained available. Dialog opening/closing, focus return, Escape and reduced motion passed. Tooltip tests captured genuine 220ms opacity changes on first appearance and reuse, plus immediate Escape and reduced-motion suppression. Button checks passed distinct hover/press brightness, inset shadow, unchanged geometry, release/disabled cleanup and reduced motion. No parish records changed.

Completed visible button-hover correction: brightness alone did not provide a clear surface change on white controls. Add a shared raised hover shadow and a cream hover fill for secondary buttons; keep the darker inset pressed state. Read-only browser checks passed primary/secondary hover-versus-press appearance, identical control geometry, visible reduced-motion hover and disabled-state cleanup. No form was submitted and no parish records changed. Whitespace checks passed.

Completed the latest queued input, interaction, layout and asset updates:
- [x] Set Delete Rota's placeholder to exact lowercase delete while preserving empty initial values and exact typed-confirmation enablement. Add shared examples for names, email, Canadian phone numbers, Mass/rota names and optional notes. Preserve labels, useful search/date-format hints, native date/time guidance and populated read-only controls.
- [x] Add restrained antique-gold underline transitions to text links; preserve navy/burgundy text palettes, keyboard focus and reduced motion. Exclude navigation, button-like links, calendar entries and staffing badges.
- [x] Share the sidebar item-gap token above/below the desktop toggle and between navigation items.
- [x] Add clearly differentiated icon-button hover/press surfaces without moving glyphs or controls.
- [x] Center auth panels in the available viewport below the intrinsic header using CSS grid. Short screens remain scrollable; no fixed header-height assumption is required.
- [x] Remove number underlines through the shared staffing-badge rule, preserving the volunteer/sign-in destination.
- [x] Consolidate approved website insignia under scheduler-app/src/assets/branding and shared SVG artwork under src/assets/icons. Preserve approved image bytes, remove two duplicate documentation copies and the unused menu icon, and relocate still-used document artwork to docs/assets/ordinariate-coat-of-arms-legacy.png. Update all three Typst references and branding documentation. Keep the supplied layout reference and original style guide.
- [x] Use ButtonSpinner as the single SVG-mask source for 27 spinner instances, retaining original size variants, colour, rotation and accessible markup. The bundled SVG URL avoids the development CSS-loader URL issue.
- [x] Share sidebar-action hover/press/focus styling across the top toggle, links, Sign out and mobile Menu. Correct native scroll-into-view moving a clipped full-width rail sideways: hit areas now follow the visible width, while fixed icon columns and nowrap labels preserve animation alignment.
- [x] Replace the full visual Administration heading with compact Admin text that remains readable in both sidebar states, retaining the full accessible Administration heading/landmark and tooltip.

Verification: each queued change passed targeted read-only browser checks. Delete confirmation tests never submitted a mutation. Checks covered placeholders/empty values/labels, exact confirmation guard, link palette/underline/geometry, toggle spacing, stronger icon states, header-aware centering and short-screen scrolling, badge decoration/destinations, shared sidebar states in both sizes, frame-by-frame fixed icon positions, and compact Admin visibility/tooltip. The short-desktop pointer check excluded Next's development-only corner indicator; native horizontal scroll was independently reproduced at scrollLeft 76 and corrected to zero. Raw HTTP artwork responses and canonical files match approved SHA-256 hashes; the shared SVG loads unchanged and spins at its existing size. All Typst asset references resolve and legacy artwork bytes are unchanged. Nine active pages passed responsive/runtime regressions. Strict TypeScript/unused-symbol checks, all 69 library tests, whitespace checks and a disposable production build passed. No shared parish records changed.


Completed the next queued theme, layout and control changes:
- [x] Center sign-in against the entire page including the header. Share header measurements with layout CSS; retain a safe gap and scrolling on short screens. This supersedes the earlier below-header centering.
- [x] Replace the secondary-button pressed treatment with warm cream/gold, burgundy ink and a fine inset border.
- [x] Share `TrashButton` between preview Mass removal, invitations, rota deletion and whole-day unavailable dates. Preserve typed-delete confirmation, creator permissions and the existing server action. Provide descriptive accessible labels and tooltips.
- [x] Rework month setup with navy accordion headings, a shared touch-sized month/year chooser, footer Undo Removal and a Mass count adjacent to the right-hand save actions. Use the same chooser for calendar navigation, preserving available-month constraints and immediate loading feedback.
- [x] Replace raised transparent badge feedback with a circular severity-tinted halo, preserving 44px touch targets and number contrast.
- [x] Bring calendar withdrawal hover/press states into the shared branded icon-control palette, with stable geometry and keyboard focus.

Targeted read-only browser checks passed full-page centering, secondary pressed styling, shared trash geometry/labels and preview Undo, desktop/phone month selection, year entry, Escape/focus return, calendar navigation, badge halo and calendar withdrawal states. No saved parish data was changed.

Final verification for this batch: strict TypeScript/unused-symbol checks, all 69 library tests, whitespace checks and a disposable production build passed. Responsive regression checks passed nine active pages at 1440, 900, 393 and 320px with no runtime errors or horizontal overflow. Visual review confirmed the month setup and month picker on desktop and phone. Shared parish data was not changed by verification.


Completed unavailable-date picker sizing and secondary trash-button consistency:
- [x] Replace both native date inputs in Mark Dates Unavailable with shared ServiceDateField controls. Preserve start/end synchronization, whole-day notes, submitted ISO field names, saving guards and Cancel. Keep the shared range help accessible and provide an end-date-specific validation message.
- [x] Make TrashButton use the canonical quiet-button secondary class. Remove its separate icon-control interaction palette, duplicate surface declarations and pressed-state exclusions. Keep only trash icon geometry separate; retain existing accessible labels and destructive confirmation behavior.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks passed both date calendars at 1440/393/320px, with 44px-or-larger day/navigation targets, no horizontal overflow, one-day/range synchronization, typed-date bounds and Cancel. Phone calendar appearance was reviewed. Existing rota, invitation and month-preview trash controls matched a normal secondary Cancel button at rest, hover and press, with unchanged 44px geometry. No unavailable-date records were present during the trash comparison, so that page was skipped rather than creating records; it uses the same TrashButton component. No saved parish data changed.


Implemented shared button ripple feedback:
- Root ButtonRipples delegates pointer/touch and keyboard/assistive-technology activation to native buttons and button-styled links, including dynamically opened dialogs.
- Clip the aria-hidden, pointer-inert decoration inside its own surface; preserve control geometry, focus outlines and native actions. Use current control ink for branded light/burgundy contrast, shared opacity and a 420ms motion token.
- Keep one ripple per control, cancel on pointer cancellation or live reduced motion, and centrally clean animations/listeners/observers. Retain the layer across React pending-label/spinner replacement without changing the label.
- Preserve badge/switch feedback and skip disabled, aria-disabled, busy and inert controls.

Targeted read-only browser checks passed contact-point origin, centered keyboard feedback, touch activation, color/clipping, stable button dimensions, rapid presses, cancellation, live reduced motion, disabled/busy suppression, nested calendars and modal controls, styled links, exclusions and phone overflow. Pending sign-in checks intercepted the request before it reached the server and confirmed spinner/ripple continuity. No saved parish records changed. Strict TypeScript/unused-symbol checks passed.

Final ripple verification: disposable production build and whitespace checks passed. Dialog/tooltip regression checks passed Add Server, Add Mass and nested date calendars at desktop and phone widths, preserving required vertical scrolling with no horizontal overflow or displaced tooltip coordinates.


Completed primary-button consistency:
- Browser comparison confirmed the schedule opener used a separate dark-burgundy hover override while the dialog Save button used the shared brightness/shadow states. Both already received the root ripple; opening the modal immediately covers its opener with the scrim.
- Consolidate native actions and button-styled links into one primary foundation for palette, typography, border/radius, padding, icon gap and touch sizing. Keep serving-button layout-only, remove the old primary hover override and replace serving-button-secondary references with quiet-button.
- Preserve specialized sidebar typography and unselected calendar-day weight. Keep immediate dialog opening, native actions and the existing delegated ripple/reduced-motion behavior.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only comparisons confirmed identical primary rest/hover/pressed palette, typography and ripple behavior across the schedule opener/footer, Add Mass opener/footer, Add Month link and Add Server opener/footer. Secondary trash comparisons passed on account, rotas, invitations and month preview. Nine active pages passed desktop/tablet/phone responsive checks without runtime errors or horizontal overflow. Pointer/keyboard/touch ripple, cancellation, cleanup, disabled/busy suppression, nested-dialog and reduced-motion checks passed. No saved parish records changed.


Completed the next calendar/availability interaction batch:
- [x] Improve actual fast-click ripple visibility: use a token-sized initial disc, hold the shared tint during the expansion phase, then fade. Per-keyframe easing preserves the intended hold interval. Keep dialog opening immediate and honor reduced motion. Browser capture confirmed the opener's ripple remains visible beneath the modal scrim.
- [x] Give calendar withdrawal and Choose Month previous/next-year arrows the shared navy secondary variant. Drive ink, border and pressed outline through secondary variables; remove their primary icon-state overrides and duplicate surfaces.
- [x] Include all three calendar scope-filter links in delegated ripple and control feedback. Selected-hover remains navy/white; unselected-hover remains cream/navy. Preserve native links, selected semantics and routing.
- [x] Replace household/settings date-specific availability Remove buttons with shared TrashButton, preserving server actions/hidden IDs and adding profile/date-specific labels and useful tooltips.
- [x] Fix month-trigger content movement caused by the transient ripple child invalidating the old :last-child icon selector. Use a stable label-adjacent chevron selector plus explicit left flex alignment, with a code comment.
- [x] Remove repeated date/time and generated edit-status captions from new-month rows. Add the requested explanatory code comment, retain liturgical details and underlying metadata, and share responsive weekday-date formatting with the rota editor.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks confirmed fast-click ripple tint/geometry, navy secondary states, all scope selections/ripples/hover/navigation, settings trash labels/submit IDs, and frame-by-frame month-trigger alignment at 1440/393/320px. Preview edits retained metadata without recreating captions; responsive weekday formatting, reduced-motion suppression and no horizontal overflow passed. No saved parish records changed.


Completed subsequent time, rota-action and sidebar requests:
- [x] Align new-month trash actions to the input row through shared MassRowActions, reserving label space only on wide rows and removing that spacer on narrow layouts. Keep 44px trash targets; supporting liturgical details do not move the action.
- [x] Replace all scattered time inputs with TimeField. Share 48px height, 16px text, minute steps, labels, native values and 44px navy secondary clock triggers. Preserve native device pickers, keyboard entry, controlled state, server form names, required validation and unsupported-API fallback. Use one time-column width token and responsive layout; avoid duplicate input implementations.
- [x] Add calendar status-pill hover, pressed and shared ripple feedback. Keep status palettes, actual pill clipping, the larger touch target, tooltips and rota navigation; use data-ripple-surface in the delegated handler rather than a second animation implementation.
- [x] Replace rota-row Positions arrows with contextual Serving Positions secondary buttons using people icons, shared navy styling, native LoadingLink navigation and immediate loading feedback. Align them with controls through MassRowActions.
- [x] Reproduce Sign out icon drift under collapse. The primary-button base's centered grid justification differed from anchor defaults. Start-align all sidebar-item content and share SidebarItemContent markup between links and Sign out; remove the unused signout-only class.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Time-field browser checks passed all contexts at desktop/tablet/phone widths, 48px heights, 16px text, 44px clock buttons, minimum field width, controlled/uncontrolled values, HH:mm submission, required validation, native picker invocation and unsupported-API fallback. Local unsaved previews confirmed row action alignment including liturgical details, phone layout and removal/Undo. Status-pill feedback passed Published, Under review and Generated states; Serving Positions buttons passed alignment, navigation and ten responsive widths. Frame-by-frame sidebar checks passed both animation directions at 1440/1100/900/761px plus mobile navigation, with no Sign out text leak or icon movement. No saved parish data changed.

Final verification for this batch: the disposable production build passed, along with strict TypeScript/unused-symbol and whitespace checks. Nine active pages passed final responsive/runtime checks at 1440/900/393/320px with no horizontal overflow or runtime errors. Dedicated time-field, row-alignment, status-pill/navigation and sidebar-collapse checks passed. The native picker UI remains browser/device-provided; phone-width checks used browser touch emulation. No saved parish business records changed.


Completed the follow-up picker and footer requests:
- [x] Diagnose status-pill ripple paint with real pointer presses and animation geometry. The generic 24px seed nearly filled a 30px-high pill. Keep the shared handler and clipping host, but use an 8px seed, stronger contrast and linear expansion on pills so the circle is visibly distinct. Preserve immediate navigation and reduced motion.
- [x] Replace Custom Rota's native start/end inputs with shared ServiceDateField calendars, using canonical field names, single-day synchronization, end bounds and nested-dialog focus handling. Reuse the shared rota-name limit.
- [x] Replace the remaining browser-owned time popup in TimeField with one app-styled dialog used everywhere. Provide large numeric hour/minute fields, AM/PM selection, keyboard confirmation, Cancel and unchanged-value handling. Preserve 12/24-hour typed entry, canonical HH:mm state/form values, required/range validation and optional blanks. Share parsing, formatting and validation in time-input.ts; associate rota-editor fields with their save form and clear stale validity on preset/range changes. This supersedes the earlier native-picker proxy implementation.
- [x] Consolidate month-save-bar horizontal spacing so both sticky editor footers align with panel edges on desktop and phones; keep counts beside save actions and local Undo feedback on the left.

Verification: all 75 library tests, strict TypeScript/unused-symbol checks and whitespace checks passed. Read-only browser checks passed pill growth/paint for Published and Generated, shared Custom Rota calendars at 1440/393/320px, custom time-dialog touch sizes/validation/noon-midnight/keyboard/Cancel, and canonical values across preview, defaults, ordinal overrides, extra/add Mass, rota editing and weekly availability. Invalid editor input blocks form validation; unchanged focus/blur does not create a custom-time edit. Footer/save/feedback edges align at desktop/tablet/phone widths. Nine active pages passed responsive/runtime checks. The disposable production build passed. No saved parish business records changed.

Completed header navigation and website calendar import:
- [x] Link the approved Guild medal to My Schedule for signed-in users and Sign In for visitors, using the root session and LoadingLink without changing artwork or header layout.
- [x] Replace terminal-only Import Calendar instructions with a JSON file picker, server-validated monthly review, explicit import confirmation and links to imported rotas. Share the CLI importer, transaction locks, monthly grouping and published/assigned-import protections. Bound uploads to 4 MB with transport headroom; require a matching reviewed-file fingerprint and record the importing administrator in audit events. Guard dialog closing during checks/imports and clear previews when files change.

Verification: medal navigation passed signed-in/signed-out and 1440/900/393/320px browser checks. Upload browser checks used only guild_import_ui_test: malformed JSON, wrong extension, oversized file, year-boundary three-month import, monthly preview/results, re-import preview, file changes and result navigation. Database checks confirmed three GENERATED rotas and actor audit records. Existing isolated import integration tests passed protection, atomicity, metadata, local-month and concurrency coverage; all 75 library tests and strict TypeScript passed. No parish business records changed.

Completed Help/resources and shared spinner follow-ups:
- [x] Add Help to the shared signed-in sidebar/mobile navigation with current-page highlighting and collapsed-rail tooltip. Provide the four supplied parish resources with clear website/PDF labels and compact descriptions. Verify PDF identities against the source site's Basics/Roles links. Centralize resource URLs and safe external-link behavior; keep serving details open when reference resources open in a new tab.
- [x] Link Thurifer role text on My Schedule to the same guide using the canonical TH role abbreviation, preserving household names, role ordering and availability controls.
- [x] Keep ButtonSpinner as the sole add-circle icon implementation and button-spin as its sole keyframe animation. Centralize duration in --motion-button-spin at 1600ms (formerly 800ms), with reduced-motion suppression unchanged.
- [x] Investigate the reported indefinite calendar check. No active or blocked import was found. A read-only dry run and fresh browser review of the supplied annual file both rejected the protected published November 2026 rota; the browser completed in approximately eight seconds. The original pending state could not be reproduced. Add a 15-second slow-preview notice and explicit Reload Page recovery, limited to the non-mutating check phase.

Verification: Help/role links passed browser checks at 1440/900/393/320px with a published Thurifer fixture only in guild_import_ui_test. Exact resource URLs, safe new tabs, PDF labels, link hierarchy, touch targets and no overflow passed. A deliberately stalled preview showed recovery and cleared the pending dialog on reload. Computed spinner duration was 1.6s and reduced-motion disabled it. Correctly encoded upload requests were denied for signed-out and non-administrator visitors. Strict TypeScript and whitespace checks passed. Shared parish records were not modified.

Final production verification: the disposable production build passed with the completed header link, JSON import, Help page, slowed shared spinner and slow-preview recovery. The temporary test app was stopped after verification; the parish app remained running.

Completed reload feedback, slower spinners and equal publication widths:
- [x] Share ReloadPageButton between import-check recovery and the page error boundary. Immediately render Reloading, ButtonSpinner, aria-busy, a live status and disabled repeat clicks; allow a painted frame before full document navigation.
- [x] Slow every shared button spinner again through --motion-button-spin: 3200ms per rotation, with reduced-motion suppression preserved.
- [x] Reserve the actual rendered width of Unpublished in both publication-switch states using an inaccessible overlapping sizing label. Keep font-responsive sizing and existing switch semantics instead of estimating label widths in pixels.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser measurements matched both publication states at 165.86px across 1440/900/393/320px viewports; switch size, visible state text and 44px touch targets were preserved. Reload feedback was observed before the document request, including live status, disabled/aria-busy and a 3.2s spinner. Calendar import POSTs were intercepted; no business records were modified.

Completed the interrupted refinements and the full master-baseline review:
- [x] Complete stationary Reload Page content and a persistent announcement outside the busy button; remove nested recovery announcements and keep publication switch tracks from shrinking.
- [x] Perform three rounds of three review passes across the tracked diff and untracked implementation against master/origin/master 178e3bb. Record scope, findings, evidence, remaining options and verification limits in docs/reviews/2026-11-22-full-change-review.md.
- [x] Reproduce and fix concurrent duplicate Mass creation; serialize creation and editing under parent-first rota locks. Add deterministic race regressions.
- [x] Make invitation cancellation atomic with acceptance and its audit record, preserving specific cancellation errors. Test concurrent winners and stale attempts.
- [x] Match account-name limits between both server contact-save paths and browser forms, and restrict the profile-link return route to its known local destination.
- [x] Fix shared date validity after parent changes and stale date/time drafts reappearing when earlier values are revisited.
- [x] Reproduce and fix whole-day unavailability being counted in Last served; use parish-local Mass dates and distinguish available overrides.
- [x] Remove permanently hidden calendar navigation/header code and stale CSS, retain a visible heading in the empty signed-in calendar, consolidate switch geometry and remove the sidebar flex portability warning. Update operational documentation.

Final validation: all nine migrations applied to a clean isolated database; 75 library tests, 11 database integration suites, strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks passed delayed reload feedback, date/time state and validation, equal publication widths, sidebar motion and nine responsive active pages; isolated browser checks passed empty calendars and forged overlong account-name rejection. The final disposable production build passed without the prior CSS warning. No parish business records changed. Remaining non-blocking options and their pros/cons are documented in the review report.

Completed approved medal replacement and input motion (28 November 2026):
- [x] Move the supplied AVIF into canonical branding assets as `saint-stephen-medal.avif`; remove the previous WebP and update both header and loader imports. Preserve native proportions and responsive artwork alignment.
- [x] Implement the five input effects in order: focus border/shadow, validation fade, saved-confirmation fade, contextual-hint reveal, and a restrained floating label within the existing above-field label row.
- [x] Add the subsequently requested slide-away placeholder through shared TextField markup and motion tokens. Keep labels visible, native examples accessible, typed values unobstructed, and specialized pickers/search layouts intact. Suppress motion when requested and use native placeholders in forced-colors mode.
- [x] Keep lighter placeholder grey distinct from entered text through one global token; reserve consistent feedback space and preserve persistent errors/success messages.

Verification: strict TypeScript/unused-symbol checks and all 75 library tests passed. Browser checks at 1440/1100/900/700/393/320px verified AVIF rendering, no horizontal overflow, stationary inputs, focus/label/hint/placeholder transitions, retained native labels/descriptions, and reduced-motion behavior. Real saves and server-side validation in the isolated `input_motion_test` database verified persistent messages, saved values, animation IDs and stable save-button placement. Add Server retained its specialized birth-date controls and dialog layout without horizontal overflow at phone widths. Shared parish records were not modified.

Final verification: the disposable production build passed after the placeholder and feedback refinements. The temporary app and isolated database were removed; the parish app was left running.

Completed textarea/search animation parity and switch symbols (28 November 2026):
- [x] Extend the shared TextField to native multiline text areas, including Notes and the copy-request fallback. Reuse focus, floating label and placeholder effects, preserving native editing, bounds, resizing and accessibility.
- [x] Move all table-search fields onto the shared implementation with hidden accessible labels, fixed search icons, shared focus/placeholder effects, filtering and Escape clearing preserved.
- [x] Add decorative +/− switch-thumb symbols following confirmed on/off state, with shared timing and reduced-motion handling; retain publication confirmation and saving guards.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Read-only browser checks verified textarea multiline values, limits, resizing, first-line placeholder alignment, focus/label/placeholder effects, phone layout, reduced motion and forced colors. Search checks covered rotas, servers, accounts and invitations, confirming hidden labels, fixed control/icon geometry, filtering, Escape clearing and phone layouts. No business records were changed.
Switch browser verification passed using DOM-only state simulation: horizontal stroke stays fixed, the vertical stroke animates between + and −, symbols remain hidden from assistive technology, and reduced motion removes the transition. Publication records were not toggled.

Fixed placeholders after clearing focused search fields (28 November 2026): shared TextField now restores its decorative example after native input clearing and controlled value resets such as Escape. Fresh focus retains the slide-away effect. Input observation uses the bubble phase so placeholder state and controlled onChange updates stay batched; capture-phase state updates could restore the previous controlled value before the change handler ran.
Verification: all four search controls passed read-only browser checks for initial focus animation, Backspace clearing, native search-clear clicks, Escape resets, retained focus, and reduced motion. Strict TypeScript/unused-symbol and whitespace checks passed. No business records were changed.

Completed shared checkbox drawing animation (28 November 2026):
- [x] Introduce Checkbox with a native input and one continuous decorative SVG tick/border trace. Checking draws forward; unchecking erases in the same direction. Use shared animateUi cancellation and one CSS duration token; retain settled initial states and live reduced-motion handling.
- [x] Migrate every checkbox: qualifications, calendar day visibility, one-off Mass exceptions and replacement agreement. Preserve handlers, native labels/validation/submission, disabled/busy states and save feedback. Maintain 44px targets, visible keyboard focus and a native forced-colors fallback.

Verification: strict TypeScript and whitespace checks passed. Isolated `checkbox_motion_test` browser fixtures verified real qualification grants/revokes and reload persistence, Space keyboard toggling, failure rollback, no initial trace, 650ms drawing, reduced motion, forced colors and native touch-target geometry. The uncontrolled phone calendar checkbox passed drawing and same-direction erasing checks. No shared parish records were changed.
Final verification: the disposable production build passed. The temporary checkbox test app and database were removed; the parish app and records were left intact.

Checkbox color refinement: use shared neutral-grey unchecked borders (#949494, retaining 3:1 contrast against the white checkbox surface) and keep the drawing/checkmark navy during hover. Remove the burgundy hover override so hovering cannot recolor an active trace. Preserve the distinct keyboard-focus indicator.

Serving-history investigation and fix (28 November 2026): Last served incorrectly restricted administrator history to published/archived rotas. Include assigned past Masses in draft/generated/under-review rotas too; continue excluding cancelled/replaced rotas, cancelled slots, future Masses, Mass-only unavailability and parish-local whole-day blocks. Update the tooltip and regression cases, including preservation across unpublishing.

Read-only parish inspection found one past assignment on 20 November in an under-review custom rota, plus a whole-day unavailability entry for that date. Three separate profiles share the same name; history remains profile-specific. The availability conflict still makes the current real history empty under the existing exclusion rule. No parish records were changed, and the user was asked whether whole-day unavailability should continue excluding assigned Masses.

Verification: strict TypeScript and isolated serving-history regressions passed, covering unpublished/archived history, unpublishing, local dates, cancellations/replacements, future dates and unavailability. Qualification fixture checks also passed.
Isolated browser verification passed: an under-review fixture displays Nov 20, 2026 and empty histories sort last in both directions.
The temporary history app and isolated database were removed after verification.

Assignment dropdown preservation (28 November 2026): remove the choices-version effect that reset every row when any position changed. Synchronize a draft only when that position's own saved assignee changes, and use submitControlledForm for Assign/Save/Unassign to avoid managed native resets. Refreshed candidate availability still disables conflicting choices and saves. No parish assignments were modified during verification.
Verification: strict TypeScript/unused-symbol and whitespace checks passed. An isolated Low Mass browser fixture passed selecting both acolytes before saving, preserving drafts across other-row Assign/Save/Unassign, own-row synchronization, retaining but disabling a conflicting choice, keyboard submit and reload persistence.

Stable Unassign pending layout (28 November 2026): reserve pending label/spinner width using shared PendingButtonContent for assignment buttons and Reload Page. Prevent wrapping within assignment actions and let their grid track accommodate intrinsic width. Keep profile icons while navigation is pending. Phone sizing retains 44px targets and keeps all three controls inside the panel.

Verification: strict TypeScript/unused-symbol and whitespace checks passed. Browser measurements at 1440/1100/1001/900/600/393/320px confirmed Save/Profile/Unassign share one row and retain identical positions and sizes during Removing, with no panel or page overflow. The Unassign POST was intercepted and never reached the server; no parish assignment was changed.

Shared contact-field focus and queued settings refinements (29 November 2026):
- [x] Browser inspection confirmed contacts already used TextField and shared border/hint/placeholder motion. Populated labels were already raised, so focus produced no additional label movement. Add a distinct focus lift globally while retaining the filled resting position and reduced-motion override. Move the remaining ordinary copy-link and typed-delete controls onto TextField without changing their native behavior.
- [x] End-date Previous already had native disabled state at its minimum month. Apply the shared navy secondary-button treatment to date arrows and define a visibly muted disabled secondary palette centrally, preserving bounds and suppressing hover/press effects for disabled controls.
- [x] Match weekly availability Status and Save to the canonical time-field height, and align weekday/label layout through shared availability-row styles while retaining responsive stacking.

Verification: strict TypeScript and whitespace checks passed. Read-only browser checks passed for filled/empty contact focus, field geometry, hints, placeholder clearing, phone layouts, reduced motion, copy-link selection and typed-delete focus without submission. Date-picker checks passed disabled boundary appearance, click/hover/ripple suppression, correct re-enabling after advancing and disabling upon returning, 44px targets and phone containment. No contact, availability or rota data was saved.
Weekly availability browser checks passed at 1600/1440/1200/1100/900/600/480/393/320px: all visible Status/From/Until/Save controls measure 48px, align in shared rows, and remain contained after responsive stacking.

Completed shared phone formatting and parish header link (29 November 2026):
- [x] Add one PhoneField using TextField and one libphonenumber-js formatter. Format existing values and blur events; preserve caret-safe raw editing, empty/incomplete entries, international country codes and extensions. Use a Canadian default, telephone input mode/autocomplete, a matching example and the existing length limit. Apply to Settings, server/admin account forms and invitation acceptance.
- [x] Link the approved coat of arms to https://sjhn.ordinariate.ca/ through the shared external-link component, with a descriptive accessible name, safe new tab and keyboard focus indication. Keep artwork, dimensions and header layout intact.

Verification: 79 library tests, strict TypeScript/unused-symbol and whitespace checks passed. Isolated phone fixtures verified display of saved raw Canadian/UK numbers, caret-safe editing, formatting on blur, extensions, international prefixes, incomplete/blank values, controlled and default-value form save/reload persistence, and phone layouts. The fixture app/database were removed; parish contact records were untouched. Header browser checks passed at 1440/1100/900/700/393/320px for image/link geometry, containment, touch size, accessible name, keyboard focus, noopener and preserved scheduler context after opening the parish site. The Docker development image was rebuilt with the locked dependency.
Final production build passed with all settings, phone-formatting and parish-header-link changes.

Shared field animation audit (29 November 2026):
- [x] Route weekly Availability Status/From/Until through TextField. TimeField and ServiceDateField now compose its shared frame, preserving native entry, canonical submission values, picker buttons and validation.
- [x] Migrate birth-date Day/Month/Year, month-picker Year and time-picker Hour/Minute fields. Preserve specialized geometry and reduced-motion behavior.
- [x] Migrate remaining native dropdowns: Mass form/pattern/rota, liturgical colour/cotta, profile type/adult/guardian, account access/profile linking, invitation choices, server qualification role, position assignment, replacement, volunteering and household selection.
- [x] Migrate invitation birth-date entry and calendar/configuration JSON file controls. Ordinary text, search, phone and multiline controls retain the same shared implementation. Hidden canonical inputs and animated checkboxes remain specialized.

Verification: the source audit found no visible native input, select or textarea outside TextField or the shared Checkbox. All 79 library tests passed. Read-only browser checks passed weekly Availability motion and 48px alignment at 1440/1200/1100/600/393/320px, picker values and date bounds, birth-date canonical values, label motion, stationary field geometry and reduced motion. No parish data was saved.
Administration browser checks passed the calendar file control, month setup, account details and Mass fields, including accessible labels and shared focus motion; month setup remains contained at desktop/393/320px. The production build and strict TypeScript checks passed.

Time/date suggestion policy (29 November 2026): TimeField now owns autocomplete="off", with capitalization and spelling assistance disabled for formatted time entry. The custom ServiceDateField uses the same attributes. Time picker parts and month-picker Year already disable autocomplete; personal contact and birth-date fields retain semantic autocomplete. Shared help identifies custom time fields and supplies time-only examples. Date-like text fails existing time validity checks and cannot replace the hidden canonical HH:mm value.
