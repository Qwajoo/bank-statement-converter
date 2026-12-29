import { origin } from "@/lib/frozen";
export const dynamic = "force-static";
export function GET() {
  return new Response(
    "# Bank Statement Converter\n\nText-based PDF statements are processed locally in the browser. Scans are unsupported. Verify every transaction before use. Uploading a full PDF and previewing extracted results online are free; free CSV/XLSX exports are limited to 1 page/day. QBO, OFX and review report downloads are paid formats, and bulk or over-limit exports lead to upgrade options such as the $10 200-page pack or a subscription.\n\n- [Converter](" +
      origin +
      "/)\n- [Pricing](" +
      origin +
      "/pricing/)\n- [Methodology](" +
      origin +
      "/methodology/)\n\nReviewed: 2026-12-17. Next review: 2027-03-17.\n",
    { headers: { "Content-Type": "text/plain" } },
  );
}
