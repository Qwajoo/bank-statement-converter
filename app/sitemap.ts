import { origin, paths } from "@/lib/frozen";
import { p0Paths } from "@/lib/p0";
export const dynamic = "force-static";
export default function sitemap() {
  return [
    ...paths
      .slice(0, 3)
      .map((p) => ({ url: origin + p, lastModified: "2026-12-17" })),
    ...p0Paths.map((p) => ({ url: origin + p, lastModified: "2026-12-20" })),
  ];
}
