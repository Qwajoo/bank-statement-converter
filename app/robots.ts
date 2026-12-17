import { origin } from "@/lib/frozen";
export const dynamic = "force-static";
export default function robots() {
  return {
    rules: [
      "*",
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "PerplexityBot",
      "Google-Extended",
    ].map((userAgent) => ({ userAgent, allow: "/", disallow: "/api/" })),
    sitemap: origin + "/sitemap.xml",
  };
}
