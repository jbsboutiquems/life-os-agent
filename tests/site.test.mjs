import assert from "node:assert/strict";
import test from "node:test";

import {
  GREETING,
  bootAssistant,
  buildCheckinConfirmation,
  confirmCheckin,
} from "../site.js";

test("greeting names the assistant and the bring-your-own-key rule", () => {
  assert.match(GREETING, /Ask Life OS/);
  assert.match(GREETING, /own AI key/);
});

test("check-in confirmation binds exact date, mission, status, and args", () => {
  const confirmation = buildCheckinConfirmation({
    date: "2026-12-14",
    mission: "Do first: one small thing",
    status: "done",
  });
  assert.match(confirmation.body, /2026-12-14/);
  assert.match(confirmation.body, /Do first: one small thing/);
  assert.match(confirmation.body, /"done"/);
  assert.equal(confirmation.action, "website_checkin");
  assert.deepEqual(confirmation.args, { status: "done", date: "2026-12-14" });
  assert.throws(() => buildCheckinConfirmation({ status: "maybe" }), /status must be/);
});

test("confirmCheckin resolves true only on explicit approval", async () => {
  assert.equal(await confirmCheckin(async () => true, { status: "skip" }), true);
  assert.equal(await confirmCheckin(async () => false, { status: "skip" }), false);
  assert.equal(await confirmCheckin(async () => "yes", { status: "skip" }), false);
});

test("bootAssistant fails soft when the runtime is not installed yet", async () => {
  const result = await bootAssistant({ documentRef: null, runtime: undefined });
  assert.deepEqual(result, { booted: false, reason: "runtime_not_installed" });
});

test("bootAssistant fails soft when there is no mount point", async () => {
  const documentRef = { querySelector: () => null };
  const result = await bootAssistant({ documentRef, runtime: { boot: async () => {} } });
  assert.deepEqual(result, { booted: false, reason: "no_mount" });
});

test("bootAssistant boots a present runtime with manifest and greeting", async () => {
  let bootedWith = null;
  const mount = { querySelector: () => null };
  const documentRef = { querySelector: () => mount };
  const runtime = { boot: async (options) => { bootedWith = options; } };
  const result = await bootAssistant({ documentRef, runtime });
  assert.deepEqual(result, { booted: true, reason: "ok" });
  assert.equal(bootedWith.manifestUrl, "agent-manifest.json");
  assert.equal(bootedWith.greeting, GREETING);
  assert.equal(bootedWith.mount, mount);
});

test("bootAssistant never throws into the page on runtime failure", async () => {
  const documentRef = { querySelector: () => ({ querySelector: () => null }) };
  const runtime = { boot: async () => { throw new Error("boom"); } };
  const result = await bootAssistant({ documentRef, runtime });
  assert.equal(result.booted, false);
  assert.equal(result.reason, "boot_failed");
});
