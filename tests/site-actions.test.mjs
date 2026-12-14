import assert from "node:assert/strict";
import test from "node:test";

import {
  ACTION_DEFINITIONS,
  createSiteActions,
  registerSiteActions,
} from "../site-actions.js";

function mockFetch(responses) {
  const calls = [];
  const queue = [...responses];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    const next = queue.shift();
    if (next instanceof Error) throw next;
    const { status = 200, body = {} } = next ?? {};
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    };
  };
  return { calls, fetchImpl };
}

test("every action is defined once with a website_ tool name and an effect", () => {
  const tools = ACTION_DEFINITIONS.map((d) => d.tool);
  assert.deepEqual(tools, [
    "website_get_today",
    "website_get_catalog",
    "website_get_streak",
    "website_checkin",
  ]);
  for (const definition of ACTION_DEFINITIONS) {
    assert.ok(["read", "write", "irreversible"].includes(definition.effect));
    assert.equal(definition.inputSchema.type, "object");
    assert.equal(definition.inputSchema.additionalProperties, false);
  }
  const checkin = ACTION_DEFINITIONS.find((d) => d.name === "checkin");
  assert.equal(checkin.effect, "irreversible");
  assert.equal(checkin.requiresConfirmation, true);
  // Shared reads (Amber Dec 14 2026): today, catalog, streak. Check-in never shared.
  assert.deepEqual(
    ACTION_DEFINITIONS.filter((d) => d.shared).map((d) => d.name),
    ["get_today", "get_catalog", "get_streak"],
  );
});

test("website_get_today reads /api/today, with optional date", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { date: "2026-12-14", mission: "Do first" } },
    { body: { date: "2026-12-15", mission: "Next" } },
  ]);
  const { handlers } = createSiteActions({ fetchImpl });
  assert.equal((await handlers.website_get_today({})).mission, "Do first");
  assert.equal(calls[0].url, "/api/today");
  assert.equal(calls[0].options.method, "GET");
  await handlers.website_get_today({ date: "2026-12-15" });
  assert.equal(calls[1].url, "/api/today?date=2026-12-15");
  await assert.rejects(() => handlers.website_get_today({ date: "Dec 15" }), /YYYY-MM-DD/);
  await assert.rejects(() => handlers.website_get_today({ surprise: true }), /unexpected/);
});

test("website_get_catalog reads /api/catalog", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { editions: [{ name: "January", print_price: 23, digital_price: 15 }] } },
  ]);
  const { handlers } = createSiteActions({ fetchImpl, baseUrl: "https://example.test/" });
  const catalog = await handlers.website_get_catalog({});
  assert.equal(catalog.editions[0].print_price, 23);
  assert.equal(calls[0].url, "https://example.test/api/catalog");
});

test("website_get_streak sends the token in a header, never the URL", async () => {
  const { calls, fetchImpl } = mockFetch([{ body: { streak: 3, xp: 40 } }]);
  const { handlers } = createSiteActions({ fetchImpl });
  assert.deepEqual(await handlers.website_get_streak({ user_token: "anon-123" }), {
    streak: 3,
    xp: 40,
  });
  assert.equal(calls[0].url, "/api/streak");
  assert.equal(calls[0].options.headers["x-life-os-user-token"], "anon-123");
  assert.ok(!calls[0].url.includes("anon-123"));
});

test("website_checkin refuses to run without explicit confirmation", async () => {
  const { calls, fetchImpl } = mockFetch([]);
  const { handlers } = createSiteActions({ fetchImpl });
  await assert.rejects(
    () => handlers.website_checkin({ status: "done" }),
    (error) => error.code === "confirmation_required",
  );
  await assert.rejects(
    () => handlers.website_checkin({ status: "maybe", confirmed: true }),
    /status must be/,
  );
  assert.equal(calls.length, 0);
});

test("website_checkin pre-checks, then posts done exactly once", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { date: "2026-12-14", mission: "Do first", checked_in_status: null } },
    { body: { status: "done", streak: 4 } },
  ]);
  const { handlers } = createSiteActions({ fetchImpl });
  const result = await handlers.website_checkin({
    status: "done",
    note: "did it",
    user_token: "anon-123",
    confirmed: true,
  });
  assert.deepEqual(result, { status: "done", streak: 4 });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "/api/today");
  assert.equal(calls[1].url, "/api/checkin");
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    status: "done",
    note: "did it",
    user_token: "anon-123",
  });
});

test("website_checkin refuses a conflicting existing check-in without writing", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { date: "2026-12-14", checked_in_status: "skip" } },
  ]);
  const { handlers } = createSiteActions({ fetchImpl });
  await assert.rejects(
    () => handlers.website_checkin({ status: "done", confirmed: true }),
    (error) => error.code === "checkin_conflict",
  );
  assert.equal(calls.length, 1); // pre-check only, no POST
});

test("website_checkin is idempotent when already checked in with same status", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { date: "2026-12-14", checked_in_status: "done" } },
  ]);
  const { handlers } = createSiteActions({ fetchImpl });
  const result = await handlers.website_checkin({ status: "done", confirmed: true });
  assert.equal(result.already_checked_in, true);
  assert.equal(calls.length, 1);
});

test("website_checkin fails closed when the pre-check cannot be read", async () => {
  const { calls, fetchImpl } = mockFetch([{ status: 503, body: { error: "down" } }]);
  const { handlers } = createSiteActions({ fetchImpl });
  await assert.rejects(
    () => handlers.website_checkin({ status: "done", confirmed: true }),
    (error) => error.code === "precheck_failed",
  );
  assert.equal(calls.length, 1);
});

test("website_checkin reports unknown outcome and never auto-retries the write", async () => {
  const { calls, fetchImpl } = mockFetch([
    { body: { date: "2026-12-14", checked_in_status: null } },
    new Error("socket hang up"),
  ]);
  const { handlers } = createSiteActions({ fetchImpl });
  await assert.rejects(
    () => handlers.website_checkin({ status: "skip", confirmed: true }),
    (error) => error.code === "unknown_outcome" && /not retried/.test(error.message),
  );
  assert.equal(calls.filter((c) => c.options.method === "POST").length, 1);
});

test("registerSiteActions registers all four tools", () => {
  const registered = [];
  const registry = { register: (tool, definition, handler) => registered.push({ tool, definition, handler }) };
  registerSiteActions(registry, { fetchImpl: async () => { throw new Error("unused"); } });
  assert.deepEqual(
    registered.map((r) => r.tool),
    ACTION_DEFINITIONS.map((d) => d.tool),
  );
  for (const entry of registered) assert.equal(typeof entry.handler, "function");
});
