import type { Metadata } from "next";
import { SavedScopes } from "@/components/project-list";

export const metadata: Metadata = { title: "Saved scopes: BriefReady" };

export default function Page() {
  return <SavedScopes />;
}
