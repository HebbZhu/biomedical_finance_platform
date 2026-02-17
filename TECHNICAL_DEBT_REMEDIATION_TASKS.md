# Technical Debt Remediation Tasks (v1.0)

**Priority**: Critical (P0)  
**Target Release**: v3.1.0  
**Owner**: Backend Engineering Team

---

## 📋 Overview

This document outlines the specific remediation tasks for the top 3 technical debts identified in the *BioValuation Platform Master Manual*. These tasks must be executed sequentially to ensure system stability and data integrity.

---

## 🚨 Task 1: Implement Data Persistence Layer

### 1.1 Problem Statement
Currently, the application relies on in-memory storage (`global.projects` array). This causes complete data loss upon server restart or deployment, rendering the system unsuitable for production use.

### 1.2 Technical Solution
*   **Database**: SQLite (Dev) / PostgreSQL (Prod)
*   **ORM**: Prisma
*   **Migration Strategy**: Replace in-memory operations with async database calls.

### 1.3 Implementation Steps
1.  **Initialize Prisma**:
    ```bash
    pnpm add -D prisma
    pnpm add @prisma/client
    npx prisma init --datasource-provider sqlite
    ```
2.  **Define Schema (`prisma/schema.prisma`)**:
    ```prisma
    model Project {
      id        String   @id @default(uuid())
      name      String
      createdAt DateTime @default(now())
      updatedAt DateTime @updatedAt
      wacc      Float
      taxRate   Float
      pipelines Pipeline[]
    }

    model Pipeline {
      id        String  @id @default(uuid())
      projectId String
      project   Project @relation(fields: [projectId], references: [id])
      name      String
      phase     String
      // ... add other fields
    }
    ```
3.  **Refactor Controllers**:
    *   Locate `server/routes.ts`.
    *   Replace `global.projects.push(newProject)` with `await prisma.project.create({ data: newProject })`.
    *   Replace `global.projects.find(...)` with `await prisma.project.findUnique(...)`.

### 1.4 Acceptance Criteria (DoD)
*   [ ] Server restart does NOT result in data loss.
*   [ ] All CRUD operations (Create, Read, Update, Delete) function correctly with the database.
*   [ ] `schema.prisma` is committed to the repository.

---

## 🚨 Task 2: Unify Type Contracts (End-to-End Type Safety)

### 2.1 Problem Statement
Frontend and backend maintain separate TypeScript interfaces. A change in the backend response structure does not trigger frontend compilation errors, leading to potential runtime crashes.

### 2.2 Technical Solution
*   **Tooling**: Zod (Runtime validation + Type inference)
*   **Architecture**: Shared package / Monorepo structure

### 2.3 Implementation Steps
1.  **Create Shared Module**:
    *   Create `shared/schema.ts`.
    *   Define Zod schemas for all API DTOs (Data Transfer Objects).
    ```typescript
    import { z } from 'zod';

    export const ProjectSchema = z.object({
      id: z.string().uuid(),
      name: z.string().min(1),
      wacc: z.number().min(0).max(1),
      // ...
    });

    export type Project = z.infer<typeof ProjectSchema>;
    ```
2.  **Integrate in Backend**:
    *   Import schemas in `server/routes.ts`.
    *   Validate incoming request bodies: `ProjectSchema.parse(req.body)`.
3.  **Integrate in Frontend**:
    *   Import types in `client/src/types.ts`.
    *   Use `z.infer<typeof ProjectSchema>` for API response typing.

### 2.4 Acceptance Criteria (DoD)
*   [ ] `shared/` directory exists and is imported by both client and server.
*   [ ] Modifying a field in `shared/schema.ts` triggers TypeScript errors in both client and server.
*   [ ] API inputs are validated at runtime; invalid requests return 400 Bad Request.

---

## 🚨 Task 3: Asynchronous Calculation Engine

### 3.1 Problem Statement
Complex calculations (e.g., Sensitivity Analysis) run synchronously on the main thread. This blocks the Event Loop, causing the server to become unresponsive to other requests during calculation.

### 3.2 Technical Solution
*   **Architecture**: Offload CPU-intensive tasks to Worker Threads.
*   **Pattern**: Request-Response with async processing.

### 3.3 Implementation Steps
1.  **Create Worker**:
    *   Create `server/workers/valuation.worker.ts`.
    *   Move `calculateValuation` logic into this worker.
2.  **Worker Pool**:
    *   Install `piscina` or use native `worker_threads`.
    *   Initialize a thread pool in `server/index.ts`.
3.  **Refactor Route Handler**:
    ```typescript
    // server/routes.ts
    app.post('/api/analyze', async (req, res) => {
      const result = await workerPool.run(req.body); // Non-blocking
      res.json(result);
    });
    ```

### 3.4 Acceptance Criteria (DoD)
*   [ ] The main thread remains responsive (e.g., `/health` endpoint returns 200) while a heavy calculation is running.
*   [ ] Calculation results are identical to the synchronous version.
