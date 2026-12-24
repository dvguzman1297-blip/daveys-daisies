"use client";

import type { BouquetFlower, FlowerId, LetterTheme, VaseStyle } from "@/types/bouquet";

export interface KeepsakeInput {
  to: string;
  from: string;
  message: string;
  theme: LetterTheme;
  flowers: BouquetFlower[];
  vase: VaseStyle;
}

const THEME = {
  parchment: { bg: "#f6ecd6", border: "#e6d6b3", text: "#3b3530", soft: "#6b625a", line: "rgba(0,0,0,0.07)" },
  blush: { bg: "#fdf0f1", border: "#f3bfc8", text: "#3b3530", soft: "#6b625a", line: "rgba(0,0,0,0.07)" },
  midnight: { bg: "#23264a", border: "#3a3f6b", text: "#fbf7ee", soft: "rgba(251,247,238,0.7)", line: "rgba(255,255,255,0.1)" },
} as const;

const W = 1080;
const PAD = 60;
const CARD_W = W - PAD * 2;
const CARD_PAD = 64;
const FONT_SIZE = 46;
const LINE_H = 64;
const MAX_H = 16000; // stay under browsers' canvas limits

/** Resolves a next/font CSS variable (e.g. "--font-caveat") to a usable font-family. */
const family = (cssVar: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim() || fallback;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
        continue;
      }
      if (line) lines.push(line);
      // A single word wider than the card (a long URL, say) is broken by character.
      let rest = word;
      while (ctx.measureText(rest).width > maxWidth) {
        let n = rest.length;
        while (n > 1 && ctx.measureText(rest.slice(0, n)).width > maxWidth) n--;
        lines.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

async function bouquetImage(flowers: BouquetFlower[], vase: VaseStyle): Promise<HTMLImageElement> {
  const [{ renderToStaticMarkup }, { createElement }, { StaticBouquet }] = await Promise.all([
    import("react-dom/server"),
    import("react"),
    import("@/components/StaticBouquet"),
  ]);
  // Padded viewBox so flower heads near the edge aren't clipped. Rendering the <svg> itself
  // (not just its children) lets React treat tags like radialGradient as SVG.
  const svg = renderToStaticMarkup(
    createElement(
      "svg",
      { xmlns: "http://www.w3.org/2000/svg", viewBox: "-20 40 440 460", width: 880, height: 920 },
      createElement(StaticBouquet, { flowers, vase }),
    ),
  );
  return svgImage(svg);
}

/** Loads SVG markup as an image that can be drawn onto a canvas. */
async function svgImage(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Draws the bouquet and letter together as one PNG, for keeping. */
export async function renderKeepsake(input: KeepsakeInput): Promise<Blob> {
  const t = THEME[input.theme];
  const hand = family("--font-caveat", "cursive");
  const display = family("--font-fraunces", "Georgia, serif");
  const sans = family("--font-nunito", "system-ui, sans-serif");
  await Promise.all([
    document.fonts.load(`${FONT_SIZE}px ${hand}`),
    document.fonts.load(`600 60px ${display}`),
    document.fonts.load(`700 24px ${sans}`),
  ]);
  const bouquet = await bouquetImage(input.flowers, input.vase);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");

  // Lay out the letter first, so we know how tall the page must be.
  ctx.font = `${FONT_SIZE}px ${hand}`;
  const maxLines = Math.floor((MAX_H - 1900) / LINE_H);
  let lines = wrap(ctx, input.message.trim(), CARD_W - CARD_PAD * 2);
  if (lines.length > maxLines) lines = [...lines.slice(0, maxLines - 1), "…"];

  const bouquetW = 840;
  const bouquetH = bouquetW * (920 / 880);
  const cardTop = PAD + bouquetH + 30;
  const bodyTop = cardTop + CARD_PAD + 110;
  const cardH = 110 + CARD_PAD * 2 + lines.length * LINE_H + 40 + 2 * LINE_H;
  canvas.width = W;
  canvas.height = Math.ceil(cardTop + cardH + PAD + 40);

  // Page
  ctx.fillStyle = "#fbf7ee";
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.drawImage(bouquet, (W - bouquetW) / 2, PAD, bouquetW, bouquetH);

  // Letter card
  ctx.beginPath();
  ctx.roundRect(PAD, cardTop, CARD_W, cardH, 48);
  ctx.fillStyle = t.bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.border;
  ctx.stroke();

  const x = PAD + CARD_PAD;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = t.soft;
  ctx.font = `700 24px ${sans}`;
  ctx.letterSpacing = "4px";
  ctx.fillText("DEAR", x, cardTop + CARD_PAD + 24);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = t.text;
  ctx.font = `600 60px ${display}`;
  ctx.fillText(`${input.to},`, x, cardTop + CARD_PAD + 90, CARD_W - CARD_PAD * 2);

  ctx.font = `${FONT_SIZE}px ${hand}`;
  lines.forEach((line, i) => {
    const y = bodyTop + i * LINE_H + 40;
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 14);
    ctx.lineTo(x + CARD_W - CARD_PAD * 2, y + 14);
    ctx.stroke();
    ctx.fillStyle = t.text;
    ctx.fillText(line, x, y);
  });

  const signY = bodyTop + lines.length * LINE_H + 40 + LINE_H;
  ctx.textAlign = "right";
  ctx.fillStyle = t.soft;
  ctx.fillText("With love,", PAD + CARD_W - CARD_PAD, signY);
  ctx.fillStyle = t.text;
  ctx.fillText(input.from, PAD + CARD_W - CARD_PAD, signY + LINE_H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#6b625a";
  ctx.font = `700 24px ${sans}`;
  ctx.fillText("Sent with Davey's Daisies", W / 2, canvas.height - 40);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png"),
  );
}

async function qrImage(url: string): Promise<HTMLImageElement> {
  const [{ renderToStaticMarkup }, { createElement }, { QRCodeSVG }] = await Promise.all([
    import("react-dom/server"),
    import("react"),
    import("qrcode.react"),
  ]);
  // A two-module quiet zone, dark on white: what phone cameras need to read it at a glance.
  const svg = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: url,
      size: 600,
      level: "M",
      marginSize: 2,
      bgColor: "#ffffff",
      fgColor: "#2f2a26",
      xmlns: "http://www.w3.org/2000/svg",
    }),
  );
  return svgImage(svg);
}

