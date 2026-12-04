# Definition of Done

Apply this checklist proportionally to the task. A trivial documentation correction does not need a full feature specification or runtime tests; mark genuinely irrelevant items NOT APPLICABLE with a reason. Missing access or an unavailable required tool is NOT VERIFIED.

- Approved scope and observable acceptance criteria are implemented; significant work has an approved [specification/plan](features/README.md).
- The [architecture contract](../MASTER_PROMPT.md), shared [agent instructions](../AGENTS.md), coding conventions and applicable UX authority are followed.
- Native types, schemas, routes, saved data, grants and operational behavior remain compatible unless an approved, tested migration explicitly changes them.
- Relevant behavioral/failure regression tests are added or updated. Existing failures, skips and environment limits are disclosed.
- Applicable build, compilation, lint, formatting and automated suites pass with execution evidence. Warnings are assessed and reported; checks are not disabled to pass.
- A separate critical review against the target branch and requirements is completed. Confirmed findings are resolved and affected checks rerun. Critical/High findings are fixed or explicitly accepted by an authorized human before merging.
- Security implications, dependency changes, performance/resource use, bounded reads and teardown are evaluated. Security-critical code receives qualified human review.
- Functional validation appropriate to the change is performed; local mocks/compilation are not substituted for required deployed-service or browser acceptance.
- Documentation, requirement/evidence status, migration/rollback notes and material limitations are current. No secret or unrelated user change enters the diff.
- No unresolved blocking finding is concealed. Report each check as PASS, FAIL, NOT VERIFIED or NOT APPLICABLE with command/environment/evidence where relevant.
- Required human approvals are recorded. Commit, push, PR creation, merge and deployment occur only when authorized; publication is not required to finish a task explicitly scoped to an uncommitted reviewed diff.
- When publishing to main, follow the [solo workflow and active protection](DEVELOPMENT.md#solo-workflow-and-main-protection): mandatory PR, both GitHub Actions contexts, current branch/base and resolved conversations. Zero required GitHub reviews does not replace explicit human merge authorization or independent review. Report post-merge main checks when merge is in scope.

Use the PR template when publication is authorized. [Testing](TESTING.md), [security](SECURITY.md) and [agent workflows](agent-workflows.md) explain the supporting procedures. Documentation, AI review and compilation alone never establish production readiness.
