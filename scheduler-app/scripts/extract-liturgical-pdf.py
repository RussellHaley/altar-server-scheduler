#!/usr/bin/env python3
"""Extract an untimed parish calendar; requires Poppler's PDF utilities."""
import argparse
import calendar
from datetime import date, timedelta
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET


def extract(source, destination):
    raw = subprocess.check_output(["pdftotext", "-layout", str(source), "-"], text=True)
    metadata = subprocess.check_output(["pdfinfo", str(source)], text=True)
    with tempfile.TemporaryDirectory() as temp:
        xml_path = Path(temp) / "calendar.xml"
        subprocess.run(["pdftohtml", "-xml", "-hidden", "-i", str(source), str(xml_path)], check=True, capture_output=True)
        layout = ET.parse(xml_path).getroot()
    months = {name.upper(): number for number, name in enumerate(calendar.month_name) if name}
    header = re.compile(r"^([A-Z]+) (\d{4}) \(([ABC]) (I{1,2})\)$")
    row = re.compile(r"^\s*(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+)?(\d{2})\s+(?:(am|pm)\s+)?(.+)\s+(White|Black|Red|Green|Violet|Rose)(?:\s+(.*?))?\s*$", re.I)
    pages, entries = [], []
    for number, text in enumerate(raw.split("\f"), 1):
        if not text.strip():
            continue
        lines = text.splitlines()
        headings = [header.fullmatch(line.strip()) for line in lines if header.fullmatch(line.strip())]
        if len(headings) != 1:
            raise ValueError(f"Expected one month header on page {number}")
        month_name, year, sunday_cycle, weekday_cycle = headings[0].groups()
        year, month = int(year), months[month_name]
        notes, page_entries = [], []
        previous_weekday = None
        for line in lines:
            stripped = line.strip()
            if not stripped or header.fullmatch(stripped) or stripped.startswith("LITURGICAL CALENDAR"):
                continue
            match = row.fullmatch(line)
            if not match:
                if re.match(r"^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+)?\d{2}\s", stripped, re.I):
                    raise ValueError(f"Unparsed calendar row on page {number}: {line}")
                notes.append(stripped)
                continue
            weekday, day, period, title, colour, trailing = match.groups()
            weekday = weekday or previous_weekday
            previous_weekday = weekday
            when = date(year, month, int(day))
            if not weekday or when.strftime("%a").lower() != weekday.lower():
                raise ValueError(f"Weekday mismatch: {line}")
            cross = title.startswith("y ")
            marked_title = title[2:] if cross else title
            markers = re.findall(r"\*+", marked_title)
            entry = {
                "id": f"sjhn-pdf-{when.isoformat()}{'-' + period.lower() if period else ''}",
                "date": when.isoformat(), "weekday": when.strftime("%A"),
                "weekday_source": weekday, "period": period.lower() if period else None,
                "title": re.sub(r"\s+", " ", re.sub(r"\*+", "", marked_title)).strip(),
                "title_source": title, "cross_marked": cross,
                "colour": colour, "trailing_annotations": (trailing or "").split(),
                "cotta_style": "lace" if "L" in (trailing or "").split() else "plain",
                "bracket_annotations": re.findall(r"\[([^]]+)\]", marked_title),
                "parenthetical_annotations": re.findall(r"\(([^)]+)\)", marked_title),
                "footnote_markers": markers, "footnotes": [],
                "source_page": number, "source_line": line,
            }
            page_entries.append(entry)
        footnotes = {}
        for note in notes:
            found = re.fullmatch(r"(\*+)\s+(.*)", note)
            if found:
                footnotes[found[1]] = found[2]
        for entry in page_entries:
            for marker in entry["footnote_markers"]:
                if marker not in footnotes:
                    raise ValueError(f"Unresolved footnote {marker} on page {number}")
                entry["footnotes"].append({"marker": marker, "text": footnotes[marker]})
        xml_page = layout.findall("page")[number - 1]
        pages.append({
            "page": number, "month": f"{year:04}-{month:02}",
            "sunday_cycle": sunday_cycle, "weekday_cycle": weekday_cycle,
            "notes": notes, "source_text": text,
            "source_layout": {
                "page_attributes": xml_page.attrib,
                "fonts": [font.attrib for font in xml_page.findall("fontspec")],
                "text_runs": [{**run.attrib, "text": "".join(run.itertext()),
                               "markup": ET.tostring(run, encoding="unicode").strip()}
                              for run in xml_page.findall("text")],
            },
        })
        entries.extend(page_entries)
    dates = {entry["date"] for entry in entries}
    start, end = min(dates), max(dates)
    current = date.fromisoformat(start)
    while current <= date.fromisoformat(end):
        if current.isoformat() not in dates:
            raise ValueError(f"Missing date {current}")
        current += timedelta(days=1)
    if len({entry["id"] for entry in entries}) != len(entries):
        raise ValueError("Duplicate entry IDs")
    document = {
        "schema_version": 1, "kind": "untimed_liturgical_calendar_extraction",
        "source": {"file": source.name, "sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                   "pdf_metadata": metadata, "title": raw.splitlines()[0].strip()},
        "from": start, "to": end,
        "extraction_notes": [
            "No service times, Mass forms, ranks, or scheduling rules have been inferred.",
            "The PDF's cross glyph extracts as y; cross_marked records its presence, visually checked on page 1.",
            "By user instruction, cotta_style is lace when the trailing annotations contain L, and plain otherwise; original annotations are retained.",
            "Other trailing annotations such as O and DW references are preserved without assigning meanings.",
            "Page notes retain general instructions as well as footnotes; footnotes are also linked to entries.",
            "Source text and positioned XML text runs preserve typography, capitalization, and extraction evidence.",
            "This is source calendar data, not the timed Calendarium Anglicum service-import format.",
        ],
        "counts": {"pages": len(pages), "dates": len(dates), "entries": len(entries)},
        "pages": pages, "entries": entries,
    }
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    destination.with_suffix(".txt").write_text(raw)
    print(json.dumps({"output": str(destination), "from": start, "to": end, **document["counts"]}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    extract(args.pdf.resolve(), args.output.resolve())
