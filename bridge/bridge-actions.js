// Shared reads for other agent sites (Amber, Dec 14 2026: shared reads YES).
// get_today / get_catalog / get_streak are read-only and shared with every site
// (callerOrigins ["*"]). Check-in is NOT shared: it stays local, behind the
// confirmation dialog on this site. Runs in the bridge frame on this origin,
// so relative /api calls resolve against this site.
import { createSiteActions } from "../site-actions.js";

const { handlers } = createSiteActions();

function readAction(name, description, inputSchema, handler) {
  return {
    name,
    description,
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema,
    execute: handler,
  };
}

export function registerActions(actions) {
  actions.register(readAction(
    "get_today",
    "Get today's Life OS mission (DO FIRST), soul question, adventures, Word of the Month, month colors, and edition. Changes nothing. Call it before answering about today's mission.",
    { type: "object", properties: { date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Optional ISO date (YYYY-MM-DD). Defaults to today." } }, additionalProperties: false },
    (args) => handlers.website_get_today(args),
  ));
  actions.register(readAction(
    "get_catalog",
    "Get the Life OS edition catalog: editions, formats, prices, and buy links. Changes nothing. Call it before answering about editions or prices.",
    { type: "object", properties: {}, additionalProperties: false },
    (args) => handlers.website_get_catalog(args),
  ));
  actions.register(readAction(
    "get_streak",
    "Get the current check-in streak and XP for an anonymous user token. Changes nothing.",
    { type: "object", properties: { user_token: { type: "string", minLength: 1, description: "Anonymous, opt-in user token issued by the site." } }, additionalProperties: false },
    (args) => handlers.website_get_streak(args),
  ));
}
