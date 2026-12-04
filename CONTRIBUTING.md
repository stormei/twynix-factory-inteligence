# Contributing

Read [AGENTS.md](AGENTS.md) and [MASTER_PROMPT.md](MASTER_PROMPT.md) before planning, implementation or review. For UX work also read [UX_DESIGN_AUTHORITY.md](UX_DESIGN_AUTHORITY.md) and [product design](docs/product-design.md). Codex and Claude Code share the same repository instructions and approval boundaries.

## Daily workflow

1. Inspect `git status --short --branch`, the task, relevant existing implementation and dated evidence. Preserve unrelated changes and generated artifacts.
2. State acceptance criteria and a focused plan. Significant features, migrations, security behavior or architecture changes require an approved [feature specification](docs/features/README.md); trivial edits need only a short plan.
3. Work on a feature branch. Use an explicit user-specified name; otherwise use `codex/<description>`. Concurrent tasks modifying code use separate worktrees. Do not carry another task's uncommitted changes into a new checkout.
4. Reuse the current services, component patterns and tests. Keep changes limited to approved scope. Add behavioral regression coverage where risk warrants it.
5. Run the applicable [checks](docs/TESTING.md), inspect their complete results and record warnings, failures and skips honestly.
6. Request a separate critical review against the intended target branch and approved requirements. Use another agent context when available, or a separate Codex/Claude session. Resolve confirmed findings and rerun affected checks.
7. Perform functional validation appropriate to the change. Update the relevant documentation and verify the [Definition of Done](docs/DEFINITION_OF_DONE.md).
8. Commit, push and prepare a PR only when authorized. Use a descriptive imperative commit message and a narrow diff. Verify both required GitHub Actions checks after publication on the current PR revision; a local pass is not a remote CI result. The branch must be up to date and review conversations resolved. Obtain explicit human authorization before merging, then update local main safely and preserve unrelated files.

The [agent workflows](docs/agent-workflows.md) provide reusable procedures, including specification, security, testing, dependency and release work. A skill invocation does not grant permission for deployment or external writes.

The owner works alone: main requires a PR and both Actions checks, with **zero required approving
GitHub reviews**. Independent AI review remains part of the workflow, and the owner explicitly
decides when to merge. Neither AI approval nor green CI is merge authorization. See the
[current solo policy and verified settings](docs/DEVELOPMENT.md#solo-workflow-and-main-protection).
Security-critical work still requires qualified human review; zero GitHub reviews does not waive it.

## Git safeguards

Never push directly to main, rewrite history, force-push, discard existing changes, delete branches or change remote security settings without explicit authorization. Do not merge automatically. Name the actual target branch and review base; do not assume every task targets main. If a task explicitly prohibits commit/push/PR creation, leave the reviewed diff uncommitted.

Use PRs with traceable requirements, acceptance evidence, security/performance effects, known limitations, review findings and rollback notes. Follow the repository PR template. Critical/High findings must be corrected or explicitly accepted by an authorized human before merging. Security-critical changes require qualified human review; AI review alone is insufficient.

## Documentation and dependencies

Update current guidance when behavior or commands change. Preserve historical evidence as dated evidence rather than rewriting it as a fresh test result. Label proposed work and unresolved decisions. Keep secrets and private operational data out of issues, logs and commits.

Prefer existing dependencies. Justify new dependencies, review licenses and lifecycle scripts, and update package manifests and lockfile together. Major upgrades and production changes require separate approval. See [Style guide](docs/STYLE_GUIDE.md) and [Security](docs/SECURITY.md).
