import { domeFor } from "@/lib/arrangement";
import type { VaseStyle } from "@/types/bouquet";

/*
 * Paper wraps, drawn as a florist's hand-tied bouquet rather than a cone:
 *
 *   - back sheets fan up behind the flowers, their corners rising past the
 *     bouquet like the ends of a wrapped sheet of paper;
 *   - a front sheet comes up around the lower flowers, low in the middle and
 *     high at the sides, so the bouquet sits inside the paper, not on top of it;
 *   - everything is gathered at a waist where the tie cinches it, with a short
 *     flared skirt below, and the folds radiate from that gather.
 *
 * The paper is cut to the bouquet: its size follows the flower dome from
 * lib/arrangement. It changes in a few steps (WRAP_SIZES) so that its clip
 * paths can live once in the shared defs instead of once per drawing.
 *
 * Everything is in the 400×500 canvas space; stems run up from y=460 through
 * the gather at (200, 410) and out above the front edge.
 */

export interface WrapColors {
  paper: string;
  /** Tint of the shadowed side and the creases: a darker paper, not black, so shadows stay warm. */
  shade: string;
  /** The inside face of the sheet, which is what the back sheets show. */
  back: string;
  tie: string;
  /** Shadow inside the sheet: a deep shade of the paper itself, so shadows stay coloured rather than going grey. */
  deep: string;
  /** The cut edge of the sheet: matte and only a little lighter than the paper. May be a gradient url. */
  edge: string;
}

export const WRAPS: Partial<Record<VaseStyle, WrapColors>> = {
  ribbon: { paper: "#f9dde2", shade: "#e3a0ae", back: "#f6cdd5", tie: "#e48a9b", deep: "#a8506a", edge: "#fff0f2" },
  kraft: { paper: "#d6ad7f", shade: "#b0794a", back: "#cfa274", tie: "#8aa682", deep: "#6b4220", edge: "#e8cba2" },
  newspaper: { paper: "#efeadf", shade: "#c4baa4", back: "#e6e0d2", tie: "#b08a5a", deep: "#6d6450", edge: "#faf7f0" },
  tissue: { paper: "#ebe1f7", shade: "#c2b0e4", back: "#f1eafb", tie: "#9b86c9", deep: "#6a4fb0", edge: "#ffffff" },
  // Blush outer sheets over ivory inner ones (see PetalFront / petalCrown).
  petal: { paper: "#f1c6ce", shade: "#d996a5", back: "#fbf3ea", tie: "#b5657c", deep: "#9a5a68", edge: "#fde9ec" },
  // Matte black with a gold-foil edge: `edge` is a gradient, which works anywhere a stroke colour does.
  noir: { paper: "#2b2a30", shade: "#111015", back: "#35343b", tie: "#dcc08a", deep: "#050407", edge: "url(#vase-gold)" },
  floral: { paper: "#faf4ea", shade: "#dcc8a8", back: "#f4ecdd", tie: "#c9848c", deep: "#7a6a52", edge: "#fffaf2" },
  linen: { paper: "#e8d9bd", shade: "#c4a985", back: "#e0cfb0", tie: "#8ea3b8", deep: "#7a6040", edge: "#f6ecda" },
  // Christmas: forest-green paper with a gold-foil edge, tied with red tartan (a pattern, used like a colour).
  evergreen: { paper: "#2f5745", shade: "#173326", back: "#3b6552", tie: "url(#vase-tartan)", deep: "#06140d", edge: "url(#vase-gold)" },
};

export const isWrap = (style: VaseStyle) => WRAPS[style] !== undefined;

/** Coated or very fine papers: gentler relief and no fibre. */
const SMOOTH = new Set<VaseStyle>(["tissue", "noir", "petal", "floral"]);
/** Papers finished with a gold-foil edge, a pinstripe below it and a gilded seam. */
const GILDED = new Set<VaseStyle>(["noir", "evergreen"]);
/** Dark papers: highlights must be gentler and creases deeper to read on them. */
const DARK = new Set<VaseStyle>(["noir", "evergreen"]);
/** How the front edge is cut: handled paper, crumpled tissue, or petal scallops. */
type LipKind = "soft" | "ruffled" | "scalloped";
const LIP_KINDS: LipKind[] = ["soft", "ruffled", "scalloped"];
const lipKind = (style: VaseStyle): LipKind => (style === "tissue" ? "ruffled" : style === "petal" ? "scalloped" : "soft");
/** Matte papers show their folds as broad shading; glossy and satin ones as sharper sheen. */
const MATTE = new Set<VaseStyle>(["kraft", "newspaper", "linen", "floral", "evergreen"]);

const PETAL_IVORY = "#fbf4ea";

/* ---------------------------------------------------------------------------
 * Geometry
 * ------------------------------------------------------------------------- */

type P = [number, number];
type Seg = [P, P, P, P];

const n = (v: number) => Math.round(v * 10) / 10;
const fmt = ([x, y]: P) => `${n(x)} ${n(y)}`;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];

/** The gather where the tie cinches the paper, and the hem of the skirt below it. */
const WAIST_Y = 410;
const WAIST_W = 32;
const HEM_Y = 482;
const HEM_W = 54;
/** Lowest point of the front edge, just below where the stems leave the gather. */
const LIP_LOW = 340;

/** Bouquet sizes (flower counts) the paper is cut for. */
const WRAP_SIZES = [1, 3, 5, 7, 10, 13, 16, 20];
const bucketFor = (count: number) => {
  const i = WRAP_SIZES.findIndex((s) => count <= s);
  return i === -1 ? WRAP_SIZES.length - 1 : i;
};

