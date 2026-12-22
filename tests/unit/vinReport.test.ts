import { describe, expect, it, vi } from "vitest";
import { checkDigitOk, readVinReport, SAMPLE_ROW, SAMPLE_VIN, vinName, vinProblem } from "@/domain/vinReport";
import { lookupVin, recallsFor } from "@/services/nhtsa";

/** D-85: the VIN lookup. Rows are real NHTSA answers, trimmed (2026-12-22). */
describe("VIN shape and check digit", () => {
  it("passes a real VIN and catches a typo", () => {
    expect(checkDigitOk(SAMPLE_VIN)).toBe(true);
    expect(checkDigitOk("1M8GDM9AXKP042788")).toBe(true); // X as the check digit
    expect(checkDigitOk("1HGCM82633A004353")).toBe(false);
    expect(checkDigitOk("short")).toBe(false);
  });
  it("says what's wrong with a VIN as typed", () => {
    expect(vinProblem("")).toBeNull();
    expect(vinProblem(SAMPLE_VIN)).toBeNull();
    expect(vinProblem("1hgcm 82633-a004352")).toBeNull();
    expect(vinProblem("1HGCM8")).toContain("This has 6");
    expect(vinProblem("OHGCM82633A004352")).toContain("never use I, O or Q");
  });
});

describe("NHTSA's VIN answer", () => {
  it("reads the factory facts, leaving blanks out", () => {
    const r = readVinReport(SAMPLE_ROW)!;
    expect(vinName(r)).toBe("2003 Honda Accord");
    expect(r.partial).toBe(false);
    const facts = Object.fromEntries(r.facts.map((f) => [f.label, f.value]));
    expect(facts).toMatchObject({
      Engine: "3.0 L 6-cylinder",
      "Factory power": "240 hp",
      Transmission: "5-speed Automatic",
      "Built in": "Marysville, Ohio, United States",
    });
    expect(facts).not.toHaveProperty("Drive");
  });
  it("keeps a motorcycle NHTSA can't fully read, and says it's partial", () => {
    const r = readVinReport({
      Make: "YAMAHA",
      ModelYear: "2025",
      VehicleType: "MOTORCYCLE",
      BodyClass: "Motorcycle - Sport",
      BedType: "Not Applicable",
      Trim: "Not Applicable",
      ErrorCode: "1,14",
    })!;
    expect(r).toMatchObject({ motorcycle: true, model: null, trim: null, partial: true });
    expect(r.facts).toEqual([{ label: "Body", value: "Motorcycle - Sport" }]);
  });
  it("is nothing without a make", () => {
    expect(readVinReport({ Make: "", ErrorCode: "7" })).toBeNull();
    expect(readVinReport(undefined)).toBeNull();
  });
});

describe("the lookups", () => {
  const answer = (status: number, body: unknown) =>
    vi.stubGlobal("fetch", async () => ({ ok: status < 400, status, json: async () => body }));
  it("tells no recalls apart from a failed lookup", async () => {
    answer(400, { Count: 0, results: [] }); // how NHTSA says "none"
    expect(await recallsFor("Yamaha", "YZF-R6", 2017)).toEqual({ ok: true, items: [] });
    answer(503, { results: [] });
    expect(await recallsFor("Honda", "Accord", 2003)).toEqual({ ok: false });
    answer(200, { message: "changed" });
    expect(await recallsFor("Honda", "Accord", 2003)).toEqual({ ok: false });
    vi.unstubAllGlobals();
  });
  it("lists the newest recall first", async () => {
    answer(200, {
      results: [
        { NHTSACampaignNumber: "15V366000", ReportReceivedDate: "12/06/2015" },
        { NHTSACampaignNumber: "20V097000", ReportReceivedDate: "21/02/2020" },
      ],
    });
    const r = await recallsFor("Subaru", "WRX", 2016);
    expect(r.ok && r.items.map((i) => i.reported_on)).toEqual(["2020-02-21", "2015-06-12"]);
    vi.unstubAllGlobals();
  });
  it("reports a VIN lookup that didn't get through", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("network");
    });
    expect(await lookupVin("JF1VA1C60G9812345")).toEqual({ ok: false });
    vi.unstubAllGlobals();
  });
});
