# Core Beliefs: The Agent-First Philosophy

**Document Status**: Approved
**Version**: 1.0

---

This document outlines the core beliefs that guide our agent-first development process. Every piece of code, documentation, and infrastructure should be created and evaluated against these principles. They are the foundation of our collaboration with AI agents.

### 1. The Repository is the World

For an AI agent, the world is the repository. It cannot know what is not version-controlled. All information necessary for an agent to understand, build, test, and deploy this project **must** reside within this repository. This includes code, documentation, schemas, configuration, and execution plans. There are no "offline" conversations or "tribal knowledge."

### 2. Documentation is the Source of Truth

The `docs/` directory is the **single, ultimate source of truth**. When code and documentation conflict, the documentation is assumed to be correct, and the code must be fixed. We enforce this belief through automated tooling (`Documentation Gardener` agent) that ensures documentation stays synchronized with reality.

### 3. Explicitness over Implicitness

Agents are not humans. They cannot infer intent from subtle cues. All instructions, designs, and specifications must be explicit, unambiguous, and machine-readable.

- **Boring Technology**: We prefer mature, stable, and well-documented technologies over shiny new ones. A larger corpus of training data means the agent is more likely to understand the technology deeply and make fewer mistakes.
- **Composable APIs**: APIs should be simple, predictable, and follow established conventions. Stability is paramount; breaking changes to internal APIs are a cardinal sin, as they invalidate the agent's learned knowledge.
- **Whitebox over Blackbox**: We prefer to build a simplified, in-house version of a tool rather than integrating a complex third-party library. A self-built tool is a whitebox—the agent can read its source code, understand its logic, write tests for it, and even modify it. This provides immense leverage.

### 4. Humans are Reviewers, Agents are Doers

We aim to shift the role of human engineers from writing code to reviewing code proposed by AI agents. Humans should focus on high-level goals, strategic decisions, and ensuring the quality and correctness of the agent's work. The agent's role is to perform the detailed, laborious work of implementation.

### 5. Progressive Disclosure of Information

An agent should not be required to understand the entire system to perform a small task. The documentation is structured to support this. An agent starts at `AGENTS.md`, follows the map to the relevant domain, and progressively drills down into the specific documents it needs. This prevents the agent from being overwhelmed and allows it to focus on the task at hand.