async function flowerImage(id: FlowerId): Promise<HTMLImageElement> {
  const [{ renderToStaticMarkup }, { createElement }, { FlowerDefs, FlowerHead }] = await Promise.all([
    import("react-dom/server"),
    import("react"),
    import("@/components/flowers/FlowerArt"),
  ]);
  const svg = renderToStaticMarkup(
    createElement(
      "svg",
      { xmlns: "http://www.w3.org/2000/svg", viewBox: "-45 -45 90 90", width: 360, height: 360 },
      createElement(FlowerDefs),
      createElement(FlowerHead, { id }),
    ),
  );
  return svgImage(svg);
}

/**
 * A postage stamp with perforated edges: a white sheet with half-circles punched
 * along every side. It's cut on its own canvas, so the punches never go through the card.
 */
function drawStamp(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, art: HTMLImageElement, sans: string) {
  const hole = 7;
  const step = 20;
  const stamp = document.createElement("canvas");
  stamp.width = w;
  stamp.height = h;
  const s = stamp.getContext("2d");
  if (!s) return;
  s.fillStyle = "#ffffff";
  s.fillRect(0, 0, w, h);
  s.globalCompositeOperation = "destination-out";
  s.beginPath();
  for (let i = step / 2; i < w; i += step) {
    s.moveTo(i + hole, 0);
    s.arc(i, 0, hole, 0, Math.PI * 2);
    s.moveTo(i + hole, h);
    s.arc(i, h, hole, 0, Math.PI * 2);
  }
  for (let j = step / 2; j < h; j += step) {
    s.moveTo(hole, j);
    s.arc(0, j, hole, 0, Math.PI * 2);
    s.moveTo(w + hole, j);
    s.arc(w, j, hole, 0, Math.PI * 2);
  }
  s.fill();
  s.globalCompositeOperation = "source-over";

  const inset = 16;
  const innerW = w - inset * 2;
  s.fillStyle = "#f4e3e6";
  s.fillRect(inset, inset, innerW, h - inset * 2);
  s.strokeStyle = "#e3b9c2";
  s.lineWidth = 2;
  s.strokeRect(inset, inset, innerW, h - inset * 2);
  const size = innerW - 20;
  s.drawImage(art, (w - size) / 2, inset + 8, size, size);
  s.fillStyle = "#a8506a";
  s.font = `800 14px ${sans}`;
  s.letterSpacing = "2px";
  s.textAlign = "center";
  s.fillText("DAVEY'S DAISIES", w / 2, h - inset - 14, innerW - 16);

  ctx.save();
  ctx.shadowColor = "rgba(59,53,48,0.18)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(stamp, x, y);
  ctx.restore();
}

