import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" aria-label="BriefReady home" className="text-xl font-semibold tracking-tight">
      Brief<span className="bg-unclear-mark px-0.5">Ready</span>
    </Link>
  );
}
