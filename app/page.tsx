import FrozenPage from "@/components/FrozenPage";
import { pageMeta } from "@/lib/frozen";
export const metadata = pageMeta("/");
export default function Home() {
  return <FrozenPage path="/" />;
}
