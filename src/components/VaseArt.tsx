import type { VaseStyle } from "@/types/bouquet";
import { WrapBack, WrapDefs, WrapFront, isWrap } from "./WrapArt";

/*
 * Every vessel is drawn in the 400×500 canvas space. Stems pass through an
 * opening centred at (200, 336), so each style keeps its mouth around there.
 *
 * Realism comes from layering: a contact shadow on the ground, a back layer
 * (rear rim, handle, interior) behind the stems, and a front layer with
 * gradient shading, highlights and texture in front of them. Paper wraps are
 * drawn in WrapArt; they are cut to fit the bouquet, so they take its size.
 */

/** Flower count used when a wrap is drawn without a bouquet (the picker). */
const SWATCH_SIZE = 5;

export function VaseDefs() {
  return (
    <defs>
      <radialGradient id="vase-ground">
        <stop offset="0%" stopColor="#2a2218" stopOpacity={0.34} />
        <stop offset="100%" stopColor="#2a2218" stopOpacity={0} />
      </radialGradient>

      {/* Left-to-right cylinder shading: dark edges, bright middle. */}
      <linearGradient id="vase-round" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#000" stopOpacity={0.24} />
        <stop offset="25%" stopColor="#000" stopOpacity={0} />
        <stop offset="50%" stopColor="#fff" stopOpacity={0.2} />
        <stop offset="75%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.26} />
      </linearGradient>
      {/* Top-to-bottom darkening, for the inside of a wrap or the foot of a vessel. */}
      <linearGradient id="vase-inner" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.28} />
      </linearGradient>

      <linearGradient id="vase-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#8fc0c9" stopOpacity={0.6} />
        <stop offset="18%" stopColor="#d8eef1" stopOpacity={0.35} />
        <stop offset="50%" stopColor="#eef9fa" stopOpacity={0.12} />
        <stop offset="82%" stopColor="#cde8ec" stopOpacity={0.3} />
        <stop offset="100%" stopColor="#86b8c2" stopOpacity={0.6} />
      </linearGradient>
      <linearGradient id="vase-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9dd0d9" stopOpacity={0.5} />
        <stop offset="100%" stopColor="#5f9fad" stopOpacity={0.72} />
      </linearGradient>

      <linearGradient id="vase-ceramic" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#5f7e59" />
        <stop offset="20%" stopColor="#8fae86" />
        <stop offset="45%" stopColor="#bcd4b3" />
        <stop offset="75%" stopColor="#93b08a" />
        <stop offset="100%" stopColor="#566f50" />
      </linearGradient>

      <clipPath id="vase-basket-clip">
        <path d="M120 344 L280 344 L262 470 Q200 486 138 470 Z" />
      </clipPath>

      <WrapDefs />
    </defs>
  );
}

/** Back layer: drawn behind the stems (wrap back sheets, basket handle, vessel interiors). */
export function VaseBack({ style, size = SWATCH_SIZE }: { style: VaseStyle; size?: number }) {
  if (isWrap(style)) return <WrapBack style={style} size={size} />;
  const shadowRx = style === "basket" ? 86 : style === "pitcher" ? 84 : 76;
  const shadow = <ellipse cx={200} cy={484} rx={shadowRx} ry={8} fill="url(#vase-ground)" />;

  if (style === "basket") {
    const handle = "M128 342 C 120 170, 280 170, 272 342";
    return (
      <g>
        {shadow}
        <path d={handle} fill="none" stroke="#8f6330" strokeWidth={15} strokeLinecap="round" />
        <path d={handle} fill="none" stroke="#b7864f" strokeWidth={11} strokeLinecap="round" />
        <path d={handle} fill="none" stroke="#dbb27a" strokeWidth={6} strokeDasharray="3 5" strokeLinecap="round" opacity={0.85} />
        <path d={handle} fill="none" stroke="#fff" strokeWidth={1.5} strokeOpacity={0.25} transform="translate(-2 -1)" />
      </g>
    );
  }
  if (style === "pitcher") {
    return (
      <g>
        {shadow}
        <ellipse cx={200} cy={336} rx={50} ry={9} fill="#4a6445" />
        <ellipse cx={200} cy={338} rx={44} ry={6} fill="#2f4a2b" opacity={0.55} />
      </g>
    );
  }
  // Glass vase and mason jar: the far half of the rim, seen through the glass.
  const jar = style === "mason";
  return (
    <g>
      {shadow}
      {jar ? (
        <>
          <ellipse cx={200} cy={326} rx={47} ry={5} fill="#bcd9de" fillOpacity={0.45} />
          <path d="M153 326 A 47 5 0 0 1 247 326" fill="none" stroke="#a9cdd2" strokeWidth={2.5} />
        </>
      ) : (
        <>
          <ellipse cx={200} cy={336} rx={59} ry={7.5} fill="#bcd9de" fillOpacity={0.4} />
          <path d="M140 336 A 60 8 0 0 1 260 336" fill="none" stroke="#a9d0d6" strokeWidth={2.5} strokeOpacity={0.9} />
        </>
      )}
    </g>
  );
}

