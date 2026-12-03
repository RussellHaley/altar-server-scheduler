# Parish PDF typography and comparison

The parish PDF is authoritative. This analysis compares its typography against
the previously calculated Ordo, which is supporting evidence rather than a
source of corrections to the PDF. No extracted entries or generated services
were changed by this analysis.

All 430 PDF entries were matched to positioned title and colour text runs.
367 entries overlap the existing Ordo's November 29, 2026–November 27, 2027
range (including morning/evening entries).

## Likely conventions

| PDF typography | Evidence from the overlapping dates | Interpretation |
| --- | --- | --- |
| Bold, mixed case | 22 entries correspond to calculated feasts; one corresponds to a calculated memorial | Strong evidence for feast-level observances, with parish-specific differences |
| Bold, uppercase principal title | 17 correspond to calculated solemnities; also includes Sundays, primary liturgical days, and several other classifications | Major observances; cannot automatically label every entry a solemnity |
| Regular | 49 correspond to memorials, 50 to ferial days, 10 to primary/unlabelled days | Memorials and privileged weekdays share this style |
| Italic | 154 correspond to ferial days, four to memorials, two to calculated solemnities whose parish celebration is on another date | Likely optional/lower-priority observances and ordinary ferias; exact rank cannot be read from font alone |

Uppercase comparison uses the principal title before comma, bracket, or
parenthetical annotations; subtitles such as “Patron of Canada” do not demote
an otherwise uppercase heading. Per-entry text runs preserve mixed styling.

## Important discrepancies

- March 13: PDF has italic “Our Lady on Saturday”; calculated Ordo has
  St Joseph as a solemnity.
- March 19: PDF has bold uppercase “ST JOSEPH, SPOUSE OF THE BVM”; calculated
  Ordo has Friday in Passion Week. The parish date takes precedence.
- October 3: PDF explicitly has “ST JOHN HENRY NEWMAN, Priest & Doctor
  (Solemnity of Title)”; calculated Ordo has an ordinary Sunday.
- October 9: PDF has italic “Our Lady on Saturday”; calculated Ordo has
  St John Henry Newman as a solemnity. The parish date takes precedence.
- July 26: PDF bold mixed-case Ss Joachim & Anne corresponds to a calculated
  memorial. This is a potential parish elevation, not evidence the PDF is wrong.

These differences make date-only copying of ranks unreliable. The earlier
generated schedule should not be used as final: the copied classifications can
add evening Masses on dates the parish PDF does not treat as solemnities.

## Seasons

Font is not a season code. The PDF supplies season information through named
days, ferial titles, and colour changes. Compared with the calculated seasons:

- November 29: Advent Sunday aligns with Advent.
- December 25: Christmas Day aligns with Christmas.
- January 11: Epiphanytide Feria aligns with time after Epiphany.
- January 24: Septuagesima aligns with pre-Lent.
- February 10: Ash Wednesday aligns with Lent.
- March 28: Easter Day aligns with Easter.
- May 24: calculated time after Trinity begins, following the PDF's Trinity
  Sunday on May 23. The names of the season and the liturgical week need to
  remain distinct rather than assuming one naming scheme from the font.

The PDF additionally names Passion Sunday, Holy Week, Ascensiontide, and Whit
week. These distinctions should be retained when deriving parish seasons.

## Result

Typography provides useful evidence for deriving parish classifications,
especially distinguishing feasts from memorials. It does not provide a complete
one-to-one rank legend. Any derived rank should be stored separately with its
evidence and confidence, leaving the source extraction intact. Sunday and major
special-day headings must be handled separately from weekday solemnities when
deciding whether an extra 18:00 service is created.

The full per-entry comparison is in `sjhn-2026-2027-font-analysis.json`.
Reproduce it from the repository root:

```sh
python3 scheduler-app/scripts/analyze-calendar-fonts.py \
  data/liturgical-calendars/sjhn-2026-2027.json \
  /home/osboxes/git/calendarium-anglicum/output/calendar-sjhn-2026.json \
  data/liturgical-calendars/sjhn-2026-2027-font-analysis.json
```
