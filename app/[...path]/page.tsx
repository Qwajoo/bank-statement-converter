import { notFound } from "next/navigation";
import FrozenPage from "@/components/FrozenPage";
import { paths, pageMeta } from "@/lib/frozen";
export const dynamicParams = false;
export function generateStaticParams() {
  return paths.slice(1).map((p) => ({ path: p.split("/").filter(Boolean) }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  return paths.includes(p) ? pageMeta(p) : {};
}
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  if (!paths.includes(p)) notFound();
  return <FrozenPage path={p} />;
}