/** Front layer: drawn over the stems. Relies on <VaseDefs /> being mounted once for the document. */
export function VaseFront({ style, size = SWATCH_SIZE }: { style: VaseStyle; size?: number }) {
  if (isWrap(style)) return <WrapFront style={style} size={size} />;
  let art;
  if (style === "mason") art = <MasonJar />;
  else if (style === "pitcher") art = <Pitcher />;
  else if (style === "basket") art = <Basket />;
  else art = <GlassVase />;
  return <g>{art}</g>;
}

/**
 * One vessel on its own, for pickers. A paper wrap needs both layers to read as
 * a wrap, and stands taller than the others, so it is shrunk about its base to
 * fit the same swatch.
 */
export function VaseSwatch({ style }: { style: VaseStyle }) {
  if (!isWrap(style)) return <VaseFront style={style} />;
  return (
    <g transform="translate(200 488) scale(0.78) translate(-200 -488)">
      <VaseBack style={style} />
      <VaseFront style={style} />
    </g>
  );
}

const GLASS_BODY = "M140 336 C 138 380, 150 440, 154 470 Q 200 488 246 470 C 250 440, 262 380, 260 336";

function GlassVase() {
  return (
    <g>
      <path d={`${GLASS_BODY} Z`} fill="url(#vase-glass)" />
      {/* Water, which also tints the stems beneath it */}
      <path d="M143 368 C 144 400, 151 440, 154 470 Q 200 488 246 470 C 249 440, 256 400, 257 368 Q 200 376 143 368 Z" fill="url(#vase-water)" />
      <ellipse cx={200} cy={369} rx={57} ry={5} fill="#e8f7fa" fillOpacity={0.4} />
      <path d="M144 369 Q 200 377 256 369" fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1.2} />
      {/* Thick glass base */}
      <path d="M153 462 Q 200 478 247 462 L 246 470 Q 200 488 154 470 Z" fill="#5f9aa6" fillOpacity={0.5} />
      <path d="M160 470 Q 200 482 240 470" fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.2} />
      <path d={GLASS_BODY} fill="none" stroke="#98c3ca" strokeWidth={2} />
      {/* Reflections */}
      <path d="M150 348 C 148 392, 156 432, 160 462 L 168 462 C 164 430, 158 390, 159 348 Z" fill="#ffffff" fillOpacity={0.55} />
      <path d="M246 352 C 248 392, 244 430, 240 458 L 244 458 C 249 430, 252 392, 250 352 Z" fill="#ffffff" fillOpacity={0.28} />
      <ellipse cx={176} cy={466} rx={14} ry={2.6} fill="#ffffff" fillOpacity={0.35} />
      {/* Near half of the rim */}
      <path d="M140 336 A 60 8 0 0 0 260 336" fill="none" stroke="#a3cbd1" strokeWidth={3} />
      <path d="M144 337 A 56 7 0 0 0 256 337" fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1.2} />
    </g>
  );
}

