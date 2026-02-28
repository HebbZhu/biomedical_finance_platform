import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

const run = async () => {
  const targets = ["Smoke Bio", "__SMOKE__ Smoke Bio"];

  const deletedTasks = await prisma.valuationTask.deleteMany({
    where: {
      OR: targets.map((name) => ({
        inputs: {
          path: ["company_name"],
          equals: name,
        },
      })),
    },
  });

  const deletedParams = await prisma.referenceParam.deleteMany({
    where: { sourceRef: "smoke" },
  });

  console.log(
    JSON.stringify(
      {
        deleted_valuation_tasks: deletedTasks.count,
        deleted_reference_params: deletedParams.count,
      },
      null,
      2,
    ),
  );
};

run()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
