import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import pg from "pg";

const template = new URL(process.env.DATABASE_URL || "http://invalid/");
const templateName = template.pathname.slice(1);
if (!["postgres:", "postgresql:"].includes(template.protocol) ||
    !["127.0.0.1", "localhost"].includes(template.hostname) ||
    !/^[a-zA-Z0-9_]+_test$/u.test(templateName)) {
  throw new Error("Use a migrated, disposable loopback PostgreSQL database ending in _test.");
}

const files = readdirSync("scripts").filter((name) => /^test-.*\.ts$/u.test(name)).sort();
const seed = spawnSync("./node_modules/.bin/tsx", ["prisma/seed.ts"], { stdio: "inherit" });
if (seed.error) throw seed.error;
if (seed.status !== 0) process.exit(seed.status ?? 1);
const controlUrl = new URL(template);
controlUrl.pathname = "/postgres";
const control = new pg.Client({ connectionString: controlUrl.toString() });
await control.connect();
try {
  for (const file of files) {
    const name = `suite_${randomBytes(8).toString("hex")}_test`;
    const database = new URL(template);
    database.pathname = `/${name}`;
    await control.query(`CREATE DATABASE "${name}" TEMPLATE "${templateName}"`);
    try {
      console.log(`\nRunning ${file}`);
      const result = spawnSync("./node_modules/.bin/tsx", [`scripts/${file}`], {
        env: { ...process.env, DATABASE_URL: database.toString() }, stdio: "inherit",
      });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        process.exitCode = result.status ?? 1;
        break;
      }
    } finally {
      await control.query(`DROP DATABASE "${name}" WITH (FORCE)`);
    }
  }
} finally {
  await control.end();
}