function MasonJar() {
  return (
    <g>
      {/* Body with shoulders */}
      <path
        d="M146 366 C 146 356, 152 352, 154 348 L 246 348 C 248 352, 254 356, 254 366 L 254 466 Q 254 482 238 482 L 162 482 Q 146 482 146 466 Z"
        fill="url(#vase-glass)"
      />
      <path d="M147 384 L 253 384 L 253 466 Q 253 480 238 480 L 162 480 Q 147 480 147 466 Z" fill="url(#vase-water)" />
      <ellipse cx={200} cy={385} rx={53} ry={4.5} fill="#e8f7fa" fillOpacity={0.4} />
      <path d="M148 385 Q 200 392 252 385" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.2} />
      {/* thick glass base */}
      <path d="M149 470 Q 200 480 251 470 L 252 474 Q 200 486 148 474 Z" fill="#5f9aa6" fillOpacity={0.4} />
      <path
        d="M146 366 C 146 356, 152 352, 154 348 M246 348 C 248 352, 254 356, 254 366 L 254 466 Q 254 482 238 482 L 162 482 Q 146 482 146 466 Z"
        fill="none"
        stroke="#98c3ca"
        strokeWidth={2.2}
      />
      {/* Threaded neck */}
      <rect x={152} y={326} width={96} height={22} rx={4} fill="url(#vase-glass)" stroke="#98c3ca" strokeWidth={2.2} />
      {[330, 337, 344].map((y) => (
        <path key={y} d={`M154 ${y + 2} Q 200 ${y - 2} 246 ${y + 2}`} fill="none" stroke="#98c3ca" strokeWidth={1.6} />
      ))}
      <path d="M153 326 A 47 5 0 0 0 247 326" fill="none" stroke="#b6d6db" strokeWidth={2.4} />
      <path d="M156 328 A 44 4 0 0 0 244 328" fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1} />
      {/* Twine with a small bow */}
      <rect x={148} y={348} width={104} height={7} rx={3} fill="#b08a5a" />
      <path d="M150 351.5 L250 351.5" stroke="#6a4c26" strokeWidth={6} strokeDasharray="1.4 3" opacity={0.55} />
      <rect x={148} y={348} width={104} height={2} rx={1} fill="#e6c998" opacity={0.6} />
      <rect x={148} y={354} width={104} height={2} rx={1} fill="#000" opacity={0.12} />
      <path d="M232 352 C 222 338, 214 352, 230 356 M232 352 C 244 338, 250 352, 234 356" stroke="#b08a5a" strokeWidth={3} fill="none" />
      <path d="M231 356 L 226 374 M234 356 L 240 372" stroke="#b08a5a" strokeWidth={3} strokeLinecap="round" />
      <circle cx={232} cy={354} r={3} fill="#b08a5a" stroke="#6a4c26" strokeOpacity={0.5} strokeWidth={0.8} />
      {/* Embossed label */}
      <rect x={176} y={400} width={48} height={30} rx={6} fill="#ffffff" fillOpacity={0.22} />
      <rect x={176} y={400} width={48} height={30} rx={6} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.2} />
      <rect x={176} y={401.5} width={48} height={30} rx={6} fill="none" stroke="#5f9aa6" strokeOpacity={0.35} strokeWidth={1} />
      <path d="M186 412 H214 M190 420 H210" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />
      {/* Reflections */}
      <path d="M152 366 C 151 400, 153 440, 156 466 L 164 466 C 161 438, 159 400, 160 366 Z" fill="#ffffff" fillOpacity={0.5} />
      <path d="M242 370 L 243 450 L 247 450 L 247 370 Z" fill="#ffffff" fillOpacity={0.25} />
    </g>
  );
}

