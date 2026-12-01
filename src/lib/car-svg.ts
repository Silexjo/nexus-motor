/**
 * Silhouettes de véhicules (vue latérale, avant à droite), générées en SVG.
 * Servent d'illustration de repli lorsqu'aucune photo n'est disponible.
 * viewBox 400 × 170.
 */

export type CarType =
  | "citadine"
  | "compacte"
  | "berline"
  | "break"
  | "suv"
  | "suv-compact"
  | "monospace"
  | "coupe"
  | "utilitaire"
  | "fourgon"
  | "pickup";

interface Profile {
  label: string;
  tailX: number;
  frontX: number;
  bottomY: number;
  beltY: number;
  tailTopY?: number;
  rgx?: number;
  rrx?: number;
  frx: number;
  roofY: number;
  ax: number;
  noseY: number;
  wr: number;
  wf: number;
  r: number;
  pillars: number[];
  doors: 3 | 5;
  box?: boolean;
  cargo?: number;
  bed?: boolean;
}

const GROUND = 154;

export const CAR_TYPES: Record<CarType, Profile> = {
  citadine: { label: "Citadine", tailX: 46, frontX: 356, bottomY: 127, beltY: 88, tailTopY: 86, rgx: 64, rrx: 104, frx: 212, roofY: 54, ax: 266, noseY: 98, wr: 104, wf: 298, r: 27, pillars: [0.52], doors: 3 },
  compacte: { label: "Compacte", tailX: 36, frontX: 366, bottomY: 127, beltY: 89, tailTopY: 86, rgx: 58, rrx: 98, frx: 222, roofY: 54, ax: 284, noseY: 99, wr: 100, wf: 308, r: 28, pillars: [0.5], doors: 5 },
  berline: { label: "Berline", tailX: 26, frontX: 376, bottomY: 128, beltY: 91, tailTopY: 87, rgx: 88, rrx: 138, frx: 234, roofY: 57, ax: 292, noseY: 101, wr: 94, wf: 318, r: 28, pillars: [0.48], doors: 5 },
  break: { label: "Break", tailX: 24, frontX: 376, bottomY: 127, beltY: 89, tailTopY: 85, rgx: 34, rrx: 58, frx: 232, roofY: 54, ax: 290, noseY: 99, wr: 92, wf: 316, r: 28, pillars: [0.2, 0.56], doors: 5 },
  suv: { label: "SUV", tailX: 32, frontX: 370, bottomY: 122, beltY: 82, tailTopY: 78, rgx: 46, rrx: 76, frx: 228, roofY: 42, ax: 282, noseY: 90, wr: 96, wf: 306, r: 31, pillars: [0.2, 0.56], doors: 5 },
  "suv-compact": { label: "SUV compact", tailX: 40, frontX: 362, bottomY: 125, beltY: 86, tailTopY: 83, rgx: 56, rrx: 92, frx: 222, roofY: 48, ax: 276, noseY: 94, wr: 100, wf: 302, r: 29, pillars: [0.52], doors: 5 },
  monospace: { label: "Monospace", tailX: 34, frontX: 368, bottomY: 127, beltY: 86, tailTopY: 82, rgx: 40, rrx: 60, frx: 236, roofY: 40, ax: 304, noseY: 98, wr: 96, wf: 306, r: 28, pillars: [0.2, 0.55], doors: 5 },
  coupe: { label: "Coupé / sportive", tailX: 30, frontX: 374, bottomY: 131, beltY: 95, tailTopY: 91, rgx: 66, rrx: 150, frx: 222, roofY: 64, ax: 280, noseY: 107, wr: 96, wf: 312, r: 28, pillars: [], doors: 3 },
  utilitaire: { label: "Ludospace / utilitaire léger", tailX: 30, frontX: 366, bottomY: 127, beltY: 86, roofY: 36, frx: 248, ax: 300, noseY: 98, wr: 96, wf: 306, r: 27, box: true, pillars: [0.6], doors: 5 },
  fourgon: { label: "Fourgon", tailX: 24, frontX: 376, bottomY: 125, beltY: 84, roofY: 20, frx: 296, ax: 336, noseY: 92, wr: 84, wf: 320, r: 28, box: true, cargo: 262, pillars: [], doors: 3 },
  pickup: { label: "Pick-up", tailX: 22, frontX: 378, bottomY: 120, beltY: 82, tailTopY: 81, rgx: 166, rrx: 172, frx: 262, roofY: 42, ax: 306, noseY: 87, wr: 90, wf: 312, r: 31, pillars: [0.52], bed: true, doors: 5 },
};

