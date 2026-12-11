# Extracted parish liturgical calendars

`sjhn-2026-2027.json` contains the complete untimed extraction of
`SJHN Liturgical Calendar Nov 2026 to Nov 2027.pdf`. The actual document spans
November 1, 2026 through December 31, 2027: 14 pages, 426 dates, and 430 entries.
The four additional entries are separate morning/evening observances.

The JSON has two main collections:

- `entries`: dated observances, source titles, colours, morning/evening periods,
  cross markers, trailing annotations (including `L`, `O`, and `DW` references),
  bracketed and parenthetical annotations, and resolved page-specific footnotes.
- `pages`: month headings and cycles, all page notes, original extracted text,
  and positioned text runs with font and bold/italic markup. These retain source
  details without inferring liturgical ranks from typography.

`title` removes the leading cross marker and footnote stars; `title_source`
and `source_line` preserve their extracted representation. The PDF's ornamental
cross extracts as `y`, verified visually on its first page. Unexplained annotation
codes are preserved literally. By user instruction, each entry's `cotta_style`
is `lace` when its trailing annotations contain `L`, and `plain` otherwise.
General page instructions are retained at page
level, without automatically applying them to individual entries.

The adjacent `.txt` is the complete layout-preserving text extraction.
The JSON includes the PDF metadata and SHA-256 digest for provenance.

Reproduce with Python 3 and Poppler (`pdftotext`, `pdftohtml`, `pdfinfo`):

```sh
python3 scheduler-app/scripts/extract-liturgical-pdf.py \
  'SJHN Liturgical Calendar Nov 2026 to Nov 2027.pdf' \
  data/liturgical-calendars/sjhn-2026-2027.json
```

The extractor checks weekday/date agreement, complete date coverage, unique
entry IDs, and footnote resolution, and rejects unparsed date rows. No times or
Mass forms have been added. This source-data JSON is not directly consumable by
the application's timed Calendarium Anglicum service importer.

## Inferred classifications

`sjhn-2026-2027-inferred.json` is a separate derived calendar. Every source
entry is preserved, with an added `inferred` object containing rank, confidence,
evidence, season, season detail, week counter, and a standard symbol only where
recognised. The original extracted JSON remains unchanged.

The parish PDF takes precedence over the older calculated Ordo. Typography
is interpreted as follows, with named observances handled before generic rules:

- Explicit Solemnity of Title: solemnity, high confidence.
- Named major observances in bold capitals: inferred solemnities.
- Other Sundays: Sunday rank, rather than copying the old calendar's rank.
- Holy Family and Baptism: inferred feasts; Holy Week and Easter-octave days:
  primary liturgical days, not automatic weekday solemnities.
- All Souls: a commemoration, not an automatic extra evening Mass.
- Bold mixed-case titles: inferred feasts, including the parish's Ss Joachim
  & Anne on July 26, despite the older calendar's memorial classification.
- Regular named observances: inferred memorials.
- Italic named observances: provisional optional memorials, low confidence.
- Ferias and named seasonal weekdays: ferial classification, retaining all
  parenthetical saint commemorations in the source title.

Seasons are derived from named boundaries in the PDF. `season_detail` preserves
Epiphanytide, Passiontide, Holy Week, Ascensiontide and the Whit octave.
`season` uses broader compiler-compatible groups; `season_week` is a scheduling
counter rather than an assertion of an official precedence or lectionary code.
The initial November 2026 Trinitytide week counter is inferred relative to the
PDF's Trinity XXIV on November 15. No numeric rank priorities or unknown standard
symbols have been invented.

The derived file includes comparisons with the older calendar, but the inference
rules do not copy its ranks or seasons. Reproduce from the repository root after
running the font analysis documented in `FONT-ANALYSIS.md`:

```sh
python3 scheduler-app/scripts/infer-parish-calendar.py \
  data/liturgical-calendars/sjhn-2026-2027.json \
  data/liturgical-calendars/sjhn-2026-2027-font-analysis.json \
  data/liturgical-calendars/sjhn-2026-2027-inferred.json
```

There are 430 classified entries: 49 high-confidence, 258 medium-confidence,
and 123 low-confidence rank guesses. The low-confidence guesses are optional
observances and do not trigger additional evening Masses. See
`../schedules/README.md` for schedule generation and importer validation.
