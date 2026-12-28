import Link from "next/link";

export const Brand = () => (
  <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight">
    <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <path d="M9.5 16.5 14 21l9-10" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span>Brief<span className="text-pen">Ready</span></span>
  </span>
);

export const Logo = () => <Link href="/" aria-label="BriefReady home" className="flex"><Brand /></Link>;
