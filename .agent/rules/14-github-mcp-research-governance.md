---
trigger: model_decision
description: Apply before designing or starting any major architectural phase, new module, cross-module saga/ledger/outbox design, or external open-source dataset/seeder import.
---

# SYSTEM RULES: GitHub MCP Architectural Benchmarking & Open-Source License Governance

## 1. Mandatory Pre-Architecture Research Gate
Before drafting the implementation plan for any **major phase (`PH04+`), new backend module, complex distributed pattern (`Ledger`, `Escrow`, `Outbox`, `Saga`, `Audit`, `Telemetry`), or real-data Seeder**:
* Run targeted **read-only** research via the `github` MCP server (`search_repositories` / `search_code`) to benchmark proven open-source patterns and datasets.
* Present a **concise structured bullet comparison list** (3–5 candidates, no Markdown tables) containing: Repository URL, exact `SPDX` License, key pattern/data extracted, and architectural fit for Hamoola.

## 2. Strict Open-Source License & Dependency Gate
* **Permissive Only for Code/Seeders:** Prefer `MIT`, `Apache-2.0`, `BSD-*`, or `CC0`. Require explicit attribution/share-alike review for `CC-BY-*` and `ODbL-1.0`.
* **Copyleft / Unlicensed Prohibition:** Never copy code or bundle datasets from `GPL-*`, `AGPL-*`, or unlicensed repositories (use for high-level conceptual inspiration only, clearly flagged).
* **Dependency Approval Gate:** Never install or download any package, tool, or dataset automatically — always follow `07-dependency-and-installation-gate.md`.

## 3. Team & Scope Boundaries
* Never modify, refactor, or couple directly to teammate **Shehab's** `Identity` / `TransportResources` modules, tables, or frontend auth ownership outside agreed bridge contracts.
* Bridge all cross-track needs strictly via narrow `Hamoola.BuildingBlocks` interfaces (`ICurrentActorContext`, `IShipperVerificationGate`, `IAccountDisplayReader`, `IProviderEligibilityGate`, `INetworkMembershipReader`) with safe `TryAddScoped` defaults (using **fail-closed** defaults for privacy/security gates).
