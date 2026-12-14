# Agent-Readable Life OS — Scope (Project 1: Open Agentic Web)

Scoped December 14, 2026. Build started December 14, 2026 (moved up by Amber's call Dec 14 — the Horizon freeze applies only to The OS world, not to this project).

## The idea in one line
Any agent can read Life OS and hand the user today's mission — and take back "done / skip" intent — without the user opening the app.

## Project 1 (open source) — Open Agentic Web Challenge (Devpost)
**Browser/site only — NOT for Zepp.** (Amber correction Dec 14: keep projects cleanly separate. Band 7 target applies only to Zepp projects 2–3, never to this agentic build.)
- Host Cognizant + MIT NANDA + Mozilla Otari + AWS. $10,000+. **Deadline Jan 11, 2027, 16:00 UTC (10:00 AM CST).** Site must stay live until Jan 18, 5 PM PT.
- Spec pulled Dec 14, 2026: github.com/cognizant-ai-labs/agentic-web — `docs/worldwide_agentic_web_mvp_spec.md` (MVP Profile 0.3, 18 Nov 2026), README, `skills/agentify-website/SKILL.md`. Repo actively evolving — re-pull before building. Apache-2.0.
- Must submit: public site URL containing (1) conforming agent-network `.json`, (2) browser `runtime`, (3) interaction interface, (4) optional LLM/key config; text description; screenshots; **demo video <2 min on YouTube, Amber narrating herself — AI narration not allowed.**
- Judging: Stage 1 pass/fail spec conformance; Stage 2 equal quarters — technological implementation, design (complete product), potential impact, quality of idea. Office hours: judges want useful, not tech demo; submission editable until deadline.
- Angle: "agentify a small business catalogue / daily ritual" — exactly their suggested shape. Reusable component: open-source the mission/check-in agent network so other daily-content creators copy it.
- Note: projects must be new or significantly updated after Nov 11, 2026 — the agent layer is new; state that in submission. Multiple projects allowed if substantially different; Amber owns project.

### Minimum viable spec — exact requirements (MVP Profile 0.3)
An open agentic website = public HTTPS site containing:
1. Publicly accessible `.json` describing an agent network + capabilities
2. A `runtime` that runs the network in the visitor's browser (JS, no server-side agent runtime required)
3. Interface for users/agents to interact with the network
4. Interface to configure LLM + keys (BYOK — visitor's key, host pays nothing; default router/model may be published)

Three tenets:
- **Portable network:** Neuro SAN HOCON data model; publish resolved, data-only artifact (JSON serialization allowed). No local includes, env substitutions, or publisher-only paths. Each agent: unique name, function description, instructions (if LLM), tools list. Callable agents/tools expose JSON Schema inputs; structured outputs should declare schemas. Private context (`sly_data`) deny-by-default, explicitly allow-listed fields only. Instructions are public by design — no secrets in network.
- **Browser execution:** runtime parses/validates (reject malformed, duplicate/missing refs, invalid front agent), runs agent loop (streaming, tool calls, delegation, bounded history), MCP baseline for tools/data (user approval before third-party MCP), local site actions (name/purpose/JSON Schema/effect/handler; validate args; show destination+args before write/irreversible), bounded execution (depth/invocations/time limits), fail closed, never repeat a write with unknown outcome.
- **Pluggable inference:** graph independent of router/model; BYOK key stays in caller's browser, sent only to selected router — never in URLs/manifests/prompts/action args/peer requests. Peer inherits caller's router; peer manifest cannot override or receive key.

Peer protocol: network URL = site base + network name (e.g. `https://lifeosoffscript.vercel.app/life_os`); runtime fetches `agent-manifest.json` from base, exact name match or fail, fetches definition, validates, runs locally in caller browser after user consent (identify origin+purpose, approval before contact; remembered approval session-scoped per origin). HTTPS required (loopback HTTP dev only). CORS on public artifacts; no private credentials on public artifact requests.

### Minimum public files (exact names)
| File | Content | Life OS mapping |
|---|---|---|
| `agent-manifest.json` | networks[] with `name`, `front_man`, `hocon`; top-site LLM router metadata; peer policy (`allowed_peers` / `peer_policy`); optional brand/MCP/linking/action/theme metadata | One network `life_os`, front agent `life_os_assistant`, hocon → `life_os.network.json`; default model Otari `alibaba/qwen3.8-flash` per skill; `allowed_peers` empty/none initially |
| `life_os.hocon` (authoring) → `life_os.network.json` (published, resolved) | Neuro SAN schema, data-only | Agents below; built by `build_network.mjs`, never hand-edit generated JSON |
| `links.json` | peer-network link map `{version:1, networks:{life_os:{...}}}` | Empty bindings initially (no partners); keep file for conformance |
| `runtime/` | browser runtime copied **unchanged** from `skills/agentify-website/runtime/` (patched nsDeploy; do not install/replace nsDeploy) | Copy into site root `runtime/` |
| `site-actions.js` | registers actions as `website_<action>` tools; effect read/write/irreversible | Actions below |
| `site.js` | boots runtime, assistant section, confirmation dialogs for irreversible actions | GREETING + DIALOGS for check-in |
| `agent-mcp.json`, `.well-known/<protocol>.json`, `.well-known/<protocol>-agent.json`, `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` | generated by build script; discovery + peer bridge | Generated, do not hand-edit; bridge shares only read actions initially |
| `tests/*.test.mjs` | Node tests per action | Test every action |
| Optional coded-tool bundle | JS module + optional SRI, isolated Web Worker | Skip — not needed |

Build/check commands (Node 22+):
```
node skills/agentify-website/scripts/build_network.mjs <out>/life_os.hocon --manifest <out>/agent-manifest.json
node skills/agentify-website/scripts/build_network.mjs <out>/life_os.hocon --manifest <out>/agent-manifest.json --check
node --test "<out>/tests/*.test.mjs"
node skills/agentify-website/scripts/serve_site.mjs <out> --port 8080   # sends CORS headers
node skills/agentify-website/scripts/check_partner.mjs <network URL>     # self-check, no --origin
```
Hosting: static HTTPS (Vercel), CORS headers on public files (`agent-manifest.json`, `*.network.json`, `links.json`, discovery/bridge files). Page must still work if assistant fails to boot. Assistant section heading e.g. "Ask Life OS", chat + `⚙ AI model settings` BYOK panel (Otari/OpenRouter connect or paste key; provider must allow browser CORS).

### Life OS network design (mapped)
One front agent default (skill guidance); add specialist only if needed.
- Agent: `life_os_assistant` (front_man) — facts only from tool results, plainly states what site can't do (no payment collection in agent, no medical/personal advice, no backfilling yesterday), sample queries answerable + one it must decline.
- Site actions (`website_*` tools, listed in agent `tools`):
  - `website_get_today` (read) → GET `/api/today`: date, mission/DO FIRST, soul question, adventures, Word of the Month, month colors, edition
  - `website_get_catalog` (read) → GET `/api/catalog`: editions, prices ($23 print / $15 digital), buy links (Shopify/Lulu)
  - `website_get_streak` (read) → GET `/api/streak`: streak/XP for anonymous token
  - `website_checkin` (write; treat as irreversible for dialog) → POST `/api/checkin` {status: done|skip, note?}; confirmation dialog shows date/mission/status before running; read-only pre-check (already checked in today?) + refuse mismatch; unknown outcome reported, never auto-retry write
- Shared reads for peer sites via bridge: `get_today`, `get_catalog` only (public page data, `callerOrigins: ["*"]` candidate — Amber confirms at checkpoint). Check-in/streak never shared cross-site.
- No partners initially; partner = tool named by full network URL + `allowed_peers` origin + consent card, added later only with Amber yes.

### Conformance checklist (Stage 1 pass/fail + §6 interoperability)
- [ ] Public HTTPS site live, stays live to Jan 18, 5 PM PT
- [ ] `agent-manifest.json` public GET + CORS; name/front_man/hocon exact
- [ ] Resolved `life_os.network.json` public GET + CORS; data-only, no includes/substitutions/secrets
- [ ] `links.json` published (empty bindings ok)
- [ ] `runtime/` copied unchanged; assistant boots, page works if it fails
- [ ] Interaction interface: chat section answers from tool results only
- [ ] BYOK interface: settings panel, visitor key only to their router, deletable stored profile, clear error if key missing
- [ ] Two-agent minimum for §6 demo: front agent + one internal agent, OR front + grounded capability — plan front `life_os_assistant` + internal `catalog_agent` to satisfy literally, both calling `website_*` reads
- [ ] Grounded capability via registered local site action (get_today) demonstrated; MCP optional baseline if added needs consent
- [ ] Peer load: after approval, load exact named network from second origin locally (test with an example/contributed site); key never reaches peer, peer can't change router
- [ ] Private context absent at peer unless explicitly allowed (none allowed)
- [ ] Invalid network / cycle / over-budget / denied origin stop with visible errors (runtime-provided; verify)
- [ ] Consent before third-party contact; write confirmation dialog binds action+args+receipt
- [ ] `build_network.mjs --check` clean; `node --test` pass; `check_partner.mjs` on own network URL pass
- [ ] Screenshots + text description + <2-min YouTube demo, Amber narrating
- [ ] State agent layer new after Nov 11, 2026

## Timeline (builds start Dec 14, 2026)
Amber's call Dec 14: builds move up to now. The Horizon freeze (to Dec 18, 3 PM CST) applies only to The OS world — it does not hold this project.
- **Dec 14–18:** Core endpoint: extract Dec/Jan daily content to JSON, `/api/today` + `/api/catalog` live on Vercel; check-in + streak with anonymous token.
- **Dec 19–26:** Agentic layer: manifest + runtime + actions.json + assistant section; run spec validator; test with own LLM key.
- **Jan 3–8:** Agentic screenshots + description draft.
- **Jan 9–10:** Amber records <2-min demo video (her voice). Submit Agentic Web by Jan 10, day early.
- **Jan 11, 10 AM CST:** Agentic deadline. **Jan 18:** Agentic site-live obligation ends (5 PM PT).
