import dotenv from "dotenv";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

const prisma = new PrismaClient();

const waitForDb = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      await prisma.$queryRawUnsafe("SELECT 1");
      console.log("Database is ready.");
      return;
    } catch {
      await sleep(1000);
    }
  }

  throw new Error("Database is not ready after 60 seconds.");
};

const main = async () => {
  try {
    await waitForDb();
  } finally {
    await prisma.$disconnect();
  }
};

void main();
