import type { Metadata } from "next";
import { NewProject } from "@/components/new-project";

export const metadata: Metadata = { title: "New project: BriefReady" };

export default function Page() {
  return <NewProject />;
}
