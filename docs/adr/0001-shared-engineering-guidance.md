# 0001 — Shared repository engineering guidance

Date: 2026-12-03. Status: Accepted as part of the owner-approved [engineering upgrade](../features/agentic-engineering-standard.md).

## Context

The repository already has a detailed architecture contract, UX authority and substantial dated acceptance evidence. Codex and Claude Code need consistent current guidance without duplicate rules or dependence on prior conversations. Adding a broad external orchestration platform would create unnecessary maintenance for the intended small team.

## Decision

Keep `AGENTS.md` as the shared agent entry point. `CLAUDE.md` references it and relevant repository documentation. Retain the master architecture/UX contracts and existing dated evidence. Add a concise current handbook, lightweight significant-feature specifications and native project skills that share procedures. Use deterministic local/CI checks for mechanical verification and a separate critical review context for judgment. Humans retain required architecture, security and publication approvals.

## Alternatives and consequences

Independent instruction sets for each agent risk drift; a single oversized prompt makes discovery and maintenance harder; an external agent framework adds infrastructure without a demonstrated requirement. Shared references and short native entry points reduce duplication but need link/metadata validation and actual client smoke checks where available.

This decision changes the engineering workflow, not the product architecture, application behavior, native models, permissions, calculations or production deployment. No migration is needed. Local checks and AI review do not establish deployed compatibility or production readiness. Commit/push/PR/merge remain withheld for this task until separately authorized.
