import { describe, expect, it } from "vitest";
import { claimReload, isPageLoadError } from "@/domain/staleBundle";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("a page's code that can't be downloaded", () => {
  it("is told apart from a crash", () => {
    expect(isPageLoadError(Object.assign(new Error("x"), { name: "AsyncRequireError" }))).toBe(true);
    expect(isPageLoadError(new TypeError("x"))).toBe(false);
    expect(isPageLoadError(null)).toBe(false);
  });

  it("reloads once, not in a loop, and again for a later version", () => {
    const s = store();
    expect(claimReload(s, 1_000_000)).toBe(true);
    expect(claimReload(s, 1_005_000)).toBe(false);
    expect(claimReload(s, 1_070_000)).toBe(true);
  });

  it("never reloads when the browser blocks storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(claimReload(blocked, 1_000_000)).toBe(false);
  });
});
