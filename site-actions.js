// Life OS site actions for the Open Agentic Web layer.
//
// Each action is registered with the browser runtime as a `website_<action>`
// tool. Reads are safe to share with peer sites only where `shared: true`;
// get_today, get_catalog and get_streak are shared read-only cross-site (Amber, Dec 14 2026); check-in is never shared. Check-in is a write and
// is treated as irreversible for confirmation-dialog purposes: the caller
// must show the exact date/mission/status and pass `confirmed: true`, a
// read-only pre-check refuses a conflicting existing check-in, and a write
// with an unknown outcome is reported, never auto-retried.
//
// This module has no dependencies and runs in the browser and in Node
// (tests inject a mock fetch). No keys or tokens are ever placed in URLs.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const ACTION_DEFINITIONS = [
  {
    name: "get_today",
    tool: "website_get_today",
    effect: "read",
    shared: true,
    purpose:
      "Get today's Life OS mission (DO FIRST), soul question, adventures, Word of the Month, month colors, and edition.",
    inputSchema: {
      type: "object",
      properties: {
        date: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Optional ISO date (YYYY-MM-DD). Defaults to today.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_catalog",
    tool: "website_get_catalog",
    effect: "read",
    shared: true,
    purpose:
      "Get the Life OS edition catalog: editions, formats, prices, and buy links.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_streak",
    tool: "website_get_streak",
    effect: "read",
    shared: true,
    purpose:
      "Get the current check-in streak and XP for an anonymous user token.",
    inputSchema: {
      type: "object",
      properties: {
        user_token: {
          type: "string",
          minLength: 1,
          description: "Anonymous, opt-in user token issued by the site.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "checkin",
    tool: "website_checkin",
    effect: "irreversible",
    shared: false,
    requiresConfirmation: true,
    purpose:
      "Record today's check-in intent (done or skip). Requires explicit user confirmation of the exact date, mission, and status before running. Yesterday is locked; no backfilling.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["done", "skip"] },
        note: { type: "string", maxLength: 500 },
        date: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Optional ISO date (YYYY-MM-DD). Defaults to today.",
        },
        user_token: {
          type: "string",
          minLength: 1,
          description: "Anonymous, opt-in user token issued by the site.",
        },
        confirmed: {
          type: "boolean",
          const: true,
          description:
            "Must be true, set only after the confirmation dialog showed the exact date, mission, and status.",
        },
      },
      required: ["status", "confirmed"],
      additionalProperties: false,
    },
  },
];

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function validateArgs(definition, args) {
  const input = args ?? {};
  if (typeof input !== "object" || Array.isArray(input)) {
    throw fail("invalid_args", `${definition.tool}: arguments must be an object.`);
  }
  const allowed = new Set(Object.keys(definition.inputSchema.properties));
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw fail("invalid_args", `${definition.tool}: unexpected argument "${key}".`);
    }
  }
  if (input.date !== undefined && !DATE_PATTERN.test(String(input.date))) {
    throw fail("invalid_args", `${definition.tool}: date must be YYYY-MM-DD.`);
  }
  if (
    input.user_token !== undefined &&
    (typeof input.user_token !== "string" || input.user_token.length === 0)
  ) {
    throw fail("invalid_args", `${definition.tool}: user_token must be a non-empty string.`);
  }
  if (input.note !== undefined && (typeof input.note !== "string" || input.note.length > 500)) {
    throw fail("invalid_args", `${definition.tool}: note must be a string of at most 500 characters.`);
  }
  return input;
}

export function createSiteActions({ fetchImpl = globalThis.fetch, baseUrl = "" } = {}) {
  if (typeof fetchImpl !== "function") {
    throw fail("no_fetch", "createSiteActions requires a fetch implementation.");
  }
  const base = String(baseUrl).replace(/\/$/, "");

  async function request(path, { method = "GET", body, userToken } = {}) {
    const headers = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    // Token travels in a header, never in a URL.
    if (userToken) headers["x-life-os-user-token"] = userToken;
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    const text = typeof response.text === "function" ? await response.text() : "";
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
    }
    if (!response.ok) {
      const error = fail(
        "http_error",
        `Life OS API ${method} ${path} failed with HTTP ${response.status}.`,
      );
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  const handlers = {
    async website_get_today(args) {
      const input = validateArgs(ACTION_DEFINITIONS[0], args);
      const query = input.date ? `?date=${encodeURIComponent(input.date)}` : "";
      return request(`/api/today${query}`);
    },

    async website_get_catalog(args) {
      validateArgs(ACTION_DEFINITIONS[1], args);
      return request("/api/catalog");
    },

    async website_get_streak(args) {
      const input = validateArgs(ACTION_DEFINITIONS[2], args);
      return request("/api/streak", { userToken: input.user_token });
    },

    async website_checkin(args) {
      const input = validateArgs(ACTION_DEFINITIONS[3], args);
      if (input.status !== "done" && input.status !== "skip") {
        throw fail("invalid_args", 'website_checkin: status must be "done" or "skip".');
      }
      if (input.confirmed !== true) {
        throw fail(
          "confirmation_required",
          "website_checkin requires explicit user confirmation of the exact date, mission, and status before it runs.",
        );
      }

      // Read-only pre-check: refuse a conflicting existing check-in, and
      // fail closed (no write) if the pre-check itself cannot be read.
      let today;
      try {
        const query = input.date ? `?date=${encodeURIComponent(input.date)}` : "";
        today = await request(`/api/today${query}`, { userToken: input.user_token });
      } catch (error) {
        throw fail(
          "precheck_failed",
          `website_checkin did not run: the read-only pre-check failed (${error.message}). No check-in was recorded.`,
        );
      }
      const existing = today?.checked_in_status ?? today?.checkin?.status ?? null;
      if (existing && existing !== input.status) {
        throw fail(
          "checkin_conflict",
          `website_checkin refused: today is already checked in as "${existing}", not "${input.status}". Yesterday and past days are locked; no backfilling.`,
        );
      }
      if (existing === input.status) {
        return { status: existing, already_checked_in: true, date: today?.date ?? input.date ?? null };
      }

      try {
        return await request("/api/checkin", {
          method: "POST",
          userToken: input.user_token,
          body: {
            status: input.status,
            ...(input.note !== undefined ? { note: input.note } : {}),
            ...(input.date !== undefined ? { date: input.date } : {}),
            ...(input.user_token !== undefined ? { user_token: input.user_token } : {}),
          },
        });
      } catch (error) {
        if (error.code === "http_error") throw error; // Known outcome.
        // Unknown outcome: report it; never auto-retry a write.
        throw fail(
          "unknown_outcome",
          "website_checkin outcome is unknown: the request may or may not have been recorded. It was not retried automatically. Read the streak/today state before trying again.",
        );
      }
    },
  };

  return { definitions: ACTION_DEFINITIONS, handlers };
}

// Register every action with a runtime registry. Supports registries that
// expose register(tool, definition, handler) and plain-object registries.
export function registerSiteActions(registry, options = {}) {
  const { definitions, handlers } = createSiteActions(options);
  for (const definition of definitions) {
    const handler = handlers[definition.tool];
    if (registry && typeof registry.register === "function") {
      registry.register(definition.tool, definition, handler);
    } else if (registry && typeof registry === "object") {
      registry[definition.tool] = { definition, handler };
    } else {
      throw fail("invalid_registry", "registerSiteActions requires a registry object.");
    }
  }
  return registry;
}

if (typeof globalThis.window !== "undefined") {
  globalThis.window.LifeOSSiteActions = {
    ACTION_DEFINITIONS,
    createSiteActions,
    registerSiteActions,
  };
}
