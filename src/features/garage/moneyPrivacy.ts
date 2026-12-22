import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { formatMoney } from "@/domain/money";

/**
 * "Hide costs" (D-83): masks what you've spent on your own garage screens, so you can hand someone your phone. A
 * choice for this device only. Costs are already private from everyone else; this is about who's looking over.
 */
const KEY = "dynorex:hide-costs:v1";
export const MASK = "••••";

// null until the saved choice is read: masked meanwhile, so a hidden total never flashes up
let hidden: boolean | null = null;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  hidden = next;
  listeners.forEach((f) => f());
};
let started = false;
function start() {
  if (started) return;
  started = true;
  AsyncStorage.getItem(KEY)
    .then((v) => hidden === null && set(v === "1"))
    .catch(() => hidden === null && set(false));
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  start();
  return () => listeners.delete(f);
};

export function setCostsHidden(next: boolean) {
  set(next);
  void AsyncStorage.setItem(KEY, next ? "1" : "0").catch(() => {});
}

/** Money for your own garage: the amount, or the mask while costs are hidden. */
export function useMoney() {
  const state = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => null,
  );
  const masked = state !== false;
  return {
    hidden: state === true,
    /** amounts are covered: hidden, or the choice isn't read yet */
    masked,
    money: (minor: number, currency: string) => (masked ? MASK : formatMoney(minor, currency)),
    /** the same, for screen readers */
    spoken: (minor: number, currency: string) => (masked ? "hidden" : formatMoney(minor, currency)),
  };
}
