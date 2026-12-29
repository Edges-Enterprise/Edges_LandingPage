// src/lib/business-generator/logo/mark.ts
//
// Deterministic brand-mark kernel. A store's icon is a function of its name:
// hash the slug, derive a genome (motif, symmetry, palette, monogram), render
// it as SVG at any size. Same store always yields the same mark, so previews
// and uploads agree and a published icon can be re-derived years later.
//
// Geometry only — no DOM, no canvas, no randomness at render time.

export type MotifKind =
  | "orbit"
  | "petal"
  | "prism"
  | "chevron"
  | "wave"
  | "stack"
  | "ring"
  | "grid";

export type GlyphMode = "none" | "monogram" | "cutout";

export interface Palette {
  bg: string;
  bgDeep: string;
  mark: string;
  markLight: string;
  markDeep: string;
  ink: string;
}

export interface Genome {
  seed: number;
  motif: MotifKind;
  symmetry: number;
  rotation: number;
  scale: number;
  variant: number;
  glyph: { mode: GlyphMode; text: string };
  palette: Palette;
}

const PLATE_SIDES = [2, 5, 6, 8] as const;

const MOTIFS: MotifKind[] = [
  "orbit",
  "petal",
  "prism",
  "chevron",
  "wave",
  "stack",
  "ring",
  "grid",
];

// ---------------------------------------------------------------------------
// Hashing and PRNG
// ---------------------------------------------------------------------------

export function hash32(text: string, salt = 0): number {
  let h = 0x811c9dc5 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2545f491);
  h ^= h >>> 13;
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Colour: OKLCH in, sRGB hex out. Perceptually even ramps, unlike +/-20 on RGB
// channels which desaturates highlights and clips shadows.
// ---------------------------------------------------------------------------

type Lab = { L: number; a: number; b: number };

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

function hexToOklab(hex: string): Lab {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = srgbToLinear(r8 / 255);
  const g = srgbToLinear(g8 / 255);
  const b = srgbToLinear(b8 / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function oklabToRgb(lab: Lab): [number, number, number] {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return [linearToSrgb(r) * 255, linearToSrgb(g) * 255, linearToSrgb(b) * 255];
}

function inGamut(rgb: [number, number, number]): boolean {
  return rgb.every((v) => v >= -0.5 && v <= 255.5);
}

/** OKLCH -> hex, reducing chroma until the colour fits sRGB. */
export function oklch(L: number, C: number, hDeg: number): string {
  const h = (hDeg * Math.PI) / 180;
  let chroma = C;
  for (let i = 0; i < 24; i++) {
    const rgb = oklabToRgb({ L, a: Math.cos(h) * chroma, b: Math.sin(h) * chroma });
    if (inGamut(rgb)) return rgbToHex(rgb[0], rgb[1], rgb[2]);
    chroma *= 0.88;
  }
  const fallback = oklabToRgb({ L, a: 0, b: 0 });
  return rgbToHex(fallback[0], fallback[1], fallback[2]);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => srgbToLinear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pick the text tone that stays legible against every surface it touches. */
function legibleInk(surfaces: string[]): string {
  let best = "#FFFFFF";
  let bestMin = 0;
  for (const ink of ["#FFFFFF", "#0B0B0F"]) {
    const min = Math.min(...surfaces.map((s) => contrastRatio(ink, s)));
    if (min > bestMin) {
      best = ink;
      bestMin = min;
    }
  }
  return best;
}

export function buildPalette(brandColor: string, rnd: () => number): Palette {
  const base = hexToOklab(brandColor);
  const hue = (Math.atan2(base.b, base.a) * 180) / Math.PI;
  const chroma = Math.hypot(base.a, base.b);

  // Deep ground so a bright plate always separates from it.
  const bgL = Math.min(0.32, Math.max(0.2, 0.26 + (base.L - 0.5) * 0.22));
  const bgC = Math.min(0.1, Math.max(0.03, chroma * 0.9));

  // Bright plate, dark ink: ~9:1 contrast regardless of the brand colour.
  const plateL = 0.58 + rnd() * 0.28;
  const plateHue = hue + (rnd() * 2 - 1) * 18;
  const plateC = Math.min(0.16, Math.max(0.05, chroma * 1.05));

  const mark = oklch(plateL, plateC, plateHue);

  return {
    bg: oklch(bgL, bgC, hue),
    bgDeep: oklch(Math.max(0.12, bgL - 0.09), bgC, hue),
    mark,
    markLight: oklch(Math.min(0.94, plateL + 0.1), plateC * 0.75, plateHue),
    markDeep: oklch(Math.max(0.34, plateL - 0.16), plateC * 1.1, plateHue),
    ink: legibleInk([mark]),
  };
}

// ---------------------------------------------------------------------------
// Genome
// ---------------------------------------------------------------------------

export function initials(storeName: string, twoLetters: boolean): string {
  const words = storeName
    .trim()
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (words.length >= 2 && twoLetters) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return storeName.trim().charAt(0).toUpperCase() || "S";
}

export function genomeFor(
  storeName: string,
  brandColor: string,
  seedOffset = 0,
): Genome {
  const seed = hash32(storeName.trim().toLowerCase(), seedOffset);
  const rnd = mulberry32(seed);

  const motif = MOTIFS[Math.floor(rnd() * MOTIFS.length)];
  const text = initials(storeName, rnd() < 0.5);
  const palette = buildPalette(brandColor, rnd);
  // A knocked-out letter is the ground showing through, so it needs the plate
  // to separate from the ground on its own.
  const variant = Math.floor(rnd() * 4);
  // Knockouts only read cleanly inside a rounded plate; a triangle or diamond
  // clips the letters at its edges.
  const plateSides = PLATE_SIDES[variant];
  const canKnockout =
    plateSides >= 6 && contrastRatio(palette.mark, palette.bg) >= 4.5;
  const mode: GlyphMode =
    rnd() < 0.8 || !canKnockout ? "monogram" : "cutout";

  return {
    seed,
    motif,
    symmetry: 3 + Math.floor(rnd() * 4),
    rotation: rnd() * 360,
    scale: 0.9 + rnd() * 0.08,
    variant,
    glyph: { mode, text },
    palette,
  };
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

const f = (n: number) => Number(n.toFixed(2));

/** Superellipse sampled as a closed path; n=2 is a circle, n>=4 a squircle. */
function platePath(sides: number, radius: number, rotation: number): string {
  if (sides <= 2) return circlePath(radius);
  if (sides <= 5) {
    // rounded polygon: sample the polygon and soften the corners
    return polygonPath(sides, radius, rotation);
  }
  const expo = sides === 6 ? 3.2 : 4.2;
  const pts: string[] = [];
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 + (rotation * Math.PI) / 180;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / expo) * radius;
    const y = Math.sign(st) * Math.pow(Math.abs(st), 2 / expo) * radius;
    pts.push(`${f(x)},${f(y)}`);
  }
  return `M${pts.join("L")}Z`;
}

function circlePath(radius: number): string {
  return `M${-radius},0A${radius},${radius} 0 1,0 ${radius},0A${radius},${radius} 0 1,0 ${-radius},0Z`;
}

function polygonPath(sides: number, radius: number, rotation: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i * 360) / sides + rotation) * (Math.PI / 180) - Math.PI / 2;
    pts.push(`${f(Math.cos(a) * radius)},${f(Math.sin(a) * radius)}`);
  }
  return `M${pts.join("L")}Z`;
}

