import { describe, expect, it } from "vitest";
import { boxBetween, boxPixels, fitInside } from "@/domain/coverBoxes";
import { BLANK_EMOTO, emotoFlags, emotoMessage, emotoTodo, type EmotoAnswers } from "@/domain/emotoCheck";

/** D-81 (cover a receipt) and D-84 (used e-moto check). */

describe("cover boxes", () => {
  const size = { width: 200, height: 400 };
  it("is the same box whichever way it's dragged", () => {
    const box = { x: 0.1, y: 0.25, w: 0.4, h: 0.25 };
    const a = boxBetween({ x: 20, y: 100 }, { x: 100, y: 200 }, size)!;
    const b = boxBetween({ x: 100, y: 200 }, { x: 20, y: 100 }, size)!;
    for (const k of ["x", "y", "w", "h"] as const) {
      expect(a[k]).toBeCloseTo(box[k]);
      expect(b[k]).toBeCloseTo(box[k]);
    }
  });
  it("stops at the photo's edge and ignores taps", () => {
    const b = boxBetween({ x: 150, y: 350 }, { x: 900, y: 900 }, size)!;
    expect(b.x + b.w).toBeCloseTo(1);
    expect(b.y + b.h).toBeCloseTo(1);
    expect(boxBetween({ x: 50, y: 50 }, { x: 52, y: 90 }, size)).toBeNull();
    expect(boxBetween({ x: 0, y: 0 }, { x: 50, y: 50 }, { width: 0, height: 0 })).toBeNull();
  });
  it("grows to whole pixels so nothing shows at an edge, without leaving the photo", () => {
    const p = boxPixels({ x: 0.333, y: 0.333, w: 0.333, h: 0.333 }, { width: 100, height: 100 });
    expect(p.left).toBeLessThanOrEqual(33.3);
    expect(p.left + p.width).toBeGreaterThanOrEqual(66.6);
    const edge = boxPixels({ x: 0, y: 0.75, w: 1, h: 0.25 }, { width: 101, height: 77 });
    expect(edge.left + edge.width).toBe(101);
    expect(edge.top + edge.height).toBe(77);
  });
  it("fits the photo inside the screen, keeping its shape", () => {
    expect(fitInside({ width: 1000, height: 2000 }, { width: 300, height: 400 })).toEqual({ width: 200, height: 400 });
    expect(fitInside({ width: 0, height: 10 }, { width: 300, height: 400 })).toEqual({ width: 0, height: 0 });
  });
});

describe("used e-moto check", () => {
  const good: EmotoAnswers = {
    frame: "UB25-00042",
    frameMatches: "yes",
    frameTampered: "no",
    proof: "yes",
    fullVolts: "66.8",
    chargerVolts: "67.2",
    cycles: "40",
    sag: "no",
    miles: "900",
    displayReplaced: "no",
    charger: "yes",
  };
  const ids = (a: Partial<EmotoAnswers>) => emotoFlags({ ...good, ...a }).map((f) => f.id);

  it("asks nothing when every answer is clean, and says what's unchecked when blank", () => {
    expect(emotoFlags(good)).toEqual([]);
    expect(emotoTodo(good)).toEqual([]);
    expect(emotoFlags(BLANK_EMOTO)).toEqual([]);
    expect(emotoTodo(BLANK_EMOTO)).toHaveLength(7);
  });
  it("stops on an altered or mismatched frame number", () => {
    const f = emotoFlags({ ...good, frameTampered: "yes", frameMatches: "no" });
    expect(f.map((x) => x.level)).toEqual(["stop", "stop"]);
  });
  it("compares full volts with the charger's, both ways", () => {
    expect(ids({ fullVolts: "62" })).toEqual(["volts_low"]);
    expect(ids({ fullVolts: "84" })).toEqual(["volts_high"]);
    expect(ids({ fullVolts: "66,8" })).toEqual([]);
    expect(ids({ fullVolts: "abc" })).toEqual([]);
  });
  it("questions the mileage and the ride", () => {
    expect(ids({ displayReplaced: "yes" })).toEqual(["display"]);
    expect(ids({ miles: "20", cycles: "300" })).toEqual(["cycles"]);
    expect(ids({ sag: "yes", charger: "no", proof: "no" })).toEqual(["proof", "sag", "charger"]);
  });
  it("words every question for the seller and leaves the frame number out", () => {
    const flags = emotoFlags({
      ...good,
      frameTampered: "yes",
      frameMatches: "no",
      proof: "no",
      fullVolts: "62",
      sag: "yes",
      displayReplaced: "yes",
      miles: "20",
      cycles: "300",
      charger: "no",
    });
    const msg = emotoMessage(flags);
    expect(msg.split("\n")).toHaveLength(flags.length + 1);
    expect(msg.match(/\?/g)!.length).toBeGreaterThanOrEqual(flags.length);
    expect(msg).not.toContain(good.frame);
  });
});
