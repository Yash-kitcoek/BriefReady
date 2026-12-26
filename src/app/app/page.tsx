import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";

export const metadata: Metadata = { title: "Your projects: BriefReady" };

export default function Page() {
  return <Workspace />;
}
