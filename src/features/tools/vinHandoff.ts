import type { VehicleKind } from "@/domain/vehicleKind";

/** A looked-up vehicle on its way to Add vehicle. In memory only: a VIN never goes in a link or the browser's history. */
export interface VinPrefill {
  vin: string;
  kind: VehicleKind;
  year: number | null;
  make: string;
  model: string | null;
  trim: string | null;
}
let pending: VinPrefill | null = null;
export const setVinPrefill = (p: VinPrefill | null) => void (pending = p);
export const peekVinPrefill = () => pending;
