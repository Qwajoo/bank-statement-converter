import { frozen, origin } from "@/lib/frozen";
import { StatementTool } from "./native/StatementTool";
import FrozenInteractions from "./FrozenInteractions";
import { SiteEvents } from "./SiteEvents";
export default function FrozenPage({ path }: { path: string }) {
  const f = frozen(path);
  let before = f.body,
    after = "";
  if (path === "/") {
    const start = f.body.indexOf('<section id="tool"');
    const end = f.body.indexOf("</section>", start) + 10;
    before = f.body.slice(0, start) + "<main>";
    before = before.replace(/<main>\s*<main>/, "<main>");
    after = f.body.slice(end).replace("</main>", "");
    before = before.replace(/<main>/g, "");
    after = after.replace(/^\s*/, "");
  }
  const schema =
    path === "/"
      ? {
          "@type": "SoftwareApplication",
          name: "Bank Statement Converter",
          applicationCategory: "FinanceApplication",
          operatingSystem: "Web browser",
          offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        }
      : path === "/methodology/"
        ? {
            "@type": "Article",
            headline: "How We Check Statement Conversions",
            dateModified: "2026-12-17",
          }
        : {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Converter",
                item: origin + "/",
              },
              {
                "@type": "ListItem",
                position: 2,
                name: f.title,
                item: origin + path,
              },
            ],
          };
  const faq = [
    ...f.body.matchAll(/<h4>([^<]+)<\/h4>\s*<p>([\s\S]*?)<\/p>/g),
  ].map((m) => ({
    "@type": "Question",
    name: m[1],
    acceptedAnswer: { "@type": "Answer", text: m[2].replace(/<[^>]*>/g, "") },
  }));
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: before }} />
      {path === "/" && (
        <>
          <main>
            <StatementTool />
            <div
              dangerouslySetInnerHTML={{ __html: after.split("<footer")[0] }}
            />
          </main>
          <div
            dangerouslySetInnerHTML={{
              __html: "<footer" + after.split("<footer")[1],
            }}
          />
        </>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              schema,
              ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq }] : []),
            ],
          }),
        }}
      />
      <SiteEvents />
      <FrozenInteractions />
    </>
  );
}
