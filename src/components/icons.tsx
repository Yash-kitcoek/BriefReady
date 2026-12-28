const PATHS = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  bell: <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  play: <path d="M8 5v14l11-7z" fill="currentColor" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  question: <path d="M9 9a3 3 0 1 1 4.6 2.6c-1 .6-1.6 1.2-1.6 2.4M12 18h.01" />,
  alert: <path d="M12 6v7M12 17.5h.01" />,
  dots: <path d="M12 5h.01M12 12h.01M12 19h.01" strokeWidth="3" />,
  spark: <path d="M12 3c.8 5 3.2 7.6 9 9-5.8 1.4-8.2 4-9 9-.8-5-3.2-7.6-9-9 5.8-1.4 8.2-4 9-9z" fill="currentColor" stroke="none" />,
  bolt: <path d="M13 2 5 14h6l-1 8 8-12h-6z" fill="currentColor" />,
  shield: <><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" /><path d="m9 12 2 2 4-4" /></>,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5.5a3 3 0 0 1 0 5M18 14.5c2 .8 3 2.7 3 5.5" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  cart: <><path d="M3 4h2l2.5 11h10L20 7H6" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="16" cy="19.5" r="1.5" /></>,
  phone: <><rect x="7" y="2" width="10" height="20" rx="2.5" /><path d="M11 18.5h2" /></>,
  pen: <path d="m4 20 1-4.5L16 4.5a2 2 0 0 1 3 3L8.5 19z" />,
  message: <path d="M4 5h16v11H9l-5 4z" />,
  quote: <path d="M10 7c-4 1-6 4-6 7a3 3 0 1 0 3-3c0-1.5 1-2.5 3-3zM20 7c-4 1-6 4-6 7a3 3 0 1 0 3-3c0-1.5 1-2.5 3-3z" fill="currentColor" stroke="none" />,
};
export type IconName = keyof typeof PATHS;

/** Always beside a text label, or inside a button that has one. */
export const Icon = ({ name, className = "size-5" }: { name: IconName; className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>{PATHS[name]}</svg>
);
