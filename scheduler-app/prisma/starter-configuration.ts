import { massStaffingRules } from "./staffing-rules";
import type { PrismaClient } from "@prisma/client";

const roles = [
  ["Celebrant", "CE"],
  ["Deacon", "DE"],
  ["Subdeacon", "SD"],
  ["Acolyte", "AC"],
  ["Thurifer", "TH"],
  ["Crucifer", "CR"],
  ["Master of Ceremonies", "MC"],
  ["Boat Bearer", "BB"],
  ["Torch Bearer", "TB"],
  ["Vimpe", "VI"],
] as const;

const templates = [
  {
    name: "Solemn High Mass",
    key: "solemn-high-mass",
    serviceType: "Mass",
    requirements: [["CE", 1], ["DE", 1], ["SD", 1]],
  },
  {
    name: "Sung Mass",
    key: "sung-mass",
    serviceType: "Mass",
    requirements: [["CE", 1]],
  },
  { name: "Daily Mass", key: "daily-mass", serviceType: "Mass", requirements: [["CE", 1]] },
  { name: "Low Mass", key: "low-mass", serviceType: "Mass", requirements: [["CE", 1]] },
  { name: "Solemn Mass", key: "solemn-mass", serviceType: "Mass", requirements: [["CE", 1]] },
  { name: "Requiem Mass", key: "requiem-mass", serviceType: "Mass", requirements: [["CE", 1], ["AC", 2], ["TH", 1], ["BB", 1], ["CR", 1], ["TB", 2]] },
] as const;

export async function ensureStarterConfiguration(prisma: PrismaClient) {
  await prisma.$transaction(async (tx) => {
    // Initial setup adds missing records without changing existing parish configuration.
    const roleIds = new Map<string, string>();
    for (const [displayOrder, [name, abbreviation]] of roles.entries()) {
      const role = await tx.role.upsert({
        where: { abbreviation },
        update: {},
        create: { name, abbreviation, displayOrder },
      });
      roleIds.set(abbreviation, role.id);
    }

    for (const template of templates) {
      const saved = await tx.serviceTemplate.upsert({
        where: { name: template.name },
        update: {},
        create: { name: template.name, key: template.key, defaultServiceType: template.serviceType },
      });
      const staffing = massStaffingRules[template.key];
      const clergy = template.requirements.filter(([role]) => ["CE", "DE", "SD"].includes(role));
      const requirements = staffing ? [...clergy, ...staffing] : template.requirements;
      for (const [displayOrder, [abbreviation, requiredCount]] of requirements.entries()) {
        const roleId = roleIds.get(abbreviation);
        if (!roleId) throw new Error(`Unknown starter role: ${abbreviation}`);
        await tx.serviceTemplateRequirement.upsert({
          where: { templateId_roleId: { templateId: saved.id, roleId } },
          update: {},
          create: { templateId: saved.id, roleId, abbreviation, requiredCount, displayOrder },
        });
      }
    }
  });
}
