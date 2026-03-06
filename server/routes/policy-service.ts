import { Router } from "express";
import { getAuthContext } from "../auth";

const router = Router();

router.get("/status", (req, res) => {
  // Ensure tenant context is present so behavior matches authenticated APIs.
  getAuthContext(req);

  return res.status(200).json({
    success: true,
    data: {
      status: "developing",
      message: "政策服务子系统功能正在开发中，敬请期待。",
      plannedCapabilities: [
        "个性化政策解读",
        "政策智能匹配",
        "申报辅助与进度跟踪",
      ],
      updatedAt: new Date().toISOString(),
    },
  });
});

export default router;
