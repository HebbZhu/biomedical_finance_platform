# Changelog

All notable changes to this project will be documented in this file.

The format is inspired by Keep a Changelog and follows Semantic Versioning.

## [Unreleased]

### Added

- New unified documentation system under `docs/`.
- Architecture and functional completeness deep assessment report.
- Development status deep review report (engineering/test/security baseline).
- Governance docs for versioning, branching, and release process.
- Engineering rule doc: `docs/03-Engineering/PRISMA_SOURCE_OF_TRUTH_RULES.md`.
- Decision execution report: `docs/05-Assessments/DECISION_EXECUTION_2026-02-24.md`.

### Changed

- Declared `docs/` as the single source of truth for project documentation.
- Unified `Article/Company/CompanyAnalysis` contracts to Prisma field names in `shared/schema.ts`.
- Reworked `server/routes/articles.ts` and `server/routes/companies.ts` with strict payload validation and response mapping.
- Updated UI pages to consume Prisma-aligned fields (`sourceType`, `companyStatus`, `region`, analysis runtime fields).
- Dependency/security remediation reached `pnpm audit --audit-level=low` with zero known vulnerabilities.

### Removed

- Legacy scattered docs from root and historical folders moved to `docs/archive/`.

## [1.0.0] - 2026-02-23

### Added

- Baseline web + API platform capabilities for biomedical finance workflows.
- Initial valuation, knowledge, content analysis, and governance modules.