/** A postmark: two rings with words around the top and the date in the middle, and wavy cancellation lines trailing left. */
function drawPostmark(ctx: CanvasRenderingContext2D, cx: number, cy: number, sans: string, date: string) {
  ctx.save();
  ctx.strokeStyle = "rgba(90,82,75,0.5)";
  ctx.fillStyle = "rgba(90,82,75,0.6)";
  ctx.translate(cx, cy);
  ctx.rotate(-0.2);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Lettering round the band between the rings, centred over the top.
  ctx.font = `800 15px ${sans}`;
  const text = "SENT WITH LOVE";
  const r = 58;
  const spacing = 3;
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) / r;
  let angle = -Math.PI / 2 - total / 2;
  ctx.textAlign = "center";
  [...text].forEach((ch, i) => {
    const step = widths[i] / r;
    ctx.save();
    ctx.rotate(angle + step / 2 + Math.PI / 2);
    ctx.fillText(ch, 0, -r);
    ctx.restore();
    angle += step;
  });

  const [day, month, year] = date.split(" ");
  ctx.font = `800 22px ${sans}`;
  ctx.fillText(`${day} ${month}`, 0, 2);
  ctx.font = `800 17px ${sans}`;
  ctx.fillText(year, 0, 24);

  ctx.lineWidth = 3.5;
  for (let k = 0; k < 4; k++) {
    const yy = -36 + k * 24;
    ctx.beginPath();
    for (let xx = -260; xx <= -88; xx += 4) {
      const py = yy + Math.sin(xx / 13) * 6;
      if (xx === -260) ctx.moveTo(xx, py);
      else ctx.lineTo(xx, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Card stock with a warm vignette, a red-and-blue airmail border, and a fine rule inside it. */
function drawCard(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = "#fbf6ec";
  ctx.fillRect(0, 0, W, H);
  const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62);
  vignette.addColorStop(0, "rgba(255,255,255,0)");
  vignette.addColorStop(1, "rgba(196,170,130,0.18)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const band = 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.rect(band, band, W - band * 2, H - band * 2);
  ctx.clip("evenodd");
  ctx.translate(W / 2, H / 2);
  ctx.rotate(Math.PI / 4);
  const reach = W + H;
  for (let x = -reach; x < reach; x += 88) {
    ctx.fillStyle = "#c8453e";
    ctx.fillRect(x, -reach, 22, reach * 2);
    ctx.fillStyle = "#2f4a7a";
    ctx.fillRect(x + 44, -reach, 22, reach * 2);
  }
  ctx.restore();

  ctx.strokeStyle = "#e6d8bf";
  ctx.lineWidth = 3;
  ctx.strokeRect(band + 16, band + 16, W - (band + 16) * 2, H - (band + 16) * 2);
}

/** A strip of washi tape: translucent, with a fine stripe and torn, zigzag ends. */
function drawTape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  const teeth = 6;
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= teeth; i++) ctx.lineTo(w / 2 + (i % 2 ? -5 : 0), -h / 2 + (h * i) / teeth);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? 5 : 0), -h / 2 + (h * i) / teeth);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.78;
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  for (let sx = -w; sx < w; sx += 14) {
    ctx.beginPath();
    ctx.moveTo(sx, -h);
    ctx.lineTo(sx + h * 1.2, h);
    ctx.stroke();
  }
  ctx.restore();
}