function arcPath(radius: number, startDeg: number, sweepDeg: number): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const x1 = f(Math.cos(rad(startDeg)) * radius);
  const y1 = f(Math.sin(rad(startDeg)) * radius);
  const x2 = f(Math.cos(rad(startDeg + sweepDeg)) * radius);
  const y2 = f(Math.sin(rad(startDeg + sweepDeg)) * radius);
  const large = sweepDeg > 180 ? 1 : 0;
  return `M${x1},${y1}A${radius},${radius} 0 ${large},1 ${x2},${y2}`;
}

function glyphFontSize(text: string): number {
  return text.length > 1 ? 27 : 43;
}

/** Two-letter marks are stretched to a fixed width so they always fit the plate. */
function glyphAttrs(text: string, mode: GlyphMode): string {
  if (text.length < 2) return "";
  const width = mode === "cutout" ? 30 : 37;
  return ` textLength="${width}" lengthAdjust="spacingAndGlyphs"`;
}

// ---------------------------------------------------------------------------
// Decoration — sits outside the plate so it never fights the monogram.
// ---------------------------------------------------------------------------

function drawMotif(g: Genome): string {
  const { palette, symmetry, variant, rotation } = g;
  const parts: string[] = [];
  const R = 43;

  switch (g.motif) {
    case "orbit": {
      [R, R - 5].forEach((r, i) => {
        const sweep = 150 + ((variant * 29 + i * 47) % 90);
        parts.push(
          `<path d="${arcPath(r, rotation + i * 120, sweep)}" fill="none" stroke="${
            i === 0 ? palette.mark : palette.markLight
          }" stroke-width="${f(3.4 - i)}" stroke-linecap="round" opacity="0.9"/>`,
        );
      });
      break;
    }

    case "petal": {
      for (let i = 0; i < symmetry; i++) {
        parts.push(
          `<ellipse cx="0" cy="${f(-(R - 4))}" rx="${f(4.6 + variant * 0.5)}" ry="7" fill="${
            i % 2 === 0 ? palette.mark : palette.markLight
          }" opacity="0.92" transform="rotate(${f((i * 360) / symmetry + rotation)})"/>`,
        );
      }
      break;
    }

    case "prism": {
      parts.push(
        `<path d="${polygonPath(symmetry, R, rotation)}" fill="none" stroke="${palette.mark}" stroke-width="3.4" stroke-linejoin="round" opacity="0.9"/>`,
      );
      break;
    }

    case "chevron": {
      for (let i = 0; i < 3; i++) {
        const y = 34 + i * 4.5;
        parts.push(
          `<path d="M${-24 + i * 4},${f(y)}L0,${f(y - 7)}L${24 - i * 4},${f(y)}" fill="none" stroke="${
            i % 2 === 0 ? palette.mark : palette.markLight
          }" stroke-width="${f(4.2 - i * 0.6)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>`,
        );
      }
      break;
    }

    case "wave": {
      const bands = [-1, 0, 1];
      bands.forEach((b, i) => {
        const y = b * 7;
        parts.push(
          `<path d="M-38,${f(y)}Q-19,${f(y - 7)},0,${f(y)}T38,${f(y)}" fill="none" stroke="${
            i % 2 === 0 ? palette.mark : palette.markLight
          }" stroke-width="4" stroke-linecap="round" opacity="0.9"/>`,
        );
      });
      break;
    }

    case "stack": {
      [-6, 0, 6].forEach((dy, i) => {
        parts.push(
          `<rect x="${f(-16 + i * 4)}" y="${f(34 + dy)}" width="${f(
            32 - i * 6,
          )}" height="4.4" rx="2.2" fill="${
            i % 2 === 0 ? palette.mark : palette.markLight
          }" opacity="0.92"/>`,
        );
      });
      break;
    }

    case "ring": {
      parts.push(
        `<path d="${arcPath(R, rotation, 300)}" fill="none" stroke="${palette.mark}" stroke-width="3.4" stroke-linecap="round" opacity="0.9"/>`,
      );
      break;
    }

    case "grid": {
      const ticks = 8;
      for (let i = 0; i < ticks; i++) {
        const a = ((i * 360) / ticks + rotation) * (Math.PI / 180);
        const long = i % 2 === 0;
        const r1 = R - (long ? 0 : 3);
        const r2 = R + (long ? 5 : 2);
        parts.push(
          `<path d="M${f(Math.cos(a) * r1)},${f(Math.sin(a) * r1)}L${f(
            Math.cos(a) * r2,
          )},${f(Math.sin(a) * r2)}" stroke="${
            long ? palette.mark : palette.markLight
          }" stroke-width="3" stroke-linecap="round" opacity="0.92"/>`,
        );
      }
      break;
    }
  }

  return parts.join("");
}

