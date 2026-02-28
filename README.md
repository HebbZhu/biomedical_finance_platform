# Biomedical Finance Platform

一个面向生物医药投研与估值场景的 AI 平台。当前代码形态以 **Node.js 单体 API + React 前端** 为主，并逐步引入独立微服务能力。

## 快速开始

```bash
pnpm install
pnpm check
pnpm test
pnpm build
pnpm dev
```

开发环境默认：

- 前端：`http://localhost:3000`（Vite）
- 后端：`http://localhost:8000`（Express）

## 文档入口（唯一）

- 项目文档总览：`docs/README.md`
- 架构与功能完整性评估（2026-02-23）：`docs/05-Assessments/ARCHITECTURE_FUNCTION_COMPLETENESS_REVIEW_2026-02-23.md`
- 版本管理策略：`docs/04-Governance/VERSIONING.md`
- 发布流程：`docs/04-Governance/RELEASE_PROCESS.md`
- 变更历史：`CHANGELOG.md`

## 文档治理规则

- `docs/` 是唯一有效文档源（Single Source of Truth）。
- 历史和废弃文档统一放入 `docs/archive/`。
- 新功能必须同步更新：产品范围、架构边界、API 边界、CHANGELOG。

## 目录概览

- `client/`: React 前端
- `server/`: Node.js/Express API 与业务编排
- `shared/`: 前后端共享 schema
- `prisma/`: 数据模型与迁移
- `microservices/`: Python 微服务原型
- `services/gateway/`: Gateway 试验实现（当前未并入主构建链路）
- `docs/`: 项目文档体系
