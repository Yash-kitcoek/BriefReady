import type { ReactNode } from "react";
import { Logo } from "./logo";

/** Floats above the page. The line under it follows the scroll position, in browsers that support scroll timelines. */
export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-3 z-20 mt-3 flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 overflow-clip rounded-2xl border border-line bg-paper/95 px-4 py-2 shadow-float backdrop-blur-sm sm:px-5">
      <Logo />
      <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">{children}</nav>
      <span aria-hidden className="scroll-progress absolute inset-x-0 bottom-0 h-1 origin-left bg-unclear-mark" />
    </header>
  );
}
