#!/usr/bin/env python3
"""Derive reviewable parish classifications from PDF typography and titles."""
import argparse
from collections import Counter
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('calendar', type=Path)
parser.add_argument('font_analysis', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
source = json.loads(args.calendar.read_text())
analysis = json.loads(args.font_analysis.read_text())
fonts = {entry['entry_id']: entry for entry in analysis['entries']}
entries = source['entries']


def anchor(prefix, year):
    return date.fromisoformat(next(entry['date'] for entry in entries
                                  if entry['date'].startswith(str(year)) and entry['title'].startswith(prefix)))


advents = [date.fromisoformat(entry['date']) for entry in entries if entry['title'] == 'ADVENT SUNDAY']
christmases = [date.fromisoformat(entry['date']) for entry in entries if entry['title'] == 'CHRISTMAS DAY']
baptism = anchor('THE BAPTISM OF THE LORD', 2027)
prelent = anchor('SEPTUAGESIMA', 2027)
ash = anchor('Ash Wednesday', 2027)
lent1 = anchor('LENT I', 2027)
passion = anchor('PASSION SUNDAY', 2027)
palm = anchor('PALM SUNDAY', 2027)
easter = anchor('EASTER DAY', 2027)
ascension = anchor('ASCENSION DAY', 2027)
whitsun = anchor('WHITSUNDAY', 2027)
trinity = anchor('TRINITY SUNDAY', 2027)
november_reference = next(entry for entry in entries
                          if entry['date'].startswith('2026-11') and entry['title'].startswith('TRINITY XXIV'))


def season_for(entry):
    when = date.fromisoformat(entry['date'])
    # These boundaries are anchored in this PDF rather than copied from Ordo.
    if when.year == 2026:
        start = advents[0]
        if when < start:
            week = 24 + (when - date.fromisoformat(november_reference['date'])).days // 7
            return 'time_after_trinity', 'trinitytide', week, 'PDF Trinity XXIV on November 15 supplies the relative week count'
        if when < christmases[0] and not (entry['period'] == 'pm' and when.month == 12 and when.day == 24):
            return 'advent', 'advent', (when - start).days // 7 + 1, 'PDF Advent Sunday boundary'
        return 'christmas', 'christmastide', 0, 'PDF Christmas Day / Christmas Eve evening'
    if when <= baptism:
        return 'christmas', 'epiphanytide' if when >= anchor('THE EPIPHANY', 2027) else 'christmastide', 0, 'PDF Christmas, Epiphany and Baptism sequence'
    if when < prelent:
        return 'time_after_epiphany', 'epiphanytide', (when - baptism).days // 7 + 1, 'PDF Epiphanytide ferias'
    if when < ash:
        return 'pre_lent', 'pre_lent', (when - prelent).days // 7 + 1, 'PDF Septuagesima / Sexagesima / Quinquagesima'
    if when < easter:
        if when == easter - timedelta(days=1) and entry['period'] == 'pm':
            return 'easter', 'easter_vigil', 0, 'PDF Easter Eve evening entry'
        detail = 'holy_week' if when >= palm else 'passiontide' if when >= passion else 'lent'
        return 'lent', detail, max(0, (when - lent1).days // 7 + 1), 'PDF Ash Wednesday, Lent Sundays, Passion Sunday and Palm Sunday'
    if when < whitsun:
        return 'easter', 'ascensiontide' if when >= ascension else 'eastertide', (when - easter).days // 7 + 1, 'PDF Easter Day and Ascension Day'
    if when < trinity:
        return 'easter', 'whit_octave', 8, 'PDF Whitsunday through Whit Saturday; grouped with Easter for existing compiler'
    if when < advents[1]:
        return 'time_after_trinity', 'trinitytide', (when - trinity).days // 7, 'PDF Trinity Sunday and numbered Sundays after Trinity'
    if when < christmases[1] and not (entry['period'] == 'pm' and when.month == 12 and when.day == 24):
        return 'advent', 'advent', (when - advents[1]).days // 7 + 1, 'PDF Advent Sunday boundary'
    return 'christmas', 'christmastide', 0, 'PDF Christmas Day / Christmas Eve evening'


def rank_for(entry, font):
    title = entry['title']
    upper = title.upper()
    # Explicit parish language takes precedence over typography.
    if 'SOLEMNITY OF TITLE' in upper:
        return 'solemnity', 'high', 'PDF explicitly calls this the Solemnity of Title'
    if upper.startswith('ALL SOULS'):
        return 'commemoration', 'medium', 'Named commemoration; not treated as a weekday solemnity merely because it is uppercase'
    if any(upper.startswith(prefix) for prefix in (
        'CHRISTMAS DAY', 'THE EPIPHANY OF THE LORD', 'MARY, THE HOLY MOTHER',
        'THE IMMACULATE CONCEPTION', 'THE CHAIR OF ST PETER', 'ST JOSEPH, SPOUSE',
        'LADY DAY', 'ASCENSION DAY', 'WHITSUNDAY', 'TRINITY SUNDAY',
        'CORPUS CHRISTI', 'THE MOST SACRED HEART', 'THE NATIVITY OF ST JOHN THE BAPTIST',
        'SS PETER & PAUL', 'THE ASSUMPTION', 'ALL SAINTS’ DAY', 'CHRIST THE KING', 'EASTER DAY')):
        return 'solemnity', 'medium', 'Named major observance supported by bold uppercase parish typography'
    if upper.startswith(('HOLY FAMILY', 'THE BAPTISM OF THE LORD')):
        return 'feast', 'medium', 'Named feast occurring on a Sunday; uppercase Sunday style alone does not imply solemnity'
    if entry['weekday'] == 'Sunday':
        return 'Sunday', 'high', 'Sunday in the parish PDF; named special observances handled first'
    if upper.startswith(('CHRISTMAS EVE', 'MAUNDY THURSDAY', 'GOOD FRIDAY', 'HOLY SATURDAY', 'EASTER EVE', 'EASTER MONDAY', 'EASTER TUESDAY', 'EASTER WEDNESDAY', 'EASTER THURSDAY', 'EASTER FRIDAY', 'EASTER SATURDAY', 'ASH WEDNESDAY')):
        return 'primary_day', 'medium', 'Named primary liturgical day; distinct from a weekday solemnity for service generation'
    if font['title_style'] == 'bold':
        return ('solemnity', 'low', 'Otherwise unclassified bold uppercase weekday; tentative solemnity') if font['title_uppercase'] else ('feast', 'medium', 'Bold mixed-case principal title; strong feast pattern in font analysis')
    ferial = ('FERIA', 'EMBER', 'ROGATION WEDNESDAY', 'WHIT ', 'PASSION ', 'HOLY ', 'SPY WEDNESDAY', 'THURSDAY AFTER ASH', 'FRIDAY AFTER ASH', 'SATURDAY AFTER ASH', 'OCTAVE OF CHRISTMAS', 'REMEMBRANCE DAY')
    if any(upper.startswith(prefix) or (prefix == 'FERIA' and 'FERIA' in upper) for prefix in ferial):
        return 'ferial', 'medium', 'Named seasonal weekday / feria; saint named in parentheses does not replace the principal observance'
    if font['title_style'] == 'italic':
        return 'optional_memorial', 'low', 'Italic named observance; inferred optional memorial, exact rank not explicit in PDF'
    return 'memorial', 'medium', 'Regular upright named observance; inferred memorial from parish typography'


disagreements = []
for entry in entries:
    font = fonts[entry['id']]
    assert font['pdf_title'] == entry['title'], f"Stale font analysis for {entry['id']}"
    rank, confidence, evidence = rank_for(entry, font)
    season, detail, week, season_evidence = season_for(entry)
    symbol = next((symbol for prefix, symbol in [('CHRISTMAS DAY', 'nativity'), ('THE EPIPHANY', 'epiphany'), ('ASCENSION DAY', 'ascension')]
                   if entry['title'].startswith(prefix)), None)
    entry['inferred'] = {
        'rank': rank, 'rank_description': rank.replace('_', ' ').capitalize(),
        'rank_confidence': confidence, 'rank_evidence': evidence,
        'season': season, 'season_detail': detail, 'season_week': week,
        'season_evidence': season_evidence,
        'symbol': symbol, 'symbol_evidence': 'Compiler identifier from explicit title' if symbol else 'No reliable standard identifier inferred',
        'title_style': font['title_style'], 'principal_title_uppercase': font['title_uppercase'],
    }
    old = font['existing_ordo']
    if old and old['rank'] != rank:
        disagreements.append({'entry_id': entry['id'], 'date': entry['date'], 'pdf_title': entry['title'],
                              'inferred_rank': rank, 'existing_ordo_title': old['title'], 'existing_ordo_rank': old['rank'],
                              'decision': 'Use parish PDF inference; existing date classification is comparison only'})

result = {
    'schema_version': 1, 'kind': 'inferred_parish_liturgical_calendar',
    'source': source['source'], 'from': source['from'], 'to': source['to'], 'counts': source['counts'],
    'derivation': {
        'source_calendar': str(args.calendar), 'source_calendar_sha256': hashlib.sha256(args.calendar.read_bytes()).hexdigest(),
        'policy': 'Parish PDF titles and typography take precedence. Existing calculated Ordo is used only for comparison, never to fill ranks or seasons by date.',
        'limitations': ['Ranks are best guesses, not an official font legend.',
                       'Italic named observances are provisionally optional memorials.',
                       'No numeric precedence or unrecognised standard symbols invented.',
                       'season_week is a scheduling counter; season_detail preserves parish terminology.',
                       'Whit octave is grouped under Easter for the existing scheduling compiler.'],
        'rank_counts': dict(Counter(entry['inferred']['rank'] for entry in entries)),
        'confidence_counts': dict(Counter(entry['inferred']['rank_confidence'] for entry in entries)),
    },
    'pages': [{key: page[key] for key in ['page', 'month', 'sunday_cycle', 'weekday_cycle', 'notes']} for page in source['pages']],
    'entries': entries, 'rank_comparisons_with_existing_ordo': disagreements,
}
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(result['derivation'], indent=2))