export const CAR_COLORS: ReadonlyArray<readonly [string, string]> = [
  ["Blanc", "#EEF0F2"],
  ["Gris argent", "#AEB5BD"],
  ["Gris foncé", "#5B636C"],
  ["Noir", "#1F2328"],
  ["Bleu", "#2F5D9E"],
  ["Bleu nuit", "#1F2D4A"],
  ["Rouge", "#B32B2B"],
  ["Bordeaux", "#6E1F2A"],
  ["Vert", "#2E5E4E"],
  ["Beige", "#C9B79A"],
  ["Orange", "#D06A2B"],
  ["Jaune", "#E2B53A"],
  ["Marron", "#6B4A35"],
];

function hexMix(a: string, b: string, t: number): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = parse(a);
  const y = parse(b);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v * (1 - t) + y[i] * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

function carBody(t: Profile) {
  const wcy = GROUND - t.r;
  const ra = t.r + 4;
  const d = t.bottomY - wcy;
  const ex = Math.sqrt(Math.max(ra * ra - d * d, 4));
  const lg = d > 0 ? 1 : 0;
  const tx = t.tailX;
  const fx = t.frontX;
  const by = t.bottomY;
  const bl = t.beltY;
  const ry = t.roofY;
  const frx = t.frx;
  const ax = t.ax;
  const ny = t.noseY;
  let p = `M${tx + 12} ${by} C${tx + 3} ${by} ${tx} ${by - 5} ${tx} ${by - 14} `;
  let rs: number;
  if (t.box) {
    p += `L${tx} ${ry + 12} C${tx} ${ry + 4} ${tx + 4} ${ry} ${tx + 13} ${ry} `;
    rs = tx + 13;
  } else {
    const tt = t.tailTopY as number;
    const rgx = t.rgx as number;
    const rrx = t.rrx as number;
    const dx = rrx - rgx;
    const dy = tt - ry;
    p += `L${tx} ${tt + 9} C${tx} ${tt + 3} ${tx + 4} ${tt} ${tx + 12} ${tt} L${rgx} ${tt} C${rgx + dx * 0.3} ${tt - dy * 0.55} ${rrx - dx * 0.45} ${ry} ${rrx} ${ry} `;
    rs = rrx;
  }
  const rw = frx - rs;
  p += `C${rs + rw * 0.35} ${ry - 2} ${frx - rw * 0.2} ${ry - 1} ${frx} ${ry + 1} `;
  p += `C${frx + (ax - frx) * 0.18} ${ry + 2} ${ax - (ax - frx) * 0.3} ${bl - 8} ${ax} ${bl + 2} `;
  p += `C${ax + (fx - ax) * 0.45} ${bl + 5} ${fx - 26} ${ny - 3} ${fx - 9} ${ny} `;
  p += `C${fx - 2} ${ny + 2} ${fx} ${ny + 8} ${fx} ${ny + 15} L${fx} ${by - 14} C${fx} ${by - 5} ${fx - 3} ${by} ${fx - 12} ${by} `;
  p += `L${t.wf + ex} ${by} A${ra} ${ra} 0 ${lg} 0 ${t.wf - ex} ${by} L${t.wr + ex} ${by} A${ra} ${ra} 0 ${lg} 0 ${t.wr - ex} ${by} Z`;
  const wells = [t.wr, t.wf]
    .map((w) => `M${w - ex} ${by} A${ra} ${ra} 0 ${lg} 1 ${w + ex} ${by} Z`)
    .join(" ");
  return { p, wells, ra };
}

