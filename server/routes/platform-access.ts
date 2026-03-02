import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext, requireCapability } from "../auth";
import {
  AUTH_CAPABILITIES,
  AUTH_CAPABILITY_META,
  buildRolePermissionsPayload,
  normalizeRequestedCapabilities,
  resolveCapabilities,
} from "../auth-capabilities";
import { sendError, sendSuccess } from "../utils/response";

const router = Router();
router.use(requireCapability("access.manage"));

const ManagedRoleNameSchema = z.enum(["admin", "analyst"]);

const UpdateRoleCapabilitiesSchema = z.object({
  capabilities: z.array(z.string()).default([]),
  description: z.string().max(300).optional(),
});

const toIso = (value: Date | null | undefined) =>
  value ? value.toISOString() : undefined;

const listManagedRoles = async (tenantId: string) => {
  const rows = await prisma.role.findMany({
    where: {
      tenantId,
      OR: [
        { name: { equals: "admin", mode: "insensitive" } },
        { name: { equals: "analyst", mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      description: true,
      permissions: true,
      updatedAt: true,
    },
  });

  const byName = new Map(rows.map((row) => [row.name.toLowerCase(), row]));
  return ["admin", "analyst"].map((roleName) => {
    const role = byName.get(roleName);
    const capabilities = resolveCapabilities(
      roleName as "admin" | "analyst",
      role?.permissions,
    );
    return {
      id: role?.id,
      name: roleName as "admin" | "analyst",
      description: role?.description ?? undefined,
      capabilities,
      updatedAt: toIso(role?.updatedAt),
    };
  });
};

router.get("/platform/access/capabilities", (_req, res) => {
  return sendSuccess(res, {
    capabilities: AUTH_CAPABILITIES.map((key) => ({
      key,
      label: AUTH_CAPABILITY_META[key].label,
      description: AUTH_CAPABILITY_META[key].description,
    })),
  });
});

router.get("/platform/access/roles", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const roles = await listManagedRoles(auth.tenantId);
    return sendSuccess(res, {
      roles,
      capabilities: AUTH_CAPABILITIES.map((key) => ({
        key,
        label: AUTH_CAPABILITY_META[key].label,
        description: AUTH_CAPABILITY_META[key].description,
      })),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list role capabilities",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.patch("/platform/access/roles/:roleName", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const roleNameParsed = ManagedRoleNameSchema.safeParse(
      String(req.params.roleName || "").toLowerCase(),
    );
    if (!roleNameParsed.success) {
      return sendError(
        res,
        400,
        "Invalid role name",
        "VALIDATION_ERROR",
        roleNameParsed.error.flatten(),
      );
    }

    const payloadParsed = UpdateRoleCapabilitiesSchema.safeParse(req.body);
    if (!payloadParsed.success) {
      return sendError(
        res,
        400,
        "Invalid role capability payload",
        "VALIDATION_ERROR",
        payloadParsed.error.flatten(),
      );
    }

    const roleName = roleNameParsed.data;
    const requestedCapabilities = normalizeRequestedCapabilities(
      payloadParsed.data.capabilities,
    );
    const description = payloadParsed.data.description?.trim();

    const existing = await prisma.role.findFirst({
      where: {
        tenantId: auth.tenantId,
        name: { equals: roleName, mode: "insensitive" },
      },
      select: {
        id: true,
        name: true,
        description: true,
        permissions: true,
      },
    });

    const permissionsPayload = buildRolePermissionsPayload(
      existing?.permissions,
      requestedCapabilities,
    );

    const updated = existing
      ? await prisma.role.update({
          where: { id: existing.id },
          data: {
            description: description ?? existing.description ?? null,
            permissions:
              permissionsPayload as unknown as Prisma.InputJsonValue,
          },
          select: {
            id: true,
            name: true,
            description: true,
            permissions: true,
            updatedAt: true,
          },
        })
      : await prisma.role.create({
          data: {
            tenantId: auth.tenantId,
            name: roleName,
            description:
              description ??
              (roleName === "admin"
                ? "Platform administrators"
                : "Platform analysts"),
            permissions:
              permissionsPayload as unknown as Prisma.InputJsonValue,
          },
          select: {
            id: true,
            name: true,
            description: true,
            permissions: true,
            updatedAt: true,
          },
        });

    const effectiveCapabilities = resolveCapabilities(
      roleName,
      updated.permissions,
    );

    return sendSuccess(res, {
      role: {
        id: updated.id,
        name: roleName,
        description: updated.description ?? undefined,
        capabilities: effectiveCapabilities,
        updatedAt: toIso(updated.updatedAt),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to update role capabilities",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
