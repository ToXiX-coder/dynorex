import { isVinShape, normalizeVin } from "@/domain/record";

/**
 * D-85: a VIN lookup, read from NHTSA's free public decoder. It says what the maker built, not what happened to the
 * car since: no owners, accidents, titles or mileage, and the screen says so.
 */
export interface VinReport {
  year: number | null;
  make: string;
  model: string | null;
  trim: string | null;
  motorcycle: boolean;
  /** what the factory built, in reading order; blanks are left out */
  facts: { label: string; value: string }[];
  /** NHTSA couldn't read every character, or the check digit is off: some of this may be wrong */
  partial: boolean;
}

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const LETTERS: Record<string, number> = Object.fromEntries(
  [..."ABCDEFGH"]
    .map((c, i) => [c, i + 1] as const)
    .concat(
      [..."JKLMN"].map((c, i) => [c, i + 1] as const),
      [["P", 7] as const, ["R", 9] as const],
      [..."STUVWXYZ"].map((c, i) => [c, i + 2] as const),
    ),
);

/** The 9th character is worked out from the other sixteen on North American VINs, so a typo usually breaks it. */
export function checkDigitOk(vin: string): boolean {
  const v = normalizeVin(vin);
  if (!isVinShape(v)) return false;
  const sum = [...v].reduce((t, c, i) => t + (LETTERS[c] ?? Number(c)) * WEIGHTS[i]!, 0) % 11;
  return v[8] === (sum === 10 ? "X" : String(sum));
}

/** What's wrong with a VIN as typed, or null while it's blank or fine. */
export function vinProblem(input: string): string | null {
  const v = normalizeVin(input);
  if (!v) return null;
  if (/[IOQ]/.test(v)) return "VINs never use I, O or Q. Try 1 or 0 instead.";
  if (v.length !== 17) return `A VIN has 17 characters. This has ${v.length}.`;
  return null;
}

const ACRONYMS = /\b(Bmw|Gmc|Ktm)\b/g;
export const makeCase = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .replace(ACRONYMS, (c) => c.toUpperCase());

export function readVinReport(row: Record<string, unknown> | undefined): VinReport | null {
  const s = (k: string) => {
    const v = String(row?.[k] ?? "").trim();
    return /^not applicable$/i.test(v) ? "" : v;
  };
  if (!s("Make")) return null;
  const year = Number(s("ModelYear"));
  const litres = Number(s("DisplacementL"));
  const cc = Number(s("DisplacementCC"));
  const motorcycle = /motorcycle/i.test(s("VehicleType"));
  const size = motorcycle && cc ? `${Math.round(cc)} cc` : litres ? `${litres.toFixed(1)} L` : "";
  const cylinders = s("EngineCylinders") ? `${s("EngineCylinders")}-cylinder` : "";
  const turbo = /^yes$/i.test(s("Turbo")) ? "turbo" : "";
  const gears = s("TransmissionSpeeds") ? `${s("TransmissionSpeeds")}-speed` : "";
  const place = [s("PlantCity"), s("PlantState"), s("PlantCountry").replace(/\s*\(.*\)$/, "")].filter(Boolean);
  const facts = [
    ["Trim", s("Trim")],
    ["Body", s("BodyClass")],
    ["Engine", [size, cylinders, turbo].filter(Boolean).join(" ")],
    ["Engine code", s("EngineModel")],
    ["Factory power", Number(s("EngineHP")) ? `${Math.round(Number(s("EngineHP")))} hp` : ""],
    ["Battery", Number(s("BatteryKWh")) ? `${s("BatteryKWh")} kWh` : ""],
    ["Fuel", s("FuelTypePrimary")],
    ["Drive", s("DriveType")],
    ["Transmission", [gears, s("TransmissionStyle")].filter(Boolean).join(" ")],
    ["Doors", s("Doors")],
    ["Built in", place.map(makeCase).join(", ")],
  ] as const;
  return {
    year: Number.isInteger(year) && year >= 1886 ? year : null,
    make: makeCase(s("Make")),
    model: s("Model") || null,
    trim: s("Trim") || null,
    motorcycle,
    facts: facts.filter(([, value]) => value).map(([label, value]) => ({ label, value })),
    partial: s("ErrorCode") !== "" && s("ErrorCode") !== "0",
  };
}

export const vinName = (r: VinReport) => [r.year, r.make, r.model].filter(Boolean).join(" ");

/** NHTSA's own recall search by VIN: the only one that knows if this exact vehicle's repair was done. */
export const NHTSA_RECALLS_URL = "https://www.nhtsa.gov/recalls";
/** The US Justice Department's list of approved title-history sellers (NMVTIS). Reports there are paid. */
export const TITLE_HISTORY_URL = "https://vehiclehistory.bja.ojp.gov/nmvtis_vehiclehistory";

/** Pitch mode's sample: NHTSA's saved answer, because the demo page can't reach NHTSA. */
export const SAMPLE_VIN = "1HGCM82633A004352";
export const SAMPLE_ROW: Record<string, string> = {
  ModelYear: "2003",
  Make: "HONDA",
  Model: "Accord",
  Trim: "EX-V6",
  VehicleType: "PASSENGER CAR",
  BodyClass: "Coupe",
  DisplacementL: "2.998832712",
  EngineCylinders: "6",
  EngineModel: "J30A4",
  EngineHP: "240",
  FuelTypePrimary: "Gasoline",
  TransmissionSpeeds: "5",
  TransmissionStyle: "Automatic",
  Doors: "2",
  PlantCity: "MARYSVILLE",
  PlantState: "OHIO",
  PlantCountry: "UNITED STATES (USA)",
  ErrorCode: "0",
};