function Pitcher() {
  const body = "M150 336 C 126 384, 124 446, 160 480 L240 480 C 276 446, 274 384, 250 336 Z";
  const handle = "M246 352 C 292 352, 300 420, 252 440";
  return (
    <g>
      {/* Handle: a dark base stroke with lighter ones stacked on top reads as a rounded ceramic loop */}
      <path d={handle} fill="none" stroke="#5f7e59" strokeWidth={14} strokeLinecap="round" />
      <path d={handle} fill="none" stroke="#8fae86" strokeWidth={10} strokeLinecap="round" />
      <path d={handle} fill="none" stroke="#bcd4b3" strokeWidth={3.5} strokeLinecap="round" opacity={0.8} transform="translate(-0.5 -1)" />
      {/* Foot ring */}
      <path d="M158 478 L242 478 L240 486 Q 200 490 160 486 Z" fill="#6f8c68" />
      <path d="M160 480 L240 480" stroke="#fff" strokeOpacity={0.3} strokeWidth={1.2} />
      {/* Body */}
      <path d={body} fill="url(#vase-ceramic)" />
      <path d={body} fill="url(#vase-inner)" opacity={0.8} />
      {/* Spout and rim */}
      <path d="M152 334 L 124 322 L 150 352 Z" fill="#7f9d77" />
      <path d="M150 334 L 128 325 L 148 346 Z" fill="#a9c3a0" />
      <path d="M148 338 Q 200 352 252 338" fill="none" stroke="#4a6445" strokeOpacity={0.5} strokeWidth={6} strokeLinecap="round" transform="translate(0 2)" />
      <path d="M150 336 Q 200 348 250 336" fill="none" stroke="#cfe0c8" strokeWidth={5} strokeLinecap="round" />
      <path d="M156 335 Q 190 343 220 342" fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1.4} strokeLinecap="round" />
      {/* Painted daisies */}
      {[
        [196, 412],
        [228, 444],
        [180, 456],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <ellipse key={r} cx={0} cy={-6} rx={3} ry={5.5} transform={`rotate(${r})`} fill="#ffffff" fillOpacity={0.9} stroke="#cfdcc8" strokeWidth={0.4} />
          ))}
          <circle r={3} fill="#efc24a" />
          <circle cx={-0.8} cy={-0.8} r={1} fill="#fff3b0" />
        </g>
      ))}
      {/* Glaze highlights */}
      <path d="M150 372 C 140 402, 142 440, 160 468" fill="none" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={6} strokeLinecap="round" />
      <path d="M236 358 C 246 386, 248 420, 240 448" fill="none" stroke="#ffffff" strokeOpacity={0.3} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

function Basket() {
  // Woven rows: offset rounded cells, clipped to the basket's tapered body.
  const rows = [352, 372, 392, 412, 432, 452];
  const edge = (y: number) => 120 + (y - 344) * (18 / 126);
  return (
    <g>
      <path d="M120 344 L280 344 L262 470 Q200 486 138 470 Z" fill="#a97c45" />
      <g clipPath="url(#vase-basket-clip)">
        {rows.map((y, r) => {
          const left = edge(y);
          const cells = Math.ceil((400 - 2 * left) / 24) + 2;
          return (
            <g key={y}>
              {Array.from({ length: cells }, (_, c) => {
                const x = left - (r % 2) * 12 + c * 24 - 12;
                return (
                  <g key={c}>
                    <rect x={x} y={y} width={23} height={17} rx={5} fill={(c + r) % 2 ? "#b98a52" : "#cfa06a"} stroke="#8a5d2c" strokeWidth={0.8} />
                    <rect x={x + 3} y={y + 2} width={17} height={3.5} rx={1.7} fill="#ffffff" fillOpacity={(c + r) % 2 ? 0.1 : 0.2} />
                  </g>
                );
              })}
            </g>
          );
        })}
        <path d="M120 344 L280 344 L262 470 Q200 486 138 470 Z" fill="url(#vase-round)" />
        <path d="M120 344 L280 344 L262 470 Q200 486 138 470 Z" fill="url(#vase-inner)" opacity={0.8} />
      </g>
      <path d="M120 344 L138 470 Q200 486 262 470 L280 344" fill="none" stroke="#8a5d2c" strokeWidth={1.6} />
      {/* Rim: a thick twisted rope */}
      <rect x={114} y={332} width={172} height={16} rx={8} fill="#b7864f" />
      {Array.from({ length: 17 }, (_, i) => (
        <path key={i} d={`M${124 + i * 9.5} 334 l 5 12`} stroke="#8a5d2c" strokeWidth={1.6} strokeLinecap="round" opacity={0.65} />
      ))}
      <rect x={114} y={332} width={172} height={16} rx={8} fill="url(#vase-inner)" opacity={0.6} />
      <path d="M122 337 L278 337" stroke="#e8c48a" strokeWidth={2.4} strokeOpacity={0.7} strokeLinecap="round" />
    </g>
  );
}
