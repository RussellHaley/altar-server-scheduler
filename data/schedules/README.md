# Importable parish schedule

`schedule-sjhn-pdf-2026-2027.json` contains 427 services for the configured
liturgical year, November 29, 2026–November 27, 2027. It uses the existing
Calendarium Anglicum compiler and `sjhn-2026-2027` dated scheduling rules with
the corrected regular Sunday principal time of 14:30 and first-Sunday time
of 15:30. The early Sunday Low Mass remains at 07:30.

The extracted PDF JSON supplies every service's liturgical title, colour,
and cotta style, plus footnotes, references and general page instructions.
Split morning/evening observances are selected by the service's local time.
PDF cotta styles take precedence over older dated cotta overrides.

Ranks and seasons are best guesses recorded separately in
`../liturgical-calendars/sjhn-2026-2027-inferred.json`, inferred from the parish
PDF's typography and titles. The older calculated Ordo is comparison evidence
only; its date classifications are no longer used by the generator.
Each service's notes retain inference confidence and reasoning so they survive
the application's import. The existing Christmas,
Holy Week and Easter day overrides are retained, including the configured
Good Friday `low-mass` form. Source dates outside the configured liturgical
year remain in the extracted calendar and are not scheduled here.

Regenerate from the repository root:

```sh
ruby scheduler-app/scripts/generate-pdf-schedule.rb \
  /home/osboxes/git/calendarium-anglicum \
  data/liturgical-calendars/sjhn-2026-2027-inferred.json \
  data/schedules/schedule-sjhn-pdf-2026-2027.json
```

Validate without connecting to a database:

```sh
cd scheduler-app
npm run calendar:import -- ../data/schedules/schedule-sjhn-pdf-2026-2027.json --validate-only
```

Before import, apply migrations and seed the service templates. With the
application's Docker Compose stack running, check the target database first:

```sh
docker compose exec -T app npm run calendar:import -- - --dry-run \
  < ../data/schedules/schedule-sjhn-pdf-2026-2027.json
```

Remove `--dry-run` to import. This creates an unassigned `GENERATED` rota;
it does not publish it. Its distinct source ID is `sjhn-pdf-2026-2027`, so
it will not replace rotas imported under the older `sjhn-2026-2027` ID.
File validation checks schema, time-zone conversion, and duplicate service
IDs/times. Database dry-run additionally checks active templates and whether
an existing rota can be replaced.