function cubicAt([p0, p1, p2, p3]: Seg, t: number): P {
  const m = 1 - t;
  const a = m * m * m;
  const b = 3 * m * m * t;
  const c = 3 * m * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}
const sample = (seg: Seg, steps: number) => Array.from({ length: steps + 1 }, (_, i) => cubicAt(seg, i / steps));
const segTail = (s: Seg) => ` C ${fmt(s[1])}, ${fmt(s[2])}, ${fmt(s[3])}`;
const segPath = (s: Seg) => `M${fmt(s[0])}${segTail(s)}`;

/** A smooth curve through points (Catmull-Rom as cubic Béziers). `move` starts it with M. */
function smooth(pts: P[], move = true) {
  let d = move ? `M${fmt(pts[0])}` : "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${fmt(c1)}, ${fmt(c2)}, ${fmt(p2)}`;
  }
  return d;
}

/**
 * Moves points along the curve's normal in a gentle wave, fading to nothing at
 * both ends. `bumps` makes every crest rise the same way, like petal scallops.
 */
function ripple(pts: P[], amp: number, waves: number, phase: number, bumps = false): P[] {
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const s = i / (pts.length - 1);
    const a = pts[i - 1];
    const b = pts[i + 1];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    const wave = Math.sin(2 * Math.PI * waves * s + phase);
    const k = amp * Math.sin(Math.PI * s) * (bumps ? 2 * Math.abs(wave) - 1 : wave);
    return [p[0] + (ty / len) * k, p[1] - (tx / len) * k];
  });
}

interface Geometry {
  /** Half width of the front sheet at its shoulders, and the shoulders' height. */
  W: number;
  ys: number;
  /** How high the back sheets reach. */
  yb: number;
  lipPts: P[];
  lip: string;
  outline: string;
  /** The sheet above the tie only, without the skirt. */
  funnel: string;
  leftSide: Seg;
  rightSide: Seg;
  leftSkirt: Seg;
  rightSkirt: Seg;
  halfWidthAt: (y: number) => number;
}

const geometries = new Map<string, Geometry>();

function geometry(bucket: number, kind: LipKind): Geometry {
  const key = `${bucket}-${kind}`;
  const cached = geometries.get(key);
  if (cached) return cached;

  const dome = domeFor(WRAP_SIZES[bucket]);
  // The paper comes up a third of the way into the flowers at the sides, and is a little narrower than them.
  const W = clamp(dome.rx * 0.9, 92, 138);
  const ys = 318 - dome.ry * 0.34;
  const yb = 318 - dome.ry * 1.5;
  const xl = 200 - W;
  const xr = 200 + W;
  const drop = (LIP_LOW - ys) * 0.8;

  const lipBase = [
    ...sample([[xl, ys], [xl + W * 0.2, ys + drop], [200 - W * 0.48, LIP_LOW + 1], [200, LIP_LOW]], 12),
    ...sample([[200, LIP_LOW], [200 + W * 0.48, LIP_LOW - 1], [xr - W * 0.2, ys + drop], [xr, ys]], 12).slice(1),
  ];
  // Handled paper never has a perfectly even edge; tissue crumples into a real ruffle; petal paper is cut in scallops.
  const lipPts =
    kind === "ruffled"
      ? ripple(lipBase, 4.2, 9, 0.6)
      : kind === "scalloped"
        ? ripple(lipBase, 3.4, 4.5, 0, true)
        : ripple(lipBase, 1.6, 3.5, 0.6);
  const lip = smooth(lipPts);

  const rightSide: Seg = [[xr, ys], [xr - W * 0.28, ys + 48], [200 + WAIST_W, WAIST_Y - 30], [200 + WAIST_W, WAIST_Y]];
  const rightSkirt: Seg = [[200 + WAIST_W, WAIST_Y], [200 + WAIST_W, WAIST_Y + 24], [200 + HEM_W - 4, HEM_Y - 30], [200 + HEM_W, HEM_Y]];
  const hem = ripple(sample([[200 + HEM_W, HEM_Y], [200 + HEM_W * 0.5, HEM_Y + 7], [200 - HEM_W * 0.5, HEM_Y + 7], [200 - HEM_W, HEM_Y]], 10), 1.4, 5, 1.1);
  const leftSkirt: Seg = [[200 - HEM_W, HEM_Y], [200 - HEM_W + 4, HEM_Y - 30], [200 - WAIST_W, WAIST_Y + 24], [200 - WAIST_W, WAIST_Y]];
  const leftSide: Seg = [[200 - WAIST_W, WAIST_Y], [200 - WAIST_W, WAIST_Y - 30], [xl + W * 0.28, ys + 48], [xl, ys]];

  const outline = `${lip}${segTail(rightSide)}${segTail(rightSkirt)}${smooth(hem, false)}${segTail(leftSkirt)}${segTail(leftSide)} Z`;

  const funnel = `${lip}${segTail(rightSide)} L ${fmt(leftSide[0])}${segTail(leftSide)} Z`;

  const edgePts = [...sample(leftSide, 30), ...sample(leftSkirt, 20)];
  const halfWidthAt = (y: number) => {
    let best = edgePts[0];
    for (const p of edgePts) if (Math.abs(p[1] - y) < Math.abs(best[1] - y)) best = p;
    return 200 - best[0];
  };

  const g = { W, ys, yb, lipPts, lip, outline, funnel, leftSide, rightSide, leftSkirt, rightSkirt, halfWidthAt };
  geometries.set(key, g);
  return g;
}

/** A point on the front edge, `f` of the way from the left shoulder to the right. */
const lipAt = (g: Geometry, f: number) => g.lipPts[Math.round(f * (g.lipPts.length - 1))];

/**
 * One sheet fanning up out of the gather: sides rising from the waist, then a
 * top that comes to a soft point at `tip`, square to the sheet's own axis.
 */
