import { origin, paths } from "@/lib/frozen";
export const dynamic = "force-static";
export default function sitemap() {
  return paths
    .slice(0, 3)
    .map((p) => ({ url: origin + p, lastModified: "2026-12-17" }));
}
