import { useSyncExternalStore } from "react";
import { pickPhoto, type PhotoSource, type PreparedPhoto, type Result } from "@/services/media/photos";

// The one receipt waiting to be looked over, and whoever is waiting for it. CoverHost (app/_layout.tsx) shows it.
type Pending = { photo: PreparedPhoto; done: (p: PreparedPhoto | null) => void };
let pending: Pending | null = null;
let hosts = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const subscribe = (f: () => void) => {
  hosts++;
  listeners.add(f);
  return () => {
    hosts--;
    listeners.delete(f);
  };
};

export const usePendingCover = () =>
  useSyncExternalStore(
    subscribe,
    () => pending,
    () => null,
  );

/** Shows the photo so private details can be covered. Null when the person cancels. */
export function lookOver(photo: PreparedPhoto): Promise<PreparedPhoto | null> {
  if (hosts === 0) return Promise.resolve(photo);
  pending?.done(null);
  return new Promise((resolve) => {
    pending = {
      photo,
      done: (p) => {
        pending = null;
        emit();
        resolve(p);
      },
    };
    emit();
  });
}

/**
 * Pick a receipt or dyno sheet, then cover anything private on it (D-81). What comes back is the only copy that is
 * uploaded or read by the receipt scan.
 */
export async function pickReceipt(source: PhotoSource): Promise<Result<PreparedPhoto | null>> {
  const r = await pickPhoto(source);
  if (!r.ok || !r.data) return r;
  return { ok: true, data: await lookOver(r.data) };
}
