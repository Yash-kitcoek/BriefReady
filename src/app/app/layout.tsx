import { Toaster } from "@/components/ui";

/** Outside the pages, so a message survives moving to another one. */
export default function Layout({ children }: LayoutProps<"/app">) {
  return <>{children}<Toaster /></>;
}
