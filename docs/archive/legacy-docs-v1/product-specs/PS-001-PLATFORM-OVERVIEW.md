# PS-001: Platform Product Specification (v1.0)

**Document Status**: Approved
**Version**: 1.1

---

## 1. Overview

This document defines the product scope for v1.0 of the BioPharma AI Platform. The primary goal of v1.0 is to **build and validate the core knowledge value chain**: from automated data ingestion and AI-powered extraction to a tangible application in the "Intelligent Valuation" scenario.

## 2. Target Personas & User Stories

### 2.1 Persona 1: Investment Analyst ("Lee")

- **Goal**: Build valuation models (rNPV) for potential investment targets (biotech companies).
- **Pain Points**: Data is scattered, non-standard, and contradictory. Manual Excel modeling is tedious and error-prone.
- **Core User Stories**:
  - _"As an analyst, I want to input a drug or company, and have the system automatically gather all relevant data, so that I can quickly start my valuation modeling."_
  - _"As an analyst, I want the system to provide data-driven suggestions for key valuation parameters (e.g., clinical success rates), so that I can make more informed judgments."_
  - _"As an analyst, I want to generate a standardized report with one click after completing my valuation, so that I can efficiently report to my superiors."_

### 2.2 Persona 2: Corporate Strategy Manager ("Jane")

- **Goal**: Monitor competitors and identify potential BD/M&A opportunities.
- **Pain Points**: Time-consuming to consolidate competitor information from multiple sources. Difficult to compare pipeline layouts.
- **Core User Stories (v2.0 Focus)**:
  - _"As a strategy manager, I want a real-time dashboard to monitor competitors' pipeline changes and news, so that I can stay on top of market dynamics."_

## 3. Functional Modules (v1.0)

| Module ID | Module Name                   | Core v1.0 Features                                                                                                                                                                 |
| --------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M1**    | **Unified Knowledge Engine**  | - Automated collection from 5+ core data sources.<br>- PDF/Word document parsing.<br>- Knowledge extraction & standardization pipeline.<br>- Human-in-the-loop auditing interface. |
| **M2**    | **Unified Knowledge Base**    | - Multimodal knowledge search.<br>- Knowledge graph visualization.<br>- CRUD management for structured knowledge.                                                                  |
| **M3**    | **Intelligent Valuation App** | - 5-step rNPV valuation wizard.<br>- Automated linking of valuation models to the knowledge base.<br>- Sensitivity and scenario analysis.<br>- Report generation and export.       |
| **M4**    | **Platform Foundation**       | - Unified user authentication and login.<br>- Role-Based Access Control (RBAC).<br>- Operation logging and auditing.                                                               |

## 4. Non-Functional Requirements (v1.0)

| Category        | Requirement                                                                                                                          | Acceptance Criteria                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| **Performance** | - API P95 response time < 500ms.<br>- Page FCP < 2s.<br>- Ingestion throughput > 1000 docs/day.                                      | - Prometheus & Lighthouse metrics meet targets.                                                                              |
| **Reliability** | - Core service SLA > 99.9%.<br>- Daily backups with 7-day point-in-time recovery.<br>- Fault tolerance via multi-replica deployment. | - Grafana dashboards confirm SLA.<br>- Successful data recovery drill.<br>- Service remains available after a pod kill test. |
| **Security**    | - JWT authentication for all APIs.<br>- RBAC for data access.<br>- Encrypted storage for sensitive data & HTTPS for all traffic.     | - Security scans show no high-risk vulnerabilities.                                                                          |
| **Scalability** | - Microservice architecture.<br>- Horizontal Pod Autoscaling (HPA) enabled for core services.                                        | - Services can be deployed and scaled independently.                                                                         |

## 5. Roadmap

- **v1.0 (Next 6 months)**: Build the Minimum Viable Ecosystem. Target Analyst persona. Success is defined by 10+ real valuation projects completed by seed users.
- **v2.0 (Following 6 months)**: Expand data dimensions and application scenarios. Target Strategy Manager persona. Success is defined by converting the first 10 paying institutional customers.
- **v3.0 (Following 12 months)**: Open the platform and deepen AI capabilities. Target Scientist persona. Success is defined by reaching 1000 MAU and seeing third-party apps built on our API.
