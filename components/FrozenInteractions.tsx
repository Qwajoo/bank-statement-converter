"use client";
import { useEffect } from "react";
import { trustedCheckoutUrl } from "@/lib/payment-url.mjs";
import config from "@/config/approved.json";
import { event } from "@/lib/aggregate";
import { accountAction, offerForAction, freeAllowance, planLabel } from "@/lib/account-flow.mjs";
export default function FrozenInteractions() {
  useEffect(() => {
    const ensureAccountModal = () => {
      if (document.getElementById("account-modal")) return;
      document.body.insertAdjacentHTML("beforeend", `<div id="account-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="account-modal-title" data-clarity-mask="true"><div class="modal-dialog"><div style="display:flex;justify-content:space-between;align-items:center"><h2 id="account-modal-title">Sign in to Bank Statement Converter</h2><button class="link-quiet" type="button" aria-label="Close sign in" data-action="closeAccountModal()">×</button></div><p id="checkout-summary">Free conversion does not require an account. Sign in only to keep your paid page credits and orders.</p><p id="account-identity"></p><p id="account-status" role="status" aria-live="polite"></p><a id="account-google" class="btn btn-primary" href="/api/auth/google/start?returnTo=%2F%3Faccount%3D1">Continue with Google</a><button id="account-proceed" class="btn btn-primary" type="button" hidden>Proceed to pancake.waffo.ai</button></div></div>`);
    };
    let yearly = false,
      offer = "";
    const sources = new Set(["home", "pricing", "quota", "batch", "reuse", "site"]);
    const entrySource = (el?: Element | null) => {
      const marked = el?.getAttribute?.("data-pricing-source") || "";
      if (sources.has(marked)) return marked;
      if (location.pathname === "/") return "home";
      if (location.pathname === "/pricing/") return "pricing";
      return "site";
    };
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
      const selectedOffer = offerForAction(a, yearly);
      if (selectedOffer) {
        event("offer_modal_open", {
          moment: "pricing",
          offer_id: selectedOffer,
          source: entrySource(el),
        });
        e.preventDefault();
        void checkout(selectedOffer, el, entrySource(el));
        return;
      }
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
        if (el.classList.contains("account-trigger") && !currentUser) return;
        if (el.classList.contains("account-trigger") && currentUser) {
          e.preventDefault();
          menu.hidden = !menu.hidden;
          trigger.setAttribute("aria-expanded", String(!menu.hidden));
          void refreshQuota().then(refreshOrders);
          if (!menu.hidden) menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
          return;
        }
        ensureAccountModal();
        document.getElementById("account-modal")?.classList.add("is-open");
        offer = offerForAction(a, yearly);
        if (offer) event("offer_modal_open", { moment: "pricing", offer_id: offer, source: entrySource(el) });
        void renderAccount();
        const s = document.getElementById("checkout-summary");
        if (s)
          s.textContent = offer
            ? "Sign in to continue with your selected plan."
            : "Free conversion does not require an account. Sign in only to keep your paid page credits and orders.";
      }
    };
    let currentUser: {email: string; name?: string} | null = null;
    let csrf = "";
    const trigger = document.querySelector<HTMLAnchorElement>(".account-trigger")!;
    const menu = document.getElementById("header-account-menu")!;
    const plan = document.getElementById("header-account-plan")!;
    const closeMenu = () => { menu.hidden = true; trigger.setAttribute("aria-expanded", "false"); };
    const refreshQuota = async () => {
      const quotaEmail = currentUser?.email;
      let stored = null;
      try { stored = JSON.parse(localStorage.getItem("bsc:free-usage") || "null"); } catch {}
      const free = freeAllowance(stored, config.tiers[0].entitlements.daily_page_quota!, new Date().toISOString().slice(0,10));
      if (!currentUser) { plan.textContent = planLabel(null, free); return; }
      try {
        const r = await fetch("/api/entitlements", {cache:"no-store"});
        if (!r.ok) throw Error();
        const data = (await r.json()).data;
        if (quotaEmail !== currentUser?.email) return;
        plan.textContent = planLabel(data, free);
        let packList=document.getElementById("account-packs");
        if(!packList){packList=document.createElement("div");packList.id="account-packs";packList.setAttribute("aria-label","Page packs by expiry");document.getElementById("account-period")!.after(packList);}
        packList.replaceChildren();
        for(const pack of data.packs||[]){const row=document.createElement("p");row.textContent=pack.remaining+" pages · Expires "+new Date(pack.expires_at).toLocaleDateString();packList.append(row);}
        document.getElementById("account-badge")!.textContent = ({free:"FREE",pack_200:"200-PAGE PACK",plus:"PLUS",studio:"STUDIO"} as Record<string,string>)[data.plan] || "UNKNOWN";
        document.getElementById("account-period")!.textContent = data.period?.end ? (data.plan === "pack_200" ? "Pack expires " : "Current period ends ") + new Date(data.period.end).toLocaleDateString() + (data.plan === "pack_200" ? "" : " · Renewal status in billing portal") : "Daily allowance resets at 00:00 UTC";
        document.getElementById("account-billing")!.hidden = !["plus","studio"].includes(data.plan);
      } catch { plan.textContent = "Plan and remaining pages unavailable"; }
    };
    let orderRead = 0;
    const refreshOrders = async () => {
      const attempt = ++orderRead, email = currentUser?.email;
      const target = document.getElementById("account-orders")!;
      target.textContent = "Loading orders…";
      try {
        const r = await fetch("/api/account/orders", {cache:"no-store"});
        if (!r.ok) throw Error();
        const body = await r.json();
        if (attempt !== orderRead || currentUser?.email !== email) return;
        target.replaceChildren();
        if (!body.orders.length) { target.textContent = "No orders yet"; return; }
        for (const order of body.orders) {
          const row = document.createElement("p");
          row.textContent = new Date(order.date).toLocaleDateString() + " · " + order.plan + " · " + (order.amount == null ? "Amount not recorded" : order.currency + " " + order.amount + " plan price") + " · " + order.status;
          target.append(row);
        }
      } catch { if (attempt === orderRead) target.textContent = "Could not load orders. Please retry."; }
    };
    document.getElementById("account-billing")!.onclick = async () => {
      const button = document.getElementById("account-billing") as HTMLButtonElement;
      if (button.disabled) return;
      button.disabled = true;
      try {
        const r = await fetch("/api/account/billing", {method:"POST",headers:{"X-CSRF-Token":csrf}});
        const body = await r.json();
        if (!r.ok || !body.url) throw Error();
        location.href = body.url;
      } catch { document.getElementById("account-period")!.textContent = "Billing portal unavailable. Please retry."; }
      finally { button.disabled = false; }
    };
    let sessionRead: Promise<{email: string; name?: string} | null> | null = null;
    const readUser = () => sessionRead ?? (sessionRead = loadUser().finally(() => { sessionRead = null; }));
    const loadUser = async () => {
      const r = await fetch("/api/auth/session", { cache: "no-store" });
      if (!r.ok) throw Error();
      const body = await r.json();
      if (body.user && window.bscClarityActive) { location.reload(); await new Promise(() => {}); }
      csrf = body.csrf_token || "";
      if (currentUser?.email !== body.user?.email) {
        orderRead++;
        document.getElementById("account-orders")!.replaceChildren();
        plan.textContent = "Loading plan…";
        document.getElementById("account-period")!.textContent = "";
        document.getElementById("account-packs")?.replaceChildren();
        document.getElementById("account-badge")!.textContent = "…";
        document.getElementById("account-billing")!.hidden = true;
        closeMenu();
      }
      currentUser = body.user || null;
      trigger.textContent = currentUser ? currentUser.email[0].toUpperCase() : "Sign in";
      trigger.classList.toggle("is-signed-in", !!currentUser);
      trigger.setAttribute("aria-label", currentUser ? "Account menu" : "Sign in");
      document.getElementById("header-account-email")!.textContent = currentUser?.email || "";
      trigger.setAttribute("role", currentUser ? "button" : "link");
      if (!currentUser) trigger.href = '/api/auth/google/start?returnTo=' + encodeURIComponent(location.pathname + location.search + location.hash);
      if (currentUser) trigger.setAttribute("aria-haspopup", "menu");
      else trigger.removeAttribute("aria-haspopup");
      document.getElementById("account-initial")!.textContent = currentUser?.email[0].toUpperCase() || "";
      document.getElementById("header-account-name")!.textContent = currentUser?.name || currentUser?.email.split("@")[0] || "";
      if (!currentUser) { closeMenu(); orderRead++; document.getElementById("account-orders")!.replaceChildren(); }
      return currentUser;
    };
    const renderAccount = async () => {
      ensureAccountModal();
      const google = document.getElementById("account-google") as HTMLAnchorElement;
      const proceed = document.getElementById("account-proceed") as HTMLButtonElement;
      const identity = document.getElementById("account-identity")!;
      const status = document.getElementById("account-status")!;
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
          document.getElementById("checkout-summary")!.textContent = offer ? "Confirm your selected plan." : "Your account";
          if (!offer) { void refreshOrders(); document.querySelector(".modal-backdrop")?.classList.remove("is-open"); menu.hidden = false; await refreshQuota(); }
        }
      } catch { status.textContent = "Could not verify your account. You can sign in with Google."; }
    };
    let buying = false;
    const purchaseButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-action]')).filter(el => offerForAction(el.dataset.action || "", false));
    const resetPurchase = () => {
      buying = false;
      for (const button of purchaseButtons) {
        button.removeAttribute("aria-disabled");
        button.removeAttribute("aria-busy");
        if (button instanceof HTMLButtonElement) button.disabled = false;
      }
    };
    const checkout = async (selected: string, button: HTMLElement, source = "pricing") => {
      if (buying) return;
      buying = true;
      const card = button.closest(".plan-card") || button.parentElement!;
      let message = card.querySelector<HTMLElement>(".checkout-status");
      if (!message) {
        message = document.createElement("p");
        message.className = "checkout-status";
        message.setAttribute("role", "status");
        message.setAttribute("aria-live", "polite");
        button.after(message);
      }
      for (const el of purchaseButtons) {
        el.setAttribute("aria-disabled", "true");
        if (el instanceof HTMLButtonElement) el.disabled = true;
      }
      button.setAttribute("aria-busy", "true");
      message.textContent = "Checking your account…";
      let navigating = false;
      try {
        if (!await readUser()) {
          message.textContent = "Continuing to Google…";
          location.assign(accountAction(null, selected, location.pathname + location.search).href!);
          navigating = true;
          return;
        }
        message.textContent = "Opening secure checkout…";
        const r = await fetch("/api/pancake/checkout", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offer_id: selected, source }),
        });
        if (r.status === 401) {
          message.textContent = "Session expired. Continuing to Google…";
          location.assign(accountAction(null, selected, location.pathname + location.search).href!);
          navigating = true;
          return;
        }
        const j = await r.json();
        if (!r.ok) {
          const codes = ["environment_mismatch", "configuration_unavailable", "product_price_mismatch", "provider_environment_mismatch", "provider_authentication_failed", "provider_access_denied", "provider_rate_limited", "provider_unavailable", "invalid_checkout_url", "untrusted_origin", "service_unavailable"];
          throw Error(codes.includes(j.error) ? j.error : "checkout_unavailable");
        }
        const target = trustedCheckoutUrl(j.url);
        if (!target) throw Error("invalid_checkout_url");
        location.assign(target.href);
        navigating = true;
      } catch (error) {
        const codes = ["environment_mismatch", "configuration_unavailable", "product_price_mismatch", "provider_environment_mismatch", "provider_authentication_failed", "provider_access_denied", "provider_rate_limited", "provider_unavailable", "invalid_checkout_url", "untrusted_origin", "service_unavailable"];
        const code = error instanceof Error && codes.includes(error.message) ? error.message : "checkout_unavailable";
        message.textContent = "Checkout unavailable (" + code + "). Please try again.";
      }
      finally { if (!navigating) resetPurchase(); }
    };
    document.getElementById("account-sign-out")!.onclick = async () => {
      const button = document.getElementById("account-sign-out") as HTMLButtonElement;
      button.disabled = true;
      try {
        const r = await fetch("/api/auth/logout", {method:"POST",headers:{"X-CSRF-Token":csrf}});
        if (!r.ok) throw Error();
        await readUser();
        document.querySelector(".modal-backdrop")?.classList.remove("is-open");
        window.dispatchEvent(new Event("bsc:account-changed"));
      } catch { plan.textContent = "Sign out failed. Please retry."; }
      finally { button.disabled = false; }
    };
    const keydown = (e: KeyboardEvent) => {
      if (e.target === trigger && e.key === " " && currentUser) { e.preventDefault(); trigger.click(); return; }
      if (e.key === "Escape") document.querySelector(".modal-backdrop")?.classList.remove("is-open");
      if (menu.hidden) return;
      if (e.key === "Escape") { closeMenu(); trigger.focus(); }
      const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
      if (["ArrowDown","ArrowUp","Home","End"].includes(e.key)) {
        e.preventDefault();
        const index = items.indexOf(document.activeElement as HTMLElement);
        items[e.key === "Home" ? 0 : e.key === "End" ? items.length-1 : (index + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length]?.focus();
      }
    };
    const outside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".account-area")) closeMenu();
      if ((e.target as HTMLElement).classList.contains("modal-backdrop")) (e.target as HTMLElement).classList.remove("is-open");
    };
    const update = () => { void readUser().then(refreshQuota).catch(() => {}); };
    const pageShow = (e: PageTransitionEvent) => { if (e.persisted) resetPurchase(); update(); };
    update();
    window.addEventListener("bsc:usage-changed", refreshQuota);
    window.addEventListener("storage", refreshQuota);
    window.addEventListener("pageshow", pageShow);
    document.addEventListener("keydown", keydown);
    document.addEventListener("click", outside);
    const query = new URLSearchParams(location.search);
    const returnedOffer = query.get("checkout_offer") || "";
    if (query.has("account") || config.tiers.some(t => t.billing_options.some(o => o.offer_id === returnedOffer))) {
      query.delete("account"); query.delete("checkout_offer");
      history.replaceState(null, "", location.pathname + (query.size ? "?" + query : "") + location.hash);
      const button = purchaseButtons.find(el => [false, true].some(year => offerForAction(el.dataset.action || "", year) === returnedOffer));
      if (button) { setBilling(returnedOffer.includes("yearly")); void checkout(returnedOffer, button, entrySource(button)); }
      else { offer = ""; void renderAccount(); }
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
    const pricingLink = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      try {
        const url = new URL(link.getAttribute("href") || "", location.href);
        if (url.origin !== location.origin || url.pathname !== "/pricing/") return;
        event("pricing_navigate", {
          source: entrySource(link),
          destination: "/pricing/",
        });
      } catch { /* the page keeps working */ }
    };
    document.addEventListener("click", click);
    document.addEventListener("click", pricingLink);
    return () => {
      document.getElementById("account-modal")?.remove();
      document.removeEventListener("click", click);
      document.removeEventListener("click", pricingLink);
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", keydown);
      window.removeEventListener("bsc:usage-changed", refreshQuota);
      window.removeEventListener("storage", refreshQuota);
      window.removeEventListener("pageshow", pageShow);
    };
  }, []);
  return null;
}
