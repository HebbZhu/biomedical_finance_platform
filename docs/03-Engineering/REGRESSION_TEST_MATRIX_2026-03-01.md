# 回归测试矩阵（Regression Matrix）

更新时间：2026-03-01

## 核心 Smoke（每次发布必跑）

1. 登录与鉴权
   - `POST /api/v1/auth/register`
   - `POST /api/v1/auth/login`
   - `GET /api/v1/auth/me`（带 Bearer Token）
2. 估值主链路
   - 创建估值任务 -> 查询任务状态 -> 查询结果
3. 知识主链路
   - 文档上传 -> 片段抽取 -> 知识问答
4. 热点与评分
   - `/api/v1/hotspot/hotspots`
   - `/api/v1/scoring/scores/leaderboard`
5. 通知链路
   - 创建通知 -> 未读计数 -> 标记已读

## 关键 E2E（合并主干前）

1. 导航与路由（`e2e/forms.spec.ts`, `e2e/home.spec.ts`）
2. 登录页/注册页可达与跳转
3. 核心页面首屏加载（`/chat`, `/knowledge`, `/valuation`）

## 数据与迁移验证（发布窗口）

1. `prisma migrate deploy` 执行成功
2. 新增表可读写（Notification/NotificationRule/NotificationLog）
3. 回滚脚本在预发环境可执行

## 失败判定

- 任何 smoke 失败，禁止发布。
- 覆盖率或包体积门禁失败，禁止合并到主干。
- 迁移验证失败，禁止执行生产变更窗口。