function fanSheet(tip: P, hw: number, opts: { point?: number; ruffled?: boolean } = {}) {
  const base: P = [200, WAIST_Y + 2];
  const ax = tip[0] - base[0];
  const ay = tip[1] - base[1];
  const len = Math.hypot(ax, ay);
  const u: P = [ax / len, ay / len];
  const p: P = [-u[1], u[0]];
  const back = hw * 0.6;
  const L = add(add(tip, u, -back), p, -hw);
  const R = add(add(tip, u, -back), p, hw);
  const pt = opts.point ?? 0.5;
  const topPts = [
    ...sample([L, add(L, u, back * 0.75), add(add(tip, p, -hw * 0.42), u, -hw * 0.22 * pt), tip], 8),
    ...sample([tip, add(add(tip, p, hw * 0.42), u, -hw * 0.22 * pt), add(R, u, back * 0.75), R], 8).slice(1),
  ];
  const top = smooth(opts.ruffled ? ripple(topPts, 3.5, 4, 0.3) : topPts);
  const baseL: P = [200 - 24, WAIST_Y + 2];
  const baseR: P = [200 + 24, WAIST_Y + 2];
  const leftRise: Seg = [baseL, [baseL[0], baseL[1] - 26], add(L, u, -36), L];
  const rightFall: Seg = [R, add(R, u, -36), [baseR[0], baseR[1] - 26], baseR];
  return {
    top,
    shape: `${segPath(leftRise)}${top.replace(/^M[^C]*/, " ")}${segTail(rightFall)} Z`,
  };
}

type SheetSpec = { tip: P; hw: number; color: string; edge: string; point?: number };

/** The two sheets behind most wraps: corners of the paper rising past the flowers, the right one in front. */
function backPair(g: Geometry, c: WrapColors): SheetSpec[] {
  return [
    { tip: [200 - g.W * 0.6, g.yb + 12], hw: g.W * 0.72, color: c.back, edge: c.edge, point: 0.8 },
    { tip: [200 + g.W * 0.55, g.yb], hw: g.W * 0.7, color: c.back, edge: c.edge, point: 0.8 },
  ];
}

/** Petal Layers: a crown of ivory and blush sheets fanned out behind the flowers. */
function petalCrown(g: Geometry, c: WrapColors): SheetSpec[] {
  const at = (k: number, lift: number): P => [200 + k * g.W * 0.95, g.yb + Math.abs(k) * g.W * 0.28 - lift];
  const ivory = { color: PETAL_IVORY, edge: "#ffffff" };
  const blush = { color: c.paper, edge: c.edge };
  return [
    { tip: at(-1, 0), hw: g.W * 0.4, ...ivory },
    { tip: at(1, 0), hw: g.W * 0.4, ...ivory },
    { tip: at(0, 14), hw: g.W * 0.44, ...ivory },
    { tip: at(-0.5, 4), hw: g.W * 0.42, ...blush },
    { tip: at(0.5, 4), hw: g.W * 0.42, ...blush },
  ];
}

/* ---------------------------------------------------------------------------
 * Shared defs
 * ------------------------------------------------------------------------- */

/**
 * Paper relief. Low-frequency noise, stretched along the sheet the way wrapped
 * paper creases, becomes a height map lit from the upper left: a diffuse pass
 * shades the sheet (it multiplies to about 1 on flat paper, so the colour is
 * kept), and a faint specular pass adds the sheen that makes the relief visible
 * even on black. Fine fibre speckle goes on top for uncoated paper.
 */
