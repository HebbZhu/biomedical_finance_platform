# 发布流程（Release Process）

更新时间：2026-02-23

## 发布前检查清单

1. `pnpm check` 通过。
2. `pnpm test` 通过。
3. `pnpm build` 通过。
4. `pnpm test:e2e` 通过（至少核心 smoke 套件）。
5. `pnpm check:coverage` 通过。
6. `pnpm check:bundle-size` 通过。
7. 数据库迁移已在预发演练（`prisma migrate deploy`）。
8. 回滚脚本已验证（代码回滚 + 数据回滚）。
9. 环境变量核对完成（新增项已写入 `.env.production.example`）。
10. 监控与告警阈值核对完成（接口错误率/延迟/任务队列积压）。
11. `CHANGELOG.md` 已更新并标注版本。

## 标准流程

1. 从 `develop` 创建 `release/x.y.z`。
2. 冻结功能，仅允许 bugfix。
3. 完成回归与构建验证。
4. 合并到 `main`，打 tag（`vx.y.z`）。
5. 同步合并回 `develop`。

## 热修流程

1. 从 `main` 创建 `hotfix/x.y.z`。
2. 完成修复并执行最小回归。
3. 合并 `main` 并打 tag。
4. 回灌 `develop`，防止分叉。

## 回滚策略

- 代码层：回滚到上一稳定 tag。
- 数据层：执行预先验证过的降级迁移或数据恢复脚本。
- 流量层：如有网关配置，优先回切稳定版本。

## 发布执行记录（必须留痕）

- 发布窗口：开始/结束时间（含时区）
- 发布负责人：执行人 + 审核人
- 迁移版本：执行到的 migration id
- 验证结果：关键接口抽样 + e2e 套件编号
- 回滚决策：是否触发、触发原因、恢复耗时
