import { notFound } from "next/navigation";
import FrozenPage from "@/components/FrozenPage";
import P0RoutePage from "@/components/P0RoutePage";
import { paths, pageMeta } from "@/lib/frozen";
import { p0PathToKey, p0Meta, p0Paths } from "@/lib/p0";
export const dynamicParams = false;
export function generateStaticParams() {
  return [...paths.slice(1), ...p0Paths].map((p) => ({
    path: p.split("/").filter(Boolean),
  }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  const p0Key = p0PathToKey(p);
  if (p0Key) return p0Meta(p0Key);
  return paths.includes(p) ? pageMeta(p) : {};
}
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  const p0Key = p0PathToKey(p);
  if (p0Key) return <P0RoutePage routeKey={p0Key} />;
  if (!paths.includes(p)) notFound();
  return <FrozenPage path={p} />;
}
