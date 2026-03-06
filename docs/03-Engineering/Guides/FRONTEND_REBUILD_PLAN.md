# 生物医药情报平台前端重构方案

**版本**: 1.0
**日期**: 2026-02-28

---

## 1. 核心思想与目标

本文档旨在提供一个详细、可执行的前端重构方案，将现有 `biomedical_finance_platform` v2.1.0 的前端代码，按照“业务域为中心、对话为入口、认证为基础”的原则，重构为一个信息架构清晰、可扩展、用户体验更佳的SaaS平台前端。

**核心目标**：

1.  **统一代码库**：明确以 `biomedical_finance_platform` 的前端为唯一基础，废弃 `new_biotech_agent_system` 中的前端代码。
2.  **重构信息架构**：按照业务域重新组织导航，将管理和配置功能收纳进“设置”。
3.  **补全核心缺失**：实现登录认证体系和作为首页入口的对话式助手。
4.  **明确开发路径**：为下一步的业务功能开发（如企业情报、产业热点）提供清晰的页面框架和路由基础。

---

## 2. 现状诊断

| 模块 | 现状评估 |
|---|---|
| **代码基础** | `biomedical_finance_platform` v2.1.0 前端技术栈优秀（React, TS, shadcn/ui, Tailwind），组件库完整，可作为重构基础。 | 
| **信息架构** | 导航栏将业务场景、底层能力、系统管理混杂在一起，层级不清，对最终用户不友好。 |
| **认证体系** | 后端 `uac-svc` 已提供完整的JWT认证服务，但前端完全没有对接，无登录页、无路由守卫。 |
| **支付体系** | 完全缺失。**（本次重构暂不实现）** |
| **核心业务页** | 已有大量业务页面，但缺少“企业情报”、“对话助手”等核心入口。 |

---

## 3. 详细重构方案

### 阶段一：基础架构重构 (预计1-2周)

#### 3.1. 任务：重构导航与路由 (`/client/src`)

**目标**：建立“对话为入口，业务域为核心”的全新导航体系。

1.  **修改 `DashboardLayout.tsx`**：
    *   重新定义 `NAV_SECTIONS` 常量，代码如下：

    ```typescript
    // /client/src/components/layout/DashboardLayout.tsx

    import {
      MessageSquare, // 对话助手
      Building2,     // 企业情报
      Flame,         // 产业热点
      BookOpen,      // 知识库
      PenSquare,     // 内容生产
      BarChart3,     // 估值分析
      Bell,          // 我的订阅
      Settings       // 设置
    } from "lucide-react";

    // ... 其他 imports

    const NAV_SECTIONS = (t: (key: string) => string): NavSectionDef[] => [
      {
        section: "main",
        label: "", // 主导航区不显示标题
        icon: <></>, // 无需图标
        items: [
          { href: "/chat", label: t('sidebar.chat'), icon: <MessageSquare className="w-4 h-4" /> },
        ]
      },
      {
        section: "business_domains",
        label: t('sidebar.domains'), // "业务域"
        icon: <></>,
        items: [
          { href: "/intelligence", label: t('sidebar.intelligence'), icon: <Building2 className="w-4 h-4" /> },
          { href: "/hotspots", label: t('sidebar.hotspots'), icon: <Flame className="w-4 h-4" /> },
          { href: "/content-studio", label: t('sidebar.contentStudio'), icon: <PenSquare className="w-4 h-4" /> },
          { href: "/knowledge", label: t('sidebar.knowledge'), icon: <BookOpen className="w-4 h-4" /> },
          { href: "/valuation", label: t('sidebar.valuation'), icon: <BarChart3 className="w-4 h-4" /> },
        ]
      },
      {
        section: "subscriptions",
        label: t('sidebar.subscriptions'), // "订阅"
        icon: <></>,
        items: [
          { href: "/subscriptions", label: t('sidebar.mySubscriptions'), icon: <Bell className="w-4 h-4" /> },
        ]
      },
    ];

    // ... 在组件的 return 部分，确保 Settings 链接独立于 NAV_SECTIONS 渲染，通常固定在侧边栏底部
    // <Link href="/settings">
    //   <Settings className="w-4 h-4" />
    //   <span>{t('sidebar.settings')}</span>
    // </Link>
    ```

2.  **更新国际化文件** (`/client/public/locales/en/translation.json` 和 `zh/translation.json`)：
    *   添加新的 `sidebar` 键值对，如 `chat`, `intelligence`, `domains` 等。

