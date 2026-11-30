import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createPrismaClient } from "../prisma/client";
import { importCalendar } from "../src/lib/calendar-import";

const prisma = createPrismaClient();
function usage(): never {
  console.error("Usage: npm run calendar:import -- PATH/TO/SCHEDULE.json [--dry-run]");
  process.exit(1);
}

function parseArguments() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const paths = args.filter((argument) => argument !== "--dry-run");
  if (paths.length !== 1) usage();
  return { path: paths[0] === "-" ? "-" : resolve(paths[0]), dryRun };
}

function readStandardInput(): Promise<string> {
  return new Promise((resolveInput, reject) => {
    let input = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk: string) => { input += chunk; });
    process.stdin.on("end", () => resolveInput(input));
    process.stdin.on("error", reject);
  });
}

async function main() {
  const { path, dryRun } = parseArguments();
  const input = path === "-" ? await readStandardInput() : await readFile(path, "utf8");
  const result = await importCalendar(prisma, JSON.parse(input), dryRun);
  console.log(`${dryRun ? "Dry run" : "Import complete"}: ${result.massCount} Masses in ${result.months.length} monthly rotas.`);
  for (const month of result.months) console.log(`${month.name}: ${month.massCount} Masses · ${month.startDate} to ${month.endDate} · ${dryRun ? month.reimport ? "would replace unassigned import" : "would create" : `GENERATED ${month.id}`}`);
}

main().catch((error: unknown) => {
  console.error(`Calendar import failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