function carGlass(t: Profile): string {
  const bl = t.beltY;
  const b = bl - 1;
  const top = t.roofY + 6;
  const frx = t.frx;
  const ax = t.ax;
  let s: string;
  if (t.cargo) {
    s = `M${t.cargo} ${b} L${t.cargo} ${top + 4} C${t.cargo} ${top + 1} ${t.cargo + 2} ${top} ${t.cargo + 6} ${top} L${frx - 4} ${top} `;
  } else if (t.box) {
    const x0 = t.tailX + 9;
    s = `M${x0} ${b} L${x0} ${top + 5} C${x0} ${top + 1} ${x0 + 3} ${top} ${x0 + 8} ${top} L${frx - 4} ${top} `;
  } else {
    const rgx = t.rgx as number;
    const rrx = t.rrx as number;
    const x0 = rgx + (t.bed ? 6 : 9);
    const dx = rrx - rgx;
    const dy = b - top;
    s = `M${x0} ${b} C${x0 + dx * 0.3} ${b - dy * 0.55} ${rrx + 4 - dx * 0.45} ${top} ${rrx + 4} ${top} L${frx - 4} ${top} `;
  }
  s += `C${frx - 4 + (ax - frx) * 0.2} ${top + 1} ${ax - 8 - (ax - frx) * 0.3} ${b - 8} ${ax - 9} ${b} Z`;
  return s;
}

let uid = 0;