/** A single loose petal, lit from the upper left. */
function drawPetal(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.shadowColor = "rgba(59,53,48,0.16)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.7, -size * 0.7, size * 0.6, size * 0.6, 0, size);
  ctx.bezierCurveTo(-size * 0.6, size * 0.6, -size * 0.7, -size * 0.7, 0, -size);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-size * 0.18, -size * 0.3, size * 0.14, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const PETAL_COLORS = ["#f3bfc8", "#ffffff", "#f7d9a8", "#e48a9b", "#fbe3e7"];

/** Petals scattered round a point, at fixed offsets (fractions of the spread) so every card is the same. */
function scatterPetals(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  const spots: [number, number, number, number][] = [
    [-1.02, -0.86, 0.6, 1],
    [-0.94, 0.7, 2.1, 0.8],
    [1.04, -0.62, -0.9, 0.9],
    [0.98, 0.9, 1.3, 1.1],
    [-1.08, 0.02, -0.4, 0.7],
    [0.9, 0.18, 2.6, 0.75],
  ];
  spots.forEach(([fx, fy, rot, s], i) => drawPetal(ctx, cx + fx * rx, cy + fy * ry, rot, 20 * s, PETAL_COLORS[i % PETAL_COLORS.length]));
}

/**
 * The bouquet as an instant photo print, tilted and taped to the card: a white
 * frame, the bouquet on a soft blush backdrop, and a dedication handwritten
 * across the wide bottom margin.
 */
function drawPhoto(
  ctx: CanvasRenderingContext2D,
  o: {
    cx: number;
    cy: number;
    pw: number;
    ph: number;
    rot: number;
    bouquet: HTMLImageElement;
    /** Handwritten across the wide bottom margin, followed by a little heart. */
    caption: string;
    hand: string;
    /** Where the tape goes: across both top corners, or one strip across the top centre. */
    tape: "corners" | "centre";
  },
) {
  const side = 30;
  const bottom = 104;
  const ow = o.pw + side * 2;
  const oh = o.ph + side + bottom;
  ctx.save();
  ctx.translate(o.cx, o.cy);
  ctx.rotate(o.rot);
  ctx.save();
  ctx.shadowColor = "rgba(59,53,48,0.22)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-ow / 2, -oh / 2, ow, oh);
  ctx.restore();

  const px = -ow / 2 + side;
  const py = -oh / 2 + side;
  const backdrop = ctx.createRadialGradient(0, py + o.ph * 0.52, 20, 0, py + o.ph * 0.52, o.ph * 0.7);
  backdrop.addColorStop(0, "#fbe7ea");
  backdrop.addColorStop(1, "#f4ead9");
  ctx.fillStyle = backdrop;
  ctx.fillRect(px, py, o.pw, o.ph);
  const scale = Math.min(o.pw / 880, o.ph / 920) * 1.02;
  const bw = 880 * scale;
  const bh = 920 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, o.pw, o.ph);
  ctx.clip();
  ctx.drawImage(o.bouquet, -bw / 2, py + (o.ph - bh) / 2 + 6, bw, bh);
  ctx.restore();
  // a faint inner edge, where the print meets the frame
  ctx.strokeStyle = "rgba(59,53,48,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, o.pw, o.ph);

  ctx.fillStyle = "#5b524a";
  ctx.font = `52px ${o.hand}`;
  ctx.textAlign = "center";
  // Centre the words and the heart together; a long name is squeezed to fit rather than cut off.
  const heart = 34;
  const max = o.pw - heart;
  const width = Math.min(ctx.measureText(o.caption).width, max);
  const ty = py + o.ph + bottom * 0.62;
  ctx.fillText(o.caption, -heart / 2, ty, max);
  drawHeart(ctx, -heart / 2 + width / 2 + 24, ty - 13, 13, "#c9566e");
  ctx.restore();

  // Tape, placed in the photo's own tilt.
  const cos = Math.cos(o.rot);
  const sin = Math.sin(o.rot);
  const at = (dx: number, dy: number): [number, number] => [o.cx + dx * cos - dy * sin, o.cy + dx * sin + dy * cos];
  if (o.tape === "corners") {
    drawTape(ctx, ...at(-ow / 2 + 34, -oh / 2 + 6), 170, 48, o.rot - 0.72, "#b9cbb0");
    drawTape(ctx, ...at(ow / 2 - 34, -oh / 2 + 6), 170, 48, o.rot + 0.72, "#f3bfc8");
  } else {
    drawTape(ctx, ...at(0, -oh / 2 + 4), 200, 52, o.rot + 0.05, "#f3bfc8");
  }
  return { ow, oh };
}

