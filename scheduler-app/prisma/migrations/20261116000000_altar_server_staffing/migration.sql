-- Add preferred parish staffing positions without deleting requirements, slots or assignments.
CREATE TEMP TABLE parish_staffing_rules (template_key text, abbreviation text, count integer, display_order integer);
INSERT INTO parish_staffing_rules VALUES
('daily-mass', 'AC', 2, 100),
('low-mass', 'AC', 2, 100),
('sung-mass', 'AC', 2, 100),
('sung-mass', 'TH', 1, 101),
('sung-mass', 'CR', 1, 102),
('sung-mass', 'TB', 2, 103),
('sung-mass', 'MC', 1, 104),
('sung-mass', 'BB', 1, 105),
('solemn-mass', 'AC', 2, 100),
('solemn-mass', 'TH', 1, 101),
('solemn-mass', 'CR', 1, 102),
('solemn-mass', 'TB', 2, 103),
('solemn-mass', 'MC', 1, 104),
('solemn-mass', 'BB', 1, 105),
('solemn-high-mass', 'AC', 2, 100),
('solemn-high-mass', 'TH', 1, 101),
('solemn-high-mass', 'CR', 1, 102),
('solemn-high-mass', 'TB', 4, 103),
('solemn-high-mass', 'MC', 1, 104),
('solemn-high-mass', 'BB', 1, 105);

INSERT INTO "ServiceTemplateRequirement" ("id", "templateId", "roleId", "abbreviation", "requiredCount", "displayOrder")
SELECT 'staffing-template-' || md5(t.id || ':' || r.id), t.id, r.id, p.abbreviation, p.count, p.display_order
FROM parish_staffing_rules p JOIN "ServiceTemplate" t ON t.key = p.template_key JOIN "Role" r ON r.abbreviation = p.abbreviation
ON CONFLICT ("templateId", "roleId") DO UPDATE SET "requiredCount" = GREATEST("ServiceTemplateRequirement"."requiredCount", EXCLUDED."requiredCount");

UPDATE "PositionRequirement" pr SET "requiredCount" = GREATEST(pr."requiredCount", p.count)
FROM "Service" s JOIN "ServiceTemplate" t ON t.id = s."templateId"
JOIN parish_staffing_rules p ON p.template_key = t.key JOIN "Role" r ON r.abbreviation = p.abbreviation
JOIN "Rota" rota ON rota.id = s."rotaId"
WHERE pr."serviceId" = s.id AND pr."roleId" = r.id AND rota.state NOT IN ('ARCHIVED', 'CANCELLED', 'REPLACED');

INSERT INTO "PositionRequirement" ("id", "serviceId", "roleId", "requiredCount", "displayOrder")
SELECT 'staffing-service-' || md5(s.id || ':' || r.id), s.id, r.id, p.count, p.display_order
FROM "Service" s JOIN "ServiceTemplate" t ON t.id = s."templateId"
JOIN parish_staffing_rules p ON p.template_key = t.key JOIN "Role" r ON r.abbreviation = p.abbreviation
JOIN "Rota" rota ON rota.id = s."rotaId"
WHERE rota.state NOT IN ('ARCHIVED', 'CANCELLED', 'REPLACED')
AND NOT EXISTS (SELECT 1 FROM "PositionRequirement" pr WHERE pr."serviceId" = s.id AND pr."roleId" = r.id);

INSERT INTO "PositionSlot" ("id", "serviceId", "requirementId", "slotNumber", "state")
SELECT 'staffing-slot-' || md5(pr.id || ':' || n::text), s.id, pr.id, n, 'OPEN'
FROM "Service" s JOIN "ServiceTemplate" t ON t.id = s."templateId"
JOIN parish_staffing_rules p ON p.template_key = t.key JOIN "Role" r ON r.abbreviation = p.abbreviation
JOIN "PositionRequirement" pr ON pr."serviceId" = s.id AND pr."roleId" = r.id
JOIN "Rota" rota ON rota.id = s."rotaId", LATERAL generate_series(1, pr."requiredCount") n
WHERE rota.state NOT IN ('ARCHIVED', 'CANCELLED', 'REPLACED')
ON CONFLICT ("requirementId", "slotNumber") DO NOTHING;

DROP TABLE parish_staffing_rules;
