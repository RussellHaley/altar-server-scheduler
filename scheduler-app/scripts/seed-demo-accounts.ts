import { createPrismaClient } from "../prisma/client";

const prisma = createPrismaClient();

async function main() {
  if (process.env.APP_ENV !== "local" || process.env.AUTH_DEV_MODE !== "true") {
    throw new Error("Demo accounts can only be created with local development login enabled");
  }

  await prisma.$transaction(async (tx) => {
    const server = await tx.userAccount.upsert({
      where: { email: "server@example.test" },
      update: {},
      create: { email: "server@example.test", displayName: "Alex Morgan (test)", isAdministrator: false },
    });
    const family = await tx.userAccount.upsert({
      where: { email: "family@example.test" },
      update: {},
      create: { email: "family@example.test", displayName: "Morgan family (test)", isAdministrator: false },
    });
    if (server.isAdministrator || family.isAdministrator) {
      throw new Error("Demo account emails already belong to an administrator; no changes were made");
    }

    await tx.serverProfile.upsert({
      where: { accountId: server.id },
      update: {},
      create: {
        firstName: "Alex", lastName: "Morgan", dateOfBirth: new Date("1995-06-15T00:00:00Z"),
        kind: "ADULT", accountId: server.id,
      },
    });
    await tx.serverProfile.upsert({
      where: { id: "local-demo-morgan-minor" },
      update: {},
      create: {
        id: "local-demo-morgan-minor", firstName: "Jamie", lastName: "Morgan",
        dateOfBirth: new Date("2013-06-15T00:00:00Z"), kind: "MINOR", managerId: family.id,
      },
    });
  });

  console.log("Local test accounts ready: server@example.test (adult server), family@example.test (manages Jamie Morgan). Neither is an administrator.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
