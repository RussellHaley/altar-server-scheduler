# Scheduler deployment and releases

- Servarica VPS01 serves `rota.sjhn.ca` using shared services maintained in the sibling `servarica-vps-infra` repository. Follow the [deployment instructions](deployment/README.md). The [scheduler cutover plan](vps01-deployment-plan.md) is historical.
- Use an isolated database for migrations, fixture data and auth testing. Before a live migration or cutover, verify an off-server backup and a restore. Honor any operator pause before taking the backup or changing either host.
- Keep the runtime and migration database roles distinct on shared PostgreSQL. Check readiness with the runtime role and verify the rehearsal hostname reaches the intended VPS and revision before updating public DNS.
- Use annotated `vYYYY.MM.N` release tags on reviewed commits. Check local and remote tags first. Build from the tag, compare loaded image fingerprints to release evidence before migrations, and keep the previous release and backup available.
- Keep deployment secrets, database dumps, credentials, SBOMs and vulnerability reports in private storage. Run npm audit and scan the built image off-host.
- For routine releases use the [VPS01 command list](../VPS01-COMMANDS.md#scheduler). The existing public VPS01 deployment uses the `trial` Compose profile. Let the operator run the production deploy command during this release session unless they ask the agent to deploy. Reuse the verified bundle when retrying a transfer and have the operator verify sign-in and the rota after the revision check.
- Use `npm run check` for type and unit checks, and `npm run db:deploy` to apply pending Prisma migrations locally. The workspace `test-db` command migrates and seeds one disposable PostgreSQL template, then runs each integration case on its own clone. Preserve the history of deployed Prisma migrations.

# Project UI instructions

- Follow the parent `../CLAUDE.md` instructions when that file is present.
- All future UI work must follow the user-supplied Guild of Saint Stephen visual style guide. Read [the guide](docs/branding/style-guide.md) before making UI changes; its original DOCX is stored alongside it.
- The approved baseline covers Source Sans 3 (weights 400, 500, 600, 700), the exact global brand-colour tokens, and the top header. Preserve existing layouts, components and behaviour unless the user authorizes additional changes.
- Use the full-width burgundy header, restrained fabric texture, fine antique-gold rules, Guild identity and parish identity described in the guide. Keep branding readable and responsive.
- Use only the exact approved Guild medal and Ordinariate coat-of-arms assets. Do not generate, trace, simplify or substitute insignia. The approved reference screenshot and supplied source artwork take precedence over approximate CSS values.
- If an approved asset or the reference screenshot is unavailable, implement the independent styling work and identify what remains missing. Do not claim an exact visual match without the references.
- The user subsequently supplied `docs/branding/layout-reference.png` for the general page-title and navy-sidebar layout, and rejected rounded cards with a single accent border across the top. Use square or minimally rounded panels with fine borders. Keep the next assignment and unavailability controls easy to use; the reference's remaining dashboard widgets are not final UI requirements.
- For servers, name the landing page “My serving schedule” and its navigation item “My schedule”, rather than “Dashboard”. Use plain, task-specific labels for assignment dates, Mass start times, roles and unavailability.
- Group upcoming serving assignments into “This week” and “Next week” (Monday–Sunday in parish local time), followed by “Later assignments”. Use matching navy accordion headers with shared plus indicators that rotate into an × when expanded; initially open this/next week and collapse later assignments. Display each assignment once; combine household members serving at the same Mass under one date/time. Avoid repeating schedule summaries in separate household panels.
- The monthly scheduling workflow starts with “Add a new month”. Confirmed parish Mass times are defined in `scheduler-app/prisma/monthly-template.json`; keep this as the canonical initial configuration. Recurring defaults carry forward, while date-specific exceptions stay in their original month. Keep date/time editing independent and preserve server assignments when either changes.

- Altar-server staffing rules are documented in `docs/altar-server-staffing-rules.md`. Use the shared policy and badge calculation on every Mass display; exclude clergy from ordinary server vacancies and preserve the Daily/Low minimum and thurifer/boat warning exceptions.

- Put administration navigation in the navy sidebar (and the mobile Menu), grouped under Administration with the current page highlighted. Avoid a duplicate pill navigation row across page tops. Use “Mass/Masses” in the visible interface; internal Service identifiers and routes remain stable.

- Use the shared `DialogCloseButton` for the top-right X on custom dialogs and information popovers. Tooltips stay non-interactive and dismiss with Escape or focus/pointer exit. Button-label casing is controlled by `--action-label-case` in globals.css (readable Title Case with spaces); interactive help is resolved by `interaction-help.ts` and displayed by the root `InteractionTooltips` component.

- Page forms use shared `.form`, `.form-fields-two`, and `.field-full` layout rules: labels above controls, 44px minimum controls, borderless fieldset layout, and compact right-aligned actions. Keep specialized date, checkbox, search and Mass editor layouts intact. Generic content grids align panels to their content; only comparable summary tiles stretch equally. New administration creation flows use shared-format dialogs with a page-heading action.

- Dialog footers use shared `.dialog-actions` with equal-width actions spanning the available width, including on phones. Keep Cancel before the primary action. Page-form actions remain compact. On My Schedule, show the Mass date first, then serving roles, then the time and remaining Mass details, with shared left alignment, with availability actions visually separated to the right or below on narrow screens; omit redundant role labels.

- Use `LoadingLink` for prominent route actions that need immediate pending feedback; preserve native link semantics even when styled as a button. Add a route loading boundary for pages with slow data loading. Mutating dialogs use `busyDialogProps` as the shared close-request/Escape guard while saving. `MarkUnavailable` is the shared whole-day/date-range dialog opened from the schedule heading; keep start/end fields visible and notes optional. Individual Mass assignments use `MassAvailabilityControl`: a direct Mass-only action with persistent Unavailable state and Undo, without a date dialog or separate success panel. Preserve separate whole-day blocks.

- Run fixture-based browser/database tests against an isolated database. Do not publish temporary test rotas into the shared running calendar; use read-only checks of existing records when an isolated environment is unavailable.

- Rota deletion is available to administrators for every rota state. Use the shared DeleteRotaButton and server deletion policy, exact typed delete confirmation, version/count checks and saving guards; preserve accounts, profiles, qualifications and whole-day availability. Test destructive flows only against an isolated database.

- Mass administration exposes inline colour/cotta editing above Altar Servers. Its controlled form dispatches the server action in a transition without a managed native form reset, so saved dropdown selections remain visible. Team summaries share the badge calculation; duties outside the ordinary team and clergy keep separate counts.

- Shared accordions animate native `::details-content` height through shared motion tokens where supported, with immediate native disclosure as the fallback and no motion under reduced-motion preferences. Keep the same plus/× indicator on desktop navigation collapse and mobile Menu controls; desktop collapse retains labelled icon links and does not move the branded header.

- Sidebar navigation links and Sign out share `.sidebar-item` styling. Desktop collapse keeps fixed icon columns while hit areas follow the visible rail width: keep icon centers and row heights fixed, labels on one line, and a right gutter throughout both animation directions.

- Individual rota editors use whole-week accordions for blue date-range headers; month setup retains featured-Mass disclosures. Reveal all enclosing disclosures for invalid inputs and preserve unsaved fields. The desktop icon-only navigation toggle sits beside the medal overhang above the header artwork layer.

- UI motion uses shared CSS timing/easing tokens and `animateUi` for imperative effects, including live reduced-motion cancellation. Preserve native dialog/popover focus and busy guards; use `afterDialogExit` before clearing or unmounting closing contents. Tables share `AnimatedTableBody`; calendar motion runs on month replacement, not initial hydration. Keep status/errors persistent, controls stationary during hover/press, and tooltip dismissal immediate.

- Settled dialogs and popovers must use `translate: none`, so viewport-positioned tooltip portals do not acquire a transformed containing block or create scrollbar overflow. Root tooltip reveals restart when the help target/content changes, including reused portal elements; keep the fade in the shared animateUi path.

- Sidebar actions (toggle, links, Sign out and mobile Menu) share `.sidebar-action` interaction states; retain the compact Admin label in both desktop states. Use shared inputPlaceholders examples without replacing labels or native date/time guidance. Keep exact delete confirmation hints lowercase.
- Canonical approved website artwork lives in `scheduler-app/src/assets/branding/`; reusable artwork lives in `src/assets/icons/` and button spinners use ButtonSpinner. Documentation artwork lives in `docs/assets/`; retain the required layout reference and original style guide in `docs/branding/`. Do not create duplicate insignia files.

- Use shared `MonthPicker` for month/year selection in calendars and month creation; keep available-month constraints and existing navigation semantics. Auth panels center against the whole page including the measured header, with safe scrollable layout on short screens.
- Use `TrashButton` for icon-only removal actions, retaining each action's confirmation/submit behavior and date-specific accessible labels. Calendar withdrawal and month-picker year arrows use the shared quiet-button-navy secondary variant; staffing badge feedback follows the severity-colored circle without raising the transparent touch area.

- MarkUnavailable uses shared ServiceDateField for both start/end dates, including accessible range help and contextual bounds validation. TrashButton is a quiet-button secondary action; its CSS defines only icon geometry, and its interaction palette must remain in the shared secondary-button rules.

- Button ripples are delegated by root ButtonRipples and timed through animateUi/--motion-ripple. Keep the decorative layer aria-hidden and pointer-inert, clipped independently of button content/focus rings. Preserve native handlers and pending labels; skip disabled/busy controls, badge counters and switches, and honor live reduced-motion cancellation. Do not add per-button ripple implementations.

- Native action buttons and button-styled links share the primary foundation in globals.css (palette, font, border/radius, padding, spacing and touch size). Keep serving-button as layout only; secondary variants use quiet-button. Preserve specialized navigation/date/table controls and use shared interaction/ripple rules rather than page-specific primary hover overrides. Open dialogs immediately even when their scrim covers the opener's ripple.

- Shared ripples start visibly, hold their tint during expansion, then fade; keep timing/opacity/initial-size tokens in CSS and open dialogs immediately. Calendar scope options participate in delegated ripple/feedback and retain their selected navy/white palette while hovered.
- Month-picker trigger alignment uses the label/chevron relationship rather than :last-child, because ripple decoration is appended transiently. New-month Mass rows display dates/times in controls without repeated captions or generated status summaries; retain liturgical details and metadata. Rota editors/builders share useShortDates for responsive weekday formatting.

- Use TimeField for every time input (Mass forms, month defaults/editors and weekly availability). It owns readable time entry, canonical HH:mm values, 48px field sizing, a 44px clock trigger and the shared app-styled hour/minute/AM-PM dialog; do not use browser-native time popups. Use --time-field-min-width in time columns; keep action alignment in shared MassRowActions.
- Calendar rota status pills share hover/pressed styling and use the delegated ripple's data-ripple-surface host so decoration stays inside the pill while its full touch target remains available. Preserve status colors and link navigation.
- Sidebar links and Sign out use SidebarItemContent plus the same sidebar-item layout. Explicitly start-align item content so the primary-button foundation cannot center overflowing columns during collapse.

- Custom Rota start/end dates use ServiceDateField with contextual range validation. Small rota status pills override ripple geometry/easing tokens for visible gradual circles while retaining the shared animation handler. Shared month-save-bar spacing aligns footer content with panel edges at all breakpoints.