export function carSvg(
  type: CarType,
  color: string = "#AEB5BD",
  opts: { label?: string; cls?: string } = {},
): string {
  const t = CAR_TYPES[type] ?? CAR_TYPES.compacte;
  const id = "cv" + ++uid;
  const lt = hexMix(color, "#ffffff", 0.42);
  const md = hexMix(color, "#000000", 0.14);
  const dk = hexMix(color, "#000000", 0.46);
  const pl = hexMix(color, "#000000", 0.62);
  const { p, wells, ra } = carBody(t);
  const g = carGlass(t);
  const start = t.box ? t.tailX + 13 : (t.rrx as number);
  const top = t.roofY + 6;
  const b = t.beltY - 1;
  const pil = t.pillars
    .map((f) => {
      const x = start + (t.ax - start) * f;
      return `<rect x="${x - 3.5}" y="${top - 4}" width="7" height="${b - top + 6}" fill="${pl}"/>`;
    })
    .join("");
  const bx = t.pillars.length
    ? start + (t.ax - start) * t.pillars[t.pillars.length - 1]
    : (start + t.ax) / 2;
  const doorL = `<path d="M${bx} ${t.beltY + 3} L${bx} ${t.bottomY - 4}${
    t.doors === 5 && !t.bed ? ` M${t.wr + ra + 3} ${t.beltY + 4} L${t.wr + ra + 3} ${t.bottomY - 6}` : ""
  } M${t.wf - ra - 3} ${t.beltY + 4} L${t.wf - ra - 3} ${t.bottomY - 6}" stroke="${dk}" stroke-opacity=".55" stroke-width="1.2" fill="none"/>`;
  const handles = `<rect x="${bx + 10}" y="${t.beltY + 11}" width="13" height="3" rx="1.5" fill="${dk}" opacity=".7"/>${
    t.doors === 5 && !t.bed
      ? `<rect x="${bx - 24}" y="${t.beltY + 11}" width="13" height="3" rx="1.5" fill="${dk}" opacity=".7"/>`
      : ""
  }`;
  const tlY = t.box ? t.bottomY - 46 : (t.tailTopY as number) + 5;
  const fx = t.frontX;
  const ny = t.noseY;
  const tx = t.tailX;
  const wheel = (w: number) => {
    const cy = GROUND - t.r;
    const r = t.r;
    const rr = r * 0.68;
    let sp = "";
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 * Math.PI) / 180 - Math.PI / 2;
      sp += `<line x1="${w}" y1="${cy}" x2="${(w + Math.cos(a) * rr * 0.92).toFixed(1)}" y2="${(cy + Math.sin(a) * rr * 0.92).toFixed(1)}"/>`;
    }
    return `<circle cx="${w}" cy="${cy}" r="${r}" fill="#16191D"/><circle cx="${w}" cy="${cy}" r="${r - 3.5}" fill="none" stroke="#2B3036" stroke-width="1"/><circle cx="${w}" cy="${cy}" r="${rr}" fill="#2A2F35"/><g stroke="url(#${id}r)" stroke-width="5" stroke-linecap="round">${sp}</g><circle cx="${w}" cy="${cy}" r="${rr}" fill="none" stroke="url(#${id}r)" stroke-width="2.6"/><circle cx="${w}" cy="${cy}" r="${r * 0.15}" fill="#C9CED4"/>`;
  };
  const a11y = opts.label ? `role="img" aria-label="${opts.label.replace(/"/g, "&quot;")}"` : 'aria-hidden="true"';
  return `<svg class="car ${opts.cls ?? ""}" viewBox="0 0 400 170" ${a11y}><defs>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lt}"/><stop offset=".42" stop-color="${color}"/><stop offset=".78" stop-color="${md}"/><stop offset="1" stop-color="${dk}"/></linearGradient>
<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#53606D"/><stop offset=".55" stop-color="#26303A"/><stop offset="1" stop-color="#141A20"/></linearGradient>
<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1F3F5"/><stop offset="1" stop-color="#8E969F"/></linearGradient>
<radialGradient id="${id}s"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".7" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<clipPath id="${id}c"><path d="${p}"/></clipPath><clipPath id="${id}w"><path d="${g}"/></clipPath></defs>
<ellipse cx="${(tx + fx) / 2}" cy="${GROUND + 2}" rx="${(fx - tx) / 2 + 8}" ry="9" fill="url(#${id}s)"/>
<path d="${wells}" fill="#0E1114"/>
<path d="${p}" fill="url(#${id}b)"/>
<g clip-path="url(#${id}c)"><rect x="0" y="${t.bottomY - 9}" width="400" height="12" fill="#000" opacity=".22"/><path d="M${tx} ${t.beltY + 8} L${fx} ${ny + 7}" stroke="#fff" stroke-opacity=".38" stroke-width="2.2"/><path d="M${tx} ${t.beltY + 10} L${fx} ${ny + 9}" stroke="#000" stroke-opacity=".12" stroke-width="1.5"/>${
    t.bed ? `<path d="M${tx + 4} ${(t.tailTopY as number) + 5} L${(t.rgx as number) - 4} ${(t.tailTopY as number) + 5}" stroke="${dk}" stroke-width="2"/>` : ""
  }</g>
<path d="${g}" fill="url(#${id}g)"/><g clip-path="url(#${id}w)"><path d="M${start} ${b} L${start + 70} ${top - 6} L${start + 110} ${top - 6} L${start + 40} ${b} Z" fill="#fff" opacity=".1"/>${pil}</g>
${doorL}${handles}
<path d="M${t.ax - 12} ${t.beltY} l7 -9 c3 -2 8 -1 8 2 l-2 8 Z" fill="${md}"/>
<path d="M${fx - 22} ${ny + 3} L${fx - 5} ${ny + 3} C${fx - 1} ${ny + 3} ${fx} ${ny + 7} ${fx - 2} ${ny + 9} L${fx - 19} ${ny + 9} Z" fill="#EEF3F7" stroke="#000" stroke-opacity=".25"/>
<path d="M${tx} ${tlY} L${tx + 9} ${tlY} L${tx + 9} ${tlY + 8} L${tx} ${tlY + 10} Z" fill="#B3262E"/>
${wheel(t.wr)}${wheel(t.wf)}</svg>`;
}
