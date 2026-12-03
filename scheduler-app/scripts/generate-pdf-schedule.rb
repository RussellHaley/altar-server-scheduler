#!/usr/bin/env ruby
# Use the existing Calendarium compiler with the extracted parish PDF as the
# authority for titles, colours, cottas and separately inferred classifications.
require 'json'
require 'fileutils'
require 'digest'

abort 'Usage: ruby generate-pdf-schedule.rb CALENDARIUM_ROOT INFERRED_CALENDAR.json OUTPUT.json' unless ARGV.length == 3
root, input, output = ARGV.map { |path| File.expand_path(path) }
require File.join(root, 'lib/calendarium-anglicum/schedule')
calendar = JSON.parse(File.read(input))
abort 'Input must be a separately inferred parish calendar' unless calendar['kind'] == 'inferred_parish_liturgical_calendar'
config = CalendariumAnglicum::Schedules.load('sjhn-2026-2027')
entries = calendar.fetch('entries').group_by { |entry| entry.fetch('date') }
pages = calendar.fetch('pages').to_h { |page| [page.fetch('page'), page] }
days = entries.sort.filter_map do |date, records|
  next if date < config.from || date > config.to
  entry = records.first
  inferred = entry.fetch('inferred')
  primary = {
    'title' => entry.fetch('title'), 'symbol' => inferred['symbol'],
    'rank' => inferred.fetch('rank'), 'rank_description' => inferred.fetch('rank_description'),
    'colour' => entry.fetch('colour').downcase, 'colour_name' => entry.fetch('colour')
  }
  day = {
    'date' => date, 'weekday' => entry.fetch('weekday'),
    'season' => inferred.fetch('season'), 'season_week' => inferred.fetch('season_week'),
    'primary_rank' => primary['rank'], 'primary_colour' => primary['colour'],
    'primary_colour_name' => primary['colour_name'], 'celebrations' => [primary],
    'metadata' => { 'cotta_style' => entry.fetch('cotta_style') }
  }
  if records.length > 1
    day['metadata']['services'] = records.map { |record| { 'title' => record['title'], 'period' => record['period'] } }
  end
  day
end
ordo = {
  'source' => 'calendarium-anglicum',
  'profile' => { 'id' => 'sjhn', 'name' => 'Parish PDF with inferred classifications' },
  'liturgical_year' => config.liturgical_year, 'from' => config.from, 'to' => config.to,
  'days' => days
}
# The source literal is required by the application's compiler/import contract;
# provenance below identifies this PDF-derived adapter rather than a calculated Ordo.
document = CalendariumAnglicum::Schedules::Compiler.new(ordo, config).compile
document['schedule']['id'] = 'sjhn-pdf-2026-2027'
document['schedule']['name'] = 'SJHN 2026–2027 — Parish PDF Calendar'
document['schedule']['source_files'] += [File.basename(input), calendar.dig('source', 'file')]
document['schedule']['calendar_provenance'] = calendar.fetch('source').slice('file', 'sha256')
document['schedule']['classification_source'] = {
  'file' => File.basename(input), 'sha256' => Digest::SHA256.file(input).hexdigest,
  'note' => 'Ranks and seasons inferred from authoritative parish PDF typography and titles; no calculated Ordo classifications used.'
}
document['schedule']['review_notes'] = [
  'Regular Sunday principal Mass 14:30; first Sunday 15:30. Early Low Mass remains 07:30.',
  'Existing dated Christmas and Holy Week decisions retained, including the existing Good Friday low-mass template.',
  'Only the configured liturgical year is included; source PDF dates outside it remain in the untimed calendar.',
  'Lace/plain follows each relevant PDF entry, including split morning/evening observances, rather than older cotta overrides.'
]
document['services'].each do |service|
  records = entries.fetch(service.fetch('date'))
  # The Easter Vigil is explicitly named in the dated rules; split-date
  # observances otherwise follow local morning/evening time.
  entry = records.find { |record| record['period'] == (service['local_time'] < '12:00' ? 'am' : 'pm') } || records.first
  service['id'] = service['id'].sub('sjhn-2026-2027:', 'sjhn-pdf-2026-2027:')
  service['liturgical_title'] = entry.fetch('title')
  service['colour'] = entry.fetch('colour').downcase
  service['colour_name'] = entry.fetch('colour')
  service['cotta_style'] = entry.fetch('cotta_style')
  inferred = entry.fetch('inferred')
  service['rank'] = inferred.fetch('rank')
  service['rank_description'] = inferred.fetch('rank_description')
  service['liturgical_symbol'] = inferred['symbol']
  service['notes'] << "Parish rank inference: #{inferred['rank']} (#{inferred['rank_confidence']} confidence); #{inferred['rank_evidence']}"
  service['notes'] << "Parish season inference: #{inferred['season']} / #{inferred['season_detail']}; #{inferred['season_evidence']}"
  service['notes'] += ["PDF entry: #{entry['id']}; page #{entry['source_page']}"]
  service['notes'] += entry.fetch('footnotes').map { |note| "#{note['marker']} #{note['text']}" }
  service['notes'] += pages.fetch(entry['source_page']).fetch('notes').reject { |note| note.start_with?('*') }
  annotations = entry.fetch('trailing_annotations').reject { |annotation| annotation == 'L' }
  service['notes'] << "PDF references: #{annotations.join(' ')}" unless annotations.empty?
end
FileUtils.mkdir_p(File.dirname(output))
File.write(output, JSON.pretty_generate(document) + "\n")
puts "Generated #{document['services'].length} services: #{document['from']} to #{document['to']} -> #{output}"
