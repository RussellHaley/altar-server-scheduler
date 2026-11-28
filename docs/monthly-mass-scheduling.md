# Monthly Mass scheduling

Use **Rota administration → Add a new month**. The next calendar month is selected automatically and can be changed. Review the list and select **Add [month]** to save it as a draft, then publish it when ready.

## Parish defaults

The canonical starting configuration is [`scheduler-app/prisma/monthly-template.json`](../scheduler-app/prisma/monthly-template.json).

| Pattern | Parish local time | Default form |
| --- | --- | --- |
| Monday–Thursday | 9:30 am | Daily Mass |
| Friday | 10:00 am | Daily Mass |
| Saturday morning | 9:30 am | Low Mass |
| Sunday morning | 7:30 am | Low Mass |
| Sunday afternoon | 2:30 pm | Solemn Mass |
| First Sunday afternoon | 3:30 pm | Solemn Mass |

Sunday afternoon forms can be changed to Sung, Solemn or Solemn High Mass. Dates and times are separate fields. A full weekday/date label helps identify a Saturday selected in place of Sunday. The date input displays dates such as `15 Nov 2026`, with a calendar icon inside the field. The calendar supports direct date entry and day targets at least 44 pixels wide on supported phone/desktop widths.

## Configuration format: JSON

JSON keeps the configuration portable, validates before anything is saved, and requires no extra parser dependency. Times use `HH:mm` in the named parish time zone; dates use `YYYY-MM-DD`.

| Field | Meaning |
| --- | --- |
| `version` | Configuration format version; currently `1`. |
| `month` | Exactly one month, such as `2026-12`. |
| `timeZone` | `America/Vancouver`. |
| `rules` | Named recurring patterns: weekdays, usual time, Mass-form key, optional allowed forms and ordinal overrides. |
| `exceptions` | A date-specific time/name/form change or cancellation for a recurring pattern. |
| `additionalServices` | Extra Masses on individual dates. Multiple Masses on one date are supported. |

The first-Sunday rule is part of the recurring pattern:

```json
{
  "id": "sunday-afternoon",
  "name": "Sunday afternoon Mass",
  "weekdays": ["sunday"],
  "time": "14:30",
  "templateKey": "solemn-mass",
  "templateChoices": ["sung-mass", "solemn-mass", "solemn-high-mass"],
  "ordinalOverrides": [
    { "weekday": "sunday", "occurrence": 1, "time": "15:30" }
  ]
}
```

Date exceptions identify the pattern and the exact date. For example, a one-off change uses `{ "ruleId": "friday-daily", "date": "2026-12-25", "time": "11:00" }`; a cancellation uses `"cancelled": true`. These are illustrative examples, not additional saved parish defaults.

An extra Mass has its own unique ID, date, time, name and template key, for example `{ "id": "extra-feast", "date": "2026-12-25", "time": "18:00", "name": "Extra feast Mass", "templateKey": "solemn-mass" }`. The example time is illustrative.

Use **Configuration file** on the new-month page to load or download JSON. The month review page also offers **Download saved monthly configuration (JSON)**, including saved date/time edits and extra Masses.

## Recurring defaults versus exceptions

- The next month reuses the last generated month's usual patterns.
- The first-Sunday time is recalculated for the new month.
- Specific-date exceptions and manually added Masses are kept in their original month. Weekday holy-day evening Masses are calculated afresh for the selected month.
- Change **Usual times and Mass forms** to establish different defaults for subsequent months.
- Edit individual preview rows for changes that apply only to the month being created. Moving or removing a row becomes a date-specific exception in the exported file.
- A repeated request to add an existing generated month opens that month without duplicating Masses or overwriting manual edits.

Monthly configuration is retained in the rota's JSON source metadata, so it survives container restarts. The downloadable file is portable; there is no requirement to edit a file inside a running container.

## After generation

Open **Edit Masses** for a rota. Change dates and times directly, then choose **Save changes** once for the edited rows. Each row links to its positions. Use **Add an extra Mass** in the sticky footer for feast days or other additions. The saved month footer links directly to its extra-Mass form.

Individual service pages offer **Edit service date, time or details**. Date/time/name edits keep service IDs, positions and assignments. A Mass form with assigned servers is locked until those assignments are cleared, because changing the form changes its required roles. Published rota edits become visible immediately; closed rotas cannot be edited.

