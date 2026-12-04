# Style guide

Follow the existing feature-oriented Angular/TypeScript patterns. [Architecture](ARCHITECTURE.md) defines module responsibilities; [UX_DESIGN_AUTHORITY.md](../UX_DESIGN_AUTHORITY.md) and [product-design.md](product-design.md) govern UX and shared visual conventions.

## Code conventions

- Use strict TypeScript, standalone Angular components, Signals for local/application presentation state and RxJS for asynchronous streams where appropriate. Preserve the existing compiler options.
- Use kebab-case filenames matching the feature, PascalCase classes/types, camelCase members/functions and stable native/schema identifiers. Keep colocated Angular tests as `*.spec.ts`; pure contract tests remain under `test/*.test.mjs`.
- Reuse core API/auth/realtime adapters and shared presentation components. Keep native persistence and access checks out of visual primitives. Avoid unrelated refactors, speculative abstractions and new dependencies without demonstrated need.
- Prefer explicit types at trust boundaries and validate unknown/native responses before use. Preserve source timestamps, finite numeric checks and exact report/schema compatibility rules.
- Keep teardown explicit for subscriptions, requests, timers, chart observers and object URLs. Bound history, concurrency and memory; use incremental updates instead of reloading complete models on each reading.

## Errors and logs

Distinguish unavailable, denied, missing, incomplete and stale results. Keep drafts after failures and identify partial writes or written-but-unverified outcomes. Never return fabricated zeros, an alternate asset, success messages or calculated state to hide a failure. Use the existing snackbar and inline field-error patterns.

Use actionable, sanitized diagnostics at the appropriate boundary. Do not log credentials, tokens, credential-bearing URLs, complete native payloads or customer telemetry. Preserve audit actor/time from the trusted server; browser logs are not durable audit evidence. [Security](SECURITY.md) describes deployment logging requirements.

## Formatting and lint

Use the committed `.editorconfig` and `.prettierrc`: two-space indentation, final newline, single quotes and 100-column formatting, with the Angular HTML parser. Check only the intended changed files before formatting them; do not mass-reformat historical documents, prepared patches or unrelated source.

`npm run format:check` enforces formatting for changed supported files. Full-tree assessment found existing formatting drift, recorded in [upgrade verification](engineering-upgrade-verification.md). That debt is not a reason to weaken checks on new changes.

`npm run lint` runs the configured static correctness rules. The lint configuration is intentionally incremental; inspect it to understand covered file types/rules. The initial gate covers TypeScript under `src/` and JavaScript modules under `test/`, `tools/` and root `*.mjs`, with a small explicit correctness rule set (for example unreachable code, duplicate keys/cases, debugger and unsafe finally). It does not lint Angular templates, SCSS or enforce the full recommended/type-aware ESLint rule sets. TypeScript/Angular compilation remains a separate gate. A passing linter is not a security review, full style audit or deployed-runtime guarantee.

## Dependency changes

Use npm and the lockfile. Inspect package purpose, maintenance, license, vulnerability information, transitive changes and install scripts. Prefer current dependencies and native deterministic tools. Exact compatibility patches require pinned versions and regression coverage. Do not upgrade Angular, replace frameworks or add orchestration infrastructure as incidental cleanup.
