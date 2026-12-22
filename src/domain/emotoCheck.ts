/**
 * D-84: a guided look at a used e-moto before paying. Turns what the buyer saw into questions for the seller. It never
 * scores the bike or says it's fine: no questions left only means these answers raised none.
 */
export type YesNo = "yes" | "no" | null;
export interface EmotoAnswers {
  frame: string;
  /** the number on the frame matches the listing and the paperwork */
  frameMatches: YesNo;
  /** the number looks scratched, filed or painted over */
  frameTampered: YesNo;
  proof: YesNo;
  /** volts on the display or a meter, straight off a full charge */
  fullVolts: string;
  /** output volts printed on the charger: where a full pack should end up */
  chargerVolts: string;
  cycles: string;
  /** power cut out or sagged on a hard pull */
  sag: YesNo;
  miles: string;
  displayReplaced: YesNo;
  charger: YesNo;
}

export const BLANK_EMOTO: EmotoAnswers = {
  frame: "",
  frameMatches: null,
  frameTampered: null,
  proof: null,
  fullVolts: "",
  chargerVolts: "",
  cycles: "",
  sag: null,
  miles: "",
  displayReplaced: null,
  charger: null,
};

export interface EmotoFlag {
  id: string;
  /** stop: don't pay until it's explained; ask: raise it with the seller */
  level: "stop" | "ask";
  text: string;
}

const n = (s: string) => {
  const v = Number(s.trim().replace(",", "."));
  return s.trim() !== "" && Number.isFinite(v) && v > 0 ? v : null;
};

/** More than this far under the charger's own voltage is worth a question. */
export const VOLT_GAP = 0.03;

export function emotoFlags(a: EmotoAnswers): EmotoFlag[] {
  const out: EmotoFlag[] = [];
  const add = (id: string, level: EmotoFlag["level"], text: string) => out.push({ id, level, text });

  if (a.frameTampered === "yes")
    add(
      "tampered",
      "stop",
      "The frame number looks altered. Don't pay until the seller can show where the bike came from.",
    );
  if (a.frameMatches === "no")
    add("mismatch", "stop", "The frame number doesn't match the listing or paperwork. Ask why before you pay.");
  if (a.proof === "no")
    add("proof", "ask", "No proof of purchase. Ask who they bought it from, when, and for a receipt.");

  const full = n(a.fullVolts);
  const target = n(a.chargerVolts);
  if (full !== null && target !== null) {
    if (full > target * (1 + VOLT_GAP))
      add(
        "volts_high",
        "ask",
        `${full} V is above the charger's ${target} V. Ask if this is the right charger for the pack.`,
      );
    else if (full < target * (1 - VOLT_GAP))
      add(
        "volts_low",
        "ask",
        `${full} V at full charge is under the charger's ${target} V. Ask to see it finish charging.`,
      );
  }
  if (a.sag === "yes")
    add("sag", "ask", "Power dropped on a hard pull. Ask about the battery's age and if a shop has tested the cells.");

  const miles = n(a.miles);
  if (a.displayReplaced === "yes")
    add(
      "display",
      "ask",
      "The display was replaced, so its mileage may have restarted. Ask for a photo of the old one.",
    );
  const cycles = n(a.cycles);
  if (cycles !== null && miles !== null && miles < cycles)
    add(
      "cycles",
      "ask",
      `${cycles} charge cycles but only ${miles} miles. Ask if the display or the battery was swapped.`,
    );
  if (a.charger === "no") add("charger", "ask", "No charger included. Ask which one fits this pack, and price it in.");
  return out;
}

/** What's still unchecked, so an empty list of questions can't pass for a finished check. */
export function emotoTodo(a: EmotoAnswers): string[] {
  const todo: string[] = [];
  if (!a.frame.trim()) todo.push("frame number");
  if (a.frameMatches === null || a.frameTampered === null) todo.push("frame number against the paperwork");
  if (a.proof === null) todo.push("proof of purchase");
  if (n(a.fullVolts) === null || n(a.chargerVolts) === null) todo.push("volts at full charge");
  if (a.sag === null) todo.push("a hard pull on the test ride");
  if (n(a.miles) === null || a.displayReplaced === null) todo.push("mileage");
  if (a.charger === null) todo.push("charger");
  return todo;
}

/** The questions as a message to the seller. No frame number or readings beyond what a question quotes. */
export const emotoMessage = (flags: readonly EmotoFlag[]) =>
  ["Before I buy the bike, can you help me with these?", ...flags.map((f) => `- ${SELLER[f.id] ?? f.text}`)].join("\n");

const SELLER: Record<string, string> = {
  tampered: "The frame number looks altered. Can you show me where the bike came from?",
  mismatch: "The frame number doesn't match the listing or paperwork. Why is that?",
  proof: "Do you have a receipt, and who did you buy it from?",
  volts_high: "Is this the original charger for this battery?",
  volts_low: "Can I see it finish a full charge? The reading was lower than the charger's voltage.",
  sag: "Power dropped on a hard pull. How old is the battery, and has a shop tested it?",
  display: "The display was replaced. Do you have a photo of the old one's mileage?",
  cycles: "The charge cycles look high for the mileage. Was the display or battery swapped?",
  charger: "Which charger fits this battery?",
};

/** NICB's free lookup, for a 17-character VIN. It only covers participating insurers' records. */
export const NICB_URL = "https://www.nicb.org/vincheck";
