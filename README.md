# Life OS Agent

**Agent-readable Life OS: daily missions any agent can deliver, check-in intent back.**

Life OS: Off*Script is a planner and journal in one — plan the day, then write what it meant. This project makes that daily ritual readable by AI agents: any agent (Muse, ChatGPT, a browser assistant) can fetch today's mission, soul question, and adventures, hand them to the user, and take back "done / skip" intent — without the user opening the app.

## Status

**Pre-build.** Scoped December 14, 2026. Build starts December 19, 2026. Entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (deadline January 11, 2027). The agent layer is new work, created after November 11, 2026.

## Concept

- `GET /api/today` — today's mission (DO FIRST), soul question, adventures, Word of the Month, month colors
- `GET /api/catalog` — editions, prices, buy links
- `POST /api/checkin` — `{status: done|skip}` intent back, with confirmation before write
- `GET /api/streak` — current streak/XP for an anonymous token

On top of the endpoint sits a spec-conforming agentic-web layer (agent manifest + network definition + browser runtime + site actions), so other agents can discover, trust, and call Life OS natively. Bring-your-own-key: visitors use their own LLM key; the host pays nothing.

Rules baked in: no location/step/always-listening; check-in unlocks extras, never gates; yesterday is locked, no backfilling; public instructions contain no secrets; writes are never auto-retried on unknown outcome.

## Why

"Agentify a small business daily ritual." The reusable component is the mission/check-in agent network — other daily-content creators can copy the pattern for their own ritual, catalogue, or community.

## Docs

- [Scope](docs/scope.md) — full project scope, minimum viable spec, conformance checklist

## License

MIT — see [LICENSE](LICENSE).
