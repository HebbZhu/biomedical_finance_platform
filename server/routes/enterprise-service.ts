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
      message: "企业服务子系统功能正在开发中，敬请期待。",
      plannedCapabilities: [
        "企业诉求提交与协同",
        "政策通知与资源匹配",
        "服务进度可视化跟踪",
      ],
      updatedAt: new Date().toISOString(),
    },
  });
});

export default router;
