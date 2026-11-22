# Guild branding baseline

The user supplied `Guild_of_Saint_Stephen_Codex_Style_Guide.docx` on 14 November 2026 and requested its use for all future UI changes. `style-guide.md` preserves its text for repository tooling. The original DOCX remains the source document.

## Current application

The seven concepts in `../serving-ui-concepts.html` use Source Sans 3, the guide's exact global palette and its responsive burgundy header structure. The running scheduler now uses the same typography, global colour tokens and shared Guild/parish header. Its personal serving landing page implements the Next up concept with live assignments, an explicit unscheduled state and day/date-range unavailability. Contact details and recurring availability are retained under `/account/settings`.

## Artwork and visual verification

### Subsequent layout direction

The user supplied `layout-reference.png` (Sacred Service Scheduler Dashboard) as the reference for the general page-title and navy-sidebar arrangement. The user explicitly rejected rounded cards with a single top accent border. The website therefore uses persistent navy navigation, a prominent page heading, and square panels with fine borders. The server landing page is named “My serving schedule”, with “My schedule” in navigation, rather than “Dashboard”. On phones the sidebar collapses behind a labelled Menu control. Unavailability appears before later assignments on narrow screens.

The reference's calendar, service table, action tiles, swaps, notices and other widgets are not final UI requirements. The server's precise Mass time, role, unscheduled state and direct unavailability controls remain the priorities. The landing page groups upcoming assignments into “This week” (Monday–Sunday in parish local time) and “Later assignments”. Each assignment appears once. Household members at the same Mass share a date/time entry with separate names and roles, and the earlier duplicate household summary is removed. Source Sans 3 and the guide's palette remain the typography and colour authority.

- The current approved coat of arms is the exact user-supplied `CoatOfArms-edited.png` (390 × 502), supplied on 17 November 2026 and stored unchanged in the canonical [website branding assets](../../scheduler-app/src/assets/branding/ordinariate-coat-of-arms.png). The descriptive lowercase, hyphenated filename omits the editing suffix. It replaces the earlier repository artwork; earlier concept previews predate this replacement.
- The current approved medal is the user-supplied corrected `antique_chi_rho_bronze_medal.webp` (1122 × 1402), stored unchanged in the canonical [website branding assets](../../scheduler-app/src/assets/branding/saint-stephen-medal.webp). It replaces the earlier `Saint_Stephen_Medal_Baseline_Transparent.webp` with the damaged upper-right rim. The running header displays the corrected medal to the left of the Guild lettering. The earlier seven-concept comparison predates this asset and retains its original placeholder.
- The subsequently supplied layout screenshot is stored as `layout-reference.png`. It establishes the title/sidebar direction and the header's left-medal/right-coat-of-arms arrangement.
- The header uses shared markup across all seven concepts. Its coat-of-arms source is embedded once as a PNG data URL so the inline preview can display the original asset without an external image host.
- Source Sans 3 loads from Google Fonts. Arial and the system sans-serif font are fallbacks when offline.
- The running website loads the unmodified coat of arms through a static import from `scheduler-app/src/assets/branding/ordinariate-coat-of-arms.png`, allowing development source mounts and production builds to use the same image.
- On desktop, both separators, the Guild text area, the coat of arms and the parish text area share a 138 px content height. The medal uses its native aspect ratio. Its image box hangs 34 px below the header boundary so the visible artwork, allowing for its transparent margins, hangs about 26 px below the rule. The sidebar leaves space below it before the first navigation link. Responsive phone layouts stack the identity groups without clipping either emblem.
- The medal is served directly from the original WebP without an additional image-optimization pass, preserving the supplied transparent edges.

Preserve both stored source images, their native proportions and transparent edges. Do not regenerate, recolour or replace the insignia when changing header proportions.

### Medal source defect

The earlier 560 × 783 source had a missing upper-right section of its outer gold rim, confirmed by standalone rendering without header styles. The user supplied a corrected source, which now replaces it. The corrected file's opaque bounds are approximately x=141–975, y=37–1349 within its 1122 × 1402 canvas. Header sizing accounts for those transparent margins; preserve the complete supplied image.

### Medal horizontal alignment

The user’s subsequent alignment direction places the desktop/tablet header’s left gold divider directly above the right edge of the navy sidebar. Both now use --sidebar-width: 224px on wide layouts and 190px at 761–1100px. The full-width header’s first grid track accounts for its existing column gap, and the medal’s main visible artwork is centred within that left region. The exact 1122px source and alpha bounds (x=141–975 inclusive at alpha ≥128) remain unchanged; its transparent margins are accommodated with CSS positioning. Image dimensions, aspect ratio and vertical overhang are preserved.

At widths without a vertical sidebar, the existing responsive medal gutters remain: 24px in the compact desktop header, 16px on phones and 12px at 360px and below. Read-only Brave measurements passed at 2560, 1920, 1440, 1101, 1100, 1024, 1000, 850, 768, 761, 760, 700, 393, 360 and 320px. The divider matched the sidebar edge, visible artwork was centred within 0.2px, and no header text overlap or horizontal overflow occurred. Desktop/tablet screenshots were reviewed.

### Asset locations

Website insignia have one canonical copy in `scheduler-app/src/assets/branding/`, with descriptive lowercase, hyphenated names. This guide links to those originals rather than keeping duplicate artwork. The supplied layout reference and original style-guide DOCX remain here. The older coat of arms used by the three Typst project documents is stored separately as `docs/assets/ordinariate-coat-of-arms-legacy.png`; it is not used by the website.

Shared interface artwork lives in `scheduler-app/src/assets/icons/`. The supplied circular-plus spinner SVG is used through ButtonSpinner, which supplies a bundled URL to the shared colour-inheriting mask style. Navigation symbols remain code-native SVG paths in NavigationIcon; unused symbols are removed.
