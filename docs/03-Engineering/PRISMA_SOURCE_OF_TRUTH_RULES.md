# Prisma 唯一真源规则

更新时间：2026-02-24

## 目标

将数据模型权威源固定为 `prisma/schema.prisma`，消除前后端契约漂移。

## 强制规则

1. 数据字段命名以 Prisma 模型为准，禁止在 shared contract 中引入平行命名（如 `status` vs `companyStatus`）。
2. `shared/schema.ts` 只定义 API 契约，不再定义与 Prisma 冲突的“第二套业务模型”。
3. 后端路由返回值必须通过映射函数统一：
   - `Date -> ISO string`
   - `Json -> unknown/object/array`
   - 关系字段按契约扁平化（例如 `articleTags -> tags`）
4. 新增字段流程：
   - 先改 `prisma/schema.prisma` + migration
   - 再改路由映射与 `shared/schema.ts`
   - 最后改前端消费
5. 禁止“先改前端类型再倒逼后端模型”。

## 当前已完成统一范围（2026-02-24）

- Article / Category / Tag
- Company
- CompanyAnalysis

## 允许的临时兼容

只允许在后端映射层做短期兼容，不允许在 Prisma 之外再维护长期并行模型。

## 质量门禁

每次模型变更后，必须连续通过：

- `pnpm check`
- `pnpm test`
- `pnpm build`
- `pnpm audit --audit-level=low`

## 下一步建议

1. 为 `shared/schema.ts` 增加从 Prisma 自动校验脚本（字段存在性 + 基础类型）。
2. 为 `server/routes/articles.ts`、`server/routes/companies.ts` 增加契约集成测试（response snapshot）。
