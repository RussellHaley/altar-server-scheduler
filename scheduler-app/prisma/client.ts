import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

export function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  const schema = connectionString ? new URL(connectionString).searchParams.get("schema") ?? undefined : undefined;
  const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5_000 }, { schema });
  return new PrismaClient({ adapter });
}
