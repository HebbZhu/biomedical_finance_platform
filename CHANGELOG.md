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
- Public auth API endpoints: `POST /api/v1/auth/register|login|refresh-token`.
- Notification persistence schema and migration (`Notification`, `NotificationRule`, `NotificationLog`).
- Route ownership matrix: `docs/03-Engineering/ROUTE_OWNERSHIP_MATRIX_2026-03-01.md`.
- Regression matrix: `docs/03-Engineering/REGRESSION_TEST_MATRIX_2026-03-01.md`.
- Coverage and bundle gate scripts: `check:coverage`, `check:bundle-size`.

### Changed

- Declared `docs/` as the single source of truth for project documentation.
- Unified `Article/Company/CompanyAnalysis` contracts to Prisma field names in `shared/schema.ts`.
- Reworked `server/routes/articles.ts` and `server/routes/companies.ts` with strict payload validation and response mapping.
- Updated UI pages to consume Prisma-aligned fields (`sourceType`, `companyStatus`, `region`, analysis runtime fields).
- Dependency/security remediation reached `pnpm audit --audit-level=low` with zero known vulnerabilities.
- Frontend auth flow aligned to `/api/v1`, and token propagation unified (`accessToken`/`api_key`/`token`).
- Hotspot/Scoring/Intelligence/Chat raw fetch calls aligned to `/api/v1` and authenticated headers.
- Notification routes normalized under `/api/v1/notifications/*` (removed duplicate path segment).
- CI workflow aligned to `master/develop` and pnpm `10.4.1`.
- Route-level lazy loading enabled in `client/src/App.tsx` to improve chunk splitting.
- `server/routes.ts` de-duplicated runtime ownership by removing duplicate subroute mounts.

### Removed

- Legacy scattered docs from root and historical folders moved to `docs/archive/`.

## [1.0.0] - 2026-02-23

### Added

- Baseline web + API platform capabilities for biomedical finance workflows.
- Initial valuation, knowledge, content analysis, and governance modules.
