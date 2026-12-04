# Changelog

This changelog records reviewed repository changes from the engineering-standard upgrade onward. Older behavior and acceptance history remain in the existing dated documents; the import commit is not a reliable release-by-release history.

## Unreleased

- Document the owner-approved solo workflow and active main protection; distinguish zero required GitHub reviews from human merge authorization and retain dated publication/CI evidence.

- Establish shared Codex/Claude development instructions, specifications, review procedures and engineering documentation.
- Add native project workflow skills and deterministic local/CI verification tooling.
- Extend authentication transport regression coverage without changing application behavior.
- Remediate dependency findings with Angular 22.2.5, Vitest 4.1.12 and compatible transitive updates; preserve runtime source and record local validation in [security verification](docs/dependency-security-verification-2026-12-04.md).

Implementation and verification status: [engineering upgrade evidence](docs/engineering-upgrade-verification.md). This entry does not announce a published release or production acceptance.
