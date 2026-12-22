import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StrictMode } from "react";
import { Platform } from "react-native";
import { AppErrorBoundary } from "@/components/feedback/AppErrorBoundary";

const reload = jest.fn();
const missing = () => Object.assign(new Error("Loading failed"), { name: "AsyncRequireError" });
const w = window as unknown as Record<string, unknown>;

beforeEach(() => {
  const m = new Map<string, string>();
  jest.replaceProperty(Platform, "OS", "web" as typeof Platform.OS);
  w.sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) };
  w.location = { reload };
  reload.mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
  delete w.sessionStorage;
  delete w.location;
});

it("a page from an older version reloads, even when React renders the boundary twice; then it says so", async () => {
  const first = await render(
    <StrictMode>
      <AppErrorBoundary error={missing()} retry={async () => {}} />
    </StrictMode>,
  );
  expect(reload).toHaveBeenCalled();
  expect(screen.queryByText("This page didn't load")).toBeNull();
  await first.unmount();
  reload.mockClear();
  await render(<AppErrorBoundary error={missing()} retry={async () => {}} />);
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByText("This page didn't load")).toBeTruthy();
});
