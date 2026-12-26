# Guided Workflows, DAG Validation & Immutable Approvals

Nexora AI combines an approachable 1-click guided workflow experience with strict code-enforced execution safety.

## 1-Click Starter Templates
New users can launch ready-made workflows from **Workflows** without wiring raw nodes manually:
- **Client Research & Proposal** — Research sources → draft private proposal → pause at Owner Approval Gate.
- **Project Delivery Checklist** — Confirmed win → verify requirements & QA evidence → owner delivery sign-off.
- **Daily Operations Brief** — Trigger → compile status summary → owner review gate.

## Graph & Permission Validation (`Desktop/src/main/services/orchestrator.ts`)
- **DFS Cycle Detection:** Cyclic workflow dependencies are rejected before saving.
- **Live Tool Permission Enforcement:** Every employee step checks `assertEmployeeToolAccess()` live before execution; mid-run revocation halts subsequent steps cleanly (`status: 'revoked'`).
- **Role Boundaries:** Display role labels never grant elevated privileges beyond explicit `systemRole` and checked tools.

## Immutable Version-Bound Owner Approvals
- Approval binds strictly to `(proposalId, version)`.
- Editing a proposal increments its version and **automatically invalidates** any prior approval, logging an `invalidated` entry to the immutable `approval_audit` table.
- Approval unlocks **manual copy / export only** — Nexora never sends emails, DMs, bids, or payments automatically.
