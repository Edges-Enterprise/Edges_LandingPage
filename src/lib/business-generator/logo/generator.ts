// src/lib/business-generator/logo/generator.ts

/**
 * Premium monogram app icon, unique per store.
 * Each letter is a set of heavy pieces. The seed (store slug) picks how they are
 * built (folded ribbon, cut blocks, capsule, negative space), the corner geometry,
 * proportions, badge and accent. brandColor sets the main hue.
 */
interface GenerateIconOptions {
  size?: number;
  seed?: string;
}

function rng(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hue(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return 30;
  const h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${Math.round((h + 360) % 360)}, ${s}%, ${Math.round(l)}%, ${a})`;

// Letter blueprints: x -125..125, y -125..125. Each entry is one piece.
// Letter skeletons on a 0..1 box. Each string is one piece.
const LETTERS: Record<string, string[]> = {
 A:['0,1 0,0 .5,0','.5,0 1,0 1,1','0,.55 1,.55'], B:['0,0 0,1','0,0 .85,0 .85,.5 0,.5','0,.5 1,.5 1,1 0,1'],
 C:['1,0 0,0 0,.3','0,.3 0,.7','0,.7 0,1 1,1'], D:['0,0 0,1','0,0 1,0 1,.5','1,.5 1,1 0,1'],
 E:['1,0 0,0 0,.5','0,.5 .8,.5','0,.5 0,1 1,1'], F:['1,0 0,0 0,.5','0,.5 .8,.5','0,.5 0,1'],
 G:['1,0 0,0 0,.5','0,.5 0,1 1,1','1,1 1,.55 .5,.55'], H:['0,0 0,1','0,.5 1,.5','1,0 1,1'],
 I:['0,0 1,0','.5,0 .5,1','0,1 1,1'], J:['.3,0 1,0','1,0 1,1 0,1','0,1 0,.7'],
 K:['0,0 0,1','1,0 0,.55','.35,.35 1,1'], L:['0,0 0,.6','0,.6 0,1 1,1'],
 M:['0,1 0,0','0,0 .5,.5 1,0','1,0 1,1'], N:['0,1 0,0','0,0 1,1','1,1 1,0'],
 O:['.5,0 0,0 0,.6','0,.6 0,1 1,1 1,.4','1,.4 1,0 .5,0'], P:['0,1 0,0','0,0 1,0 1,.55 0,.55'],
 Q:['.5,0 0,0 0,1 .6,1','.6,1 1,1 1,0 .5,0','.55,.65 1.05,1.1'], R:['0,1 0,0','0,0 1,0 1,.5 0,.5','.45,.5 1,1'],
 S:['1,0 0,0 0,.3','0,.3 0,.5 1,.5 1,.7','1,.7 1,1 0,1'], T:['0,0 1,0','.5,0 .5,1'],
 U:['0,0 0,.6','0,.6 0,1 1,1 1,.6','1,.6 1,0'], V:['0,0 .5,1','.5,1 1,0'],
 W:['0,0 .15,1','.15,1 .5,.45 .85,1','.85,1 1,0'], X:['0,0 1,1','1,0 0,1'],
 Y:['0,0 .5,.5','1,0 .5,.5','.5,.5 .5,1'], Z:['0,0 1,0','1,0 0,1','0,1 1,1'],
};

// True circular pieces for ring letters (degrees, clockwise from 3 o'clock)
const RING: Record<string, [number, number][]> = {
  C: [[322, 215], [215, 145], [145, 38]],
  O: [[270, 150], [150, 30], [30, -90]],
};

type Pt = [number, number];
interface Piece { path: Path2D; start: Pt; next: Pt }

// Turn a skeleton string into a path with the chosen corner treatment
function piece(spec: string, w: number, ht: number, radius: number, curve: boolean, waist: number, top: number): Piece {
  const p = spec.split(" ").map((s) => {
    const [x, y] = s.split(",").map(Number);
    // Seeded proportions: where the middle sits, and how wide the upper half is
    const narrow = y <= 0.5 && x > 0.5 ? top : 1;
    return [(x * narrow - 0.5) * w, ((y === 0.5 ? waist : y) - 0.5) * ht] as Pt;
  });
  const length = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const toward = (a: Pt, b: Pt, d: number): Pt => {
    const t = d / length(a, b);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const path = new Path2D();
  path.moveTo(...p[0]);
  for (let i = 1; i < p.length - 1; i++) {
    // Same radius on both sides, so corners stay symmetrical
    const d = Math.min(
      radius,
      length(p[i], p[i - 1]) / (i === 1 ? 1 : 2),
      length(p[i], p[i + 1]) / (i === p.length - 2 ? 1 : 2),
    );
    const a = toward(p[i], p[i - 1], d);
    const b = toward(p[i], p[i + 1], d);
    path.lineTo(...a);
    if (curve) path.quadraticCurveTo(...p[i], ...b);
    else path.lineTo(...b);
  }
  path.lineTo(...p[p.length - 1]);
  return { path, start: p[0], next: p[1] };
}

function ringPiece([from, to]: [number, number], r: number): Piece {
  const rad = (d: number) => (d * Math.PI) / 180;
  const start: Pt = [r * Math.cos(rad(from)), r * Math.sin(rad(from))];
  const path = new Path2D();
  path.arc(0, 0, r, rad(from), rad(to), true);
  return { path, start, next: [start[0] + Math.sin(rad(from)), start[1] - Math.cos(rad(from))] };
}

// Notched badges, taken from the reference designs (392 unit artboard)
const BADGES = [
  "M180 62Q196 54 212 62L300 112Q318 122 318 142V166L310 176V218L318 228V250Q318 270 300 280L212 330Q196 338 180 330L92 280Q74 270 74 250V228L82 218V176L74 166V142Q74 122 92 112Z",
  "M135 72H258L310 124V140L300 150V240L310 250V268L258 320H135L82 268V250L92 240V150L82 140V124Z",
  "M196 60A136 136 0 1 1 195.9 60Z", // circle
  "M120 68H272Q324 68 324 120V272Q324 324 272 324H120Q68 324 68 272V120Q68 68 120 68Z", // rounded square
  "M78 70H314V206Q314 292 196 346Q78 292 78 206Z", // shield
  "M181 45Q196 30 211 45L347 181Q362 196 347 211L211 347Q196 362 181 347L45 211Q30 196 45 181Z", // diamond
];

function canvas(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const c = el.getContext("2d")!;
  c.scale(size / 392, size / 392);
  draw(c);
  return el;
}

export async function generateIconPng(
  storeName: string,
  brandColor: string,
  options: GenerateIconOptions = {},
): Promise<Blob> {
  const size = options.size ?? 1024;
  const next = rng(options.seed || storeName.trim().toLowerCase());
  const range = (a: number, b: number) => a + next() * (b - a);
  const pick = (n: number) => Math.floor(next() * n);
  const initial = storeName.trim().charAt(0).toUpperCase();
  const letter = initial.normalize("NFD").charAt(0);

  // ─── Seeded design ───
  const style = (["fold", "blocks", "capsule", "negative", "inline", "rails", "duo"] as const)[pick(7)];
  const geometry = pick(3); // 0 round, 1 chamfered, 2 crisp
  const none = BADGES.length;
  const badge = pick(style === "negative" ? none : none + 1); // none = no badge
  const accent = pick(3); // 0 none, 1 dot, 2 diamond cut
  const weight = range(42, 54);
  const w = range(122, 158);
  const ht = range(184, 204);
  const radius = [range(60, 90), range(32, 48), range(6, 16)][geometry];
  const gap = range(8, 13);
  const waist = range(0.42, 0.58);
  const top = "BEFKPRS".includes(letter) ? range(0.8, 1) : 1;
  const slant = [0, 0, -0.14][pick(3)];

  // ─── Colours from the brand hue ───
  const h = hue(brandColor);
  const tone = pick(3); // 0 ink, 1 cream, 2 deep brand
  const bg = [hsl(h, 32, 8), hsl(h, 28, 94), hsl(h, 70, 16)][tone];
  const plate = [hsl(h, 28, 17), hsl(h, 30, 87), hsl(h, 60, 23)][tone];
  const spread = [35, 140, 180, 220, 325][pick(5)] + range(-12, 12);
  const light = tone === 1 ? 40 : 60;
  const cols = [hsl(h, 82, light), hsl(h + spread, 84, light + 3), tone === 1 ? hsl(h, 25, 13) : hsl(h + spread / 2, 75, 68)];
  const shift = pick(3);

  const table = LETTERS[letter];
  const ring = geometry === 0 ? RING[letter] : undefined;
  const pieces: Piece[] = ring
    ? ring.map((a) => ringPiece(a, ht / 2))
    : (table ?? []).map((t) => piece(t, w, ht, radius, geometry === 0, waist, top));
  // The piece that sits on top: the stem, where a letter has one
  const hero = "BDKPR".includes(letter) ? 0 : letter === "Q" ? 2 : 1;

  // ─── Letter layer (transparent) ───
  const mark = canvas(size, (c) => {
    c.translate(196, 196);
    c.transform(1, 0, slant, 1, 0, 0);
    c.lineJoin = geometry === 0 ? "round" : "miter";
    if (!pieces.length) {
      c.fillStyle = cols[0];
      c.font = `bold 230px Georgia, serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(initial, 0, 10);
      return;
    }
    const order = pieces.map((_, i) => i);
    order.push(...order.splice(hero, 1));
    for (const i of order) {
      const { path, start, next: to } = pieces[i];
      const len = Math.hypot(to[0] - start[0], to[1] - start[1]) || 1;
      const ux = (to[0] - start[0]) / len;
      const uy = (to[1] - start[1]) / len;
      const stroke = (width: number, color: string | CanvasGradient) => {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke(path);
      };
      // A top stem ends flush with the arms that join it
      c.lineCap = i === hero && "BDKPR".includes(letter) ? "square" : "butt";
      if (style === "capsule" && i === hero) {
        c.lineCap = "round";
        c.globalCompositeOperation = "destination-out";
        stroke(weight + gap * 2, "#000");
        c.globalCompositeOperation = "source-over";
      }
      stroke(weight, style === "negative" ? "#000" : cols[(i + shift) % 3]);
      // Grooved, twin-rail and two-tone strips
      if (style === "inline" || style === "rails") {
        c.globalCompositeOperation = "destination-out";
        stroke(weight * (style === "inline" ? 0.18 : 0.4), "#000");
        c.globalCompositeOperation = "source-over";
      }
      if (style === "duo") stroke(weight * 0.42, cols[(i + shift + 1) % 3]);
      if (style === "fold" && i) {
        const shade = c.createLinearGradient(start[0], start[1], start[0] + ux * 46, start[1] + uy * 46);
        shade.addColorStop(0, "rgba(0,0,0,0.45)");
        shade.addColorStop(1, "rgba(0,0,0,0)");
        stroke(weight, shade);
      }
      if (style === "blocks" && i && i !== hero) {
        // Angled cut between neighbouring blocks
        const dx = (-uy + ux) * weight * 0.6;
        const dy = (ux + uy) * weight * 0.6;
        c.globalCompositeOperation = "destination-out";
        c.lineWidth = gap;
        c.strokeStyle = "#000";
        c.beginPath();
        c.moveTo(start[0] - dx, start[1] - dy);
        c.lineTo(start[0] + dx, start[1] + dy);
        c.stroke();
        c.globalCompositeOperation = "source-over";
      }
    }
    if (accent === 2 && style === "blocks" && table) {
      const { start, next: to } = pieces[hero];
      const x = (start[0] + to[0]) / 2;
      const y = (start[1] + to[1]) / 2;
      const d = weight * 0.26;
      c.globalCompositeOperation = "destination-out";
      c.beginPath();
      c.moveTo(x, y - d);
      c.lineTo(x + d, y);
      c.lineTo(x, y + d);
      c.lineTo(x - d, y);
      c.fill();
    }
  });

  // Room for the badge around the letter
  const fit = badge === none ? 1.05 : badge === 5 ? 0.66 : 0.74;
  const scaled = (c: CanvasRenderingContext2D, img: HTMLCanvasElement) => {
    const d = 392 * fit;
    c.drawImage(img, 196 - d / 2, 196 - d / 2, d, d);
  };

  const icon = canvas(size, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 392, 392);
    const glow = c.createRadialGradient(110, 80, 0, 110, 80, 370);
    glow.addColorStop(0, hsl(h, 80, 60, 0.2));
    glow.addColorStop(1, hsl(h, 80, 60, 0));
    c.fillStyle = glow;
    c.fillRect(0, 0, 392, 392);

    const px = size / 392;
    const shadow = (on: boolean) => {
      c.shadowColor = on ? "rgba(0,0,0,0.3)" : "transparent";
      c.shadowBlur = 20 * px;
      c.shadowOffsetY = 10 * px;
    };

    // Recolour a layer, keeping its shape
    const tint = (img: HTMLCanvasElement, color: string, mode: GlobalCompositeOperation) =>
      canvas(size, (m) => {
        m.drawImage(img, 0, 0, 392, 392);
        m.globalCompositeOperation = mode;
        m.fillStyle = color;
        m.fillRect(0, 0, 392, 392);
      });
    // Extruded side: darker copies stepped down and to the right, then the face
    const extrude = (img: HTMLCanvasElement, depth: number, draw: (i: HTMLCanvasElement) => void) => {
      const side = tint(img, "rgba(0,0,0,0.45)", "source-atop");
      shadow(true);
      c.save();
      c.translate(depth * 0.6, depth);
      draw(side);
      c.restore();
      shadow(false);
      for (let d = depth; d > 0; d -= 0.5) {
        c.save();
        c.translate(d * 0.6, d);
        draw(side);
        c.restore();
      }
      draw(img);
    };
    const whole = (img: HTMLCanvasElement) => c.drawImage(img, 0, 0, 392, 392);

    if (badge < none) {
      const shape = new Path2D(BADGES[badge]);
      const base = canvas(size, (m) => {
        m.fillStyle = style === "negative" ? cols[shift] : plate;
        m.fill(shape);
        const sheen = m.createLinearGradient(80, 60, 310, 330);
        sheen.addColorStop(0, "rgba(255,255,255,0.2)");
        sheen.addColorStop(0.55, "rgba(255,255,255,0)");
        sheen.addColorStop(1, "rgba(0,0,0,0.14)");
        m.fillStyle = sheen;
        m.fill(shape);
        m.strokeStyle = hsl(h, 85, 75, 0.55);
        m.lineWidth = 2;
        m.stroke(shape);
      });
      extrude(base, 11, whole);
    }

    // Bright top-left lip on the letter face
    const lip = canvas(size, (m) => {
      m.drawImage(tint(mark, "rgba(255,255,255,0.55)", "source-in"), 0, 0, 392, 392);
      m.globalCompositeOperation = "destination-out";
      m.drawImage(mark, 1.5, 2.5, 392, 392);
    });

    if (style === "negative") {
      // Letter punched out of the badge, with its lower lip catching the light
      c.save();
      c.translate(0, 2);
      scaled(c, tint(mark, "rgba(255,255,255,0.45)", "source-in"));
      c.restore();
      scaled(c, tint(mark, bg, "source-in"));
    } else {
      extrude(mark, badge === none ? 13 : 9, (img) => scaled(c, img));
      scaled(c, lip);
    }

    // Glossy bead with a soft glow: in the open side of the letter, or a corner
    const open = accent === 1 && style !== "negative" && "CGEFKL".includes(letter);
    const x = open ? 196 + (w / 2 + 10) * fit : next() < 0.5 ? 50 : 342;
    const y = open ? 196 : next() < 0.3 ? 342 : 50;
    const r = open ? weight * 0.36 * fit : range(14, 21);
    const beadHue = h + (next() < 0.5 ? 0 : spread);
    const bead = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
    bead.addColorStop(0, hsl(beadHue, 100, 92));
    bead.addColorStop(0.45, hsl(beadHue, 85, 60));
    bead.addColorStop(1, hsl(beadHue, 80, 28));
    c.shadowColor = hsl(beadHue, 90, 60, 0.8);
    c.shadowBlur = 18 * px;
    c.fillStyle = bead;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();

    // Sparkles and light dust around the edges
    c.fillStyle = hsl(h, 90, tone === 1 ? 55 : 86);
    const count = 5 + pick(5);
    for (let i = 0; i < count; i++) {
      const angle = ((i + range(0.1, 0.9)) / count) * Math.PI * 2;
      const dist = range(150, 180);
      const sx = 196 + Math.cos(angle) * dist;
      const sy = 196 + Math.sin(angle) * dist;
      if (Math.hypot(sx - x, sy - y) < r + 16) continue;
      const q = i % 3 === 2 ? range(2, 3) : range(6, 11);
      c.beginPath();
      if (i % 3 === 2) c.arc(sx, sy, q, 0, Math.PI * 2);
      else {
        c.moveTo(sx, sy - q);
        c.quadraticCurveTo(sx, sy, sx + q, sy);
        c.quadraticCurveTo(sx, sy, sx, sy + q);
        c.quadraticCurveTo(sx, sy, sx - q, sy);
        c.quadraticCurveTo(sx, sy, sx, sy - q);
      }
      c.fill();
    }
  });

  return new Promise((resolve, reject) => {
    icon.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to generate icon"));
    }, "image/png");
  });
}

