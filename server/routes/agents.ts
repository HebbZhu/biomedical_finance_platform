import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";

const router = express.Router();

router.get("/agents", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { type, status } = req.query;

    const where: any = { tenantId: auth.tenantId };
    if (type) where.type = type;
    if (status) where.status = status;

    const agents = await prisma.agent.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    sendSuccess(res, agents);
  } catch (error) {
    console.error("Error fetching agents:", error);
    sendError(res, 500, "Failed to fetch agents", "INTERNAL_ERROR", error);
  }
});

router.get("/agents/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const agent = await prisma.agent.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        agentTasks: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    if (!agent) {
      return sendError(res, 404, "Agent not found", "NOT_FOUND");
    }

    sendSuccess(res, agent);
  } catch (error) {
    console.error("Error fetching agent:", error);
    sendError(res, 500, "Failed to fetch agent", "INTERNAL_ERROR", error);
  }
});

router.post("/agents", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, type, description, config, version } = req.body;

    const agent = await prisma.agent.create({
      data: {
        tenantId: auth.tenantId,
        name,
        type: type || "research",
        description,
        config: config || {},
        status: "active",
        version: version || "1.0.0",
      },
    });

    sendSuccess(res, agent, 201);
  } catch (error) {
    console.error("Error creating agent:", error);
    sendError(res, 500, "Failed to create agent", "INTERNAL_ERROR", error);
  }
});

router.put("/agents/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, type, description, config, status, version } = req.body;

    const existing = await prisma.agent.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Agent not found", "NOT_FOUND");
    }

    const agent = await prisma.agent.update({
      where: { id: req.params.id },
      data: {
        name,
        type,
        description,
        config,
        status,
        version,
      },
    });

    sendSuccess(res, agent);
  } catch (error) {
    console.error("Error updating agent:", error);
    sendError(res, 500, "Failed to update agent", "INTERNAL_ERROR", error);
  }
});

router.delete("/agents/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.agent.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Agent not found", "NOT_FOUND");
    }

    await prisma.agentTask.deleteMany({
      where: { agentId: req.params.id },
    });
    await prisma.agent.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting agent:", error);
    sendError(res, 500, "Failed to delete agent", "INTERNAL_ERROR", error);
  }
});

router.get("/agent-tasks", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { agentId, status, priority, page = 1, limit = 20 } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { tenantId: auth.tenantId };
    if (agentId) where.agentId = agentId;
    if (status) where.status = status;
    if (priority) where.priority = priority;

    const [tasks, total] = await Promise.all([
      prisma.agentTask.findMany({
        where,
        include: {
          agent: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.agentTask.count({ where }),
    ]);

    sendSuccess(res, {
      tasks,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching agent tasks:", error);
    sendError(res, 500, "Failed to fetch agent tasks", "INTERNAL_ERROR", error);
  }
});

router.get("/agent-tasks/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const task = await prisma.agentTask.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        agent: true,
        childTasks: true,
      },
    });

    if (!task) {
      return sendError(res, 404, "Task not found", "NOT_FOUND");
    }

    sendSuccess(res, task);
  } catch (error) {
    console.error("Error fetching agent task:", error);
    sendError(res, 500, "Failed to fetch agent task", "INTERNAL_ERROR", error);
  }
});

router.post("/agent-tasks", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { agentId, name, type, inputData, priority, parentTaskId, metadata } =
      req.body;

    const existingAgent = await prisma.agent.findFirst({
      where: { id: agentId, tenantId: auth.tenantId },
    });

    if (!existingAgent) {
      return sendError(res, 404, "Agent not found", "NOT_FOUND");
    }

    const task = await prisma.agentTask.create({
      data: {
        tenantId: auth.tenantId,
        agentId,
        name,
        type,
        inputData: inputData || {},
        priority: priority || "normal",
        status: "pending",
        parentTaskId,
        metadata,
      },
    });

    sendSuccess(res, task, 201);
  } catch (error) {
    console.error("Error creating agent task:", error);
    sendError(res, 500, "Failed to create agent task", "INTERNAL_ERROR", error);
  }
});

router.put("/agent-tasks/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { status, resultData, errorMessage, progress, metadata } = req.body;

    const existing = await prisma.agentTask.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Task not found", "NOT_FOUND");
    }

    const updateData: any = {
      status,
      resultData,
      errorMessage,
      progress,
      metadata,
    };

    if (status === "running" && !existing.startedAt) {
      updateData.startedAt = new Date();
    }
    if (
      (status === "completed" || status === "failed") &&
      !existing.completedAt
    ) {
      updateData.completedAt = new Date();
    }

    const task = await prisma.agentTask.update({
      where: { id: req.params.id },
      data: updateData,
    });

    sendSuccess(res, task);
  } catch (error) {
    console.error("Error updating agent task:", error);
    sendError(res, 500, "Failed to update agent task", "INTERNAL_ERROR", error);
  }
});

router.delete("/agent-tasks/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.agentTask.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Task not found", "NOT_FOUND");
    }

    await prisma.agentTask.deleteMany({
      where: { parentTaskId: req.params.id },
    });
    await prisma.agentTask.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting agent task:", error);
    sendError(res, 500, "Failed to delete agent task", "INTERNAL_ERROR", error);
  }
});

export default router;
