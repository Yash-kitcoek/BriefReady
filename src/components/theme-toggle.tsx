"use client";

import { Icon } from "./icons";

export function setTheme(dark: boolean) {
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem("briefready:theme", dark ? "dark" : "light");
  } catch {} // The choice still applies until the page is closed.
}

/** Both icons are in the page and CSS shows one, so the server does not need to know the theme. */
export const ThemeToggle = () => (
  <button type="button" className="btn px-2.5" aria-label="Switch between light and dark" onClick={() => setTheme(document.documentElement.dataset.theme !== "dark")}>
    <Icon name="sun" className="size-5 dark:hidden" /><Icon name="moon" className="size-5 not-dark:hidden" />
  </button>
);
