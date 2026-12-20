import { cleanEvent } from "./event-contract.mjs";
export function event(name: string, props: Record<string, unknown> = {}) {
  const clean = cleanEvent(name, props);
  if (!clean) return;
  const path = window.location.pathname || "/";
  window.dispatchEvent(
    new CustomEvent("bsc:event", { detail: { name, props: clean, path } }),
  );
  void fetch("/api/_site/events", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, props: clean, path }),
  }).catch(() => {});
}
