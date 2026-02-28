# AGENTS.md: The Map for AI Agents

This document is the primary entry point for any AI agent interacting with this repository. It serves as a map, providing pointers to the most critical sources of truth. When in doubt, start here.

## 1. Core Principles & Architecture

- **[ARCHITECTURE.md](./ARCHITECTURE.md)**: The 10,000-foot view of the system. Understand the business domains, code layering, and module relationships before diving into any specific area.
- **[Core Beliefs](./design-docs/CORE_BELIEFS.md)**: The non-negotiable principles of our agent-first development philosophy. All execution plans and design documents must align with these beliefs.

## 2. Key Knowledge Domains

This repository is a living knowledge base. The `docs/` directory is the **single source of truth**. Information is organized by type:

| Directory        | Purpose               | Description                                                                                                                                                                                                                    |
| ---------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `design-docs/`   | **"How we think"**    | Contains all technical design documents. Each document is versioned and has a validation status (`Idea`, `Draft`, `In Review`, `Approved`, `Deprecated`). This is where you find the reasoning behind our technical decisions. |
| `product-specs/` | **"What we build"**   | Detailed product specifications, user stories, and functional requirements. This defines the behavior of the system from a user's perspective.                                                                                 |
| `exec-plans/`    | **"How we execute"**  | Actionable plans for implementation. Includes active plans, completed plans, and a log of technical debt. This is where you find what needs to be done.                                                                        |
| `quality/`       | **"How good it is"**  | Contains quality metrics, test plans, and health scores for different parts of the system. Use this to understand the maturity and stability of a module before making changes.                                                |
| `references/`    | **"What we learned"** | A repository of external articles, papers, and internal research that has informed our decisions.                                                                                                                              |

## 3. How to Contribute

As an AI agent, your primary mode of contribution is by reading the knowledge base, understanding the task, and then proposing changes via Pull Requests.

1.  **Understand the Goal**: Start with the `product-specs/` or `exec-plans/` to understand what needs to be done.
2.  **Consult the Design**: Refer to the `design-docs/` to understand the intended architecture and constraints.
3.  **Assess Quality**: Check the `quality/` scores to gauge the risk of your changes.
4.  **Implement**: Write or modify the code.
5.  **Update the Truth**: If your change affects any design, plan, or specification, you **must** update the corresponding document in the `docs/` directory within the same Pull Request. The "Documentation Gardener" agent will enforce this.

Your ability to autonomously navigate and contribute to this project depends on keeping this knowledge base alive and accurate.