function PaperFilter({ id, relief, grain }: { id: string; relief: number; grain: boolean }) {
  return (
    <filter id={id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.03 0.013" numOctaves={3} seed={11} result="relief" />
      <feDiffuseLighting in="relief" surfaceScale={relief} diffuseConstant={1.18} lightingColor="#ffffff" result="diffuse">
        <feDistantLight azimuth={225} elevation={58} />
      </feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="diffuse" operator="arithmetic" k1={1} k2={0} k3={0} k4={0} result="shaded" />
      <feSpecularLighting in="relief" surfaceScale={relief} specularConstant={0.55} specularExponent={18} lightingColor="#ffffff" result="spec">
        <feDistantLight azimuth={225} elevation={58} />
      </feSpecularLighting>
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="sheen" />
      <feComposite in="shaded" in2="sheen" operator="arithmetic" k1={0} k2={1} k3={0.16} k4={0} result="lit" />
      {grain && (
        <>
          <feTurbulence type="fractalNoise" baseFrequency={0.8} numOctaves={2} seed={4} result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.32  0 0 0 0 0.22  0 0 0 0 0.12  0 0 0 0.2 -0.06" result="speckle" />
          <feComposite in="speckle" in2="SourceAlpha" operator="in" result="fibre" />
        </>
      )}
      <feMerge result="paper">
        <feMergeNode in="lit" />
        {grain && <feMergeNode in="fibre" />}
      </feMerge>
      <feComposite in="paper" in2="SourceAlpha" operator="in" />
    </filter>
  );
}

/** Everything the wraps refer to. Mounted once, inside <VaseDefs />. */
export function WrapDefs() {
  return (
    <>
      {/* Folds: a shadow that is strongest near the gather and fades out at both ends (along each fold's own box). */}
      <linearGradient id="vase-pleat-dark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#000" stopOpacity={0} />
        <stop offset="35%" stopColor="#000" stopOpacity={0.13} />
        <stop offset="88%" stopColor="#000" stopOpacity={0.19} />
        <stop offset="100%" stopColor="#000" stopOpacity={0} />
      </linearGradient>
      <linearGradient id="vase-pleat-light" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff" stopOpacity={0} />
        <stop offset="35%" stopColor="#fff" stopOpacity={0.3} />
        <stop offset="85%" stopColor="#fff" stopOpacity={0.22} />
        <stop offset="100%" stopColor="#fff" stopOpacity={0} />
      </linearGradient>
      {(Object.entries(WRAPS) as [VaseStyle, WrapColors][]).map(([id, w]) => (
        <linearGradient key={id} id={`vase-in-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={w.deep} stopOpacity={0.02} />
          <stop offset="100%" stopColor={w.deep} stopOpacity={0.55} />
        </linearGradient>
      ))}
      {/* Rounds a ribbon round the gather: dark at both edges, a sheen down the middle. */}
      <linearGradient id="vase-band" gradientUnits="userSpaceOnUse" x1={200 - WAIST_W - 4} y1="0" x2={200 + WAIST_W + 4} y2="0">
        <stop offset="0%" stopColor="#000" stopOpacity={0.34} />
        <stop offset="30%" stopColor="#000" stopOpacity={0} />
        <stop offset="48%" stopColor="#fff" stopOpacity={0.24} />
        <stop offset="70%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.36} />
      </linearGradient>
      <linearGradient id="vase-knot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff" stopOpacity={0.32} />
        <stop offset="45%" stopColor="#fff" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.3} />
      </linearGradient>
      <linearGradient id="vase-gold" gradientUnits="userSpaceOnUse" x1="70" y1="0" x2="330" y2="0">
        <stop offset="0%" stopColor="#a87a30" />
        <stop offset="22%" stopColor="#f3dc9a" />
        <stop offset="45%" stopColor="#c4913f" />
        <stop offset="70%" stopColor="#f7e4a8" />
        <stop offset="100%" stopColor="#9c7029" />
      </linearGradient>

      {/* Blurs for soft shadows. Margins are generous because a thin stroke has a very flat box. */}
      <filter id="vase-blur-fine" x="-15%" y="-50%" width="130%" height="200%">
        <feGaussianBlur stdDeviation={1.1} />
      </filter>
      <filter id="vase-blur-mid" x="-30%" y="-40%" width="160%" height="180%">
        <feGaussianBlur stdDeviation={2.2} />
      </filter>
      <filter id="vase-blur-wide" x="-40%" y="-20%" width="180%" height="140%">
        <feGaussianBlur stdDeviation={6} />
      </filter>

      <PaperFilter id="vase-paper" relief={2.1} grain />
      <PaperFilter id="vase-paper-smooth" relief={1.4} grain={false} />

      <pattern id="vase-print-floral" patternUnits="userSpaceOnUse" width={34} height={34} patternTransform="rotate(-14) scale(1.15)">
        <FloralSprig x={9} y={9} turn={0} />
        <FloralSprig x={26} y={26} turn={150} />
        <circle cx={26} cy={8} r={1.5} fill="#dca2a8" />
        <circle cx={29} cy={11} r={1.1} fill="#a9bd9d" />
        <circle cx={8} cy={27} r={1.3} fill="#e7b9bd" />
      </pattern>
      {/* Red tartan ribbon: green bands crossing, darker where they overlap, with a fine gold thread. */}
      <pattern id="vase-tartan" patternUnits="userSpaceOnUse" width={14} height={14}>
        <rect width={14} height={14} fill="#b3192b" />
        <rect y={4} width={14} height={4} fill="#1f4a33" fillOpacity={0.75} />
        <rect x={4} width={4} height={14} fill="#1f4a33" fillOpacity={0.6} />
        <rect x={4} y={4} width={4} height={4} fill="#0f2a1c" fillOpacity={0.55} />
        <rect y={11} width={14} height={0.8} fill="#e8c46a" fillOpacity={0.85} />
        <rect x={11} width={0.8} height={14} fill="#e8c46a" fillOpacity={0.7} />
        <rect y={1.5} width={14} height={0.6} fill="#140608" fillOpacity={0.4} />
      </pattern>
      <pattern id="vase-weave" patternUnits="userSpaceOnUse" width={3} height={3}>
        <rect width={3} height={1.1} fill="#5b4a30" fillOpacity={0.09} />
        <rect x={1.9} width={1.1} height={3} fill="#ffffff" fillOpacity={0.12} />
      </pattern>

      <clipPath id="vase-bow-loop">
        <path d={BOW_LOOP} />
      </clipPath>
      <clipPath id="vase-bow-tail">
        <path d={BOW_TAIL} />
      </clipPath>

      {/* The front sheet, cut for each bouquet size, with a smooth or a ruffled edge. */}
      {WRAP_SIZES.flatMap((_, b) =>
        LIP_KINDS.map((kind) => (
          <clipPath key={`${b}-${kind}`} id={clipId(b, kind)}>
            <path d={geometry(b, kind).outline} />
          </clipPath>
        )),
      )}
    </>
  );
}

const clipId = (bucket: number, kind: LipKind) => `vase-wrap-${kind}-${bucket}`;
/** The gather and skirt are the same at every size, so ties can always use the smallest cut. */
const TIE_CLIP = `url(#${clipId(0, "soft")})`;

/* ---------------------------------------------------------------------------
 * Back and front
 * ------------------------------------------------------------------------- */

/** Behind the stems: the back sheets, showing their inside face. */
export function WrapBack({ style, size }: { style: VaseStyle; size: number }) {
  const c = WRAPS[style];
  if (!c) return null;
  const ruffled = style === "tissue";
  const g = geometry(bucketFor(size), lipKind(style));
  const sheets = style === "petal" ? petalCrown(g, c) : backPair(g, c);
  return (
    <g>
      <ellipse cx={200} cy={484} rx={56} ry={8} fill="url(#vase-ground)" />
      <g filter={SMOOTH.has(style) ? "url(#vase-paper-smooth)" : "url(#vase-paper)"}>
        {sheets.map((s) => {
          const sheet = fanSheet(s.tip, s.hw, { point: s.point, ruffled });
          return <Sheet key={`${s.tip[0]}-${s.tip[1]}`} d={sheet.shape} top={sheet.top} color={s.color} edge={s.edge} inside={`url(#vase-in-${style})`} />;
        })}
      </g>
    </g>
  );
}

/** In front of the stems. It covers the lowest flowers, so it must never catch their taps. */
export function WrapFront({ style, size }: { style: VaseStyle; size: number }) {
  const c = WRAPS[style];
  if (!c) return null;
  return (
    <g pointerEvents="none">
      <FrontSheet style={style} c={c} bucket={bucketFor(size)} />
    </g>
  );
}

/** A sheet of paper: its shadow on whatever is behind, the fill, its shading and a lit top edge. */
function Sheet({ d, top, color, edge, inside }: { d: string; top: string; color: string; edge: string; inside: string }) {
  return (
    <g>
      <g filter="url(#vase-blur-mid)">
        <path d={d} fill="#3a2a20" fillOpacity={0.18} transform="translate(2 3)" />
      </g>
      <path d={d} fill={color} />
      <path d={d} fill={inside} />
      <g filter="url(#vase-blur-fine)">
        <path d={top} fill="none" stroke={edge} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
      </g>
      <path d={top} fill="none" stroke={edge} strokeOpacity={0.85} strokeWidth={0.9} strokeLinecap="round" />
    </g>
  );
}

/** Folds fanning from the gather up to the front edge, and down the skirt. [edge fraction, waist offset, width] */
const FAN: [number, number, number][] = [
  [0.06, -0.9, 10],
  [0.17, -0.65, 6],
  [0.29, -0.4, 9],
  [0.42, -0.12, 6],
  [0.55, 0.15, 8],
  [0.68, 0.42, 6],
  [0.8, 0.66, 10],
  [0.93, 0.9, 6],
];
const SKIRT_FOLDS = [-0.75, -0.28, 0.2, 0.66];

function Pleats({ g, matte }: { g: Geometry; matte: boolean }) {
  const folds = FAN.map(([f, o, w], i) => {
    const top = add(lipAt(g, f), [0, 4]);
    const end: P = [200 + o * WAIST_W * 0.9, WAIST_Y - 4];
    const mid: P = [(top[0] + end[0]) / 2 + (i % 2 ? 5 : -5), (top[1] + end[1]) / 2];
    return { d: `M${fmt(top)} Q ${fmt(mid)} ${fmt(end)}`, w };
  });
  const skirt = SKIRT_FOLDS.map((o, i) => ({
    d: `M${fmt([200 + o * WAIST_W * 0.8, WAIST_Y + 8])} Q ${fmt([200 + o * (WAIST_W + HEM_W) * 0.45 + (i % 2 ? 3 : -3), (WAIST_Y + HEM_Y) / 2])} ${fmt([200 + o * HEM_W * 0.9, HEM_Y + 2])}`,
    w: 6,
  }));
  // Matte paper: broad, soft folds. Satin and coated papers: narrower folds with a brighter lit flank.
  const light = matte ? 0.55 : 0.85;
  return (
    <g fill="none" strokeLinecap="round" filter="url(#vase-blur-mid)">
      {[...folds, ...skirt].map(({ d, w }) => (
        <g key={d}>
          <path d={d} stroke="url(#vase-pleat-dark)" strokeWidth={matte ? w * 1.3 : w} />
          <path d={d} stroke="url(#vase-pleat-light)" strokeOpacity={light} strokeWidth={w * 0.6} transform={`translate(${n(w * 0.75)} 0)`} />
        </g>
      ))}
    </g>
  );
}

/** Where the tie cinches the sheet the paper bunches: short tension wrinkles above and below it. */
function Puckers({ dark }: { dark: boolean }) {
  const ks = [-1.5, -0.5, 0.5, 1.5];
  const paths = ks.flatMap((k) => [
    `M${fmt([200 + k * 13, WAIST_Y - 7])} Q ${fmt([200 + k * 17, WAIST_Y - 16])} ${fmt([200 + k * 23, WAIST_Y - 28])}`,
    `M${fmt([200 + k * 13, WAIST_Y + 15])} Q ${fmt([200 + k * 16, WAIST_Y + 24])} ${fmt([200 + k * 20, WAIST_Y + 36])}`,
  ]);
  return (
    <g fill="none" strokeLinecap="round" filter="url(#vase-blur-mid)">
      {paths.map((d) => (
        <g key={d}>
          <path d={d} stroke="#000" strokeOpacity={dark ? 0.35 : 0.16} strokeWidth={4} />
          <path d={d} stroke="#fff" strokeOpacity={dark ? 0.1 : 0.3} strokeWidth={2.4} transform="translate(2.6 0)" />
        </g>
      ))}
    </g>
  );
}

/** Light on the sheet: tinted shade where it turns away at both edges, a broad key light, a faint bounce. */
function SheetLight({ g, shade, dark }: { g: Geometry; shade: string; dark: boolean }) {
  return (
    <g fill="none" strokeLinecap="round">
      <g filter="url(#vase-blur-wide)">
        <path d={segPath(g.leftSide)} stroke={shade} strokeOpacity={0.75} strokeWidth={n(g.W * 0.26)} />
        <path d={segPath(g.leftSkirt)} stroke={shade} strokeOpacity={0.6} strokeWidth={12} />
      </g>
      <g filter="url(#vase-blur-wide)">
        <path d={segPath(g.rightSide)} stroke={shade} strokeOpacity={0.95} strokeWidth={n(g.W * 0.32)} />
        <path d={segPath(g.rightSkirt)} stroke={shade} strokeOpacity={0.8} strokeWidth={14} />
      </g>
      <g filter="url(#vase-blur-wide)">
        <path
          d={`M${fmt([196, WAIST_Y - 6])} Q ${fmt([200 - g.W * 0.32, g.ys + 70])} ${fmt([200 - g.W * 0.52, g.ys + 22])}`}
          stroke="#fff"
          strokeOpacity={dark ? 0.09 : 0.24}
          strokeWidth={n(g.W * 0.22)}
        />
        <path
          d={`M${fmt([200 + WAIST_W - 6, WAIST_Y - 10])} Q ${fmt([200 + g.W * 0.56, g.ys + 62])} ${fmt([200 + g.W - 12, g.ys + 8])}`}
          stroke="#fff"
          strokeOpacity={dark ? 0.05 : 0.1}
          strokeWidth={7}
        />
      </g>
    </g>
  );
}

function FrontSheet({ style, c, bucket }: { style: VaseStyle; c: WrapColors; bucket: number }) {
  const kind = lipKind(style);
  const ruffled = kind === "ruffled";
  const petal = style === "petal";
  const g = geometry(bucket, kind);
  const gilded = GILDED.has(style);
  const dark = DARK.has(style);
  const { lip, outline } = g;
  // One sheet overlaps another from the gather up to the front edge, right of centre.
  const seamTop = add(lipAt(g, 0.7), [0, 2]);
  const seam = `M${fmt(seamTop)} Q ${fmt([(seamTop[0] + 210) / 2 + 6, (seamTop[1] + WAIST_Y) / 2])} ${fmt([210, WAIST_Y - 2])}`;

  return (
    <g>
      {/* The sheet and everything printed or lit on it share one paper relief */}
      <g filter={SMOOTH.has(style) ? "url(#vase-paper-smooth)" : "url(#vase-paper)"}>
        {petal && (
          // An ivory inner sheet, cut a little higher, peeks above the blush scallops.
          <g transform="translate(0 -9)">
            <path d={g.funnel} fill={PETAL_IVORY} />
            <path d={lip} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={1.2} strokeLinecap="round" />
            <g filter="url(#vase-blur-mid)">
              <path d={lip} fill="none" stroke={c.deep} strokeOpacity={0.22} strokeWidth={6} transform="translate(0 10)" />
            </g>
          </g>
        )}
        <path d={outline} fill={c.paper} />
        {style === "floral" && <path d={outline} fill="url(#vase-print-floral)" />}
        {style === "linen" && <path d={outline} fill="url(#vase-weave)" />}

        <g clipPath={`url(#${clipId(bucket, kind)})`}>
          <SheetLight g={g} shade={c.shade} dark={dark} />
          {style === "newspaper" && <Newsprint g={g} />}
          {!ruffled && (
            <g>
              <g filter="url(#vase-blur-fine)">
                <path d={seam} fill="none" stroke="url(#vase-pleat-dark)" strokeWidth={8} transform="translate(-3.5 0)" />
              </g>
              <path d={seam} fill="none" stroke={gilded ? c.edge : "url(#vase-pleat-light)"} strokeOpacity={gilded ? 0.7 : 1} strokeWidth={1.2} />
            </g>
          )}
          <Pleats g={g} matte={MATTE.has(style)} />
          {ruffled && <TissueCrinkles g={g} />}
          <Puckers dark={dark} />
          {/* the front edge casts a soft shadow onto the paper just below it */}
          <g filter="url(#vase-blur-fine)">
            <path d={lip} fill="none" stroke="#000" strokeOpacity={0.14} strokeWidth={5} strokeLinecap="round" transform="translate(0 3.5)" />
          </g>
          {gilded && <path d={lip} fill="none" stroke="url(#vase-gold)" strokeOpacity={0.7} strokeWidth={0.8} transform="translate(0 7)" />}
          {style === "linen" && <Lace d={lip} hole={c.paper} />}
        </g>

        {/* Only a whisper of outline; the front edge reads as a rolled edge catching the light (crisp foil when gilded) */}
        <path d={outline} fill="none" stroke={c.shade} strokeOpacity={0.2} strokeWidth={0.8} strokeLinejoin="round" />
        {gilded ? (
          <path d={lip} fill="none" stroke={c.edge} strokeOpacity={0.95} strokeWidth={2} strokeLinecap="round" />
        ) : (
          <>
            <g filter="url(#vase-blur-fine)">
              <path d={lip} fill="none" stroke={c.edge} strokeOpacity={0.7} strokeWidth={3.2} strokeLinecap="round" transform="translate(0 1)" />
            </g>
            <path d={lip} fill="none" stroke={c.edge} strokeOpacity={0.75} strokeWidth={0.9} strokeLinecap="round" />
          </>
        )}
      </g>

      {style === "newspaper" ? (
        <Twine color={c.tie} />
      ) : (
        <>
          <RibbonBand color={c.tie} width={petal ? 15 : 11} />
          <Bow color={c.tie} y={tieRing().mid} />
        </>
      )}
    </g>
  );
}

/* ---------------------------------------------------------------------------
 * Ties
 * ------------------------------------------------------------------------- */

/** A ring round the gather, seen from slightly above: its near half sags below its ends. */
function tieRing(dy = 0, grow = 3) {
  const w = WAIST_W + grow;
  const y = WAIST_Y + dy;
  const sag = w * 0.25;
  return { d: `M${n(200 - w)} ${y} Q 200 ${n(y + 2 * sag)} ${n(200 + w)} ${y}`, mid: n(y + sag) };
}

/** A satin band round the gather. */
function RibbonBand({ color, width = 11 }: { color: string; width?: number }) {
  const r = tieRing(-4, 4);
  const edgeY = width / 2 - 1.9;
  return (
    <g clipPath={TIE_CLIP} fill="none">
      <g filter="url(#vase-blur-mid)">
        <path d={r.d} stroke="#000" strokeOpacity={0.24} strokeWidth={n(width * 0.6)} transform="translate(0 6)" />
      </g>
      <path d={r.d} stroke={color} strokeWidth={width} />
      <path d={r.d} stroke="url(#vase-band)" strokeWidth={width} />
      <g filter="url(#vase-blur-fine)">
        <path d={r.d} stroke="#ffffff" strokeOpacity={0.42} strokeWidth={2.4} transform={`translate(0 ${n(-edgeY + 0.8)})`} />
        <path d={r.d} stroke="#000" strokeOpacity={0.16} strokeWidth={2.4} transform={`translate(0 ${n(edgeY - 0.4)})`} />
      </g>
    </g>
  );
}

/* Satin bow, drawn for the left side (the right mirrors it). The shapes are also
 * clips in the defs, so the bow's shading can be blurred inside them. */
const BOW_LOOP = "M-3 1 C -8 -16, -26 -30, -42 -24 C -56 -18, -52 4, -40 10 C -28 15, -12 8, -3 1 Z";
const BOW_TAIL = "M-3 3 C -9 14, -16 28, -23 45 Q -18 42.5 -15 42.5 Q -12.5 46 -11 51 C -6 36, 0 22, 3 8 Z";

function BowLoop({ color }: { color: string }) {
  return (
    <g>
      <path d={BOW_LOOP} fill={color} stroke="#000" strokeOpacity={0.14} strokeWidth={0.6} />
      <g clipPath="url(#vase-bow-loop)" filter="url(#vase-blur-mid)">
        {/* the hollow inside the loop */}
        <path d="M-8 1 C -12 -11, -26 -20, -37 -16 C -45 -12, -43 0, -35 4 C -27 7, -15 4, -8 1 Z" fill="#000" fillOpacity={0.24} />
        {/* pinched into the knot */}
        <ellipse cx={-3} cy={1} rx={8} ry={13} fill="#000" fillOpacity={0.28} />
        {/* sheen along the outer curve, and the underside curling away */}
        <path d="M-12 -14 C -24 -26, -40 -25, -48 -13" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={4} />
        <path d="M-12 9 C -24 14, -38 12, -47 3" fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={5} />
      </g>
    </g>
  );
}

function BowTail({ color, shade }: { color: string; shade: number }) {
  return (
    <g>
      <path d={BOW_TAIL} fill={color} stroke="#000" strokeOpacity={0.12} strokeWidth={0.6} strokeLinejoin="round" />
      <g clipPath="url(#vase-bow-tail)" filter="url(#vase-blur-mid)">
        {/* the ribbon twists as it falls: one edge turned from the light */}
        <path d="M2 6 C -3 22, -8 36, -12 52" fill="none" stroke="#000" strokeOpacity={shade} strokeWidth={6} />
        <path d="M-6 8 C -11 20, -16 32, -21 44" fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={3} />
        <ellipse cx={-1} cy={4} rx={7} ry={6} fill="#000" fillOpacity={0.2} />
      </g>
    </g>
  );
}

function Bow({ color, y }: { color: string; y: number }) {
  return (
    <g transform={`translate(200 ${y})`}>
      <g filter="url(#vase-blur-mid)">
        <ellipse cx={0} cy={14} rx={38} ry={7} fill="#000" fillOpacity={0.16} />
      </g>
      <BowTail color={color} shade={0.28} />
      <g transform="rotate(7) scale(-0.92 0.92)">
        <BowTail color={color} shade={0.18} />
      </g>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <BowLoop color={color} />
        </g>
      ))}
      {/* the knot: ribbon wrapped round the middle, not a button */}
      <rect x={-6.5} y={-7.5} width={13} height={15} rx={5} fill={color} />
      <rect x={-6.5} y={-7.5} width={13} height={15} rx={5} fill="url(#vase-knot)" />
      <g filter="url(#vase-blur-fine)">
        <path d="M-4 -6 Q -5 0 -4 6 M4 -6 Q 5 0 4 6" fill="none" stroke="#000" strokeOpacity={0.2} strokeWidth={1.6} />
      </g>
    </g>
  );
}

const TWINE_DARK = "#6a4c26";

/** Two turns of twine round the gather, knotted in front. */
function Twine({ color }: { color: string }) {
  const turns = [tieRing(-5, 4), tieRing(3, 4)];
  const knotY = turns[1].mid;
  return (
    <g fill="none" strokeLinecap="round">
      <g clipPath={TIE_CLIP}>
        {turns.map((t) => (
          <g key={t.d}>
            <g filter="url(#vase-blur-fine)">
              <path d={t.d} stroke="#000" strokeOpacity={0.2} strokeWidth={4} transform="translate(0 3)" />
            </g>
            <path d={t.d} stroke={color} strokeWidth={3.4} />
            {/* the twist of the cord */}
            <path d={t.d} stroke={TWINE_DARK} strokeWidth={3.4} strokeDasharray="1.3 3" strokeOpacity={0.6} />
            <path d={t.d} stroke="#e6c998" strokeWidth={1} strokeOpacity={0.55} transform="translate(0 -0.9)" />
          </g>
        ))}
      </g>
      <g transform={`translate(200 ${knotY})`}>
        <g filter="url(#vase-blur-fine)">
          <ellipse cx={0} cy={9} rx={16} ry={4} fill="#000" fillOpacity={0.14} />
        </g>
        <path d="M0 0 C -6 -13, -23 -13, -21 -3 C -19 4, -6 4, 0 0" stroke={color} strokeWidth={3} />
        <path d="M0 0 C 6 -13, 23 -13, 21 -3 C 19 4, 6 4, 0 0" stroke={color} strokeWidth={3} />
        <path d="M-1 2 C -4 12, -8 21, -13 31" stroke={color} strokeWidth={3} />
        <path d="M1 2 C 5 12, 11 19, 17 27" stroke={color} strokeWidth={3} />
        <path d="M-13 31 L -15.5 36 M-13 31 L -10.5 36.5 M17 27 L 19.5 32 M17 27 L 14 32" stroke={color} strokeWidth={1.2} strokeOpacity={0.75} />
        <circle r={3.4} fill={color} stroke={TWINE_DARK} strokeOpacity={0.5} strokeWidth={0.8} />
      </g>
    </g>
  );
}

/* ---------------------------------------------------------------------------
 * Prints and trims
 * ------------------------------------------------------------------------- */

const NEWS_INK = "#6b6558";
/** Word lengths for the faux text, varied so no two neighbouring lines match. */
const WORDS = ["9 2.5 14 2.5 6 2.5 11 2.5", "12 2.5 7 2.5 13 2.5 5 2.5", "6 2.5 11 2.5 9 2.5 15 2.5", "13 2.5 5 2.5 10 2.5 8 2.5"];

/** Faux newsprint: lines of text bending round the sheet, in two columns, above and below the tie. */
function Newsprint({ g }: { g: Geometry }) {
  const line = (y: number) => {
    const w = g.halfWidthAt(y) + 8;
    const sag = w * 0.18;
    return { w, sag, d: `M${n(200 - w)} ${n(y)} Q 200 ${n(y + 2 * sag)} ${n(200 + w)} ${n(y)}` };
  };
  const rows: number[] = [];
  for (let y = g.ys + 6; y < WAIST_Y - 22; y += 7.5) rows.push(y);
  for (let y = WAIST_Y + 24; y < HEM_Y - 2; y += 7.5) rows.push(y);
  return (
    <g fill="none" stroke={NEWS_INK} strokeOpacity={0.4}>
      <path d={line(LIP_LOW + 9).d} strokeWidth={5} strokeDasharray="30 4 18 4 36 4 14" />
      {rows.map((y, i) => (
        <path key={y} d={line(y).d} strokeWidth={2} strokeDasharray={WORDS[i % WORDS.length]} />
      ))}
    </g>
  );
}

/** Tissue also creases into many small, short wrinkles. */
function TissueCrinkles({ g }: { g: Geometry }) {
  const spots: P[] = [
    [-0.55, 0.3],
    [-0.25, 0.55],
    [0.3, 0.35],
    [0.55, 0.62],
    [-0.05, 0.78],
    [0.12, 0.2],
  ];
  const d = spots
    .map(([fx, fy]) => {
      const x = 200 + fx * g.W * 0.8;
      const y = g.ys + fy * (WAIST_Y - g.ys);
      return `M${fmt([x, y])} Q ${fmt([x + 7, y + 8])} ${fmt([x + 2, y + 18])}`;
    })
    .join(" ");
  return (
    <g fill="none" strokeLinecap="round" filter="url(#vase-blur-fine)">
      <path d={d} stroke="#8b76bd" strokeOpacity={0.22} strokeWidth={2} />
      <path d={d} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1.8} transform="translate(5 0)" />
    </g>
  );
}

const LACE = "#fbf8f2";

/**
 * Scalloped lace hanging just below an edge. Each detail is the edge itself,
 * shifted down and stroked with round dots: overlapping dots make the scallops,
 * smaller ones in the paper's colour punch eyelets, tiny ones make the picot.
 */
function Lace({ d, hole }: { d: string; hole: string }) {
  return (
    <g fill="none" strokeLinecap="round">
      <g filter="url(#vase-blur-fine)">
        <path d={d} stroke="#3d3020" strokeOpacity={0.16} strokeWidth={10} transform="translate(0 8)" />
      </g>
      <path d={d} stroke={LACE} strokeWidth={7.5} strokeDasharray="0 6.5" transform="translate(0 9.5)" />
      <path d={d} stroke={LACE} strokeWidth={9} transform="translate(0 4.5)" />
      <path d={d} stroke={hole} strokeWidth={2.4} strokeDasharray="0 6.5" transform="translate(0 5)" />
      <path d={d} stroke={hole} strokeOpacity={0.8} strokeWidth={1.4} strokeDasharray="0 6.5" strokeDashoffset={3.25} transform="translate(0 10.5)" />
      <path d={d} stroke={LACE} strokeWidth={1.7} strokeDasharray="0 6.5" strokeDashoffset={3.25} transform="translate(0 14.6)" />
      <path d={d} stroke="#cbbfa9" strokeOpacity={0.8} strokeWidth={0.6} transform="translate(0 1.2)" />
    </g>
  );
}

/** One motif of the garden print: a five-petal blossom on a leafy stem. */
function FloralSprig({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M0 0 Q 6 3 9 9" fill="none" stroke="#8fa585" strokeWidth={0.9} />
      <path d="M4 3 C 6 -1, 11 0, 11 2 C 9 4, 6 5, 4 3 Z" fill="#a3b896" />
      <path d="M6 6 C 5 10, 8 13, 10 12 C 10 10, 9 7, 6 6 Z" fill="#94ab88" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={0} cy={-2.9} rx={2.1} ry={2.9} transform={`rotate(${a})`} fill="#dd9ea6" />
      ))}
      <circle r={1.5} fill="#ecc66e" />
    </g>
  );
}