// ---------------------------------------------------------------------------
// Render: deep background, bright plate, knocked-out monogram, decoration
// outside the plate. The plate guarantees a legible silhouette at 48dp.
// ---------------------------------------------------------------------------

export function renderMarkSvg(g: Genome, size = 512): string {
  const { palette } = g;
  const id = `m${g.seed.toString(36)}`;
  const plateSides = PLATE_SIDES[g.variant % PLATE_SIDES.length];
  const plateRadius = 31.5;
  const plate = platePath(plateSides, plateRadius, g.rotation * 0.15);
  const font = glyphFontSize(g.glyph.text);
  const text = g.glyph.text;

  const glyph = `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${font}" fill="${palette.ink}" letter-spacing="-1"${glyphAttrs(text, g.glyph.mode)}>${text}</text>`;

  let plateLayer: string;
  if (g.glyph.mode === "cutout") {
    plateLayer = `<mask id="${id}cut"><rect x="-50" y="-50" width="100" height="100" fill="#fff"/>${glyph.replace(
      palette.ink,
      "#000",
    )}</mask><path d="${plate}" fill="url(#${id}plate)" mask="url(#${id}cut)"/>`;
  } else {
    plateLayer = `<path d="${plate}" fill="url(#${id}plate)"/>`;
    if (g.glyph.mode === "monogram") plateLayer += glyph;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
<defs>
<linearGradient id="${id}bg" x1="0" y1="0" x2="0.9" y2="1">
<stop offset="0" stop-color="${palette.bg}"/>
<stop offset="1" stop-color="${palette.bgDeep}"/>
</linearGradient>
<linearGradient id="${id}plate" x1="0.15" y1="0" x2="0.85" y2="1">
<stop offset="0" stop-color="${palette.markLight}"/>
<stop offset="0.55" stop-color="${palette.mark}"/>
<stop offset="1" stop-color="${palette.markDeep}"/>
</linearGradient>
</defs>
<rect width="100" height="100" fill="url(#${id}bg)"/>
<g transform="translate(50,50)">${drawMotif(g)}${plateLayer}</g>
</svg>`;
}

// ---------------------------------------------------------------------------
// Fingerprint — dHash over the rendered silhouette, used to keep icons apart.
// ---------------------------------------------------------------------------

export function dHash(pixels: number[], width: number, height: number): string {
  let bits = "";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      bits += pixels[y * width + x] > pixels[y * width + x + 1] ? "1" : "0";
    }
  }
  return bits;
}

export function hamming(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  let d = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) d++;
  return d;
}
