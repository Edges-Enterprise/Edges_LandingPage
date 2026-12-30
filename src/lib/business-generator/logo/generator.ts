// src/lib/business-generator/logo/generator.ts

/**
 * Premium monogram app icon, unique per store.
 * A letter is built from separate pieces; one "hero" piece sits on top and cuts
 * an even gap into the others. A seed (store slug) decides geometry, layout,
 * finish and colour harmony; brandColor decides the hue.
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
function blueprint(letter: string, j: number): string[] | undefined {
  const pt = (deg: number) =>
    `${(125 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(125 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  const arc = (from: number, to: number) => `M${pt(from)}A125 125 0 0 0 ${pt(to)}`;
  const ring = [arc(325, 215 + j), arc(215 + j, 145 - j), arc(145 - j, 35)];
  const o = [arc(270 + j * 3, 150 + j * 3), arc(150 + j * 3, 30 + j * 3), arc(30 + j * 3, -90 + j * 3)];
  const stem = "M-80 -125V125";
  const bowl = "M-80 -125H15A68 68 0 0 1 15 11H-80";
  const map: Record<string, string[]> = {
    A: ["M-105 125L0 -125", "M-55 40H55", "M0 -125L105 125"],
    B: ["M-80 -125H10A62 62 0 0 1 10 -1H-80", stem, "M-80 0H25A62.5 62.5 0 0 1 25 125H-80"],
    C: ring,
    D: ["M-80 -125H-20C60 -125 100 -75 100 0", stem, "M100 0C100 75 60 125 -20 125H-80"],
    E: ["M85 -125H-80V0", "M-80 0H55", "M-80 0V125H85"],
    F: ["M85 -125H-80V0", "M-80 0H55", "M-80 0V125"],
    G: [ring[0], ring[1], `${arc(145 - j, 0)}H15`],
    H: [stem, "M-80 0H80", "M80 -125V125"],
    I: ["M-90 -125H90", "M0 -125V125", "M-90 125H90"],
    J: ["M-45 -125H70", "M70 -125V50", "M70 50C70 150 -75 150 -75 50"],
    K: ["M80 -125L-80 25", stem, "M-20 -30L90 125"],
    L: ["M-70 -125V20", "M-70 20V125H85"],
    M: ["M-110 125V-125", "M-110 -125L0 30L110 -125", "M110 -125V125"],
    N: ["M-85 125V-125", "M-85 -125L85 125", "M85 125V-125"],
    O: o,
    P: [bowl, stem],
    Q: [...o, "M35 45L125 135"],
    R: [bowl, stem, "M0 11L85 125"],
    S: [
      "M90 -82C60 -138 -90 -140 -90 -65",
      "M-90 -65C-90 -5 90 5 90 65",
      "M90 65C90 140 -60 138 -90 82",
    ],
    T: ["M-100 -125H0", "M0 -125V125", "M0 -125H100"],
    U: ["M-85 -125V40", "M-85 40C-85 153 85 153 85 40", "M85 40V-125"],
    V: ["M-105 -125L0 125", "M0 125L105 -125"],
    W: ["M-125 -125L-65 125", "M-65 125L0 -50L65 125", "M65 125L125 -125"],
    X: ["M-90 -125L90 125", "M90 -125L-90 125"],
    Y: ["M-95 -125L0 0", "M0 0V125", "M95 -125L0 0"],
    Z: ["M-85 -125H85", "M85 -125L-85 125", "M-85 125H85"],
  };
  return map[letter];
}

function layer(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const c = el.getContext("2d")!;
  c.scale(size / 1000, size / 1000);
  draw(c);
  return el;
}

function plate(shape: number, r: number) {
  const p = new Path2D();
  if (shape === 0) p.roundRect(500 - r, 500 - r, r * 2, r * 2, r * 0.36);
  else if (shape === 1) p.arc(500, 500, r * 1.06, 0, Math.PI * 2);
  else {
    const n = shape === 2 ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (n === 8 ? Math.PI / 8 : -Math.PI / 2);
      p.lineTo(500 + Math.cos(a) * r * 1.12, 500 + Math.sin(a) * r * 1.12);
    }
    p.closePath();
  }
  return p;
}

export async function generateIconPng(
  storeName: string,
  brandColor: string,
  options: GenerateIconOptions = {},
): Promise<Blob> {
  const size = options.size ?? 1024;
  const k = size / 1000;
  const next = rng(options.seed || storeName.trim().toLowerCase());
  const range = (a: number, b: number) => a + next() * (b - a);
  const pick = (n: number) => Math.floor(next() * n);

  const initial = storeName.trim().charAt(0).toUpperCase();
  const letter = initial.normalize("NFD").charAt(0);

  // ─── Seeded design decisions ───
  const layout = ["tile", "badge", "open", "emblem"][pick(4)];
  const finish = ["depth", "ribbon", "swiss"][pick(3)];
  const shape = pick(4);
  const dark = next() < 0.5;
  // How the letter itself is built: this changes its shape, not just its colour
  const build = ["capsule", "inline", "outline", "stripes", "stencil", "dots", "mosaic", "nib", "serif"][pick(9)];
  const slant = [0, 0, -0.18, 0.12][pick(4)];
  const width = build === "nib" ? range(20, 28) : ["inline", "outline", "stripes"].includes(build) ? range(62, 74) : range(42, 70);
  const gap = range(12, 22);
  const stretch = range(0.82, 1.12);
  const jitter = range(-12, 12);
  const scale = layout === "open" ? range(1.55, 1.75) : range(1.2, 1.35);

  // ─── Colour harmony from the brand hue ───
  const h = hue(brandColor);
  const spread = [28, 150, 180, 210, 330][pick(5)] + range(-10, 10);
  const bg = dark ? hsl(h, 38, range(7, 13)) : hsl(h, 30, range(92, 96));
  const card = dark ? hsl(h, 30, 18) : hsl(h, 45, 99);
  const L = dark ? 62 : 40;
  const emblem = layout === "emblem";
  const colors = [hsl(h, 72, L), hsl(h + spread, 80, L + 6), dark ? hsl(h - 28, 65, 74) : hsl(h, 35, 14)];
  const solid = hsl(h, 70, 46);
  const under = emblem ? solid : layout === "open" ? bg : card;

  const pieces = blueprint(letter, jitter);
  // The hero must not break the letter: any piece of a ring letter, else piece 1
  const hero = letter === "Q" ? 3 : letter === "J" ? 2 : "COGU".includes(letter) ? pick(3) : 1;
  const shift = pick(3);

  // ─── The letter, on its own transparent layer ───
  const place = (c: CanvasRenderingContext2D) => {
    c.translate(500, 500);
    c.transform(scale * stretch, 0, slant * scale, scale, 0, 0);
  };
  const ink = (i: number) => (emblem ? "#fff" : colors[(i + shift) % 3]);

  // One piece, drawn in the chosen construction on its own layer
  const piece = (path: Path2D, i: number) =>
    layer(size, (c) => {
      place(c);
      c.strokeStyle = ink(i);
      c.lineJoin = "round";
      c.lineCap = i === hero || build === "dots" ? "round" : "butt";
      const stroke = (w: number, mode: GlobalCompositeOperation = "source-over") => {
        c.globalCompositeOperation = mode;
        c.lineWidth = w;
        c.stroke(path);
      };
      if (build === "dots") {
        c.setLineDash([0, width * 0.92]);
        stroke(width * 0.82);
      } else if (build === "stencil") {
        c.lineCap = "butt";
        c.setLineDash([width * 1.5, gap]);
        stroke(width);
      } else if (build === "nib") {
        // Broad-nib calligraphy: thick and thin strokes
        for (let d = -28; d <= 28; d += 2) {
          c.save();
          c.translate(d * 0.8, -d * 0.6);
          stroke(width);
          c.restore();
        }
      } else {
        stroke(width);
        if (build === "inline") stroke(width * 0.22, "destination-out");
        if (build === "outline") stroke(width - 22, "destination-out");
        if (build === "stripes") {
          stroke(width * 0.66, "destination-out");
          stroke(width * 0.26);
        }
      }
    });

  let mark = layer(size, (c) => {
    if (!pieces || build === "serif") {
      place(c);
      const fill = c.createLinearGradient(0, -140, 0, 140);
      fill.addColorStop(0.5, ink(0));
      fill.addColorStop(0.5, ink(1));
      c.fillStyle = fill;
      c.font = `${next() < 0.5 ? "italic " : ""}bold 330px Georgia, "Times New Roman", serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(initial, 0, 14);
      return;
    }
    const order = pieces.map((_, i) => i).filter((i) => i !== hero).concat(hero);
    for (const i of order) {
      const path = new Path2D(pieces[i]);
      if (i === hero) {
        // Concentric cut around the hero piece
        c.save();
        place(c);
        c.globalCompositeOperation = "destination-out";
        c.lineWidth = width + gap * 2;
        c.lineCap = c.lineJoin = "round";
        c.stroke(path);
        c.restore();
      }
      if (finish === "ribbon") {
        c.shadowColor = "rgba(0,0,0,0.4)";
        c.shadowBlur = 22 * k;
      }
      c.drawImage(piece(path, i), 0, 0, 1000, 1000);
    }
  });

  // Mosaic: rebuild the letter from small tiles, circles or diamonds
  if (build === "mosaic") {
    const n = 34;
    const cell = 1000 / n;
    const small = document.createElement("canvas");
    small.width = small.height = n;
    const sc = small.getContext("2d")!;
    sc.drawImage(mark, 0, 0, n, n);
    const data = sc.getImageData(0, 0, n, n).data;
    const tile = pick(3);
    mark = layer(size, (c) => {
      for (let i = 0; i < n * n; i++) {
        const [r, g, b, alpha] = data.slice(i * 4, i * 4 + 4);
        if (alpha < 110) continue;
        const x = ((i % n) + 0.5) * cell;
        const y = (Math.floor(i / n) + 0.5) * cell;
        const h2 = cell * 0.44;
        c.fillStyle = `rgb(${r},${g},${b})`;
        c.beginPath();
        if (tile === 0) c.roundRect(x - h2, y - h2, h2 * 2, h2 * 2, 6);
        else if (tile === 1) c.arc(x, y, h2, 0, Math.PI * 2);
        else {
          c.moveTo(x, y - cell * 0.58);
          c.lineTo(x + cell * 0.58, y);
          c.lineTo(x, y + cell * 0.58);
          c.lineTo(x - cell * 0.58, y);
        }
        c.fill();
      }
    });
  }

  const silhouette = (color: string) =>
    layer(size, (c) => {
      c.drawImage(mark, 0, 0, 1000, 1000);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = color;
      c.fillRect(0, 0, 1000, 1000);
    });

  const icon = layer(size, (c) => {
    // Background with a soft light from the top left
    c.fillStyle = bg;
    c.fillRect(0, 0, 1000, 1000);
    const light = c.createRadialGradient(280, 200, 0, 280, 200, 900);
    light.addColorStop(0, hsl(h, 80, dark ? 45 : 80, 0.35));
    light.addColorStop(1, hsl(h, 80, 50, 0));
    c.fillStyle = light;
    c.fillRect(0, 0, 1000, 1000);

    if (layout !== "open") {
      const p = plate(shape, emblem ? 345 : 335);
      c.save();
      c.shadowColor = "rgba(0,0,0,0.35)";
      c.shadowBlur = 55 * k;
      c.shadowOffsetY = 24 * k;
      c.fillStyle = under;
      c.fill(p);
      c.restore();
      const sheen = c.createLinearGradient(200, 150, 800, 850);
      sheen.addColorStop(0, "rgba(255,255,255,0.18)");
      sheen.addColorStop(0.5, "rgba(255,255,255,0)");
      sheen.addColorStop(1, "rgba(0,0,0,0.1)");
      c.fillStyle = sheen;
      c.fill(p);
      c.strokeStyle = hsl(h, 65, 70, 0.55);
      c.lineWidth = 6;
      c.stroke(p);
    }

    // Extrusion
    if (finish === "depth") {
      const side = silhouette(hsl(h, 55, dark || emblem ? 16 : 22));
      for (let d = 18; d > 0; d--) c.drawImage(side, d * 0.7, d, 1000, 1000);
    }

    // Face with drop shadow
    c.save();
    if (finish !== "swiss") {
      c.shadowColor = "rgba(0,0,0,0.3)";
      c.shadowBlur = 26 * k;
      c.shadowOffsetY = 14 * k;
    }
    c.drawImage(mark, 0, 0, 1000, 1000);
    c.restore();

    // Bevel highlight and gloss, limited to the letter
    if (finish !== "swiss") {
      const bevel = layer(size, (b) => {
        b.drawImage(silhouette("rgba(255,255,255,0.5)"), 0, 0, 1000, 1000);
        b.globalCompositeOperation = "destination-out";
        b.drawImage(mark, 3, 5, 1000, 1000);
      });
      c.drawImage(bevel, 0, 0, 1000, 1000);
      const gloss = layer(size, (g) => {
        const grad = g.createLinearGradient(300, 250, 700, 750);
        grad.addColorStop(0, "rgba(255,255,255,0.28)");
        grad.addColorStop(0.55, "rgba(255,255,255,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.18)");
        g.fillStyle = grad;
        g.fillRect(0, 0, 1000, 1000);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(mark, 0, 0, 1000, 1000);
      });
      c.drawImage(gloss, 0, 0, 1000, 1000);
    }

    // Accent orb in a free corner
    const a = (-Math.PI / 4) + pick(4) * (Math.PI / 2) + range(-0.15, 0.15);
    const x = 500 + Math.cos(a) * 315;
    const y = 500 + Math.sin(a) * 315;
    const r = range(22, 36);
    const orb = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
    orb.addColorStop(0, hsl(h + spread, 90, 86));
    orb.addColorStop(1, hsl(h + spread, 75, 45));
    c.save();
    c.shadowColor = hsl(h + spread, 90, 55, 0.7);
    c.shadowBlur = 30 * k;
    c.fillStyle = orb;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Sparkles near the edges
    const sparkles = 2 + pick(5);
    for (let i = 0; i < sparkles; i++) {
      const t = range(0, Math.PI * 2);
      const d = range(390, 460);
      drawSparkle(c, 500 + Math.cos(t) * d, 500 + Math.sin(t) * d, range(7, 15), hsl(h, 90, dark ? 82 : 55));
    }
  });

  return new Promise((resolve, reject) => {
    icon.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to generate icon"));
    }, "image/png");
  });
}

function drawSparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r * 1.8);
  c.quadraticCurveTo(x, y, x + r * 1.8, y);
  c.quadraticCurveTo(x, y, x, y + r * 1.8);
  c.quadraticCurveTo(x, y, x - r * 1.8, y);
  c.quadraticCurveTo(x, y, x, y - r * 1.8);
  c.fill();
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
