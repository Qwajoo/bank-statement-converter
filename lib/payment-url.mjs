// Official SDK and live test checkouts currently use this exact host.
export function trustedCheckoutUrl(value) {
  try {
    if (typeof value !== "string" || /[\\\u0000-\u0020]/.test(value)) return null;
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "pancake.waffo.ai" &&
      !url.port && !url.username && !url.password ? url : null;
  } catch { return null; }
}
export function checkoutOrigin(request, environment) {
  const url = new URL(request.url);
  const expected = environment === "preview"
    ? "https://bank-statement-converter-preview.ltao-litao.workers.dev"
    : environment === "production" ? "https://bankstatementconverteronline.com" : "";
  return url.origin === expected && !url.username && !url.password ? url.origin : null;
}
