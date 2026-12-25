import type { Metadata } from "next";
import { ClientReviewPage } from "@/components/client-review";

export const metadata: Metadata = { title: "Review a project brief: BriefReady", robots: { index: false } };

export default function Page() {
  return <ClientReviewPage />;
}
