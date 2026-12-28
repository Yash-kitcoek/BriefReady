import type { Metadata } from "next";
import { Dashboard } from "@/components/project-list";

export const metadata: Metadata = { title: "Dashboard: BriefReady" };

export default function Page() {
  return <Dashboard />;
}
