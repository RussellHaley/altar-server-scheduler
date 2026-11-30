import { createPrismaClient } from "./client";
import { ensureStarterConfiguration } from "./starter-configuration";

const prisma = createPrismaClient();

ensureStarterConfiguration(prisma)
  .then(() => console.log("Starter roles and service templates are ready."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