3.  **修改路由文件 `App.tsx`**：
    *   将首页路由 `/` 重定向到 `/chat`。
    *   为新页面 `/intelligence` 和 `/subscriptions` 创建占位符组件。
    *   将原有的 `/` (ProjectMonitor) 移动到 `/valuation`。

#### 3.2. 任务：实现认证体系

**目标**：实现完整的登录、注册、认证拦截流程。

1.  **创建新页面** (`/client/src/pages`)：
    *   `LoginPage.tsx`: 登录表单，调用 `uac-svc` 的 `/login` 接口，成功后将 `accessToken` 和 `refreshToken` 存入 `localStorage` 或 `cookie`。
    *   `RegisterPage.tsx`: 注册表单，调用 `uac-svc` 的 `/register` 接口。

2.  **创建认证守卫组件** (`/client/src/components/AuthGuard.tsx`)：
    *   该组件包裹私有路由。在组件内部检查 `localStorage` 中是否存在 `accessToken`。
    *   如果不存在，则使用 `useLocation` 的 `setLocation('/login')` 重定向到登录页。
    *   如果存在，则渲染 `children`。

3.  **改造 `App.tsx` 路由**：
    *   将所有业务页面（`/chat`, `/intelligence` 等）用 `AuthGuard` 包裹起来。
    *   将 `/login` 和 `/register` 作为公开路由。

    ```typescript
    // /client/src/App.tsx

    // ... imports
    import AuthGuard from "@/components/AuthGuard";
    import LoginPage from "@/pages/LoginPage";
    import RegisterPage from "@/pages/RegisterPage";

    function Router() {
      return (
        <Switch>
          {/* Public Routes */}
          <Route path="/login" component={LoginPage} />
          <Route path="/register" component={RegisterPage} />

          {/* Private Routes */}
          <AuthGuard>
            <Route path="/chat" component={ChatPage} />
            <Route path="/intelligence" component={IntelligencePage} />
            {/* ... 其他所有业务路由 ... */}
            <Route path="/" component={() => { setLocation('/chat'); return null; }} />
          </AuthGuard>

          <Route component={NotFound} />
        </Switch>
      );
    }
    ```

4.  **配置 API 请求头** (`/client/src/lib/api.ts`)：
    *   创建一个 `axios` 实例或类似的 API client。
    *   添加请求拦截器，从 `localStorage` 读取 `accessToken` 并附加到每个请求的 `Authorization` 头中。
    *   添加响应拦截器，处理401未授权错误（如 `accessToken` 过期），尝试用 `refreshToken` 刷新，如果刷新失败则清空本地存储并跳转到登录页。

### 阶段二：核心页面开发 (预计2-3周)

#### 3.3. 任务：开发对话助手页面 (`/client/src/pages/ChatPage.tsx`)

**目标**：创建一个功能完整的、类ChatGPT的对话界面。

*   **UI布局**：左侧为历史会话列表，右侧为对话窗口，底部为输入框。
*   **组件**：使用 `shadcn/ui` 的 `Input`, `Button`, `ScrollArea`, `Avatar` 等组件。
*   **状态管理**：使用 `useState` 或 `useReducer` 管理当前会话的消息列表。
*   **API对接**：输入框提交时，调用后端的 `chat-gateway` 服务，并以流式方式（Streaming）接收和渲染返回的答案。

#### 3.4. 任务：开发企业情报页面 (`/client/src/pages/IntelligencePage.tsx`)

**目标**：实现招商场景的核心功能——企业筛选与排序。

*   **UI布局**：左侧为多维度筛选器，右侧为企业列表（表格形式）。
*   **筛选器组件**：
    *   赛道选择：三级联动 `Select` 组件。
    *   融资轮次：`Checkbox` 组。
    *   团队背景：关键词 `Input`。
    *   地域：省市联动 `Select`。
*   **企业列表**：使用 `shadcn/ui` 的 `DataTable` 组件，列包括：公司名称、Opportunity Score、赛道、最新融资轮次、所在地、风险等级。
*   **API对接**：筛选条件变化时，调用后端 `/api/companies/search` 接口，获取排序后的企业列表。

---

## 4. 清理与后续工作

*   **删除冗余**：完成重构后，删除 `new_biotech_agent_system` 的前端目录，以及 `biomedical_finance_platform` 中被替换掉的旧页面和组件。
*   **代码推送**：将重构后的 `biomedical_finance_platform` 前端代码，推送到 `new_biotech_agent_system` 仓库的 `frontend` 目录下，作为唯一的代码基准。
*   **后续开发**：基于新的信息架构，逐步开发“产业热点”、“内容生产”、“我的订阅”等其他业务域页面。
