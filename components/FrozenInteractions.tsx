"use client";
import { useEffect } from "react";
import config from "@/config/approved.json";
import { event } from "@/lib/aggregate";
import { accountAction, offerForAction } from "@/lib/account-flow.mjs";
export default function FrozenInteractions() {
  useEffect(() => {
    let yearly = false,
      offer = "";
    const setBilling = (year: boolean) => {
      yearly = year;
      for (const tier of config.tiers.filter((t) =>
        ["plus", "studio"].includes(t.id),
      )) {
        const o = tier.billing_options.find(
          (o) => o.period === (year ? "yearly" : "monthly"),
        )!;
        const price = document.getElementById("price-" + tier.id),
          note = document.getElementById("note-" + tier.id);
        if (price) price.textContent = o.display_primary;
        if (note)
          note.textContent = ("display_note" in o ? o.display_note : "") || "";
      }
      document
        .getElementById("btn-yearly")
        ?.setAttribute("aria-pressed", String(year));
      document
        .getElementById("btn-monthly")
        ?.setAttribute("aria-pressed", String(!year));
      const c = document.getElementById("cta-plus");
      if (c) c.textContent = year ? "Choose Plus Yearly" : "Choose Plus";
    };
    if (new URLSearchParams(location.search).get("billing") === "yearly")
      setBilling(true);
    const click = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-action]",
      );
      if (!el) return;
      const a = el.dataset.action || "";
      if (a.includes("setBilling")) return setBilling(a.includes("yearly"));
      if (a.includes("close")) {
        document
          .querySelectorAll(".modal-backdrop")
          .forEach((m) => m.classList.remove("is-open"));
        return;
      }
      if (a.includes("primary-nav") || a.includes("togglePrimaryNav")) {
        document.getElementById("primary-nav")?.classList.toggle("is-open");
        el.setAttribute(
          "aria-expanded",
          String(
            document
              .getElementById("primary-nav")
              ?.classList.contains("is-open"),
          ),
        );
        return;
      }
      if (a.includes("open")) {
        document.querySelector(".modal-backdrop")?.classList.add("is-open");
        offer = offerForAction(a, yearly);
        if (offer) event("cta_click", { moment: "pricing", offer_id: offer });
        void renderAccount();
        const s = document.getElementById("checkout-summary");
        if (s)
          s.textContent = offer
            ? "Continue with secure pancake.waffo.ai checkout."
            : "Manage your account.";
      }
    };
    const google = document.getElementById("account-google") as HTMLAnchorElement;
    const proceed = document.getElementById("account-proceed") as HTMLButtonElement;
    const identity = document.getElementById("account-identity")!;
    const status = document.getElementById("account-status")!;
    const readUser = async () => {
      const r = await fetch("/api/auth/session", { cache: "no-store" });
      if (!r.ok) throw Error();
      return (await r.json()).user as { email: string } | null;
    };
    const renderAccount = async () => {
      proceed.hidden = true;
      google.hidden = false;
      google.href = accountAction(null, offer, location.pathname + location.search).href!;
      identity.textContent = "";
      status.textContent = "";
      try {
        const user = await readUser();
        if (user) {
          identity.textContent = "Signed in as " + user.email;
          google.hidden = true;
          proceed.hidden = !offer;
          if (!offer) status.textContent = "Your account is signed in. Compare options on the pricing page.";
        }
      } catch { status.textContent = "Could not verify your account. You can sign in with Google."; }
    };
    proceed.onclick = async () => {
      if (!offer) return;
      proceed.disabled = true;
      try {
        if (!await readUser()) { await renderAccount(); return; }
        const r = await fetch("/api/pancake/checkout", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offer_id: offer }),
        });
        const j = await r.json();
        if (r.status === 401) { await renderAccount(); return; }
        if (r.ok && j.url) location.href = j.url;
        else status.textContent = "Checkout is unavailable. Your free exports remain available.";
      } catch { status.textContent = "Checkout unavailable. Retry later."; }
      finally { proceed.disabled = false; }
    };
    const query = new URLSearchParams(location.search);
    const returnedOffer = query.get("checkout_offer") || "";
    if (query.has("account") || config.tiers.some(t => t.billing_options.some(o => o.offer_id === returnedOffer))) {
      offer = returnedOffer;
      document.querySelector(".modal-backdrop")?.classList.add("is-open");
      void renderAccount();
      query.delete("account"); query.delete("checkout_offer");
      history.replaceState(null, "", location.pathname + (query.size ? "?" + query : "") + location.hash);
    }
    const form = document.querySelector<HTMLFormElement>("form");
    if (form)
      form.onsubmit = async (e) => {
        e.preventDefault();
        let status = form.querySelector<HTMLElement>('[role="status"]');
        if (!status) {
          status = document.createElement("p");
          status.setAttribute("role", "status");
          form.append(status);
        }
        const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
        button.disabled = true;
        status.textContent = "Sending your message…";
        try {
          const r = await fetch("/api/_site/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: (document.getElementById("c-email") as HTMLInputElement).value,
              subject: (document.getElementById("c-topic") as HTMLSelectElement).value,
              message: (document.getElementById("c-msg") as HTMLTextAreaElement).value,
            }),
          });
          if (!r.ok) throw Error();
          status.textContent = "Message received. You can also email " + config.SUPPORT_EMAIL_OR_FORM_ENDPOINT + ".";
          form.reset();
        } catch {
          status.textContent = "Your message could not be sent. Please email " + config.SUPPORT_EMAIL_OR_FORM_ENDPOINT + ".";
        } finally {
          button.disabled = false;
        }
      };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  return null;
}
