# Life OS Agent

**Agent-readable Life OS: daily missions any agent can deliver, check-in intent back.**

Life OS: Off*Script is a planner and journal in one — plan the day, then write what it meant. This project makes that daily ritual readable by AI agents: any agent (Muse, ChatGPT, a browser assistant) can fetch today's mission, soul question, and adventures, hand them to the user, and take back "done / skip" intent — without the user opening the app.

## Status

**Building.** Scoped December 14, 2026; build started December 14, 2026 (moved up — the Horizon freeze applies only to The OS world, not to this project). Entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (deadline January 11, 2027). The agent layer is new work, created after November 11, 2026.

## Timeline

- **Dec 14–18, 2026:** Core endpoint — daily content to JSON, `/api/today` + `/api/catalog`, check-in + streak with anonymous token
- **Dec 19–26, 2026:** Agentic layer — manifest + runtime + site actions + assistant section; spec validator; test with own LLM key
- **Jan 3–8, 2027:** Screenshots + submission description draft
- **Jan 9–10, 2027:** Demo video (<2 min, Amber narrating); submit by Jan 10, a day early
- **Jan 11, 2027, 10:00 AM CST:** Open Agentic Web deadline; site stays live until Jan 18, 5 PM PT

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
