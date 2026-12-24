// Flat-lay illustrations drawn from each product's catalogue colour and category.
// Placeholders until real product images are chosen. They are not product photography.
import { getProduct } from "@/lib/catalogue";
import type { Product } from "@/lib/types";

const HEX: Record<string, string> = {
  white: "#fbfbf8", black: "#232326", grey: "#a2a6ab", navy: "#26355a", beige: "#d8c8a8", brown: "#6f482c", tan: "#c08d5a", charcoal: "#4b4f55",
  sage: "#a9b99b", wine: "#6e2036", "powder blue": "#b4cde3", indigo: "#41558a", rust: "#ba5b32", ivory: "#f3ead4", maroon: "#6d1c26", olive: "#70713f",
};

function shade(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(by < 0 ? c * (1 + by) : c + (255 - c) * by));
  return `rgb(${ch.join(",")})`;
}

const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 110;
};

interface Paint { fill: string; line: string; fold: string; inside: string }

const LONG_SLEEVE = "M72 34 L48 44 Q34 52 30 74 L12 176 Q24 184 36 182 L54 108 L54 218 Q100 228 146 218 L146 108 L164 182 Q176 184 188 176 L170 74 Q166 52 152 44 L128 34 Q100 52 72 34Z";
const SHORT_SLEEVE = "M72 34 L46 44 Q34 50 28 66 L10 108 L40 124 L54 100 L54 214 Q100 224 146 214 L146 100 L160 124 L190 108 L172 66 Q166 50 154 44 L128 34 Q100 52 72 34Z";
const KURTA = "M74 24 L52 32 Q40 38 36 56 L18 146 Q28 154 40 152 L58 92 L48 232 Q100 240 152 232 L142 92 L160 152 Q172 154 182 146 L164 56 Q160 38 148 32 L126 24 Q100 38 74 24Z";

function Buttons({ from, to, step, c }: { from: number; to: number; step: number; c: string }) {
  const ys = [];
  for (let y = from; y <= to; y += step) ys.push(y);
  return ys.map((y) => <circle key={y} cx="100" cy={y} r="2" fill={c} />);
}

