import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectPage } from "@/components/project-page";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Project analysis: BriefReady" };

// The project id is only known in the browser, so the frame is prerendered and the project follows.
export default function Page() {
  return <Suspense fallback={<Shell>{null}</Shell>}><ProjectPage /></Suspense>;
}
