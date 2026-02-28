# ARCHITECTURE.md: System Architecture Overview

This document provides a high-level, bird's-eye view of the BioPharma AI Platform's architecture. It is intended to be the starting point for understanding the system's structure, business domains, and module interactions.

## 1. C1: System Context Diagram

The system context diagram shows how our platform interacts with users and external systems. It is the highest level of abstraction.

```mermaid
C4Context
  title System Context Diagram for BioPharma AI Platform

  Person(user, "Life Science Professional", "Researcher, Analyst, Investor")
  System_Ext(regulatory_agencies, "Regulatory Agencies", "FDA, EMA, etc.")
  System_Ext(scientific_literature, "Scientific Literature", "PubMed, Journals, etc.")

  System(platform, "BioPharma AI Platform", "Provides AI-powered intelligence and valuation tools")

  Rel(user, platform, "Uses")
  Rel_Back(platform, regulatory_agencies, "Monitors data from")
  Rel_Back(platform, scientific_literature, "Ingests knowledge from")
```

## 2. C2: Container (Microservice) Diagram

This diagram breaks down the platform into its constituent microservices, showing their responsibilities and primary interactions.

```mermaid
C4Container
  title Container Diagram for BioPharma AI Platform

  Person(user, "User")

  System_Boundary(platform, "BioPharma AI Platform") {
    Container(frontend, "Web Frontend", "React, TypeScript", "The user's primary interface")
    Container(gateway, "API Gateway", "Kong/Custom", "Routes all external traffic to internal services")

    Container(uac_svc, "User & Auth Service", "Go, Gin", "Manages users, authentication, and permissions")
    Container(knowledge_api, "Knowledge API", "Python, FastAPI", "Unified API for all knowledge queries (search, graph, etc.)")
    Container(valuation_svc, "Valuation Service", "Python, FastAPI", "Handles rNPV calculations and valuation projects")
    Container(knowledge_engine, "Knowledge Engine", "Python, Airflow/Argo", "Orchestrates the data ingestion and knowledge extraction pipelines")

    ContainerDb(postgres, "PostgreSQL", "Stores structured business data and entities")
    ContainerDb(neo4j, "Neo4j", "Stores the knowledge graph")
    ContainerDb(elasticsearch, "Elasticsearch", "Powers full-text search")
    ContainerDb(milvus, "Milvus", "Stores vector embeddings for semantic search")
    ContainerDb(minio, "MinIO", "Stores raw and processed documents")
  }

  Rel(user, frontend, "Uses", "HTTPS")
  Rel(frontend, gateway, "API Calls", "HTTPS")

  Rel(gateway, uac_svc, "Forwards auth requests")
  Rel(gateway, knowledge_api, "Forwards knowledge queries")
  Rel(gateway, valuation_svc, "Forwards valuation requests")

  Rel(valuation_svc, knowledge_api, "Gets data for models")
  Rel(knowledge_engine, knowledge_api, "Writes extracted knowledge")

  Rel(knowledge_api, postgres, "Reads/Writes")
  Rel(knowledge_api, neo4j, "Reads/Writes")
  Rel(knowledge_api, elasticsearch, "Reads/Writes")
  Rel(knowledge_api, milvus, "Reads/Writes")

  Rel(knowledge_engine, minio, "Reads/Writes raw files")
}
```

## 3. Codebase Structure

The repository is organized into a monorepo structure to facilitate code sharing and cross-service development.

```
/docs/              # The single source of truth for all documentation (this folder)
/services/          # Contains the source code for each microservice
  /gateway/
  /uac-svc/
  /knowledge-api/
  /valuation-svc/
  /knowledge-engine/
/packages/          # Shared libraries and packages used by multiple services
  /common-utils/
  /database-models/
/infra/             # Infrastructure as Code (Terraform, Kubernetes manifests)
  /terraform/
  /kubernetes/
    /base/
    /overlays/
      /staging/
      /production/
```

For a deeper dive into the architecture of a specific service or the unified data model, please refer to the relevant documents in the `docs/design-docs/` directory.