Only administrators can generate or edit Masses. Generation validates the complete month before saving, creates a draft with all template positions in one transaction, and records an audit event. Local date/time values are converted explicitly to stored instants; invalid or repeated clock-change times are rejected rather than silently shifted.

## Holy days and extra Masses

New-month generation adds a 6:30 pm **Solemn High Mass** for weekday holy days of obligation. The date, time, form and name remain editable; the preview Mass can also be removed. Uploaded JSON is respected exactly, including previously removed extras. The recurring morning Mass is retained.

The calendar follows the [Ordinariate’s holy-day rules](https://ordinariate.net/holy-days-of-obligation), with the [parish’s Canadian list](https://sjhn.ordinariate.ca/worship--sacraments.html): January 1, Ascension Thursday (39 days after Easter Sunday), August 15, November 1 and December 25. December 8 is not a Canadian obligation. The January/August/November obligation is lifted when the date falls on Saturday or Monday. Sundays already have their usual Masses, so no third Sunday Mass is automatically added. Feast dates remain highlighted even when no extra Mass is generated. For 2026, Ascension is May 14, All Saints is **Sunday** November 1, and the Saturday August 15 obligation is lifted.

The Solemn High form is the chosen scheduling default, not a claim that a holy day requires that particular ceremonial form. The parish describes evening Solemn Masses at 6:30 pm on most solemnities; celebrants may adjust the actual form and time.

Masses are listed in Monday–Sunday weeks, with only dates inside the selected month. Ordinary daily Masses are collapsed by default. Each week has one visible “Sunday & holy-day Masses” section, with Sundays and feast days grouped in calendar order, then by Mass time. Ordinary daily Masses appear once in a collapsed group below. Dates stay in order within each group; partial weeks do not add dates outside the selected month. Extra-Mass forms start at 6:30 pm with Solemn High Mass and prefer the month’s holy-day date when available.

## Assignment qualifications

Serving positions use full role names. An empty qualified-server list is replaced by an explanation and a direct link to the server list for that role. Selecting a profile opens its qualifications with the required role preselected and a link back to the Mass. A profile must be active and explicitly qualified for the role before it can be assigned; creating a profile alone does not grant qualifications.

“Vimpe” is displayed as **Mitre / crozier bearer (bishop’s Mass)**. The existing role abbreviation remains unchanged for data compatibility. This role concerns the bishop’s insignia, rather than ordinary daily Mass duties. Daily/Low templates provide two preferred acolytes, with one sufficient to meet the minimum. Sung/Solemn templates provide the full team, and Solemn High uses four torchbearers. See [altar-server staffing rules](altar-server-staffing-rules.md) for the complete policy, badge counts and exceptions.

Each server can hold one position per Mass. Servers already assigned elsewhere remain visible in qualified-server lists with their current position named, but cannot be selected for a second position. A nearby link leads to their current position so the assignment can be cleared before moving them. Duplicate submissions from stale tabs return an inline message and refresh availability; assigning and clearing display progress. Assignment changes for the same Mass are serialized to prevent simultaneous submissions from bypassing the duplicate check.

## Visibility and publication

A draft, generated or under-review rota is visible only to administrators. Its state pill explains visibility on hover, focus or tap. **Publish rota**, beside the state pill, opens a confirmation describing the audience: everyone can see Mass dates and times, signed-in parish users can see assignments, and assigned servers see their Masses in their own schedule. Unfilled positions are summarized before confirmation. Publishing does not generate assignments or send notifications, and later saved edits are immediately visible. The confirmation shows progress while saving; closed rotas cannot be published.

## Adding one Mass

Use **+ Add Mass** beside **Rotas and Masses**. A dialog shows the destination rota and the Mass form, name, separate date/time controls, defaults and validation. Rota selection is explicit when several editable rotas exist. Saving updates the list and confirms which rota received the Mass. Cancel/Escape dismisses the dialog; closing and switching rotas are disabled while saving. The visible website uses Mass terminology, while internal Service model names and URLs remain unchanged.


## Deleting a Draft rota

**Delete Draft** appears next to publication controls on the rota list and Mass editing page. Confirmation names the rota and counts the Masses and serving assignments that will be permanently removed. Cancel receives initial focus. Server profiles, qualifications and accounts remain available, and deletion is recorded in the audit log. The confirmation disables controls and shows progress while deleting, then returns to the rota list with confirmation.

Only the `DRAFT` state can be deleted through this control. The server checks that state atomically during deletion, so publishing from another tab invalidates an open deletion confirmation. Generated, under-review, published and closed rotas do not offer this action.