/**
 * Generates a notification icon (96x96, white silhouette on transparent).
 */
export async function generateNotificationIcon(
  storeName: string,
): Promise<Blob> {
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, size, size);

  const initial = storeName.charAt(0).toUpperCase();
  const cx = size / 2;
  const cy = size / 2;

  ctx.font = `bold ${size * 0.6}px "Georgia", "Playfair Display", "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(initial, cx, cy);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to generate notification icon"));
      },
      "image/png",
      1.0,
    );
  });
}

// // src/lib/business-generator/logo/generator.ts

// /**
//  * Generates a premium PNG app icon.
//  * Style: Brand color background with 3D metallic serif letter,
//  * glowing metallic border ring, sparkles, floating orb, and light rays.
//  * Size: 1024×1024px
//  */
// interface GenerateIconOptions {
//   size?: number;
// }

// export async function generateIconPng(
//   storeName: string,
//   brandColor: string,
//   options: GenerateIconOptions = {},
// ): Promise<Blob> {
//   const size = options.size ?? 1024;
//   // Every hardcoded pixel value below was tuned for a 1024px canvas.
//   // SCALE lets the same drawing code run at any resolution (e.g. 192px
//   // for cheap live previews) without redrawing the whole thing by hand.
//   const SCALE = size / 1024;
//   const S = (value: number) => value * SCALE;
//   const canvas = document.createElement("canvas");
//   canvas.width = size;
//   canvas.height = size;
//   const ctx = canvas.getContext("2d")!;

//   // =============================
//   // Dynamic Color Utilities
//   // =============================

//   function hexToRgb(hex: string) {
//     const clean = hex.replace("#", "");
//     const bigint = parseInt(clean, 16);
//     return {
//       r: (bigint >> 16) & 255,
//       g: (bigint >> 8) & 255,
//       b: bigint & 255,
//     };
//   }

//   function rgbToHex(r: number, g: number, b: number) {
//     return (
//       "#" +
//       [r, g, b]
//         .map((x) => {
//           const hex = x.toString(16);
//           return hex.length === 1 ? "0" + hex : hex;
//         })
//         .join("")
//     );
//   }

//   function lighten(hex: string, amount: number = 20) {
//     const { r, g, b } = hexToRgb(hex);
//     return rgbToHex(
//       Math.min(255, r + amount),
//       Math.min(255, g + amount),
//       Math.min(255, b + amount),
//     );
//   }

//   function darken(hex: string, amount: number = 20) {
//     const { r, g, b } = hexToRgb(hex);
//     return rgbToHex(
//       Math.max(0, r - amount),
//       Math.max(0, g - amount),
//       Math.max(0, b - amount),
//     );
//   }

//   function rgba(hex: string, alpha: number) {
//     const { r, g, b } = hexToRgb(hex);
//     return `rgba(${r}, ${g}, ${b}, ${alpha})`;
//   }

//   // Derive a full metallic palette from brandColor
//   const lighter = lighten(brandColor, 80); // near-white highlight
//   const light = lighten(brandColor, 50); // bright metallic
//   const softer = lighten(brandColor, 25); // mid tone
//   const darker = darken(brandColor, 40); // deep metallic
//   const deepest = darken(brandColor, 80); // near-black shadow

//   const initial = storeName.charAt(0).toUpperCase();
//   const cx = size / 2;
//   const cy = size / 2;

//   // =============================
//   // STEP 1 — BRAND COLOR BACKGROUND
//   // ✅ Changed from black to brand color
//   // =============================

//   // Fill with brand color
//   ctx.fillStyle = brandColor;
//   ctx.fillRect(0, 0, size, size);

//   // Add subtle gradient overlay to background
//   const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.8);
//   bgGrad.addColorStop(0, rgba(lighter, 0.15));
//   bgGrad.addColorStop(0.5, rgba(brandColor, 0.1));
//   bgGrad.addColorStop(1, rgba(deepest, 0.3));

//   ctx.save();
//   ctx.fillStyle = bgGrad;
//   ctx.fillRect(0, 0, size, size);
//   ctx.restore();

//   // Outer ambient glow
//   const outerGlow = ctx.createRadialGradient(
//     cx,
//     cy + 60,
//     180,
//     cx,
//     cy + 60,
//     size * 0.72,
//   );
//   outerGlow.addColorStop(0, rgba(lighter, 0.3));
//   outerGlow.addColorStop(0.4, rgba(brandColor, 0.1));
//   outerGlow.addColorStop(1, rgba(deepest, 0));

//   ctx.save();
//   ctx.filter = `blur(${S(55)}px)`;
//   ctx.fillStyle = outerGlow;
//   ctx.fillRect(0, 0, size, size);
//   ctx.restore();

//   // Ground reflection glow beneath card
//   const groundGlow = ctx.createRadialGradient(
//     cx,
//     size * 0.89,
//     S(20),
//     cx,
//     size * 0.89,
//     S(260),
//   );
//   groundGlow.addColorStop(0, rgba(lighter, 0.3));
//   groundGlow.addColorStop(0.5, rgba(brandColor, 0.1));
//   groundGlow.addColorStop(1, rgba(brandColor, 0));

//   ctx.save();
//   ctx.filter = `blur(${S(40)}px)`;
//   ctx.fillStyle = groundGlow;
//   ctx.fillRect(0, 0, size, size);
//   ctx.restore();

//   // =============================
//   // STEP 2 — CARD SETUP
//   // =============================

//   const cardSize = S(700);
//   const cardX = cx - cardSize / 2;
//   const cardY = cy - cardSize / 2 - S(25);
//   const cardRadius = S(110);

//   ctx.save();
//   ctx.translate(cx, cy);
//   ctx.transform(1, -0.03, 0.02, 1.0, 0, 0);
//   ctx.translate(-cx, -cy);

//   // =============================
//   // STEP 3 — CARD SHADOW
//   // =============================

//   ctx.save();
//   ctx.shadowColor = rgba(deepest, 0.9);
//   ctx.shadowBlur = S(100);
//   ctx.shadowOffsetX = S(20);
//   ctx.shadowOffsetY = S(60);
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.fillStyle = darken(brandColor, 60);
//   ctx.fill();
//   ctx.restore();

//   // =============================
//   // STEP 4 — METALLIC BORDER RING
//   // =============================

//   ctx.save();
//   ctx.shadowColor = rgba(lighter, 0.6);
//   ctx.shadowBlur = S(60);
//   drawRoundedSquare(
//     ctx,
//     cardX - S(6),
//     cardY - S(6),
//     cardSize + S(12),
//     cardRadius + S(5),
//   );
//   ctx.strokeStyle = rgba(lighter, 0.5);
//   ctx.lineWidth = S(16);
//   ctx.stroke();
//   ctx.restore();

//   const ringGrad = ctx.createLinearGradient(
//     cardX,
//     cardY,
//     cardX + cardSize,
//     cardY + cardSize,
//   );
//   ringGrad.addColorStop(0, rgba(lighter, 0.98));
//   ringGrad.addColorStop(0.18, rgba(light, 0.92));
//   ringGrad.addColorStop(0.42, rgba(brandColor, 0.88));
//   ringGrad.addColorStop(0.62, rgba(softer, 0.92));
//   ringGrad.addColorStop(0.82, rgba(darker, 0.78));
//   ringGrad.addColorStop(1, rgba(lighter, 0.92));

//   ctx.save();
//   ctx.shadowColor = rgba(lighter, 0.3);
//   ctx.shadowBlur = S(18);
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.strokeStyle = ringGrad;
//   ctx.lineWidth = S(9);
//   ctx.stroke();
//   ctx.restore();

//   // =============================
//   // STEP 5 — FROSTED GLASS CARD FILL
//   // =============================

//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.fillStyle = "#F4F4F6";
//   ctx.fill();

//   const pearlGrad = ctx.createLinearGradient(
//     cardX,
//     cardY,
//     cardX + cardSize,
//     cardY + cardSize,
//   );
//   pearlGrad.addColorStop(0, "rgba(255,255,255,0.94)");
//   pearlGrad.addColorStop(0.3, "rgba(255,255,255,0.78)");
//   pearlGrad.addColorStop(0.65, rgba(lighter, 0.16));
//   pearlGrad.addColorStop(1, rgba(softer, 0.2));

//   ctx.save();
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();
//   ctx.fillStyle = pearlGrad;
//   ctx.fillRect(cardX, cardY, cardSize, cardSize);
//   ctx.restore();

//   // =============================
//   // STEP 6 — LIGHT RAYS
//   // =============================

//   ctx.save();
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();
//   ctx.globalCompositeOperation = "screen";

//   const rayOriginX = cx - S(25);
//   const rayOriginY = cy + S(35);
//   const rayAngles = [-58, -40, -22, -9, 4, 17, 32, 50];

//   for (const angle of rayAngles) {
//     ctx.save();
//     ctx.translate(rayOriginX, rayOriginY);
//     ctx.rotate((angle * Math.PI) / 180);

//     const rayLength = S(720);
//     const rayWidth = S(38 + Math.abs(angle) * 0.7);

//     const rayGrad = ctx.createLinearGradient(0, 0, 0, -rayLength);
//     rayGrad.addColorStop(0, rgba(lighter, 0.2));
//     rayGrad.addColorStop(0.3, rgba(lighter, 0.08));
//     rayGrad.addColorStop(1, "rgba(255,255,255,0)");

//     ctx.fillStyle = rayGrad;
//     ctx.filter = `blur(${S(9)}px)`;
//     ctx.beginPath();
//     ctx.moveTo(-rayWidth / 2, 0);
//     ctx.lineTo(rayWidth / 2, 0);
//     ctx.lineTo(rayWidth * 1.6, -rayLength);
//     ctx.lineTo(-rayWidth * 1.6, -rayLength);
//     ctx.closePath();
//     ctx.fill();
//     ctx.restore();
//   }

//   ctx.restore();

//   // =============================
//   // STEP 7 — 3D METALLIC SERIF LETTER
//   // =============================

//   ctx.save();
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();

//   ctx.font = `bold ${S(490)}px "Georgia", "Times New Roman", "Palatino Linotype", serif`;
//   ctx.textAlign = "center";
//   ctx.textBaseline = "middle";

//   const letterX = cx;
//   const letterY = cy + S(28);

//   // 3D Extrusion layers
//   const extrudeSteps = 32;
//   for (let d = extrudeSteps; d >= 1; d--) {
//     const t = d / extrudeSteps;
//     const offX = d * S(0.52);
//     const offY = d * S(0.72);

//     const r1 = hexToRgb(deepest);
//     const r2 = hexToRgb(darker);
//     const lerp = (a: number, b: number, v: number) =>
//       Math.round(a + (b - a) * v);
//     const extrudeColor = `rgb(${lerp(r1.r, r2.r, 1 - t)}, ${lerp(r1.g, r2.g, 1 - t)}, ${lerp(r1.b, r2.b, 1 - t)})`;

//     ctx.fillStyle = extrudeColor;
//     ctx.fillText(initial, letterX + offX, letterY + offY);
//   }

//   // Ambient glow halo behind letter
//   ctx.shadowColor = rgba(lighter, 0.4);
//   ctx.shadowBlur = S(65);
//   ctx.fillStyle = rgba(softer, 0.28);
//   ctx.fillText(initial, letterX, letterY);
//   ctx.shadowColor = "transparent";

//   // Main metallic letter face gradient
//   const metalGrad = ctx.createLinearGradient(
//     letterX - S(240),
//     letterY - S(255),
//     letterX + S(200),
//     letterY + S(255),
//   );
//   metalGrad.addColorStop(0, "#FFFFFF");
//   metalGrad.addColorStop(0.08, rgba(lighter, 0.97));
//   metalGrad.addColorStop(0.22, rgba(light, 0.95));
//   metalGrad.addColorStop(0.38, rgba(brandColor, 1.0));
//   metalGrad.addColorStop(0.52, rgba(softer, 0.95));
//   metalGrad.addColorStop(0.65, rgba(light, 0.9));
//   metalGrad.addColorStop(0.78, rgba(brandColor, 0.85));
//   metalGrad.addColorStop(0.9, rgba(darker, 0.9));
//   metalGrad.addColorStop(1, rgba(deepest, 0.8));

//   ctx.shadowColor = rgba(lighter, 0.3);
//   ctx.shadowBlur = S(28);
//   ctx.fillStyle = metalGrad;
//   ctx.fillText(initial, letterX, letterY);
//   ctx.shadowColor = "transparent";

//   // Specular highlight
//   ctx.save();
//   ctx.globalCompositeOperation = "screen";
//   ctx.filter = `blur(${S(1.2)}px)`;
//   ctx.fillStyle = rgba(lighter, 0.52);
//   ctx.fillText(initial, letterX - S(4), letterY - S(5));
//   ctx.restore();

//   // Glass shine streak
//   const shineGrad = ctx.createLinearGradient(
//     letterX - S(190),
//     letterY - S(210),
//     letterX + S(90),
//     letterY - S(20),
//   );
//   shineGrad.addColorStop(0, "rgba(255,255,255,0.30)");
//   shineGrad.addColorStop(0.4, "rgba(255,255,255,0.10)");
//   shineGrad.addColorStop(1, "rgba(255,255,255,0)");

//   ctx.save();
//   ctx.globalCompositeOperation = "screen";
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();
//   ctx.fillStyle = shineGrad;
//   ctx.beginPath();
//   ctx.ellipse(
//     letterX - S(55),
//     letterY - S(135),
//     S(205),
//     S(82),
//     -0.38,
//     0,
//     Math.PI * 2,
//   );
//   ctx.fill();
//   ctx.restore();

//   ctx.restore();

//   // =============================
//   // STEP 8 — FLOATING ORB
//   // =============================

//   ctx.save();

//   const orbX = cardX + cardSize * 0.79;
//   const orbY = cardY + cardSize * 0.18;
//   const orbR = S(50);

//   const orbAura = ctx.createRadialGradient(
//     orbX,
//     orbY,
//     orbR * 0.5,
//     orbX,
//     orbY,
//     orbR * 2.2,
//   );
//   orbAura.addColorStop(0, rgba(lighter, 0.42));
//   orbAura.addColorStop(0.5, rgba(lighter, 0.12));
//   orbAura.addColorStop(1, rgba(lighter, 0));

//   ctx.filter = `blur(${S(18)}px)`;
//   ctx.fillStyle = orbAura;
//   ctx.beginPath();
//   ctx.arc(orbX, orbY, orbR * 2.2, 0, Math.PI * 2);
//   ctx.fill();
//   ctx.filter = "none";

//   const orbGrad = ctx.createRadialGradient(
//     orbX - orbR * 0.3,
//     orbY - orbR * 0.35,
//     orbR * 0.05,
//     orbX,
//     orbY,
//     orbR,
//   );
//   orbGrad.addColorStop(0, rgba(lighter, 1.0));
//   orbGrad.addColorStop(0.22, rgba(light, 0.95));
//   orbGrad.addColorStop(0.5, rgba(brandColor, 1.0));
//   orbGrad.addColorStop(0.78, rgba(darker, 0.95));
//   orbGrad.addColorStop(1, rgba(deepest, 0.9));

//   ctx.shadowColor = rgba(lighter, 0.5);
//   ctx.shadowBlur = S(28);
//   ctx.beginPath();
//   ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
//   ctx.fillStyle = orbGrad;
//   ctx.fill();
//   ctx.shadowColor = "transparent";

//   // Orb specular highlight
//   ctx.save();
//   const specGrad = ctx.createRadialGradient(
//     orbX - orbR * 0.28,
//     orbY - orbR * 0.32,
//     0,
//     orbX - orbR * 0.28,
//     orbY - orbR * 0.32,
//     orbR * 0.38,
//   );
//   specGrad.addColorStop(0, "rgba(255,255,255,0.95)");
//   specGrad.addColorStop(1, "rgba(255,255,255,0)");
//   ctx.beginPath();
//   ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
//   ctx.clip();
//   ctx.fillStyle = specGrad;
//   ctx.fillRect(orbX - orbR, orbY - orbR, orbR * 2, orbR * 2);
//   ctx.restore();

//   ctx.restore();

//   // =============================
//   // STEP 9 — SPARKLE STAR BURSTS
//   // =============================

//   ctx.save();
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();

//   const sparklesInside = [
//     { x: cardX + cardSize * 0.11, y: cardY + cardSize * 0.21, r: S(14) },
//     { x: cardX + cardSize * 0.87, y: cardY + cardSize * 0.66, r: S(10) },
//     { x: cardX + cardSize * 0.74, y: cardY + cardSize * 0.83, r: S(8) },
//     { x: cardX + cardSize * 0.17, y: cardY + cardSize * 0.79, r: S(7) },
//     { x: cardX + cardSize * 0.56, y: cardY + cardSize * 0.09, r: S(6) },
//   ];
//   for (const s of sparklesInside) {
//     drawSparkle(ctx, s.x, s.y, s.r, rgba(lighter, 0.88));
//   }
//   ctx.restore();

//   // Outer sparkles
//   ctx.save();
//   const sparklesOutside = [
//     { x: cardX - S(38), y: cardY + cardSize * 0.44, r: S(11) },
//     { x: cardX + cardSize + S(32), y: cardY + cardSize * 0.28, r: S(9) },
//     { x: cardX + cardSize * 0.28, y: cardY + cardSize + S(28), r: S(7) },
//     { x: cardX + cardSize * 0.72, y: cardY + cardSize + S(20), r: S(6) },
//   ];
//   for (const s of sparklesOutside) {
//     drawSparkle(ctx, s.x, s.y, s.r, rgba(lighter, 0.8));
//   }
//   ctx.restore();

//   // =============================
//   // STEP 10 — CARD INNER VIGNETTE
//   // =============================

//   ctx.save();
//   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
//   ctx.clip();
//   const innerVig = ctx.createRadialGradient(
//     cx,
//     cy,
//     cardSize * 0.22,
//     cx,
//     cy,
//     cardSize * 0.62,
//   );
//   innerVig.addColorStop(0, "rgba(0,0,0,0)");
//   innerVig.addColorStop(1, "rgba(0,0,0,0.16)");
//   ctx.globalCompositeOperation = "multiply";
//   ctx.fillStyle = innerVig;
//   ctx.fillRect(cardX, cardY, cardSize, cardSize);
//   ctx.restore();

//   ctx.restore();

//   return new Promise((resolve, reject) => {
//     canvas.toBlob((blob) => {
//       if (blob) resolve(blob);
//       else reject(new Error("Failed to generate icon"));
//     }, "image/png");
//   });
// }

// // =============================
// // HELPER: Draw a 4-point star sparkle
// // =============================
// function drawSparkle(
//   ctx: CanvasRenderingContext2D,
//   x: number,
//   y: number,
//   r: number,
//   color: string,
// ) {
//   ctx.save();
//   ctx.translate(x, y);

//   const spGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
//   spGrad.addColorStop(0, color);
//   spGrad.addColorStop(1, "rgba(255,255,255,0)");

//   ctx.shadowColor = color;
//   ctx.shadowBlur = r * 2.5;

//   for (let rot = 0; rot < 2; rot++) {
//     ctx.save();
//     ctx.rotate((rot * Math.PI) / 4);
//     ctx.fillStyle = spGrad;
//     ctx.beginPath();
//     ctx.moveTo(0, -r * 2.5);
//     ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r * 2.5, 0);
//     ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r * 2.5);
//     ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r * 2.5, 0);
//     ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r * 2.5);
//     ctx.closePath();
//     ctx.fill();
//     ctx.restore();
//   }

//   ctx.restore();
// }

// /**
//  * Helper: Draws a rounded square path on the canvas.
//  */
// function drawRoundedSquare(
//   ctx: CanvasRenderingContext2D,
//   x: number,
//   y: number,
//   size: number,
//   radius: number,
// ) {
//   ctx.beginPath();
//   ctx.moveTo(x + radius, y);
//   ctx.lineTo(x + size - radius, y);
//   ctx.quadraticCurveTo(x + size, y, x + size, y + radius);
//   ctx.lineTo(x + size, y + size - radius);
//   ctx.quadraticCurveTo(x + size, y + size, x + size - radius, y + size);
//   ctx.lineTo(x + radius, y + size);
//   ctx.quadraticCurveTo(x, y + size, x, y + size - radius);
//   ctx.lineTo(x, y + radius);
//   ctx.quadraticCurveTo(x, y, x + radius, y);
//   ctx.closePath();
// }

// /**
//  * Generates a notification icon (96x96, white silhouette on transparent).
//  */
// export async function generateNotificationIcon(
//   storeName: string,
// ): Promise<Blob> {
//   const size = 96;
//   const canvas = document.createElement("canvas");
//   canvas.width = size;
//   canvas.height = size;
//   const ctx = canvas.getContext("2d")!;

//   ctx.clearRect(0, 0, size, size);

//   const initial = storeName.charAt(0).toUpperCase();
//   const cx = size / 2;
//   const cy = size / 2;

//   ctx.font = `bold ${size * 0.6}px "Georgia", "Playfair Display", "Times New Roman", serif`;
//   ctx.textAlign = "center";
//   ctx.textBaseline = "middle";

//   ctx.fillStyle = "#FFFFFF";
//   ctx.fillText(initial, cx, cy);

//   return new Promise((resolve, reject) => {
//     canvas.toBlob(
//       (blob) => {
//         if (blob) resolve(blob);
//         else reject(new Error("Failed to generate notification icon"));
//       },
//       "image/png",
//       1.0,
//     );
//   });
// }

// // // src/lib/business-generator/logo/generator.ts

// // /**
// //  * Generates a premium PNG app icon.
// //  * Style: Brand color background with 3D metallic serif letter,
// //  * glowing metallic border ring, sparkles, floating orb, and light rays.
// //  * Size: 1024×1024px
// //  */
// // export async function generateIconPng(
// //   storeName: string,
// //   brandColor: string,
// // ): Promise<Blob> {
// //   const size = 1024;
// //   const canvas = document.createElement("canvas");
// //   canvas.width = size;
// //   canvas.height = size;
// //   const ctx = canvas.getContext("2d")!;

// //   // =============================
// //   // Dynamic Color Utilities
// //   // =============================

// //   function hexToRgb(hex: string) {
// //     const clean = hex.replace('#', '');
// //     const bigint = parseInt(clean, 16);
// //     return {
// //       r: (bigint >> 16) & 255,
// //       g: (bigint >> 8) & 255,
// //       b: bigint & 255,
// //     };
// //   }

// //   function rgbToHex(r: number, g: number, b: number) {
// //     return '#' + [r, g, b].map((x) => {
// //       const hex = x.toString(16);
// //       return hex.length === 1 ? '0' + hex : hex;
// //     }).join('');
// //   }

// //   function lighten(hex: string, amount: number = 20) {
// //     const { r, g, b } = hexToRgb(hex);
// //     return rgbToHex(
// //       Math.min(255, r + amount),
// //       Math.min(255, g + amount),
// //       Math.min(255, b + amount)
// //     );
// //   }

// //   function darken(hex: string, amount: number = 20) {
// //     const { r, g, b } = hexToRgb(hex);
// //     return rgbToHex(
// //       Math.max(0, r - amount),
// //       Math.max(0, g - amount),
// //       Math.max(0, b - amount)
// //     );
// //   }

// //   function rgba(hex: string, alpha: number) {
// //     const { r, g, b } = hexToRgb(hex);
// //     return `rgba(${r}, ${g}, ${b}, ${alpha})`;
// //   }

// //   // Derive a full metallic palette from brandColor
// //   const lighter  = lighten(brandColor, 80);  // near-white highlight
// //   const light    = lighten(brandColor, 50);  // bright metallic
// //   const softer   = lighten(brandColor, 25);  // mid tone
// //   const darker   = darken(brandColor, 40);   // deep metallic
// //   const deepest  = darken(brandColor, 80);   // near-black shadow

// //   const initial = storeName.charAt(0).toUpperCase();
// //   const cx = size / 2;
// //   const cy = size / 2;

// //   // =============================
// //   // STEP 1 — BRAND COLOR BACKGROUND
// //   // ✅ Changed from black to brand color
// //   // =============================

// //   // Fill with brand color
// //   ctx.fillStyle = brandColor;
// //   ctx.fillRect(0, 0, size, size);

// //   // Add subtle gradient overlay to background
// //   const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.8);
// //   bgGrad.addColorStop(0,   rgba(lighter, 0.15));
// //   bgGrad.addColorStop(0.5, rgba(brandColor, 0.1));
// //   bgGrad.addColorStop(1,   rgba(deepest, 0.3));

// //   ctx.save();
// //   ctx.fillStyle = bgGrad;
// //   ctx.fillRect(0, 0, size, size);
// //   ctx.restore();

// //   // Outer ambient glow
// //   const outerGlow = ctx.createRadialGradient(cx, cy + 60, 180, cx, cy + 60, size * 0.72);
// //   outerGlow.addColorStop(0,   rgba(lighter, 0.3));
// //   outerGlow.addColorStop(0.4, rgba(brandColor, 0.1));
// //   outerGlow.addColorStop(1,   rgba(deepest, 0));

// //   ctx.save();
// //   ctx.filter = 'blur(55px)';
// //   ctx.fillStyle = outerGlow;
// //   ctx.fillRect(0, 0, size, size);
// //   ctx.restore();

// //   // Ground reflection glow beneath card
// //   const groundGlow = ctx.createRadialGradient(cx, size * 0.89, 20, cx, size * 0.89, 260);
// //   groundGlow.addColorStop(0,   rgba(lighter, 0.3));
// //   groundGlow.addColorStop(0.5, rgba(brandColor, 0.1));
// //   groundGlow.addColorStop(1,   rgba(brandColor, 0));

// //   ctx.save();
// //   ctx.filter = 'blur(40px)';
// //   ctx.fillStyle = groundGlow;
// //   ctx.fillRect(0, 0, size, size);
// //   ctx.restore();

// //   // =============================
// //   // STEP 2 — CARD SETUP
// //   // =============================

// //   const cardSize   = 700;
// //   const cardX      = cx - cardSize / 2;
// //   const cardY      = cy - cardSize / 2 - 25;
// //   const cardRadius = 110;

// //   ctx.save();
// //   ctx.translate(cx, cy);
// //   ctx.transform(1, -0.03, 0.02, 1.0, 0, 0);
// //   ctx.translate(-cx, -cy);

// //   // =============================
// //   // STEP 3 — CARD SHADOW
// //   // =============================

// //   ctx.save();
// //   ctx.shadowColor   = rgba(deepest, 0.9);
// //   ctx.shadowBlur    = 100;
// //   ctx.shadowOffsetX = 20;
// //   ctx.shadowOffsetY = 60;
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.fillStyle = darken(brandColor, 60);
// //   ctx.fill();
// //   ctx.restore();

// //   // =============================
// //   // STEP 4 — METALLIC BORDER RING
// //   // =============================

// //   ctx.save();
// //   ctx.shadowColor = rgba(lighter, 0.6);
// //   ctx.shadowBlur  = 60;
// //   drawRoundedSquare(ctx, cardX - 6, cardY - 6, cardSize + 12, cardRadius + 5);
// //   ctx.strokeStyle = rgba(lighter, 0.5);
// //   ctx.lineWidth   = 16;
// //   ctx.stroke();
// //   ctx.restore();

// //   const ringGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardSize, cardY + cardSize);
// //   ringGrad.addColorStop(0,    rgba(lighter,    0.98));
// //   ringGrad.addColorStop(0.18, rgba(light,      0.92));
// //   ringGrad.addColorStop(0.42, rgba(brandColor, 0.88));
// //   ringGrad.addColorStop(0.62, rgba(softer,     0.92));
// //   ringGrad.addColorStop(0.82, rgba(darker,     0.78));
// //   ringGrad.addColorStop(1,    rgba(lighter,    0.92));

// //   ctx.save();
// //   ctx.shadowColor = rgba(lighter, 0.3);
// //   ctx.shadowBlur  = 18;
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.strokeStyle = ringGrad;
// //   ctx.lineWidth   = 9;
// //   ctx.stroke();
// //   ctx.restore();

// //   // =============================
// //   // STEP 5 — FROSTED GLASS CARD FILL
// //   // =============================

// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.fillStyle = '#F4F4F6';
// //   ctx.fill();

// //   const pearlGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardSize, cardY + cardSize);
// //   pearlGrad.addColorStop(0,    'rgba(255,255,255,0.94)');
// //   pearlGrad.addColorStop(0.3,  'rgba(255,255,255,0.78)');
// //   pearlGrad.addColorStop(0.65, rgba(lighter, 0.16));
// //   pearlGrad.addColorStop(1,    rgba(softer,  0.20));

// //   ctx.save();
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();
// //   ctx.fillStyle = pearlGrad;
// //   ctx.fillRect(cardX, cardY, cardSize, cardSize);
// //   ctx.restore();

// //   // =============================
// //   // STEP 6 — LIGHT RAYS
// //   // =============================

// //   ctx.save();
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();
// //   ctx.globalCompositeOperation = 'screen';

// //   const rayOriginX = cx - 25;
// //   const rayOriginY = cy + 35;
// //   const rayAngles  = [-58, -40, -22, -9, 4, 17, 32, 50];

// //   for (const angle of rayAngles) {
// //     ctx.save();
// //     ctx.translate(rayOriginX, rayOriginY);
// //     ctx.rotate((angle * Math.PI) / 180);

// //     const rayLength = 720;
// //     const rayWidth  = 38 + Math.abs(angle) * 0.7;

// //     const rayGrad = ctx.createLinearGradient(0, 0, 0, -rayLength);
// //     rayGrad.addColorStop(0,   rgba(lighter, 0.20));
// //     rayGrad.addColorStop(0.3, rgba(lighter, 0.08));
// //     rayGrad.addColorStop(1,   'rgba(255,255,255,0)');

// //     ctx.fillStyle = rayGrad;
// //     ctx.filter    = 'blur(9px)';
// //     ctx.beginPath();
// //     ctx.moveTo(-rayWidth / 2, 0);
// //     ctx.lineTo(rayWidth / 2, 0);
// //     ctx.lineTo(rayWidth * 1.6, -rayLength);
// //     ctx.lineTo(-rayWidth * 1.6, -rayLength);
// //     ctx.closePath();
// //     ctx.fill();
// //     ctx.restore();
// //   }

// //   ctx.restore();

// //   // =============================
// //   // STEP 7 — 3D METALLIC SERIF LETTER
// //   // =============================

// //   ctx.save();
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();

// //   ctx.font         = `bold 490px "Georgia", "Times New Roman", "Palatino Linotype", serif`;
// //   ctx.textAlign    = 'center';
// //   ctx.textBaseline = 'middle';

// //   const letterX = cx;
// //   const letterY = cy + 28;

// //   // 3D Extrusion layers
// //   const extrudeSteps = 32;
// //   for (let d = extrudeSteps; d >= 1; d--) {
// //     const t    = d / extrudeSteps;
// //     const offX = d * 0.52;
// //     const offY = d * 0.72;

// //     const r1 = hexToRgb(deepest);
// //     const r2 = hexToRgb(darker);
// //     const lerp = (a: number, b: number, v: number) => Math.round(a + (b - a) * v);
// //     const extrudeColor = `rgb(${lerp(r1.r, r2.r, 1 - t)}, ${lerp(r1.g, r2.g, 1 - t)}, ${lerp(r1.b, r2.b, 1 - t)})`;

// //     ctx.fillStyle = extrudeColor;
// //     ctx.fillText(initial, letterX + offX, letterY + offY);
// //   }

// //   // Ambient glow halo behind letter
// //   ctx.shadowColor = rgba(lighter, 0.4);
// //   ctx.shadowBlur  = 65;
// //   ctx.fillStyle   = rgba(softer, 0.28);
// //   ctx.fillText(initial, letterX, letterY);
// //   ctx.shadowColor = 'transparent';

// //   // Main metallic letter face gradient
// //   const metalGrad = ctx.createLinearGradient(
// //     letterX - 240, letterY - 255,
// //     letterX + 200, letterY + 255
// //   );
// //   metalGrad.addColorStop(0,    '#FFFFFF');
// //   metalGrad.addColorStop(0.08, rgba(lighter,    0.97));
// //   metalGrad.addColorStop(0.22, rgba(light,      0.95));
// //   metalGrad.addColorStop(0.38, rgba(brandColor, 1.0));
// //   metalGrad.addColorStop(0.52, rgba(softer,     0.95));
// //   metalGrad.addColorStop(0.65, rgba(light,      0.9));
// //   metalGrad.addColorStop(0.78, rgba(brandColor, 0.85));
// //   metalGrad.addColorStop(0.9,  rgba(darker,     0.9));
// //   metalGrad.addColorStop(1,    rgba(deepest,    0.8));

// //   ctx.shadowColor = rgba(lighter, 0.3);
// //   ctx.shadowBlur  = 28;
// //   ctx.fillStyle   = metalGrad;
// //   ctx.fillText(initial, letterX, letterY);
// //   ctx.shadowColor = 'transparent';

// //   // Specular highlight
// //   ctx.save();
// //   ctx.globalCompositeOperation = 'screen';
// //   ctx.filter    = 'blur(1.2px)';
// //   ctx.fillStyle = rgba(lighter, 0.52);
// //   ctx.fillText(initial, letterX - 4, letterY - 5);
// //   ctx.restore();

// //   // Glass shine streak
// //   const shineGrad = ctx.createLinearGradient(letterX - 190, letterY - 210, letterX + 90, letterY - 20);
// //   shineGrad.addColorStop(0,   'rgba(255,255,255,0.30)');
// //   shineGrad.addColorStop(0.4, 'rgba(255,255,255,0.10)');
// //   shineGrad.addColorStop(1,   'rgba(255,255,255,0)');

// //   ctx.save();
// //   ctx.globalCompositeOperation = 'screen';
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();
// //   ctx.fillStyle = shineGrad;
// //   ctx.beginPath();
// //   ctx.ellipse(letterX - 55, letterY - 135, 205, 82, -0.38, 0, Math.PI * 2);
// //   ctx.fill();
// //   ctx.restore();

// //   ctx.restore();

// //   // =============================
// //   // STEP 8 — FLOATING ORB
// //   // =============================

// //   ctx.save();

// //   const orbX = cardX + cardSize * 0.79;
// //   const orbY = cardY + cardSize * 0.18;
// //   const orbR = 50;

// //   const orbAura = ctx.createRadialGradient(orbX, orbY, orbR * 0.5, orbX, orbY, orbR * 2.2);
// //   orbAura.addColorStop(0,   rgba(lighter, 0.42));
// //   orbAura.addColorStop(0.5, rgba(lighter, 0.12));
// //   orbAura.addColorStop(1,   rgba(lighter, 0));

// //   ctx.filter = 'blur(18px)';
// //   ctx.fillStyle = orbAura;
// //   ctx.beginPath();
// //   ctx.arc(orbX, orbY, orbR * 2.2, 0, Math.PI * 2);
// //   ctx.fill();
// //   ctx.filter = 'none';

// //   const orbGrad = ctx.createRadialGradient(
// //     orbX - orbR * 0.30, orbY - orbR * 0.35, orbR * 0.05,
// //     orbX,               orbY,               orbR
// //   );
// //   orbGrad.addColorStop(0,    rgba(lighter,    1.0));
// //   orbGrad.addColorStop(0.22, rgba(light,      0.95));
// //   orbGrad.addColorStop(0.5,  rgba(brandColor, 1.0));
// //   orbGrad.addColorStop(0.78, rgba(darker,     0.95));
// //   orbGrad.addColorStop(1,    rgba(deepest,    0.9));

// //   ctx.shadowColor = rgba(lighter, 0.5);
// //   ctx.shadowBlur  = 28;
// //   ctx.beginPath();
// //   ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
// //   ctx.fillStyle = orbGrad;
// //   ctx.fill();
// //   ctx.shadowColor = 'transparent';

// //   // Orb specular highlight
// //   ctx.save();
// //   const specGrad = ctx.createRadialGradient(
// //     orbX - orbR * 0.28, orbY - orbR * 0.32, 0,
// //     orbX - orbR * 0.28, orbY - orbR * 0.32, orbR * 0.38
// //   );
// //   specGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
// //   specGrad.addColorStop(1, 'rgba(255,255,255,0)');
// //   ctx.beginPath();
// //   ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
// //   ctx.clip();
// //   ctx.fillStyle = specGrad;
// //   ctx.fillRect(orbX - orbR, orbY - orbR, orbR * 2, orbR * 2);
// //   ctx.restore();

// //   ctx.restore();

// //   // =============================
// //   // STEP 9 — SPARKLE STAR BURSTS
// //   // =============================

// //   ctx.save();
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();

// //   const sparklesInside = [
// //     { x: cardX + cardSize * 0.11, y: cardY + cardSize * 0.21, r: 14 },
// //     { x: cardX + cardSize * 0.87, y: cardY + cardSize * 0.66, r: 10 },
// //     { x: cardX + cardSize * 0.74, y: cardY + cardSize * 0.83, r: 8  },
// //     { x: cardX + cardSize * 0.17, y: cardY + cardSize * 0.79, r: 7  },
// //     { x: cardX + cardSize * 0.56, y: cardY + cardSize * 0.09, r: 6  },
// //   ];
// //   for (const s of sparklesInside) {
// //     drawSparkle(ctx, s.x, s.y, s.r, rgba(lighter, 0.88));
// //   }
// //   ctx.restore();

// //   // Outer sparkles
// //   ctx.save();
// //   const sparklesOutside = [
// //     { x: cardX - 38,              y: cardY + cardSize * 0.44, r: 11 },
// //     { x: cardX + cardSize + 32,   y: cardY + cardSize * 0.28, r: 9  },
// //     { x: cardX + cardSize * 0.28, y: cardY + cardSize + 28,   r: 7  },
// //     { x: cardX + cardSize * 0.72, y: cardY + cardSize + 20,   r: 6  },
// //   ];
// //   for (const s of sparklesOutside) {
// //     drawSparkle(ctx, s.x, s.y, s.r, rgba(lighter, 0.8));
// //   }
// //   ctx.restore();

// //   // =============================
// //   // STEP 10 — CARD INNER VIGNETTE
// //   // =============================

// //   ctx.save();
// //   drawRoundedSquare(ctx, cardX, cardY, cardSize, cardRadius);
// //   ctx.clip();
// //   const innerVig = ctx.createRadialGradient(cx, cy, cardSize * 0.22, cx, cy, cardSize * 0.62);
// //   innerVig.addColorStop(0, 'rgba(0,0,0,0)');
// //   innerVig.addColorStop(1, 'rgba(0,0,0,0.16)');
// //   ctx.globalCompositeOperation = 'multiply';
// //   ctx.fillStyle = innerVig;
// //   ctx.fillRect(cardX, cardY, cardSize, cardSize);
// //   ctx.restore();

// //   ctx.restore();

// //   return new Promise((resolve, reject) => {
// //     canvas.toBlob(
// //       (blob) => {
// //         if (blob) resolve(blob);
// //         else reject(new Error("Failed to generate icon"));
// //       },
// //       "image/png",
// //       1.0,
// //     );
// //   });
// // }

// // // =============================
// // // HELPER: Draw a 4-point star sparkle
// // // =============================
// // function drawSparkle(
// //   ctx: CanvasRenderingContext2D,
// //   x: number,
// //   y: number,
// //   r: number,
// //   color: string,
// // ) {
// //   ctx.save();
// //   ctx.translate(x, y);

// //   const spGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
// //   spGrad.addColorStop(0, color);
// //   spGrad.addColorStop(1, 'rgba(255,255,255,0)');

// //   ctx.shadowColor = color;
// //   ctx.shadowBlur  = r * 2.5;

// //   for (let rot = 0; rot < 2; rot++) {
// //     ctx.save();
// //     ctx.rotate((rot * Math.PI) / 4);
// //     ctx.fillStyle = spGrad;
// //     ctx.beginPath();
// //     ctx.moveTo(0, -r * 2.5);
// //     ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r * 2.5, 0);
// //     ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r * 2.5);
// //     ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r * 2.5, 0);
// //     ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r * 2.5);
// //     ctx.closePath();
// //     ctx.fill();
// //     ctx.restore();
// //   }

// //   ctx.restore();
// // }

// // /**
// //  * Helper: Draws a rounded square path on the canvas.
// //  */
// // function drawRoundedSquare(
// //   ctx: CanvasRenderingContext2D,
// //   x: number,
// //   y: number,
// //   size: number,
// //   radius: number,
// // ) {
// //   ctx.beginPath();
// //   ctx.moveTo(x + radius, y);
// //   ctx.lineTo(x + size - radius, y);
// //   ctx.quadraticCurveTo(x + size, y, x + size, y + radius);
// //   ctx.lineTo(x + size, y + size - radius);
// //   ctx.quadraticCurveTo(x + size, y + size, x + size - radius, y + size);
// //   ctx.lineTo(x + radius, y + size);
// //   ctx.quadraticCurveTo(x, y + size, x, y + size - radius);
// //   ctx.lineTo(x, y + radius);
// //   ctx.quadraticCurveTo(x, y, x + radius, y);
// //   ctx.closePath();
// // }

// // /**
// //  * Generates a notification icon (96x96, white silhouette on transparent).
// //  */
// // export async function generateNotificationIcon(
// //   storeName: string,
// // ): Promise<Blob> {
// //   const size = 96;
// //   const canvas = document.createElement("canvas");
// //   canvas.width = size;
// //   canvas.height = size;
// //   const ctx = canvas.getContext("2d")!;

// //   ctx.clearRect(0, 0, size, size);

// //   const initial = storeName.charAt(0).toUpperCase();
// //   const cx = size / 2;
// //   const cy = size / 2;

// //   ctx.font = `bold ${size * 0.6}px "Georgia", "Playfair Display", "Times New Roman", serif`;
// //   ctx.textAlign = "center";
// //   ctx.textBaseline = "middle";

// //   ctx.fillStyle = "#FFFFFF";
// //   ctx.fillText(initial, cx, cy);

// //   return new Promise((resolve, reject) => {
// //     canvas.toBlob(
// //       (blob) => {
// //         if (blob) resolve(blob);
// //         else reject(new Error("Failed to generate notification icon"));
// //       },
// //       "image/png",
// //       1.0,
// //     );
// //   });
// // }
