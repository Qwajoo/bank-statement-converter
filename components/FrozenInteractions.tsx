"use client";
import { useEffect } from "react";
import config from "@/config/approved.json";
import { event } from "@/lib/aggregate";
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
      if (a.includes("primary-nav")) {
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
        offer = a.includes("200-page")
          ? "pack_200_once_v2"
          : a.includes("Plus")
            ? yearly
              ? "plus_yearly_v2"
              : "plus_monthly_v3"
            : a.includes("Studio")
              ? yearly
                ? "studio_yearly_v2"
                : "studio_monthly_v2"
              : "";
        if (offer) event("cta_click", { moment: "pricing", offer_id: offer });
        const s = document.getElementById("checkout-summary");
        if (s)
          s.textContent = offer
            ? "Continue with secure pancake.waffo.ai checkout."
            : "Manage your account.";
      }
    };
    for (const b of Array.from(
      document.querySelectorAll<HTMLButtonElement>(".modal-dialog button"),
    ).filter((b) => /Continue|Proceed/.test(b.textContent || ""))) {
      b.removeAttribute("data-action");
      b.onclick = async () => {
        try {
          if (!offer) {
            location.href = "/api/auth/google?return_to=/";
            return;
          }
          const r = await fetch("/api/pancake/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ offer_id: offer }),
          });
          const j = await r.json();
          if (j.url) location.href = j.url;
          else
            b.insertAdjacentHTML(
              "afterend",
              '<p role="status">Account or payment configuration is unavailable. Existing free exports remain available.</p>',
            );
        } catch {
          b.insertAdjacentHTML(
            "afterend",
            '<p role="status">Checkout unavailable. Retry later.</p>',
          );
        }
      };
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
