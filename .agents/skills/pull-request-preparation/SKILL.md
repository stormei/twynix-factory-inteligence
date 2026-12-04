---
name: pull-request-preparation
description: 'Prepare a local TwynIX pull request title and body from scope, diff and verification evidence.'
---

# Pull request preparation

Read [AGENTS.md](../../../AGENTS.md) and its required contracts before acting.
Use the [shared execution contract](../../../docs/agent-workflows.md#shared-execution-contract)
for required inputs, validation evidence, stop conditions and approval boundaries.
Then follow [pull request preparation](../../../docs/agent-workflows.md#pull-request-preparation)
for the task-specific procedure and expected output. Read only the relevant sections.

Preserve the user's approved scope. This skill grants no permission for live writes,
commit, push, PR creation, deployment or merge. Deterministic commands are defined in
[TESTING.md](../../../docs/TESTING.md); never replace their evidence with an AI assertion.
