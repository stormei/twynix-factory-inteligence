# Feature specifications

Use a lightweight specification for significant features, cross-module changes, architecture/security changes, migrations or work with material compatibility risk. A typo, small style correction or obvious contained fix can use task acceptance criteria and a short plan without a separate file.

Copy [feature-template.md](feature-template.md) to a descriptive kebab-case filename. Start as Proposed, inspect existing code and evidence, and obtain approval before significant implementation. Record the approving human/date and approved scope; approval of a plan does not authorize commit, push, PR, merge, deployment or external writes unless stated.

Specifications are repository knowledge. They must not depend on proprietary agent memory or a historical chat being available. Record decisions and constraints concisely, linking the master contract and existing detailed documents rather than duplicating them. Mark assumptions, unresolved questions and proposed improvements explicitly.

When scope changes materially, update the specification and obtain the necessary approval before dependent work. After implementation, link validation/review evidence and identify deferred acceptance; a specification marked approved is not automatically implemented or production-verified.

Approved process work: [agentic engineering standard](agentic-engineering-standard.md). Use [ADRs](../adr/README.md) for durable architectural/process choices and [agent workflows](../agent-workflows.md) for reusable execution procedures.
