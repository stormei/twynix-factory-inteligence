---
name: critical-code-review
description: 'Independently review a TwynIX diff against requirements and classify evidence-backed defects.'
---

# Critical code review

Read [AGENTS.md](../../../AGENTS.md) and its required contracts before acting.
Use the [shared execution contract](../../../docs/agent-workflows.md#shared-execution-contract)
for required inputs, validation evidence, stop conditions and approval boundaries.
Then follow [critical code review](../../../docs/agent-workflows.md#critical-code-review)
for the task-specific procedure and expected output. Read only the relevant sections.

Preserve the user's approved scope. This skill grants no permission for live writes,
commit, push, PR creation, deployment or merge. Deterministic commands are defined in
[TESTING.md](../../../docs/TESTING.md); never replace their evidence with an AI assertion.
