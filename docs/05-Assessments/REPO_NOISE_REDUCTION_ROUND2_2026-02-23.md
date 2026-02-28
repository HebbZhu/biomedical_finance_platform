# 第二轮仓库降噪（2026-02-23）

## 目标

针对根目录残留历史文件与老包目录进行二次治理，优先清理“可再生成物”和“不在主构建链路的依赖产物”。

## 盘点结果

1. 历史文档格式

- `*.docx/*.doc`：未发现。

2. 老子工程（Java）

- `pom.xml / build.gradle / settings.gradle`：未发现。

3. 老包目录（重点）

- 发现 `services/*` 下 5 套独立 `node_modules`，总占用约 **538MB**。
- 这些目录不在当前根项目主构建链路（`pnpm build`）中。

## 清理决策与执行

### 已执行（安全）

- 删除以下可再生成依赖目录：
  - `services/gateway/node_modules`
  - `services/knowledge-api/node_modules`
  - `services/knowledge-engine/node_modules`
  - `services/uac-svc/node_modules`
  - `services/valuation-svc/node_modules`
- 删除根目录构建产物：`dist/`

### 保留（暂不清理）

- `services/*` 代码与 `package.json`（作为微服务原型保留）
- `microservices/*` Python 原型

## 清理结果

- `services/` 体积：约 **538.1MB -> 0.43MB**
- 根目录 `dist/`：已移除（可随时 `pnpm build` 重建）
- 文档/Java 老子工程：本轮无需额外动作

## 风险评估

- 风险等级：低
- 影响：仅本地依赖与构建产物清理，不影响源码
- 恢复方式：进入对应子项目后重新安装依赖即可

## 受控验证

- 执行 `pnpm build`：通过，说明清理未破坏主构建路径。
- 验证完成后再次移除 `dist/`，保持仓库降噪状态。
