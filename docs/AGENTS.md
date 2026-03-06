# AGENTS.md: Repository Documentation Map

This document is the entry point for any AI agent interacting with this repository. The `docs/` directory is the single source of truth.

## 1. Start Here

- **Docs Index**: `README.md`
- **Product Scope**: `01-Product/PRODUCT_SCOPE_AND_MODULE_MAP.md`
- **PRD**: `01-Product/PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md`
- **Architecture Baseline**: `02-Architecture/SYSTEM_ARCHITECTURE_BASELINE.md`
- **Target Architecture**: `02-Architecture/TARGET_ARCHITECTURE_EVOLUTION.md`
- **Engineering Baseline**: `03-Engineering/ENGINEERING_BASELINE_AND_STANDARDS.md`

## 2. Key Governance References

- **Doc Naming Convention**: `04-Governance/DOCUMENT_NAMING_CONVENTION.md`
- **Release Process**: `04-Governance/RELEASE_PROCESS.md`
- **Ownership Matrix**: `OWNERSHIP_MATRIX.md`

## 3. Operating Rules

1. Always align changes with `docs/` before shipping code.
2. Update the relevant doc(s) in the same change that alters behavior.
3. Use `pnpm docs:sync` and `pnpm docs:check` before finalizing changes.

## 4. Read Order (Minimum)

1. `01-Product/PRODUCT_SCOPE_AND_MODULE_MAP.md`
2. `01-Product/PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md`
3. `02-Architecture/SYSTEM_ARCHITECTURE_BASELINE.md`
4. `03-Engineering/ENGINEERING_BASELINE_AND_STANDARDS.md`
5. `04-Governance/RELEASE_PROCESS.md`
