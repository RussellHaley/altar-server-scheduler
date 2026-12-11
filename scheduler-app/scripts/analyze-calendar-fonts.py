#!/usr/bin/env python3
"""Compare source PDF typography to existing Ordo classifications, without mutation."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('calendar', type=Path)
parser.add_argument('ordo', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
calendar = json.loads(args.calendar.read_text())
ordo = json.loads(args.ordo.read_text())
days = {day['date']: day for day in ordo['days']}
rows = []
for page in calendar['pages']:
    entries = [entry for entry in calendar['entries'] if entry['source_page'] == page['page']]
    colours = [run for run in page['source_layout']['text_runs']
               if re.search(r'\b(White|Black|Red|Green|Violet|Rose)\s*$', run['text'])
               and 600 < int(run['left']) < 775]
    assert len(entries) == len(colours), (page['page'], len(entries), len(colours))
    for entry, colour in zip(entries, colours):
        assert re.search(r'\b(White|Black|Red|Green|Violet|Rose)\s*$', colour['text'])[1] == entry['colour']
        runs = [run for run in page['source_layout']['text_runs']
                if abs(int(run['top']) - int(colour['top'])) <= 2
                and 150 <= int(run['left']) < 690 and run['text'].strip()]
        assert runs, entry['id']
        main = runs[0]
        style = 'bold' if '<b>' in main['markup'] else 'italic' if '<i>' in main['markup'] else 'regular'
        title = re.split(r'[,\[(]', entry['title'], maxsplit=1)[0].strip()
        day = days.get(entry['date'])
        primary = day['celebrations'][0] if day else {}
        rows.append({
            'entry_id': entry['id'], 'date': entry['date'], 'period': entry['period'],
            'pdf_title': entry['title'], 'pdf_colour': entry['colour'],
            'title_style': style, 'title_uppercase': title.isupper(),
            'colour_style': 'bold' if '<b>' in colour['markup'] else 'italic' if '<i>' in colour['markup'] else 'regular',
            'source_page': entry['source_page'], 'title_runs': runs,
            'existing_ordo': None if not day else {
                'title': primary.get('title'), 'rank': day.get('primary_rank') or primary.get('rank'),
                'rank_description': primary.get('rank_description'), 'rank_priority': primary.get('rank_priority'),
                'season': day.get('season'), 'season_week': day.get('season_week'),
                'colour': day.get('primary_colour'),
            },
        })
counts = Counter((row['title_style'], row['title_uppercase'],
                  row['existing_ordo']['rank'] or '(primary day / unlabelled)')
                 for row in rows if row['existing_ordo'])
report = {
    'purpose': 'Typography evidence compared with the existing calculated Ordo; the parish PDF remains authoritative.',
    'source_calendar': str(args.calendar), 'comparison_ordo': str(args.ordo),
    'counts': {'entries': len(rows), 'compared_entries': sum(bool(row['existing_ordo']) for row in rows)},
    'cross_tabulation': [{'style': key[0], 'uppercase': key[1], 'existing_rank': key[2], 'count': count}
                         for key, count in sorted(counts.items())],
    'entries': rows,
}
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(report['counts']))
for row in report['cross_tabulation']:
    print(row)
