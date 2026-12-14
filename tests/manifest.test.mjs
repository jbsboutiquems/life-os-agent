import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { ACTION_DEFINITIONS } from "../site-actions.js";

const root = new URL("../", import.meta.url);
const readJson = async (name) => JSON.parse(await readFile(new URL(name, root), "utf8"));

test("agent-manifest.json names one life_os network with exact front agent", async () => {
  const manifest = await readJson("agent-manifest.json");
  assert.equal(manifest.networks.length, 1);
  const [network] = manifest.networks;
  assert.equal(network.name, "life_os");
  assert.equal(network.front_man, "life_os_assistant");
  assert.equal(network.hocon, "./life_os.network.json");
  assert.deepEqual(manifest.allowed_peers, []);
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.ok(manifest.llm_router.byok_router);
  assert.equal(manifest.deployment.mode, "static");
  // Manifest tool list matches the registered site actions exactly.
  assert.deepEqual(
    manifest.actions.agentTools,
    ACTION_DEFINITIONS.map((d) => d.name),
  );
});

test("links.json publishes empty peer bindings for life_os", async () => {
  const links = await readJson("links.json");
  assert.equal(links.version, 1);
  assert.deepEqual(links.networks, { life_os: {} });
});

test("life_os.hocon defines front + catalog agents using only known tools", async () => {
  // Authoring file is written in the JSON subset of HOCON so it stays
  // data-only: no includes, no substitutions, no publisher-only paths.
  const raw = await readFile(new URL("life_os.hocon", root), "utf8");
  assert.ok(!raw.includes("include"), "no HOCON includes");
  assert.ok(!raw.includes("${"), "no environment substitutions");
  const network = JSON.parse(raw);
  const names = network.tools.map((a) => a.name);
  assert.deepEqual(names, ["life_os_assistant", "catalog_agent"]);
  const knownTools = new Set([...names, ...ACTION_DEFINITIONS.map((d) => d.tool)]);
  for (const agent of network.tools) {
    assert.ok(agent.function.description.length > 0, `${agent.name} has a description`);
    assert.ok(agent.instructions.length > 0, `${agent.name} has instructions`);
    assert.ok(agent.instructions.length < 5000, `${agent.name} instructions stay bounded`);
    for (const tool of agent.tools) {
      assert.ok(knownTools.has(tool), `${agent.name} tool ${tool} is known`);
    }
  }
  const front = network.tools[0];
  assert.ok(front.tools.includes("catalog_agent"));
  assert.ok(front.tools.includes("website_checkin"));
  // Catalog agent is read-only: it can never check in.
  assert.ok(!network.tools[1].tools.includes("website_checkin"));
});

test("published scaffold files contain no secrets", async () => {
  for (const name of ["agent-manifest.json", "links.json", "life_os.hocon"]) {
    const raw = await readFile(new URL(name, root), "utf8");
    assert.ok(!/sk-[A-Za-z0-9]/.test(raw), `${name}: no API-key-shaped strings`);
    assert.ok(!/api[_-]?key\s*[:=]\s*["'][^"']+["']/i.test(raw), `${name}: no embedded keys`);
    assert.ok(!/password/i.test(raw), `${name}: no passwords`);
  }
});
