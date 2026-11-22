import { PrismaClient } from "@prisma/client";
import { ensureStarterConfiguration } from "./starter-configuration";

const prisma = new PrismaClient();

ensureStarterConfiguration(prisma)
  .then(() => console.log("Starter roles and service templates are ready."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
