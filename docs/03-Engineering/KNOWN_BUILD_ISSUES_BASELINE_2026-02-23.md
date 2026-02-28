# 已知构建与类型问题（Baseline）

更新时间：2026-02-23

## 验证结果

- `pnpm check`：失败（大量 TypeScript 类型错误，属于当前代码基线问题）
- `pnpm build`：通过（Vite + esbuild 可完成生产构建）

## 主要问题分类

1. 前端类型契约不一致

- `client/src/lib/validation.ts` 的 Zod API 与版本不匹配。
- 页面层字段与 API 类型定义不一致（文章、公司、Agent 相关类型）。

2. 后端 Prisma 与业务代码不同步

- 多处 `prisma.<model>` 在当前 schema 中不存在或字段不匹配。
- 路由层 include/select 字段与模型定义存在偏差。

3. 路由与请求上下文类型扩展不完整

- `Request` 上自定义字段（如 `tenantId`）缺少统一类型扩展声明。

4. 新增模块编译约束未闭环

- A/B testing、temporal-graph、user-feedback 等模块存在显式 TS 报错。
- 部分依赖未声明或类型声明缺失（例如 `k6`、`string-similarity`）。

## 建议修复顺序

1. 先修复 `shared/schema` 与前端页面的字段契约。
2. 再修复 Prisma schema 与后端 route/service 的模型对齐。
3. 完成 `Express Request` 扩展类型统一定义。
4. 将实验性模块迁入 feature flag 或独立 tsconfig，避免影响主 check。
