/** Decoration only: hidden from screen readers. */
export const Mascot = ({ className = "" }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 240 250" className={className}>
    <g fill="none" stroke="#7c55ee" strokeWidth="5" strokeLinecap="round"><path d="M92 22 86 6M120 16V0M148 22l6-16" /></g>
    <ellipse cx="120" cy="238" rx="78" ry="9" fill="#5b30d6" opacity=".15" />
    {/* body and arms */}
    <path d="M74 152h92c10 22 10 50 2 74H72c-8-24-8-52 2-74z" fill="#fff" stroke="#cfc3f7" strokeWidth="3" />
    <path d="M72 164c-20 6-30 24-26 44M168 164c20 6 30 24 26 44" fill="none" stroke="#cfc3f7" strokeWidth="17" strokeLinecap="round" />
    <path d="M72 164c-20 6-30 24-26 44M168 164c20 6 30 24 26 44" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
    {/* head */}
    <rect x="50" y="36" width="140" height="112" rx="52" fill="#fff" stroke="#cfc3f7" strokeWidth="3" />
    <rect x="66" y="58" width="108" height="70" rx="33" fill="#231a4d" />
    <g fill="none" stroke="#a78bff" strokeWidth="6" strokeLinecap="round"><path d="M86 92c3-9 15-9 18 0M136 92c3-9 15-9 18 0M108 106c6 8 18 8 24 0" /></g>
    {/* headphones */}
    <path d="M46 92c-4-86 152-86 148 0" fill="none" stroke="#5b30d6" strokeWidth="9" />
    <rect x="34" y="74" width="22" height="42" rx="11" fill="#7c55ee" /><rect x="184" y="74" width="22" height="42" rx="11" fill="#7c55ee" />
    {/* laptop */}
    <path d="M66 176h108a7 7 0 0 1 7 7l7 47H52l7-47a7 7 0 0 1 7-7z" fill="#2d2360" />
    <path d="M42 230h156v5a6 6 0 0 1-6 6H48a6 6 0 0 1-6-6z" fill="#4a3a94" />
    <path d="m109 203 8 8 15-17" fill="none" stroke="#b7a2ff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
