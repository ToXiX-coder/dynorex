/**
 * Writes the SVG masters and every PNG size from src/components/mascot/art.ts.
 * Run: npm run brand:export   (re-run after any art change; outputs are committed)
 */
import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { TORQ_EXPRESSIONS, torqSvg } from "../src/components/mascot/art";

const OUT = path.resolve(import.meta.dirname, "../assets/brand");
const SVG_DIR = path.join(OUT, "svg");
const PNG_DIR = path.join(OUT, "png");
fs.mkdirSync(SVG_DIR, { recursive: true });
fs.mkdirSync(PNG_DIR, { recursive: true });

function png(svg: string, file: string, width: number, height = width, background?: string) {
  const wrapped = background
    ? svg.replace(/<svg([^>]*)>/, `<svg$1><rect width="100%" height="100%" fill="${background}"/>`)
    : svg;
  const r = new Resvg(wrapped, { fitTo: { mode: "width", value: width } });
  const img = r.render();
  let buf = img.asPng();
  if (Math.abs(img.height - height) > 1) {
    // letterbox onto an exact canvas (e.g. splash)
    const canvas = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#111315"/><image href="data:image/png;base64,${buf.toString("base64")}" x="0" y="${(height - img.height) / 2}" width="${width}" height="${img.height}"/></svg>`;
    buf = new Resvg(canvas).render().asPng();
  }
  fs.writeFileSync(path.join(PNG_DIR, file), buf);
}

// ---------------------------------------------------------------- the logo (owner's picks, D-53, D-78, D-79)
// Both parts are vectors in assets/brand/source, made for dark backgrounds.
type Piece = { x: number; y: number; w: number; h: number; art: string };
/** An SVG file as a piece: its viewBox and what's inside it. */
function piece(file: string): Piece {
  const svg = fs.readFileSync(path.join(OUT, "source", file), "utf8");
  const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number) as [number, number, number, number];
  return { x, y, w, h, art: svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>")) };
}
/** the raptor head (icons and small spots) */
const MARK = piece("dynorex-raptor.svg");
/** the DYNOREX name on its own (headers) */
const WORDMARK = piece("dynorex-wordmark.svg");

/** `p` centred in a box at (left, top), as large as fits. */
function fit(p: Piece, left: number, top: number, boxW: number, boxH: number) {
  const s = Math.min(boxW / p.w, boxH / p.h);
  const tx = left + (boxW - p.w * s) / 2 - p.x * s;
  const ty = top + (boxH - p.h * s) / 2 - p.y * s;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)})">${p.art}</g>`;
}
/** the raptor over the DYNOREX name */
const LOCKUP: Piece = {
  x: 0,
  y: 0,
  w: 1172,
  h: 926,
  art: fit(MARK, 0, 0, 1172, 690) + fit(WORDMARK, 6, 729, 1160, 197),
};

/** An SVG with `p` centred in a box, filling `fill` of the box width (or height, whichever binds). */
function placed(p: Piece, boxW: number, boxH: number, fill: number, bg?: string) {
  const w = boxW * fill;
  const h = boxH * fill;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${boxW} ${boxH}">` +
    (bg ? `<rect width="${boxW}" height="${boxH}" fill="${bg}"/>` : "") +
    fit(p, (boxW - w) / 2, (boxH - h) / 2, w, h) +
    `</svg>`
  );
}

// App and store icons (square, no transparency, OS applies the mask): the mark on asphalt.
const icon = placed(MARK, 1024, 1024, 0.78, "#111315");
for (const s of [1024, 512, 180, 167, 152, 120, 87, 80, 76, 60, 58, 40, 29, 20]) png(icon, `app-icon-${s}.png`, s);
png(placed(MARK, 48, 48, 0.94, "#111315"), "favicon-48.png", 48);
// Android adaptive icon: 432 px canvas, transparent. At 0.55 the whole raptor is inside the 264 px safe circle.
png(placed(MARK, 432, 432, 0.55), "android-adaptive-foreground-432.png", 432);
// Android monochrome: a white shape the OS tints. The eye and nostril are cut out, so the face still reads.
const cutOut = MARK.art
  .replace(/fill="#(000000|111315)"/g, 'fill="black"')
  .replace(/fill="#[0-9A-F]{6}"/g, 'fill="white"');
const mono: Piece = {
  ...MARK,
  art: `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="22" width="546" height="516">${cutOut}</mask><rect x="0" y="22" width="546" height="516" fill="#FFFFFF" mask="url(#m)"/>`,
};
png(placed(mono, 432, 432, 0.55), "android-monochrome-432.png", 432);
// Native splash (the app's own intro takes over right after) and in-app logos at 1x/2x/3x, transparent.
png(placed(LOCKUP, 1242, Math.round((1242 * LOCKUP.h) / LOCKUP.w), 0.8), "splash-logo-1242.png", 1242);
for (const [w, tag] of [
  [240, "1x"],
  [480, "2x"],
  [720, "3x"],
] as const) {
  png(placed(LOCKUP, LOCKUP.w, LOCKUP.h, 1), `logo-lockup-${tag}.png`, w, Math.round((w * LOCKUP.h) / LOCKUP.w));
  png(placed(MARK, MARK.w, MARK.h, 1), `logo-mark-${tag}.png`, w / 2, Math.round((w / 2) * (MARK.h / MARK.w)));
  png(
    placed(WORDMARK, WORDMARK.w, WORDMARK.h, 1),
    `logo-wordmark-${tag}.png`,
    w,
    Math.round((w * WORDMARK.h) / WORDMARK.w),
  );
}

// Torq: SVG master per expression + transparent PNGs at 1x/2x/3x (120 px base width).
for (const e of TORQ_EXPRESSIONS) {
  fs.writeFileSync(path.join(SVG_DIR, `torq-${e}.svg`), torqSvg(e));
  // keep the 220x240 aspect so nothing is cropped, and stay transparent
  for (const [w, tag] of [
    [120, "1x"],
    [240, "2x"],
    [360, "3x"],
  ] as const) {
    png(torqSvg(e), `torq-${e}@${tag}.png`, w, Math.round((w * 240) / 220));
  }
}
console.log(`Wrote ${fs.readdirSync(SVG_DIR).length} SVG and ${fs.readdirSync(PNG_DIR).length} PNG files to ${OUT}`);
