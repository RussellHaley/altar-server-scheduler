# Guild of Saint Stephen — approved visual style guide

Verbatim text extraction of the supplied DOCX. The original document is stored alongside this file. Table cells appear as successive paragraphs.

Guild of Saint Stephen

WEBSITE VISUAL STYLE GUIDE  •  CODEX IMPLEMENTATION HANDOFF

Version 1.0  |  Approved visual baseline  |  14 November 2026

Reference: The latest user-approved dashboard mockup, with the approved pointed-oval Guild medal on the left and the approved Ordinariate coat of arms on the right.

1. Scope and visual intent

Create a dignified, reverent, contemporary Catholic identity for the altar-server scheduling website at Saint John Henry Newman Catholic Church, Esquimalt, British Columbia. Apply contrast, alignment, repetition, and proximity (CARP) to the branding. Prefer restrained elegance, accessible reading, and precise official insignia rather than excessive ornament.

STRICT SCOPE: This handoff specifies only the typeface, global colour tokens, and top header bar. Do not redesign the sidebar, calendar, tables, cards, forms, buttons, status treatments, or other UI elements.

2. Typography: Source Sans 3

Use Source Sans 3 as the primary website font, including the header. It is available from Google Fonts under the SIL Open Font License 1.1. Use weights 400 (regular), 500 (medium), 600 (semibold), and 700 (bold). Avoid script, faux-Gothic, or ornamental replacement fonts.

<link rel="preconnect" href="https://fonts.googleapis.com">

<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

<link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">

:root { --font-primary: "Source Sans 3", Arial, sans-serif; }

body { font-family: var(--font-primary); font-weight: 400; font-synthesis: none; }

Use clear hierarchy through size, weight, spacing, and colour; keep normal interface tracking restrained. Codex decides sizes outside the top header. Ensure text remains comfortably readable.

3. Global colour palette

The following are visual approximations of the approved generated mockup, not source-file measurements. They are starting implementation tokens, subject to direct comparison with the baseline screenshot.

Token

Hex

Role

Primary burgundy

#800C20

Ecclesiastical brand colour

Deep burgundy

#46030F

Header depth

Burgundy highlight

#98182A

Subtle tonal highlight

Deep navy

#082C4D

Secondary institutional colour

Navy highlight

#173E61

Lighter navy treatment

Warm ivory

#FDF6EF

Light neutral

Soft cream

#F4E8D6

Secondary warm neutral

Antique gold

#B69A65

Restrained decorative rule

Gold highlight

#D2B469

Limited highlight

Dark text

#172B42

Text on light surfaces

White

#FFFFFF

Text on dark surfaces

:root {

  --brand-burgundy: #800C20;

  --brand-burgundy-dark: #46030F;

  --brand-burgundy-highlight: #98182A;

  --brand-navy: #082C4D;

  --brand-navy-highlight: #173E61;

  --brand-ivory: #FDF6EF;

  --brand-cream: #F4E8D6;

  --brand-gold: #B69A65;

  --brand-gold-highlight: #D2B469;

  --brand-text: #172B42;

  --brand-white: #FFFFFF;

}

Use burgundy and navy as the foundational brand colours, ivory as the light neutral, and antique gold sparingly. Avoid loud metallic effects and bright yellow-gold. Verify accessible contrast, targeting WCAG 2.2 AA for normal text and controls.

4. Top header bar

Use a full-width deep-burgundy header with a barely perceptible woven/fabric texture, restrained tonal variation, a fine antique-gold bottom rule, warm-white type, and the two exact approved emblems. It should feel formal and refined, not like a medieval illustration.

.guild-header {

  background: linear-gradient(115deg, #720A1C 0%, #800C20 32%,

              #590513 75%, #46030F 100%);

  border-bottom: 2px solid #B69A65;

}

Use a subtle texture layer at low opacity; do not introduce visible grain, marble, distressed paper, or movement. Use an approximately 170 px desktop header height as an initial proportional target, then compare with the approved screenshot.

Header structure and typography

LEFT: Approved Guild medal, near the left edge. Preserve its pointed-oval shape and aspect ratio; it may hang slightly below the header boundary. Apply only a restrained separation shadow.

CENTRE-LEFT: “GUILD OF SAINT STEPHEN” over “ALTAR SERVER SCHEDULER”. Align both to one left edge. Main line: Source Sans 3 600/700, approximately 48–52 px desktop, letter-spacing ~0.02em; subtitle: 400/500, approximately 23–25 px, letter-spacing ~0.24em. Use warm ivory/white.

RIGHT: Approved Ordinariate coat of arms followed by “SAINT JOHN / HENRY NEWMAN / CATHOLIC CHURCH” and the smaller lines “The Personal Ordinariate / of the Chair of Saint Peter”. Use Source Sans 3, with appropriately clear hierarchy.

DIVIDERS: Two thin antique-gold (1–2 px) vertical lines—between medal and Guild title, and between Guild title and parish identity. Inset lines from the header edges.

RESPONSIVE: Reduce sizes and rearrange the right group when needed; never distort or crop either emblem or squeeze text until it is unreadable.

5. Exact approved branding assets

Guild of Saint Stephen medal

Use the exact approved antique-bronze/gold pointed-oval (vesica-shaped) medal artwork: central Chi-Rho, crown above, palms below, and the correct perimeter inscription. Do not recreate it as a generic Chi-Rho or change the inscription, symbol geometry, or finish. Use an independently stored transparent image, retaining native proportions.

Ordinariate coat of arms

Use the exact approved transparent-background coat of arms most recently supplied and selected: white mitre with red/gold bands and blue/red jewels; red tassels; red/blue divided shield; two gold keys; central staff and white/blue lily ornament. Preserve original artwork and colours; do not substitute a simplified or newly generated shield.

Store the emblems as separate static assets, not flattened into the background. Render with object-fit: contain; retain transparency, proportions, and sufficient high-density resolution. Avoid colour filters. Supply concise descriptive alternative text.

6. Codex implementation boundaries

Implement: (1) Source Sans 3 as the primary font; (2) global brand-colour variables; (3) the approved top-header background, subtle texture, fine rules, lettering, alignment, and emblem placement; and (4) both exact, separately loaded image assets.

Do not otherwise modify the sidebar, calendar, service-assignment tables, availability panels, action tiles, forms, statuses, application routes, or functional behaviour. Make only minimally necessary integration changes.

7. Acceptance criteria

Source Sans 3 loads and is used consistently.

Header tone, texture, proportions, dividers and hierarchy visually match the baseline.

Gold accents are fine and restrained, not dominant.

Both official emblems match their exact approved reference images and retain transparent edges and proportions.

Header content remains readable and sensibly responsive.

No unrelated components or application behaviour have been redesigned.

VISUAL AUTHORITY: The approved dashboard screenshot and the two approved emblem source assets take precedence over approximate CSS values in this document.
