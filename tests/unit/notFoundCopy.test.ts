import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ERROR_COPY } from "@/domain/copy/errors";

const app = path.resolve(__dirname, "../../src/app");
const read = (f: string) => fs.readFileSync(path.join(app, f), "utf8");

describe("missing pages that aren't builds", () => {
  it("never call themselves a build", () => {
    expect(ERROR_COPY.pageNotFound.title + ERROR_COPY.pageNotFound.body).not.toMatch(/build/i);
  });

  it.each([
    "+not-found.tsx",
    "business/[businessId].tsx",
    "clubs/[clubId].tsx",
    "drive/[eventId].tsx",
    "events/[eventId].tsx",
    "listings/[listingId].tsx",
    "offers/[offerId].tsx",
    "posts/[postId].tsx",
    "requests/[requestId].tsx",
    "route/[routeId].tsx",
    "u/[username].tsx",
    "(tabs)/paddock/new.tsx",
  ])("%s uses the general copy", (f) => {
    expect(read(f)).toContain('kind="pageNotFound"');
    expect(read(f)).not.toContain('kind="buildNotFound"');
  });
});
