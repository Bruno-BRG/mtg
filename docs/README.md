# Documentation

| Document | What it covers |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | The system, repository, backend packages, engine, how a choice flows, match lifecycle, restart recovery, data model and front end, with diagrams |
| [REPOSITORY.md](REPOSITORY.md) | What each folder is, how `forge/`, `engine/` and `backend/` depend on each other, the Maven build, and where a change belongs, with diagrams |
| [API.md](API.md) | The HTTP contract: auth, endpoints, the `MatchView` shape, error codes |
| [DESIGN.md](DESIGN.md) | Design system: tokens, `sx-*` building blocks, which page follows which board, responsive rules |
| [design/table-prototype/](design/table-prototype/README.md) | The approved design canvas: table and app-screen boards, their generators and the table decisions |
| [BOTS.md](BOTS.md) | Bot levels, replayability, the learned position model and measured strength |
| [FORGE-JAVA-MIGRATION.md](FORGE-JAVA-MIGRATION.md) | Why Forge on Spring Boot, the Forge trim policy, verification gates and open items |

Diagrams are written in Mermaid, so GitHub renders them in place.

Start with the [project README](../README.md) for local development and Docker, and [AGENTS.md](../AGENTS.md) for the rules that code changes must keep.
