// Life OS assistant boot stub for the Open Agentic Web layer.
//
// The published site copies the spec browser runtime into `runtime/`
// unchanged and boots it from here, mounting the "Ask Life OS" assistant
// section (chat + bring-your-own-key model settings). Until that runtime is
// vendored, this stub fails soft: the page keeps working, the assistant
// reports itself unavailable, and nothing throws into the page.
//
// Check-in confirmation dialogs live here so the dialog text binds the exact
// date, mission, and status the write action will use.

export const GREETING =
  "Ask Life OS: today's mission, the Word of the Month, edition prices, or say \"mark today done.\" Bring your own AI key — it stays in your browser.";

export const DIALOGS = {
  checkin: {
    title: "Confirm check-in",
    confirmLabel: "Yes, check in",
    cancelLabel: "Not yet",
  },
  runtimeUnavailable: {
    title: "Ask Life OS",
    body: "The assistant is not available yet. Today's mission and the catalog on this page still work.",
  },
};

export function buildCheckinConfirmation({ date, mission, status } = {}) {
  if (status !== "done" && status !== "skip") {
    throw new Error('buildCheckinConfirmation: status must be "done" or "skip".');
  }
  const when = date ? ` for ${date}` : " for today";
  const what = mission ? `\nMission: ${mission}` : "";
  return {
    title: DIALOGS.checkin.title,
    body: `Check in as "${status}"${when}?${what}\nYesterday is locked and check-in never gates anything — this just records today.`,
    confirmLabel: DIALOGS.checkin.confirmLabel,
    cancelLabel: DIALOGS.checkin.cancelLabel,
    // The exact arguments the write will carry, shown before it runs.
    action: "website_checkin",
    args: { status, ...(date ? { date } : {}) },
  };
}

// dialogFn(confirmation) must resolve true only on explicit user approval.
export async function confirmCheckin(dialogFn, details) {
  if (typeof dialogFn !== "function") {
    throw new Error("confirmCheckin requires a dialog function.");
  }
  const confirmation = buildCheckinConfirmation(details);
  return (await dialogFn(confirmation)) === true;
}

// Boot the assistant if a runtime is present; otherwise report unavailable.
// Never throws: a failed assistant must not break the page.
export async function bootAssistant({
  documentRef = typeof document !== "undefined" ? document : null,
  runtime = typeof globalThis !== "undefined" ? globalThis.LifeOSRuntime : undefined,
  manifestUrl = "agent-manifest.json",
} = {}) {
  try {
    const mount =
      documentRef?.querySelector?.("#ask-life-os, [data-life-os-assistant]") ?? null;
    if (documentRef && !mount) {
      return { booted: false, reason: "no_mount" };
    }
    if (!runtime || typeof runtime.boot !== "function") {
      const status = mount?.querySelector?.("[data-life-os-assistant-status]");
      if (status) status.textContent = DIALOGS.runtimeUnavailable.body;
      return { booted: false, reason: "runtime_not_installed" };
    }
    await runtime.boot({ mount, manifestUrl, greeting: GREETING, dialogs: DIALOGS });
    return { booted: true, reason: "ok" };
  } catch (error) {
    return { booted: false, reason: "boot_failed", error: String(error?.message ?? error) };
  }
}

if (typeof document !== "undefined") {
  const start = () => {
    void bootAssistant();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}
