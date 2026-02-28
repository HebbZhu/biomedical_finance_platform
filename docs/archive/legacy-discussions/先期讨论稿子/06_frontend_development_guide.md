# 文档五：前端实现与应用开发指南

**版本**: 1.0
**状态**: 初稿
**负责人**: Manus AI

## 1. 概述

本文档为前端开发团队提供了具体的、可操作的实现指南。它详细阐述了如何基于《文档二：平台架构设计》中定义的**微前端架构**，以及《文档三：系统级技术规范》中的各项规范，从零开始搭建主应用（Shell）和子应用（Micro-App），并提供了状态管理、API 请求和组件开发的最佳实践。

## 2. 项目结构与初始化

平台前端由一个主仓库 (Monorepo) 管理，包含主应用和所有子应用。

### 2.1 标准目录结构 (Monorepo)

```
/biomed-platform-frontend/
├── packages/
│   ├── shell/                  # 主应用 (外壳)
│   │   ├── src/
│   │   │   ├── components/     # 全局共享组件 (如 Header, Sider)
│   │   │   ├── layouts/        # 页面布局
│   │   │   ├── store/          # 全局状态 (用户信息, 权限)
│   │   │   └── main.tsx        # 主应用入口
│   │   └── package.json
│   ├── app-valuation/          # 估值子应用
│   │   ├── src/
│   │   │   ├── features/       # 按功能切片组织
│   │   │   ├── services/       # API 请求服务
│   │   │   ├── store/          # 子应用自身的状态
│   │   │   └── main.tsx        # 子应用入口
│   │   └── package.json
│   └── app-monitoring/         # 监测子应用
│       └── ...
├── package.json                # Monorepo 根 package.json
└── tsconfig.json               # 共享的 TypeScript 配置
```

### 2.2 技术选型

- **Monorepo 管理**: pnpm workspaces
- **微前端框架**: qiankun
- **构建工具**: Vite
- **UI 框架**: React 18 + TypeScript
- **状态管理**: Redux Toolkit
- **UI 组件库**: Ant Design
- **API 请求**: RTK Query 或 axios

## 3. 主应用 (Shell) 开发指南

### 3.1 核心职责

1.  **应用注册与加载**: 在主应用中注册所有子应用，并根据路由动态加载它们。
2.  **全局布局**: 提供平台的通用页头、侧边栏导航和页脚。
3.  **全局状态管理**: 管理用户信息、认证状态、角色权限等全局共享状态。
4.  **全局通信**: 建立主应用与子应用、子应用与子应用之间的通信机制。

### 3.2 子应用注册示例

```typescript
// in shell/src/main.tsx
import { registerMicroApps, start } from "qiankun";

registerMicroApps([
  {
    name: "valuation-app", // 必须与子应用 package.json 的 name 一致
    entry: "//localhost:8081", // 子应用的访问地址
    container: "#subapp-container", // 承载子应用的容器 ID
    activeRule: "/valuation", // 激活子应用的路由规则
  },
  {
    name: "monitoring-app",
    entry: "//localhost:8082",
    container: "#subapp-container",
    activeRule: "/monitoring",
  },
]);

start();
```

## 4. 子应用 (Micro-App) 开发指南

### 4.1 核心职责

1.  **实现具体业务功能**: 每个子应用都是一个独立的、完整的 React 应用，负责一个闭环的业务功能（如企业估值）。
2.  **生命周期管理**: 导出 qiankun 所需的 `bootstrap`, `mount`, `unmount` 生命周期钩子。
3.  **独立状态管理**: 管理自身业务所需的状态，并通过通信机制与主应用同步必要信息。

### 4.2 入口文件改造

子应用的入口文件需要改造以支持 qiankun 的加载。

```typescript
// in app-valuation/src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

let root: ReactDOM.Root | null = null;

function render(props: any) {
  const { container } = props;
  root = ReactDOM.createRoot(container ? container.querySelector('#root') : document.querySelector('#root'));
  root.render(<App />);
}

// 独立运行时
if (!window.__POWERED_BY_QIANKUN__) {
  render({});
}

export async function bootstrap() { ... }
export async function mount(props: any) {
  render(props);
}
export async function unmount(props: any) {
  root?.unmount();
}
```

## 5. 状态管理与通信

- **全局状态**: 用户信息、权限等全局状态由主应用的 Redux store 管理。通过 qiankun 的 `props` 机制或 `initGlobalState` API 传递给子应用。
- **子应用状态**: 每个子应用内部使用自己的 Redux store 管理业务状态。子应用的状态是隔离的。
- **跨应用通信**: 优先通过 URL 参数进行简单的通信。对于复杂场景，使用 qiankun 提供的 `GlobalState` 或自定义事件 (CustomEvent) 进行通信。

## 6. API 请求与数据处理

- **统一 API 客户端**: 在 Monorepo 的共享库中创建一个统一的 `apiClient` (基于 axios)，封装请求拦截器（自动附加 JWT Token）和响应拦截器（统一处理错误格式）。
- **RTK Query**: 强烈建议在子应用中使用 RTK Query。它可以自动处理数据缓存、重新获取、加载状态和错误状态，极大简化数据交互逻辑。
- **类型安全**: 所有 API 请求的参数和响应数据都必须有明确的 TypeScript 类型定义，最好能通过 OpenAPI 规范自动生成。

## 7. 组件开发与共享

- **全局组件**: 平台级的、可在所有应用中复用的无业务逻辑的 UI 组件（如 `ProTable`, `DataCard`），应放在主应用的 `components` 目录或一个独立的共享组件包中。
- **业务组件**: 与特定业务功能紧密相关的组件，应放在对应子应用的 `features` 目录内。
- **组件库**: 统一使用 Ant Design 作为基础组件库，并可在此基础上进行二次封装，形成符合平台设计风格的自定义组件库。

## 8. 最佳实践

- **样式隔离**: 使用 CSS Modules 或 styled-components 确保子应用间的样式不会相互污染。
- **环境变量**: 使用 `.env` 文件管理不同环境（开发、测试、生产）的配置，如 API 地址、子应用入口地址等。
- **代码拆分**: 使用 React.lazy 和动态 import() 对页面和大型组件进行代码拆un拆分，优化加载性能。
- **严格遵循规范**: 严格遵守《文档三：系统级技术规范》中关于 API 响应格式、错误处理和日志的约定，确保前后端协作顺畅。
