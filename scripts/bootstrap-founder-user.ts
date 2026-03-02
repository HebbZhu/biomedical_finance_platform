import "dotenv/config";
import prisma from "../server/db/prisma";
import { hashPassword } from "../server/utils/password";
import { resolveCapabilities } from "../server/auth-capabilities";
import { DEFAULT_TENANT_NAME } from "../server/config";

const founderEmail = (process.env.FOUNDER_BOOTSTRAP_EMAIL || "").trim().toLowerCase();
const founderPassword = (process.env.FOUNDER_BOOTSTRAP_PASSWORD || "").trim();
const founderName = (process.env.FOUNDER_BOOTSTRAP_NAME || "Founder Admin").trim();

const ensureAdminRole = async (tenantId: string) => {
  const existing = await prisma.role.findFirst({
    where: {
      tenantId,
      name: { equals: "admin", mode: "insensitive" },
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.role.create({
    data: {
      tenantId,
      name: "admin",
      description: "Platform administrators",
      permissions: {
        capabilities: resolveCapabilities("admin"),
      },
    },
    select: { id: true },
  });
  return created.id;
};

async function main() {
  if (!founderEmail || !founderPassword) {
    throw new Error(
      "FOUNDER_BOOTSTRAP_EMAIL and FOUNDER_BOOTSTRAP_PASSWORD are required.",
    );
  }

  const tenant =
    (await prisma.tenant.findUnique({
      where: { name: DEFAULT_TENANT_NAME },
      select: { id: true, name: true },
    })) ??
    (await prisma.tenant.create({
      data: { name: DEFAULT_TENANT_NAME },
      select: { id: true, name: true },
    }));

  const adminRoleId = await ensureAdminRole(tenant.id);
  const passwordHash = hashPassword(founderPassword);

  const user = await prisma.user.upsert({
    where: { email: founderEmail },
    update: {
      name: founderName,
      status: "active",
      tenantId: tenant.id,
      roleId: adminRoleId,
      password: passwordHash,
    },
    create: {
      email: founderEmail,
      name: founderName,
      status: "active",
      tenantId: tenant.id,
      roleId: adminRoleId,
      password: passwordHash,
    },
    select: {
      id: true,
      email: true,
      name: true,
      tenantId: true,
      role: { select: { name: true } },
    },
  });

  console.log(
    JSON.stringify(
      {
        success: true,
        tenant: { id: tenant.id, name: tenant.name },
        user,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
