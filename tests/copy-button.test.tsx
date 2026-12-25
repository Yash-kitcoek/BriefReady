// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CopyButton } from "@/components/copy-button";

afterEach(cleanup);

it.each([
  ["succeeds", () => Promise.resolve(), "Copied to clipboard."],
  ["is blocked", () => Promise.reject(new Error("denied")), "Clipboard access was blocked. Select and copy the text manually."],
])("reports the outcome when copying %s", async (_, writeText, feedback) => {
  const spy = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", { value: { writeText: spy }, configurable: true });
  render(<CopyButton text="hello" label="Copy" />);
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByText(feedback)).toBeTruthy();
  expect(spy).toHaveBeenCalledWith("hello");
});