function Top({ p, c }: { p: Product; c: Paint }) {
  const has = (re: RegExp) => re.test(p.name);
  const s = { fill: "none", stroke: c.line, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const body = { fill: c.fill, stroke: c.line, strokeWidth: 1.8, strokeLinejoin: "round" as const };

  if (has(/kurta/i)) {
    const long = has(/long/i);
    return (
      <g>
        <path d={KURTA} {...body} />
        <path d="M78 25 Q100 14 122 25 L118 33 Q100 40 82 33Z" {...body} />
        <path d="M100 38 V104 M94 104 H106 M58 92 L56 128 M142 92 L144 128 M52 196 L60 232 M148 196 L140 232" {...s} />
        <Buttons from={50} to={96} step={15} c={c.line} />
        {long && <path d="M90 40 V108 H110 V40" {...s} strokeDasharray="2 4" strokeWidth={2.4} />}
      </g>
    );
  }

  if (has(/tee|polo/i)) {
    return (
      <g>
        <path d={SHORT_SLEEVE} {...body} />
        <path d="M54 100 L50 78 M146 100 L150 78 M15 97 L44 113 M185 97 L156 113 M55 206 Q100 216 145 206" {...s} />
        {has(/polo/i) ? (
          <>
            <path d="M76 31 Q100 48 124 31 L130 42 L110 60 L100 50 L90 60 L70 42Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M94 56 V88 H106 V56" {...s} />
            <Buttons from={66} to={80} step={13} c={c.line} />
          </>
        ) : (
          <>
            <path d="M72 34 Q100 60 128 34 Q100 46 72 34Z" fill={c.inside} stroke={c.line} strokeWidth="1.6" />
            <path d="M68 36 Q100 70 132 36" {...s} />
          </>
        )}
        {has(/graphic/i) && (
          <g fill={c.line} opacity=".75">
            <path d="M72 104 H128 V112 H72Z M72 118 H112 V126 H72Z" />
            <circle cx="122" cy="146" r="11" />
            <path d="M72 134 H104 V158 H72Z" />
          </g>
        )}
      </g>
    );
  }

  const camp = has(/camp/i);
  const band = has(/mandarin|band/i);
  const bodyPath = camp ? SHORT_SLEEVE : LONG_SLEEVE;
  const clip = `clip-${p.id}`;
  return (
    <g>
      <path d={bodyPath} {...body} />
      {camp && (
        <>
          <clipPath id={clip}><path d={bodyPath} /></clipPath>
          <g clipPath={`url(#${clip})`} fill={shade(c.fill, 0.55)} opacity=".75">
            {[0, 1, 2, 3, 4, 5].flatMap((r) => [0, 1, 2, 3, 4].map((k) => (
              <path key={`${r}-${k}`} transform={`translate(${16 + k * 40 + (r % 2) * 20} ${60 + r * 30}) rotate(${r * 40 + k * 25})`} d="M0 -10 Q9 0 0 10 Q-9 0 0 -10Z" />
            )))}
          </g>
        </>
      )}
      {has(/dobby/i) && (
        <>
          <clipPath id={clip}><path d={bodyPath} /></clipPath>
          <g clipPath={`url(#${clip})`} stroke={c.line} strokeWidth="1" opacity=".35">
            {Array.from({ length: 24 }, (_, k) => <path key={k} d={`M0 ${36 + k * 8} H200`} strokeDasharray="2 6" strokeDashoffset={(k % 2) * 4} />)}
          </g>
        </>
      )}
      <path d="M54 108 L52 82 M146 108 L148 82" {...s} />
      {!camp && <path d="M16 164 L40 170 M184 164 L160 170" {...s} />}
      <path d="M94 56 V221 M106 56 V221" {...s} strokeWidth={1.1} opacity=".7" />
      <Buttons from={72} to={204} step={22} c={c.line} />
      {band ? (
        <path d="M74 35 Q100 20 126 35 L122 46 Q100 56 78 46Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
      ) : camp ? (
        <path d="M74 33 L64 46 L78 62 L90 54 L100 82 L110 54 L122 62 L136 46 L126 33 Q100 46 74 33Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
      ) : (
        <>
          <path d="M76 32 Q100 22 124 32 Q100 48 76 32Z" fill={c.inside} stroke={c.line} strokeWidth="1.4" />
          <path d="M76 32 L70 44 L88 66 L100 48 L112 66 L130 44 L124 32 Q100 46 76 32Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
        </>
      )}
      {has(/oxford|denim/i) && <path d="M116 92 H138 V112 L127 119 L116 112Z" {...s} />}
      {has(/denim/i) && <path d="M62 92 H84 V112 L73 119 L62 112Z M54 78 Q76 84 94 80 M146 78 Q124 84 106 80" {...s} />}
      {has(/satin/i) && <path d="M68 92 Q60 140 72 204 M126 96 Q138 146 128 206" stroke={shade(c.fill, 0.35)} strokeWidth="3" fill="none" opacity=".55" strokeLinecap="round" />}
    </g>
  );
}

function Bottom({ p, c }: { p: Product; c: Paint }) {
  const has = (re: RegExp) => re.test(p.name);
  const s = { fill: "none", stroke: c.line, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const wide = has(/relaxed|linen|straight|pleated/i);
  const d = wide
    ? "M58 14 H142 L156 226 Q134 234 112 226 L101 84 L99 84 L88 226 Q66 234 44 226Z"
    : "M60 14 H140 L148 226 Q132 232 116 226 L101 84 L99 84 L84 226 Q68 232 52 226Z";
  return (
    <g>
      <path d={d} fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M58 28 H142 M100 28 V84 M100 62 Q112 60 111 28" {...s} />
      <circle cx="100" cy="21" r="2.4" fill={c.line} />
      <path d="M72 14 V28 M128 14 V28" {...s} strokeWidth={3} />
      {has(/jeans/i) ? (
        <path d="M60 30 Q66 48 84 46 V30 M140 30 Q134 48 116 46 V30 M55 80 L48 218 M145 80 L152 218" {...s} strokeDasharray="4 3" />
      ) : (
        <path d="M64 28 L58 58 M136 28 L142 58" {...s} />
      )}
      {has(/pleated|formal/i) && <path d="M80 28 L74 224 M120 28 L126 224" {...s} strokeWidth={1.2} opacity=".7" />}
      {has(/pleated/i) && <path d="M87 28 L85 56 M113 28 L115 56" {...s} />}
      {has(/cargo/i) && <path d="M46 118 H72 V152 H45Z M46 128 H72 M128 118 H154 L155 152 H128Z M128 128 H154" {...s} fill={c.fold} />}
    </g>
  );
}

/** One shoe from above; the pair is this and its mirror image. */
function Shoe({ p, c }: { p: Product; c: Paint }) {
  const has = (re: RegExp) => re.test(p.name);
  const s = { fill: "none", stroke: c.line, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const chunky = has(/chunky/i);
  const sole = "M46 28 C70 28 78 58 75 96 C73 120 75 142 73 172 C71 200 60 212 47 212 C34 212 24 200 23 174 C22 146 16 126 15 98 C13 60 24 28 46 28Z";

  if (has(/sandals/i)) {
    return (
      <g>
        <path d={sole} fill={shade(c.fill, 0.28)} stroke={c.line} strokeWidth="1.8" />
        <path d="M14 92 Q30 74 46 72 Q62 74 76 90 L75 122 Q60 104 46 104 Q30 104 17 124Z" fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M42 74 Q38 54 34 46 L42 42 Q48 56 51 74Z" fill={c.fill} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M22 98 Q46 80 70 97 M22 108 Q46 90 71 107" {...s} strokeDasharray="1 5" strokeWidth={2.4} />
      </g>
    );
  }
  return (
    <g>
      {(has(/sneakers/i)) && <path d={sole} fill={chunky ? "#eceeee" : "#fff"} stroke={c.line} strokeWidth={chunky ? 9 : 5} />}
      <path d={sole} fill={c.fill} stroke={c.line} strokeWidth="1.8" />
      <path d="M46 120 C62 120 64 136 63 160 C62 186 58 198 47 198 C36 198 32 186 31 160 C30 136 32 120 46 120Z" fill={c.inside} stroke={c.line} strokeWidth="1.6" />
      {has(/loafers/i) && (
        <>
          <path d="M27 112 C28 74 36 56 46 56 C56 56 64 74 65 112" {...s} />
          <path d="M16 104 Q46 88 75 104 L75 120 Q46 104 18 122Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
          {has(/penny/i) && <path d="M38 105 Q46 100 54 105" {...s} strokeWidth={3} />}
        </>
      )}
      {has(/sneakers|derby/i) && (
        <>
          <path d="M33 122 L36 78 Q46 70 56 78 L60 122Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M35 86 H57 M34 96 H58 M34 106 H59 M33 115 H59" {...s} strokeWidth={has(/derby/i) ? 1.6 : 3} stroke={has(/sneakers/i) ? "#fff" : c.line} />
          {has(/sneakers/i) && <path d="M35 84 H57 M34 94 H58 M34 104 H59 M33 113 H59" {...s} strokeWidth={0.8} />}
          {has(/derby/i) && <path d="M20 74 Q46 58 72 74" {...s} />}
          {chunky && <path d="M17 112 Q26 140 27 176 M75 112 Q68 140 69 176" {...s} strokeWidth={4} opacity=".6" />}
        </>
      )}
    </g>
  );
}

function Layer({ p, c }: { p: Product; c: Paint }) {
  const has = (re: RegExp) => re.test(p.name);
  const s = { fill: "none", stroke: c.line, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (has(/nehru/i)) {
    return (
      <g>
        <path d="M76 32 L50 42 Q56 74 48 102 L46 214 Q100 226 154 214 L152 102 Q144 74 150 42 L124 32 Q100 44 76 32Z" fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M76 33 Q100 18 124 33 L121 46 Q100 56 79 46Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" />
        <path d="M100 52 V220 M60 168 H86 M114 168 H140 M116 96 H138" {...s} />
        <Buttons from={70} to={196} step={25} c={c.line} />
      </g>
    );
  }
  if (has(/blazer/i)) {
    return (
      <g>
        <path d={LONG_SLEEVE} fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M74 33 Q100 24 126 33 L101 138 L99 138Z" fill={c.inside} stroke={c.line} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M74 33 L58 60 L72 66 L64 76 L99 138 L82 60Z M126 33 L142 60 L128 66 L136 76 L101 138 L118 60Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M100 138 Q101 190 92 222 M54 108 L52 82 M146 108 L148 82 M62 168 H88 V176 H62Z M112 168 H138 V176 H112Z M120 104 L138 100" {...s} />
        <Buttons from={146} to={170} step={24} c={c.line} />
      </g>
    );
  }
  return (
    <g>
      <path d={LONG_SLEEVE} fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M76 32 L68 46 L88 70 L100 50 L112 70 L132 46 L124 32 Q100 46 76 32Z" fill={c.fold} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M94 60 V221 M106 60 V221 M54 108 L52 82 M146 108 L148 82 M16 164 L40 170 M184 164 L160 170" {...s} />
      <path d="M60 92 H88 V122 H60Z M60 101 H88 M112 92 H140 V122 H112Z M112 101 H140 M60 158 H88 V194 H60Z M112 158 H140 V194 H112Z" {...s} fill={c.fold} />
      <Buttons from={80} to={206} step={25} c={c.line} />
    </g>
  );
}

function Accessory({ p, c }: { p: Product; c: Paint }) {
  const metal = "#c9ccd0";
  if (/belt/i.test(p.name)) {
    return (
      <g fill="none">
        <circle cx="100" cy="124" r="62" stroke={c.line} strokeWidth="25" />
        <circle cx="100" cy="124" r="62" stroke={c.fill} strokeWidth="21.5" />
        <circle cx="100" cy="124" r="55" stroke={c.fold} strokeWidth="1.4" strokeDasharray="4 4" />
        <rect x="82" y="44" width="36" height="36" rx="4" stroke="#5e6266" strokeWidth="8.5" />
        <rect x="82" y="44" width="36" height="36" rx="4" stroke={metal} strokeWidth="5.5" />
        <path d="M100 44 V72" stroke="#7d8287" strokeWidth="4" strokeLinecap="round" />
      </g>
    );
  }
  if (/watch/i.test(p.name)) {
    return (
      <g stroke={c.line} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M80 92 L84 18 H116 L120 92Z M80 148 L84 226 Q100 234 116 226 L120 148Z" fill={c.fill} />
        <circle cx="100" cy="120" r="41" fill={metal} stroke="#6b7075" />
        <circle cx="100" cy="120" r="34" fill="#fcfcfa" stroke="#6b7075" />
        <path d="M100 120 L84 108 M100 120 L114 98" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" />
        <path d="M100 90 V95 M100 145 V150 M70 120 H75 M125 120 H130" stroke="#111" strokeWidth="2" />
        <rect x="140" y="115" width="7" height="10" fill={metal} stroke="#6b7075" />
      </g>
    );
  }
  return (
    <g>
      <path d="M100 44 L172 120 L100 196 L28 120Z" fill={c.fill} stroke={c.line} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M100 58 L158 120 L100 182 L42 120Z" fill="none" stroke={shade(c.fill, 0.55)} strokeWidth="2.4" />
      <g fill={shade(c.fill, 0.55)}>{[[100, 88], [78, 120], [122, 120], [100, 152], [100, 120]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" />)}</g>
    </g>
  );
}

function Drawing({ p }: { p: Product }) {
  const fill = HEX[p.colour] ?? "#bbbbbb";
  const dark = isDark(fill);
  const c: Paint = {
    fill,
    line: dark ? shade(fill, 0.42) : shade(fill, -0.48),
    fold: dark ? shade(fill, 0.09) : shade(fill, -0.06),
    inside: dark ? shade(fill, -0.45) : shade(fill, -0.26),
  };
  if (p.slot === "top") return <Top p={p} c={c} />;
  if (p.slot === "bottom") return <Bottom p={p} c={c} />;
  if (p.slot === "layer") return <Layer p={p} c={c} />;
  if (p.slot === "accessory") return <Accessory p={p} c={c} />;
  return (
    <g>
      <g transform="translate(8 0)"><Shoe p={p} c={c} /></g>
      <g transform="translate(192 0) scale(-1 1)"><Shoe p={p} c={c} /></g>
    </g>
  );
}

export function ProductArt({ product, className }: { product: Product; className?: string }) {
  return (
    <svg viewBox="0 0 200 240" className={className} role="img" aria-label={`Illustration of ${product.name} in ${product.colour}`}>
      <Drawing p={product} />
    </svg>
  );
}

// Where each piece sits in a flat-lay: x, y, width on a 400 x 440 board.
const PLACES = {
  layer: { x: 0, y: 0, w: 200 },
  top: { x: -8, y: -8, w: 246 },
  bottom: { x: 184, y: 62, w: 236 },
  footwear: { x: 40, y: 266, w: 148 },
  accessory: { x: 268, y: 0, w: 68 },
} as const;

/** A whole look laid out as if on a table. */
export function FlatLay({ ids, className }: { ids: string[]; className?: string }) {
  const items = ids.map((id) => getProduct(id)).filter((p): p is Product => !!p);
  const layered = items.some((p) => p.slot === "layer") && items.some((p) => p.slot === "top");
  const few = items.length <= 2;
  return (
    <svg viewBox="0 0 400 440" className={className} role="img" aria-label={`Laid out together: ${items.map((p) => `${p.colour} ${p.name}`).join(", ")}`}>
      {items.map((p, i) => {
        let place: { x: number; y: number; w: number } = PLACES[p.slot];
        if (few) place = items.length === 1 ? { x: 70, y: 64, w: 260 } : { x: -4 + i * 196, y: 88, w: 212 };
        else if (layered && p.slot === "layer") place = { x: -14, y: 0, w: 204 };
        else if (layered && p.slot === "top") place = { x: 112, y: 26, w: 184 };
        else if (layered && p.slot === "bottom") place = { x: 222, y: 132, w: 196 };
        return (
          <svg key={p.id} x={place.x} y={place.y} width={place.w} height={place.w * 1.2} viewBox="0 0 200 240">
            <Drawing p={p} />
          </svg>
        );
      })}
    </svg>
  );
}
