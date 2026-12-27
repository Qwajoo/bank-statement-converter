import { origin, paths } from "@/lib/frozen";
import { p0Paths } from "@/lib/p0";
export const dynamic = "force-static";
// Tool-focused landing pages (growth batch 1). Each reuses the homepage's
// local in-browser parser and carries the free-tier (about 5 pages/day)
// boundary messaging.
const toolPages = [
  "/csv-to-qbo-converter/",
  "/bank-statement-to-qif/",
  "/convert-pdf-bank-statement-to-ofx-free/",
  "/bank-statement-to-qbo/",
];
export default function sitemap() {
  return [
    ...paths
      .slice(0, 3)
      .map((p) => ({ url: origin + p, lastModified: "2026-12-17" })),
    ...p0Paths.map((p) => ({ url: origin + p, lastModified: "2026-12-20" })),
    ...toolPages.map((p) => ({ url: origin + p, lastModified: "2026-12-27" })),
  ];
}