/** A small heart, drawn as if by hand: slightly tilted, with a lighter dab where it catches the light. */
function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.18);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.95);
  ctx.bezierCurveTo(-size * 1.35, size * 0.1, -size * 0.95, -size * 1.05, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 0.95, -size * 1.05, size * 1.35, size * 0.1, 0, size * 0.95);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(-size * 0.45, -size * 0.3, size * 0.18, size * 0.28, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Ruled "To" and "From" lines, like the address side of a card. */
function drawAddress(ctx: CanvasRenderingContext2D, x: number, right: number, y: number, gap: number, to: string, from: string, sans: string, hand: string) {
  ([["TO", to], ["FROM", from]] as const).forEach(([label, value], i) => {
    const ly = y + i * gap;
    ctx.strokeStyle = "#ddcfb6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, ly + 18);
    ctx.lineTo(right, ly + 18);
    ctx.stroke();
    ctx.fillStyle = "#8a7f74";
    ctx.font = `800 24px ${sans}`;
    ctx.letterSpacing = "4px";
    ctx.textAlign = "left";
    ctx.fillText(label, x, ly);
    ctx.letterSpacing = "0px";
    if (value) {
      ctx.fillStyle = "#3b3530";
      ctx.font = `64px ${hand}`;
      ctx.fillText(value, x + 110, ly + 4, right - x - 110);
    }
  });
}

/** The QR code on a white card, with the modules kept crisp. */
function drawQr(ctx: CanvasRenderingContext2D, qr: HTMLImageElement, x: number, y: number, size: number) {
  ctx.save();
  ctx.shadowColor = "rgba(59,53,48,0.14)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, size + 32, size + 32, 24);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, x + 16, y + 16, size, size);
  ctx.imageSmoothingEnabled = true;
}

/** A small "POSTCARD" mark, as printed on the back of real ones. */
function drawHeader(ctx: CanvasRenderingContext2D, x: number, y: number, display: string, sans: string) {
  ctx.fillStyle = "#6b625a";
  ctx.font = `600 40px ${display}`;
  ctx.letterSpacing = "12px";
  ctx.textAlign = "left";
  ctx.fillText("POSTCARD", x, y);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "#a8506a";
  ctx.font = `800 18px ${sans}`;
  ctx.letterSpacing = "3px";
  ctx.fillText("FLOWERS BY POST", x + 2, y + 34);
  ctx.letterSpacing = "0px";
}

export type PostcardOrientation = "portrait" | "landscape";

export interface PostcardInput {
  flowers: BouquetFlower[];
  vase: VaseStyle;
  /** Recipient's name, for the "To" line. Optional: the card still reads without it. */
  to: string;
  /** How the letter is signed (already the nickname when sending anonymously). */
  from: string;
  /** The bouquet's link, which the QR code opens. */
  url: string;
  orientation: PostcardOrientation;
}

/** The caption is deliberately generic: the letter itself stays private, behind the link. */
export const POSTCARD_CAPTION = "A little bouquet, just for you.";

/**
 * The bouquet as a postcard, to share as an image: portrait is 1080×1920 (9:16,
 * a full phone screen or a Story), landscape a 6×4 card at 300 dpi (1800×1200).
 * The bouquet is a taped-on photo
 * print; the other side carries a stamp and dated postmark, a generic caption,
 * who it's to and from, and a QR code that opens the link.
 */
export async function renderPostcard(input: PostcardInput): Promise<Blob> {
  const portrait = input.orientation === "portrait";
  const W = portrait ? 1080 : 1800;
  const H = portrait ? 1920 : 1200;
  const hand = family("--font-caveat", "cursive");
  const display = family("--font-fraunces", "Georgia, serif");
  const sans = family("--font-nunito", "system-ui, sans-serif");
  await Promise.all([
    document.fonts.load(`96px ${hand}`),
    document.fonts.load(`600 44px ${display}`),
    document.fonts.load(`700 28px ${sans}`),
    document.fonts.load(`800 19px ${sans}`),
  ]);

  const [bouquet, qr, daisy] = await Promise.all([bouquetImage(input.flowers, input.vase), qrImage(input.url), flowerImage("daisy")]);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  drawCard(ctx, W, H);
  const to = input.to.trim();
  const from = input.from.trim();
  // Written on the photo like a dedication; with no name, the date instead, as people write on prints.
  const dedication = to
    ? `For ${to}`
    : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  if (portrait) {
    // 9:16, a full phone screen (and a Story). Everything stays inside the frame's rule at H - 36.
    const left = 84;
    const right = W - 84;
    drawHeader(ctx, left, 136, display, sans);
    drawStamp(ctx, right - 170, 72, 170, 204, daisy, sans);
    drawPostmark(ctx, right - 200, 236, sans, date);

    const photo = { cx: W / 2, cy: 836, pw: 720, ph: 780, rot: -0.035 };
    scatterPetals(ctx, photo.cx, photo.cy, 430, 470);
    drawPhoto(ctx, { ...photo, bouquet, caption: dedication, hand, tape: "centre" });

    ctx.fillStyle = "#3b3530";
    ctx.font = `80px ${hand}`;
    ctx.textAlign = "center";
    ctx.fillText(POSTCARD_CAPTION, W / 2, 1410, right - left);

    ctx.save();
    ctx.strokeStyle = "#d6c6aa";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.setLineDash([1, 12]);
    ctx.beginPath();
    ctx.moveTo(left, 1494);
    ctx.lineTo(right, 1494);
    ctx.stroke();
    ctx.restore();

    const qrSize = 290;
    const qrX = right - qrSize - 32;
    const qrY = 1546;
    drawQr(ctx, qr, qrX, qrY, qrSize);
    const textRight = qrX - 36;
    drawAddress(ctx, left, textRight, 1610, 90, to, from, sans, hand);
    ctx.textAlign = "left";
    ctx.fillStyle = "#3b3530";
    ctx.font = `600 36px ${display}`;
    ctx.fillText("Scan to open your bouquet", left, 1778, textRight - left);
    ctx.fillStyle = "#6b625a";
    ctx.font = `600 24px ${sans}`;
    ctx.fillText("and read the letter tucked inside.", left, 1814, textRight - left);
    ctx.fillStyle = "#a8506a";
    ctx.font = `800 22px ${sans}`;
    ctx.fillText("Sent with Davey's Daisies", left, 1856, textRight - left);
  } else {
    const photo = { cx: 500, cy: 600, pw: 740, ph: 720, rot: -0.04 };
    scatterPetals(ctx, photo.cx, photo.cy, 450, 470);
    drawPhoto(ctx, { ...photo, bouquet, caption: dedication, hand, tape: "corners" });

    ctx.save();
    ctx.strokeStyle = "#d6c6aa";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.setLineDash([1, 12]);
    ctx.beginPath();
    ctx.moveTo(1010, 110);
    ctx.lineTo(1010, H - 110);
    ctx.stroke();
    ctx.restore();

    const left = 1070;
    const right = W - 96;
    drawHeader(ctx, left, 140, display, sans);
    drawStamp(ctx, right - 180, 76, 180, 216, daisy, sans);
    drawPostmark(ctx, right - 214, 250, sans, date);

    ctx.fillStyle = "#3b3530";
    ctx.font = `88px ${hand}`;
    ctx.textAlign = "left";
    const [first, ...rest] = POSTCARD_CAPTION.split(", ");
    ctx.fillText(`${first},`, left, 430, right - left);
    ctx.fillText(rest.join(", "), left, 522, right - left);

    drawAddress(ctx, left, right, 612, 84, to, from, sans, hand);

    const qrSize = 290;
    const qrTop = 778;
    drawQr(ctx, qr, left, qrTop, qrSize);
    const tx = left + qrSize + 66;
    const textW = right - tx;
    ctx.textAlign = "left";
    ctx.fillStyle = "#3b3530";
    ctx.font = `600 42px ${display}`;
    ctx.fillText("Scan to open", tx, qrTop + 82, textW);
    ctx.fillText("your bouquet", tx, qrTop + 132, textW);
    ctx.fillStyle = "#6b625a";
    ctx.font = `600 26px ${sans}`;
    ctx.fillText("and read the letter", tx, qrTop + 188, textW);
    ctx.fillText("tucked inside.", tx, qrTop + 222, textW);
    ctx.fillStyle = "#a8506a";
    ctx.font = `800 22px ${sans}`;
    ctx.fillText("Sent with Davey's Daisies", tx, qrTop + 296, textW);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png"),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
