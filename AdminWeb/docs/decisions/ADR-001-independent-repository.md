# ADR-001: Independent Repository

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Hamoola Admin Web is part of the Hamoola ecosystem alongside Hamoola Backend and the Hamoola Mobile application. The Admin Web project needs a defined repository boundary while remaining aligned with the shared API contracts and decisions that apply across the ecosystem.

## Decision

Hamoola Admin Web will be maintained in an independent Git repository, separate from the Hamoola Backend repository and the Hamoola Mobile application repository. It will have its own development lifecycle, Git branches, releases, and build, testing, and deployment settings. Project documentation will be maintained in its own `docs/` directory.

Although the repositories are independent, Hamoola Admin Web remains part of the Hamoola ecosystem and will comply with the ecosystem's approved API contracts and shared decisions.

## Consequences

- The Admin Web repository and its development lifecycle can be managed independently from the Backend and Mobile repositories.
- Project documentation has a dedicated location within the Admin Web project.
- The repository boundary does not change the project's membership in the Hamoola ecosystem; API contracts and approved shared decisions continue to apply.

## Related Projects

- Hamoola Backend
- Hamoola Mobile application
- Hamoola Admin Web
