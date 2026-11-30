// Hand-drawn SVG art for the cards: eight court portraits, the card back and the landing-page Princess.
import { useId, type ReactNode } from 'react';
import { CARDS, type CardName } from '../../shared/cards.ts';

const C = {
  paper: '#f3e9d8', cream: '#fbf5ea', champ: '#e6d3ac', champD: '#c4a77a',
  rose: '#d8a1a4', roseD: '#b8737d', blush: '#f2cfcf',
  lav: '#b9a7c9', lavD: '#8d78a8', sage: '#9fb59a', sageD: '#6f8a6e',
  blue: '#b7cde0', blueD: '#7d9bb8', plum: '#4a2b45', plumD: '#2e1a2c',
};
const INK = C.plum;
const ink = (w = 1.4) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });
const usePid = () => 'a' + useId().replace(/[^a-zA-Z0-9]/g, '');
type P = { p: string };

/* ---------- shared helpers ---------- */

function Frame({ p, w, h, className, label, children, grain }: P & { w: number; h: number; className?: string; label: string; children: ReactNode; grain?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={grain ? 'xMidYMid meet' : 'xMidYMid slice'} className={className} role="img" aria-label={label}>
      <defs>
        <filter id={`${p}g`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.29 0 0 0 0 0.17 0 0 0 0 0.27 1.5 0 0 0 -0.72" />
        </filter>
        {/* watercolour bloom: wobbly, softened edges */}
        <filter id={`${p}w`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        <filter id={`${p}b`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      {children}
      <rect width={w} height={h} filter={`url(#${p}g)`} opacity="0.22" style={{ mixBlendMode: 'multiply' }} pointerEvents="none" clipPath={grain} />
    </svg>
  );
}

type EyeKind = 'dot' | 'happy' | 'lid';
function Eye({ x, y, k = 'dot', dx = 0, dy = 0, s = 1, c = C.plumD }: { x: number; y: number; k?: EyeKind; dx?: number; dy?: number; s?: number; c?: string }) {
  if (k === 'happy') return <path d={`M${x - 3.4 * s} ${y + 1}Q${x} ${y - 3.4 * s} ${x + 3.4 * s} ${y + 1}`} fill="none" stroke={c} strokeWidth={1.8 * s} strokeLinecap="round" />;
  if (k === 'lid') return (
    <g>
      <path d={`M${x - 2.9 * s + dx} ${y + 0.2}Q${x + dx} ${y + 4.4 * s} ${x + 2.9 * s + dx} ${y + 0.2}Z`} fill={c} />
      <path d={`M${x - 3.8 * s} ${y + 0.4}Q${x} ${y - 1.6 * s} ${x + 3.8 * s} ${y + 0.4}`} fill="none" stroke={c} strokeWidth={1.6 * s} strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      <ellipse cx={x + dx} cy={y + dy} rx={2.5 * s} ry={3.1 * s} fill={c} />
      <circle cx={x + dx + 0.9 * s} cy={y + dy - 1.1 * s} r={0.85 * s} fill="#fff" />
    </g>
  );
}

const Cheeks = ({ x, y, gap = 13, r = 4.6, o = 0.45, c = '#e3979b' }: { x: number; y: number; gap?: number; r?: number; o?: number; c?: string }) => (
  <g fill={c} opacity={o}><circle cx={x - gap} cy={y} r={r} /><circle cx={x + gap} cy={y} r={r} /></g>
);

/** An arm drawn as thick outlined strokes: upper arm d, optional narrower forearm d2. */
const Limb = ({ d, d2 = '', w, w2 = w * 0.8, c }: { d: string; d2?: string; w: number; w2?: number; c: string }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={INK} strokeWidth={w + 2.8} /><path d={d2} stroke={INK} strokeWidth={w2 + 2.8} />
    <path d={d} stroke={c} strokeWidth={w} /><path d={d2} stroke={c} strokeWidth={w2} />
  </g>
);

/** Scale a head about its centre and nudge it down, so necks stay short. */
const headAt = (cx: number, cy: number, dy: number, s: number) => `translate(${cx} ${cy + dy}) scale(${s}) translate(${-cx} ${-cy})`;

const Hand = ({ x, y, rx = 7, ry = 6.2, rot = 0, skin }: { x: number; y: number; rx?: number; ry?: number; rot?: number; skin: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <ellipse rx={rx} ry={ry} fill={skin} {...ink(1.3)} />
    <path d={`M${-rx * 0.2} ${-ry * 0.6}V${ry * 0.1}M${rx * 0.3} ${-ry * 0.5}V${ry * 0.2}`} {...ink(0.9)} opacity="0.55" />
  </g>
);

function Rose({ x, y, r = 7, c = C.rose, d = C.roseD }: { x: number; y: number; r?: number; c?: string; d?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={c} />
      <path d={`M${-r * 0.55} ${r * 0.15}Q${-r * 0.55} ${-r * 0.6} ${r * 0.1} ${-r * 0.55}Q${r * 0.62} ${-r * 0.4} ${r * 0.45} ${r * 0.18}Q${r * 0.2} ${r * 0.58} ${-r * 0.22} ${r * 0.3}Q${-r * 0.1} ${-r * 0.1} ${r * 0.15} ${-r * 0.05}`} fill="none" stroke={d} strokeWidth={Math.max(1, r * 0.2)} strokeLinecap="round" />
    </g>
  );
}

const Leaf = ({ x, y, rot = 0, s = 1, c = C.sageD }: { x: number; y: number; rot?: number; s?: number; c?: string }) => (
  <path d="M0 0Q6 -5 12 0Q6 5 0 0Z" fill={c} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} />
);

function Blossom({ x, y, r = 6, rot = 0, c = C.blush, d = C.roseD }: { x: number; y: number; r?: number; rot?: number; c?: string; d?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cy={-r * 0.55} rx={r * 0.42} ry={r * 0.56} fill={c} stroke={d} strokeWidth={0.6} strokeOpacity={0.5} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.24} fill={d} />
    </g>
  );
}

const Sparkle = ({ x, y, r = 4, c = C.cream, o = 1 }: { x: number; y: number; r?: number; c?: string; o?: number }) => (
  <path d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={c} opacity={o} />
);

const Petal = ({ x, y, rot = 0, s = 1, c = C.blush }: { x: number; y: number; rot?: number; s?: number; c?: string }) => (
  <path d="M0 0C2 -4 8 -4 9 0C8 3 3 4 0 0Z" fill={c} stroke={C.roseD} strokeWidth="0.5" strokeOpacity="0.6" transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} />
);

/** A hanging wisteria raceme: florets shrinking toward the tip. */
function Wisteria({ x, y, len = 50, s = 1 }: { x: number; y: number; len?: number; s?: number }) {
  const n = Math.round(len / (5 * s));
  return (
    <g>
      <path d={`M${x} ${y}Q${x + 3 * s} ${y + len * 0.5} ${x} ${y + len}`} stroke={C.sageD} strokeWidth={1.2 * s} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const t = i / n;
        const r = (5.2 - 3.6 * t) * s;
        const wob = (i % 2 ? 1 : -1) * r * 0.7;
        return <circle key={i} cx={x + wob + 2 * s * Math.sin(t * 3)} cy={y + t * len} r={r} fill={i % 3 === 1 ? C.lavD : i % 3 === 2 ? '#cfc0dd' : C.lav} />;
      })}
    </g>
  );
}

/** Heart path centred on 0,0, about 2r wide. */
const heart = (r: number) => `M0 ${r * 0.95}C${-r * 1.35} ${r * 0.1} ${-r * 1.05} ${-r * 0.95} ${-r * 0.48} ${-r * 0.95}C${-r * 0.18} ${-r * 0.95} 0 ${-r * 0.72} 0 ${-r * 0.5}C0 ${-r * 0.72} ${r * 0.18} ${-r * 0.95} ${r * 0.48} ${-r * 0.95}C${r * 1.05} ${-r * 0.95} ${r * 1.35} ${r * 0.1} 0 ${r * 0.95}Z`;

function Envelope({ x, y, w, h, rot = 0, seal = 0.2, c = '#d9788a' }: { x: number; y: number; w: number; h: number; rot?: number; seal?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1.5} fill={C.cream} {...ink(1.3)} />
      <path d={`M${-w / 2} ${-h / 2}L0 ${h * 0.12}L${w / 2} ${-h / 2}`} fill="none" stroke={C.champD} strokeWidth="1.2" />
      <path d={heart(w * seal)} transform={`translate(0 ${h * 0.1})`} fill={c} stroke={C.roseD} strokeWidth="0.8" />
    </g>
  );
}

/* ---------- 1 Guard ---------- */

const GUARD_ROSES: [number, number, number][] = [[20, 214, 7], [24, 176, 8], [24, 138, 7], [30, 102, 8], [44, 72, 7], [64, 50, 8], [88, 38, 6], [112, 37, 7], [136, 47, 8], [156, 66, 7], [170, 98, 8], [176, 134, 7], [178, 172, 8], [180, 210, 7]];

function Guard({ p }: P) {
  const skin = '#a8714f', shade = '#8b5a3e';
  return (
    <>
      <defs>
        <linearGradient id={`${p}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7598" /><stop offset="0.55" stopColor={C.blueD} /><stop offset="1" stopColor="#d9dfe8" />
        </linearGradient>
        <pattern id={`${p}lat`} width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V15M0 0H15" stroke={C.paper} strokeWidth="2.2" opacity="0.4" />
        </pattern>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}sky)`} />
      <g filter={`url(#${p}w)`} opacity="0.5">
        <ellipse cx="100" cy="150" rx="70" ry="60" fill="#e9d6d8" />
        <ellipse cx="150" cy="60" rx="40" ry="26" fill="#c3b3d3" />
      </g>
      {[[52, 22], [140, 18], [160, 38], [76, 14], [118, 26]].map(([x, y]) => <Sparkle key={x} x={x} y={y} r={2.2} />)}
      <path d="M0 240V0H200V240H178V112C178 62 146 30 100 30C54 30 22 62 22 112V240Z" fill={`url(#${p}lat)`} />
      <path d="M22 240V112C22 62 54 30 100 30C146 30 178 62 178 112V240" fill="none" stroke={C.sageD} strokeWidth="6" />
      {GUARD_ROSES.map(([x, y, r], i) => (
        <g key={i}>
          <Leaf x={x} y={y} rot={i * 47} s={0.9} />
          <Leaf x={x} y={y} rot={i * 47 + 150} s={0.8} c={C.sage} />
          <Rose x={x} y={y} r={r} c={i % 3 ? C.rose : C.blush} />
        </g>
      ))}
      {/* figure */}
      <path d="M82 114V144Q92 150 102 144V114Z" fill={shade} />
      <path d="M14 240C16 196 28 166 56 154C70 149 80 147 92 147C104 147 114 149 128 154C156 166 168 196 170 240Z" fill={C.blueD} {...ink()} />
      <path d="M52 158C66 151 80 149 92 149C104 149 118 151 132 158L140 240H44Z" fill={C.blue} {...ink()} />
      <path d="M56 226H136" stroke={C.cream} strokeWidth="3" />
      <path d="M74 148Q92 162 110 148Q104 141 92 143Q80 141 74 148Z" fill={C.cream} {...ink(1.2)} />
      <path d="M79 174H105V188Q105 200 92 205Q79 200 79 188Z" fill={C.cream} {...ink(1.2)} />
      <Leaf x={86} y={190} rot={150} s={0.7} /><Leaf x={98} y={190} rot={30} s={0.7} />
      <Rose x={92} y={186} r={6.5} />
      <g transform={headAt(92, 100, 5, 1.1)}>
      <path d="M64 90C60 104 62 118 70 124C74 112 74 100 74 92ZM120 90C124 104 122 118 114 124C110 112 110 100 110 92Z" fill={C.plumD} />
      <ellipse cx="92" cy="100" rx="22.5" ry="24.5" fill={skin} {...ink()} />
      <path d="M71 96C74 88 82 86 92 86C102 86 110 88 113 96C110 92 102 91 92 91C82 91 74 92 71 96Z" fill={C.plumD} />
      <Eye x={83} y={102} dx={1.2} />
      <Eye x={101} y={102} dx={1.2} />
      <path d="M77 95Q83 93 88 95M96 91Q101 85 107 89" {...ink(1.8)} fill="none" stroke={C.plumD} />
      <path d="M92 105Q95 109 91 110" {...ink(1.2)} fill="none" stroke={shade} />
      <path d="M86 116Q92 116.5 99 113.5" {...ink(1.5)} fill="none" />
      <Cheeks x={92} y={111} gap={12} c="#d7807f" o={0.5} />
      {/* helmet and plume */}
      <path d="M93 52C97 36 88 19 70 16C57 14 48 22 50 31C60 24 74 27 80 36C85 43 88 49 89 54Z" fill={C.rose} {...ink()} />
      <path d="M88 47C86 36 78 27 63 24" fill="none" stroke={C.roseD} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M67 91C65 63 78 51 92 51C106 51 119 63 117 91Z" fill="#d6e0ea" {...ink(1.5)} />
      <path d="M76 70C78 61 84 56 90 56" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <path d="M63 89Q92 80 121 89L121 96Q92 87 63 96Z" fill={C.blueD} {...ink(1.4)} />
      <circle cx="92" cy="51" r="3.2" fill={C.champ} {...ink(1.1)} />
      </g>
      {/* halberd */}
      <g transform="translate(113 147) rotate(24)">
        <rect x="-3" y="-118" width="6" height="250" rx="3" fill="#8a6052" {...ink(1.3)} />
        <path d="M3 -114C21 -116 33 -104 33 -91C33 -81 27 -73 3 -77Z" fill="#e8ecf1" {...ink(1.4)} />
        <path d="M7 -108C19 -108 27 -100 28 -91" fill="none" stroke={C.blueD} strokeWidth="1.6" opacity="0.8" />
        <path d="M-3 -104C-9 -103 -14 -100 -17 -97C-13 -95 -8 -93 -3 -92Z" fill="#e8ecf1" {...ink(1.2)} />
        <path d="M-3 -117C-2 -124 -1 -129 0 -133C1 -129 2 -124 3 -117Z" fill="#e8ecf1" {...ink(1.2)} />
        <path d="M-3 -72C-11 -66 -9 -58 -15 -51M3 -72C10 -64 6 -58 11 -50" fill="none" stroke={C.roseD} strokeWidth="2.6" strokeLinecap="round" />
      </g>
      <Limb d="M44 166C32 184 32 204 46 212" d2="M46 212C60 214 74 206 86 198" w={18} w2={14} c={C.blueD} />
      <Limb d="M146 164C162 178 162 194 150 198" d2="M150 198C138 190 126 168 118 154" w={18} w2={14} c={C.blueD} />
      <Hand x={113} y={147} rot={24} rx={8} ry={6.8} skin={skin} />
      <Hand x={90} y={196} rot={24} rx={8} ry={6.8} skin={skin} />
    </>
  );
}

/* ---------- 2 Priest ---------- */

function Priest({ p }: P) {
  const skin = '#f0d2bf', shade = '#dcb39d';
  return (
    <>
      <defs>
        <linearGradient id={`${p}wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#566b58" /><stop offset="1" stopColor="#869d82" />
        </linearGradient>
        <linearGradient id={`${p}glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.lav} /><stop offset="1" stopColor="#e3d6ea" />
        </linearGradient>
        <radialGradient id={`${p}lamp`}>
          <stop offset="0" stopColor={C.cream} stopOpacity="0.95" /><stop offset="0.35" stopColor={C.champ} stopOpacity="0.55" /><stop offset="1" stopColor={C.champ} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}wall)`} />
      <path d="M50 150V72C50 34 74 13 100 4C126 13 150 34 150 72V150Z" fill={C.sageD} />
      <path d="M56 150V74C56 40 77 20 100 11C123 20 144 40 144 74V150Z" fill={`url(#${p}glass)`} />
      <g opacity="0.85">
        <rect x="56" y="98" width="22" height="26" fill={C.blue} />
        <rect x="122" y="74" width="22" height="24" fill={C.blush} />
        <rect x="78" y="124" width="22" height="26" fill={C.lavD} />
        <rect x="100" y="98" width="22" height="26" fill={C.lavD} opacity="0.7" />
        <rect x="122" y="124" width="22" height="26" fill={C.blue} />
        <rect x="56" y="74" width="22" height="24" fill={C.lavD} opacity="0.6" />
      </g>
      <circle cx="100" cy="46" r="17" fill={C.lavD} />
      {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="100" cy="36" rx="4.5" ry="7" fill={C.blush} transform={`rotate(${a} 100 46)`} />)}
      <circle cx="100" cy="46" r="4" fill={C.champ} />
      <path d="M56 74H144M56 98H144M56 124H144M78 74V150M100 63V150M122 74V150" stroke={C.plum} strokeWidth="2" opacity="0.55" />
      <circle cx="100" cy="46" r="17" fill="none" stroke={C.plum} strokeWidth="2" opacity="0.55" />
      <path d="M56 150V74C56 40 77 20 100 11C123 20 144 40 144 74V150" fill="none" {...ink(1.6)} />
      <path d="M44 150H156V158H44Z" fill="#b7c6b2" {...ink(1.2)} />
      <path d="M64 150L20 240H70ZM136 150L180 240H130Z" fill={C.cream} opacity="0.1" />
      {/* figure */}
      <path d="M12 240C16 196 34 166 64 154C78 149 122 149 136 154C166 166 184 196 188 240Z" fill={C.sage} {...ink()} />
      <path d="M100 164C96 190 98 214 100 240M60 176C70 196 72 216 70 240M140 196C132 210 130 224 130 240" fill="none" stroke={C.sageD} strokeWidth="1.6" opacity="0.7" />
      <path d="M46 164C34 116 52 62 100 42C148 62 166 116 154 164C134 152 66 152 46 164Z" fill="#a9bea4" {...ink(1.5)} />
      <path d="M62 154C56 112 68 70 100 62C132 70 144 112 138 154C122 146 78 146 62 154Z" fill="#46594a" />
      <path d="M100 46C84 56 70 72 66 92" fill="none" stroke={C.cream} strokeWidth="2" opacity="0.5" strokeLinecap="round" />
      <g transform={headAt(100, 110, 2, 1.14)}>
      <ellipse cx="100" cy="110" rx="19.5" ry="21.5" fill={skin} {...ink(1.2)} />
      <path d="M80 106C81 92 90 86 100 86C110 86 119 92 120 106C112 98 88 98 80 106Z" fill={C.plum} opacity="0.22" />
      <path d="M83 120C85 134 93 141 100 141C107 141 115 134 117 120C110 127 90 127 83 120Z" fill={C.cream} {...ink(1.2)} />
      <path d="M85 101Q91 96 96 100M104 100Q109 96 115 101" fill="none" stroke={C.cream} strokeWidth="3.2" strokeLinecap="round" />
      <Eye x={92} y={109} k="happy" s={0.8} />
      <Eye x={108} y={109} k="happy" s={0.8} />
      <g fill="#fff" fillOpacity="0.28" {...ink(1.5)}><circle cx="92" cy="108.5" r="6.6" /><circle cx="108" cy="108.5" r="6.6" /></g>
      <path d="M98.6 107.5Q100 105.8 101.4 107.5" fill="none" {...ink(1.3)} />
      <path d="M100 113C103 114 103.5 117.5 99.5 118" fill="none" stroke={shade} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M94.5 123.5Q101 127.5 106.5 121.5" fill="none" {...ink(1.4)} />
      <Cheeks x={100} y={118} gap={12} r={4} />
      </g>
      {/* lantern */}
      <circle cx="150" cy="208" r="62" fill={`url(#${p}lamp)`} />
      <path d="M126 178C130 160 156 158 168 174C177 186 172 200 160 202C148 202 136 196 130 190C127 186 125 182 126 178Z" fill={C.sage} {...ink(1.3)} />
      <ellipse cx="160" cy="194" rx="10" ry="5.5" fill="#46594a" transform="rotate(-28 160 194)" />
      <Hand x={155} y={192} skin={skin} rot={-10} />
      <path d="M152 197V204" {...ink(1.5)} />
      <path d="M141 208Q152 198 163 208Z" fill="#7a5a55" {...ink(1.2)} />
      <rect x="142" y="208" width="20" height="25" rx="3" fill={C.cream} {...ink(1.3)} />
      <path d="M152 214C156 218 156 224 152 227C148 224 148 218 152 214Z" fill="#efc98f" />
      <path d="M147 208V233M157 208V233" stroke={INK} strokeWidth="1" opacity="0.6" />
      <path d="M140 233H164Q161 239 152 239Q143 239 140 233Z" fill="#7a5a55" {...ink(1.2)} />
    </>
  );
}

/* ---------- 3 Baron ---------- */

const MOUSTACHE = 'M100 104C106 100 116 99 124 103C130 106 136 106 138 100C139 95 134 92 131 96C135 95 136 100 132 102C126 104 120 111 111 111C106 111 102 109 100 107Z';

function Baron({ p }: P) {
  const skin = '#c99a72', shade = '#ad7f5a', hair = '#3b2f3d';
  return (
    <>
      <defs>
        <linearGradient id={`${p}wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efe2c9" /><stop offset="1" stopColor="#d8c4a3" />
        </linearGradient>
        <pattern id={`${p}dam`} width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M11 3Q15 11 11 19Q7 11 11 3Z" fill={C.lav} opacity="0.35" />
        </pattern>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}wall)`} />
      <rect width="200" height="240" fill={`url(#${p}dam)`} />
      <g filter={`url(#${p}w)`} opacity="0.4"><ellipse cx="100" cy="110" rx="60" ry="70" fill={C.cream} /></g>
      <ellipse cx="34" cy="80" rx="22" ry="28" fill="#c7d3c3" stroke={C.champD} strokeWidth="5" />
      <ellipse cx="34" cy="80" rx="24.5" ry="30.5" fill="none" {...ink(1.2)} />
      <path d="M20 106C22 94 28 90 34 90C40 90 46 94 48 106Z" fill={C.sageD} /><circle cx="34" cy="80" r="7" fill={C.sageD} />
      <rect x="146" y="36" width="44" height="54" fill={C.blue} stroke={C.champD} strokeWidth="5" />
      <rect x="143.5" y="33.5" width="49" height="59" fill="none" {...ink(1.2)} />
      <path d="M148 84C156 70 168 68 176 74C182 70 186 72 188 76V88H148Z" fill={C.sage} /><circle cx="176" cy="52" r="5" fill={C.cream} />
      <rect x="6" y="150" width="34" height="40" fill={C.blush} stroke={C.champD} strokeWidth="4" />
      <rect x="3.5" y="147.5" width="39" height="45" fill="none" {...ink(1.2)} />
      <Rose x={23} y={168} r={7} c={C.roseD} d={C.plum} />
      {/* figure */}
      <path d="M88 108V142H112V108Z" fill={shade} />
      <path d="M4 240C6 192 26 162 62 150C76 146 124 146 138 150C174 162 194 192 196 240Z" fill={C.lavD} {...ink()} />
      <path d="M86 148H114L118 240H82Z" fill={C.lav} {...ink(1.2)} />
      {[176, 196, 216].map((y) => <circle key={y} cx="100" cy={y} r="2.4" fill={C.champ} {...ink(0.9)} />)}
      <path d="M72 150L92 196L82 240H58C56 200 60 168 72 150ZM128 150L108 196L118 240H142C144 200 140 168 128 150Z" fill={C.plum} {...ink(1.2)} />
      <path d="M150 154C176 160 196 186 194 208C192 226 172 234 150 232L150 216C164 216 176 212 176 204C176 190 164 180 146 172Z" fill={C.lavD} {...ink()} />
      <path d="M160 172C170 182 178 194 180 206" fill="none" stroke={C.lav} strokeWidth="1.6" opacity="0.8" strokeLinecap="round" />
      <Hand x={150} y={224} rx={8} ry={8.5} rot={-10} skin={skin} />
      <path d="M80 148C76 134 78 122 84 114L99 138ZM120 148C124 134 122 122 116 114L101 138Z" fill={C.cream} {...ink(1.2)} />
      <path d="M90 134C94 140 106 140 110 134C114 146 106 158 100 160C94 158 86 146 90 134Z" fill={C.cream} {...ink(1.2)} />
      <circle cx="100" cy="146" r="2.6" fill={C.plum} />
      <ellipse cx="77" cy="94" rx="4.5" ry="6" fill={skin} {...ink(1.2)} />
      <ellipse cx="123" cy="94" rx="4.5" ry="6" fill={skin} {...ink(1.2)} />
      <ellipse cx="100" cy="91" rx="23" ry="25" fill={skin} {...ink()} />
      <path d="M77 92C72 72 84 60 100 60C116 60 128 70 125 92C122 80 115 72 103 71C92 71 84 76 80 88Z" fill={hair} />
      <path d="M78 88C77 98 79 104 83 107L85 90ZM122 88C123 98 121 104 117 107L115 90Z" fill={hair} />
      <path d="M96 64C104 60 114 64 114 72" fill="none" stroke="#8f8597" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M82 80Q89 74 96 78M104 78Q111 74 118 80" fill="none" stroke={hair} strokeWidth="2.8" strokeLinecap="round" />
      <Eye x={90} y={86} k="lid" />
      <Eye x={110} y={86} k="lid" />
      <path d="M100 88C98.5 94 97.5 98 101 99.5C103 100 104.5 99 104.5 98" fill="none" stroke={shade} strokeWidth="1.6" strokeLinecap="round" />
      <Cheeks x={100} y={98} gap={13} c="#d98a85" o={0.5} />
      <path d="M95 114Q100 115.5 105 114" fill="none" {...ink(1.3)} />
      <path d={MOUSTACHE} fill={hair} {...ink(1.1)} />
      <path d={MOUSTACHE} fill={hair} {...ink(1.1)} transform="matrix(-1 0 0 1 200 0)" />
      <circle cx="110" cy="86.5" r="7.2" fill="#fff" fillOpacity="0.25" stroke={C.champD} strokeWidth="1.9" />
      <path d="M117 89C126 106 122 126 113 140" fill="none" stroke={C.champD} strokeWidth="1.1" />
    </>
  );
}

/* ---------- 4 Handmaid ---------- */

function Linens({ x, y, colors }: { x: number; y: number; colors: string[] }) {
  return (
    <g>
      {colors.map((c, i) => (
        <g key={i}>
          <rect x={x + (i % 2) * 3} y={y - (i + 1) * 10} width={42 - (i % 2) * 6} height={10} rx={4} fill={c} {...ink(1)} />
          <path d={`M${x + 8} ${y - (i + 1) * 10 + 5}H${x + 30}`} stroke={INK} strokeWidth="0.8" opacity="0.35" />
        </g>
      ))}
      <rect x={x - 6} y={y} width={60} height={5} fill={C.champD} {...ink(1)} />
    </g>
  );
}

function Handmaid({ p }: P) {
  const skin = '#6e4434', shade = '#573426';
  return (
    <>
      <defs>
        <linearGradient id={`${p}wall`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e4dc" /><stop offset="1" stopColor="#e7c7c0" />
        </linearGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}wall)`} />
      <Linens x={4} y={64} colors={[C.cream, C.blue, C.blush]} />
      <Linens x={4} y={122} colors={[C.sage, C.cream, C.lav]} />
      <Linens x={4} y={180} colors={[C.blush, C.cream, C.blue]} />
      <path d="M140 0C134 60 146 120 138 240H152C158 120 146 60 152 0Z" fill={C.cream} filter={`url(#${p}b)`} />
      <path d="M143 0C139 60 149 120 143 240H149C154 120 144 60 148 0Z" fill="#fff" />
      <path d="M150 0C146 60 156 120 148 240H200V0Z" fill={C.roseD} {...ink(1.4)} />
      <path d="M164 0C162 70 170 150 164 240M182 0C178 80 186 160 182 240" fill="none" stroke="#99596a" strokeWidth="3" strokeLinecap="round" />
      {/* figure */}
      <path d="M88 118V148H108V118Z" fill={shade} />
      <path d="M22 240C24 196 38 166 64 154C76 150 120 150 132 154C158 166 172 196 174 240Z" fill={C.rose} {...ink()} />
      <circle cx="140" cy="164" r="18" fill={C.rose} {...ink(1.3)} />
      <path d="M74 160Q98 168 122 160L126 240H70Z" fill={C.cream} {...ink(1.3)} />
      <path d="M74 160L62 152M122 160L134 152" stroke={C.cream} strokeWidth="5" strokeLinecap="round" />
      <path d="M84 148Q98 160 112 148Q106 144 98 146Q90 144 84 148Z" fill="#fff" {...ink(1.1)} />
      <Envelope x={120} y={206} w={26} h={17} rot={-14} seal={0.18} />
      <path d="M106 208H134V224Q120 232 106 224Z" fill={C.cream} {...ink(1.3)} />
      <path d="M109 212H131" stroke={C.rose} strokeWidth="1.6" />
      <circle cx="58" cy="164" r="18" fill={C.rose} {...ink(1.3)} />
      <g transform={headAt(98, 96, 6, 1.1)}>
      <ellipse cx="98" cy="96" rx="21.5" ry="24" fill={skin} {...ink()} />
      <path d="M77 96C78 80 86 72 98 72C110 72 118 80 119 96C113 87 105 82 98 84C91 82 83 87 77 96Z" fill={C.plumD} />
      <path d="M68 84C64 64 80 50 98 50C116 50 132 64 128 84C118 74 78 74 68 84Z" fill={C.cream} {...ink(1.4)} />
      <path d={`M66 84${[66, 74, 82, 90, 98, 106, 114, 122, 130].slice(1).map((x, i) => `Q${x - 4} ${88 - Math.sin(((i + 0.5) / 8) * Math.PI) * 6 + 6} ${x} ${84 - Math.sin(((i + 1) / 8) * Math.PI) * 6}`).join('')}Q${98} ${76} 66 84Z`} fill="#fff" {...ink(1.1)} />
      <path d="M74 66Q98 58 122 66" fill="none" stroke={C.rose} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M124 64C130 58 136 62 132 66C138 68 134 74 128 70Z" fill={C.rose} {...ink(1)} />
      <Eye x={89} y={97} c="#1f1120" />
      <Eye x={107} y={97} k="happy" c="#1f1120" />
      <path d="M83 88Q88 85 93 88M102 87Q107 84 112 87" fill="none" stroke="#1f1120" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M98 101Q101 105 97 106" fill="none" stroke="#3b2018" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="100" cy="113" rx="3.2" ry="2.6" fill={C.roseD} {...ink(1)} />
      <Cheeks x={98} y={107} gap={12} c="#e08d8f" o={0.55} />
      </g>
      <path d="M60 240C66 210 74 184 84 162L99 167C92 190 86 214 80 240Z" fill={C.rose} {...ink()} />
      <path d="M83 155L101 160L98 169L80 164Z" fill="#fff" {...ink(1.1)} />
      <rect x="94.6" y="110" width="6" height="30" rx="3" fill={skin} {...ink(1.2)} />
      <Hand x={93} y={146} rx={8.4} ry={7.6} rot={-15} skin={skin} />
    </>
  );
}

/* ---------- 5 Prince ---------- */

function Prince({ p }: P) {
  const skin = '#e2b994', shade = '#c99a74', hair = '#8a5a3c';
  return (
    <>
      <defs>
        <linearGradient id={`${p}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.blue} /><stop offset="0.6" stopColor="#e3ebf0" /><stop offset="1" stopColor={C.cream} />
        </linearGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}sky)`} />
      <g filter={`url(#${p}w)`} opacity="0.7">
        <ellipse cx="150" cy="40" rx="40" ry="14" fill="#fff" /><ellipse cx="40" cy="60" rx="34" ry="11" fill="#fff" />
      </g>
      <path d="M176 200C164 160 170 100 182 70C194 100 200 160 190 200Z" fill={C.sageD} />
      {/* fountain */}
      <path d="M36 110C34 130 22 156 8 176M36 110C38 130 50 156 64 176M36 110C30 120 22 130 18 150M36 110C42 120 50 130 54 150" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
      <path d="M33 130H39L41 172H31Z" fill="#e9e1d2" {...ink(1.1)} />
      <path d="M18 128Q36 140 54 128Z" fill="#e9e1d2" {...ink(1.1)} />
      <path d="M4 176Q36 198 68 176L66 190Q36 204 6 190Z" fill="#e9e1d2" {...ink(1.2)} />
      <ellipse cx="36" cy="176" rx="32" ry="6" fill={C.blueD} {...ink(1.2)} />
      <path d="M0 206C10 190 26 190 34 200C42 188 60 188 66 200C74 190 90 192 94 204V240H0ZM120 204C128 190 146 190 152 200C160 190 178 188 184 200C190 192 198 194 200 196V240H120Z" fill={C.sage} {...ink(1.1)} />
      <path d="M8 214C14 208 22 208 26 214M44 212C50 206 58 206 62 212M140 214C146 208 154 208 158 214" fill="none" stroke={C.sageD} strokeWidth="1.6" strokeLinecap="round" />
      {/* figure */}
      <path d="M74 100C68 80 76 62 98 60C120 60 130 78 124 100Z" fill={hair} transform={headAt(98, 98, 4, 1.1)} />
      <path d="M88 118V148H108V118Z" fill={shade} />
      <path d="M26 240C28 196 40 168 64 156C76 151 120 151 132 156C156 168 168 196 170 240Z" fill={C.blue} {...ink()} />
      <path d="M98 162V240" stroke={C.cream} strokeWidth="5" />
      {[176, 194, 212].map((y) => <circle key={y} cx="98" cy={y} r="2" fill={C.blueD} />)}
      <path d="M50 162C70 166 140 218 150 240H126C116 222 64 182 44 174Z" fill={C.rose} {...ink(1.2)} />
      <path d="M78 151Q98 168 118 151L114 146Q98 158 82 146Z" fill={C.cream} {...ink(1.2)} />
      <Limb d="M140 164C156 164 168 154 170 138" d2="M170 138L170 116" w={18} w2={14} c={C.blue} />
      <path d="M163 120Q170 124 177 120" stroke={C.cream} strokeWidth="4" strokeLinecap="round" />
      {[-70, -35, 0, 32].map((a) => <Limb key={a} d={`M170 106L${170 + 11 * Math.sin((a * Math.PI) / 180)} ${106 - 11 * Math.cos((a * Math.PI) / 180)}`} w={3.6} c={skin} />)}
      <Limb d="M163 110L156 104" w={3.8} c={skin} />
      <ellipse cx="170" cy="108" rx="7.5" ry="6.5" fill={skin} {...ink(1.3)} />
      <path d="M170 92C176 74 170 58 158 52" fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="2 4" strokeLinecap="round" />
      <path d="M150 50L138 64" stroke={C.sageD} strokeWidth="1.8" strokeLinecap="round" />
      <Leaf x={142} y={60} rot={200} s={0.8} />
      <Rose x={152} y={46} r={8} c={C.roseD} d={C.plum} />
      <g transform={headAt(98, 98, 4, 1.1)}>
      <ellipse cx="98" cy="98" rx="22.5" ry="24.5" fill={skin} {...ink()} />
      <path d="M74 94C70 76 80 60 98 58C112 56 124 64 126 80C128 88 124 96 122 98C120 90 116 84 110 82C112 88 108 92 104 92C104 86 100 82 94 82C94 88 88 92 82 92C84 88 82 84 78 86Z" fill={hair} {...ink(1.2)} />
      <path d="M84 64C81 56 85 50 92 50C89 54 89 59 91 63ZM97 59C99 51 106 48 112 52C108 53 105 56 104 60ZM110 62C114 56 121 56 125 61C120 61 117 63 116 67Z" fill={hair} {...ink(1.1)} />
      <path d="M90 68C96 64 104 64 110 68" fill="none" stroke="#b9875c" strokeWidth="2" strokeLinecap="round" />
      <path d="M76 83Q98 75 122 83" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M76 83Q98 75 122 83" fill="none" stroke={C.champ} strokeWidth="3" strokeLinecap="round" />
      <path d="M98 72L102 78L98 82L94 78Z" fill={C.champ} {...ink(1)} /><circle cx="98" cy="78" r="1.6" fill={C.blueD} />
      <Eye x={89} y={100} dx={0.8} dy={-1} />
      <Eye x={107} y={100} dx={0.8} dy={-1} />
      <path d="M83 92Q89 89 94 91M103 90Q109 86 114 90" fill="none" stroke="#5a3a2a" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M98 104Q101 108 97 109" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M88 112Q99 125 110 111Z" fill="#5a2d3f" {...ink(1.2)} />
      <path d="M89.5 112.6Q99 115.6 108.6 111.8L107.6 114Q99 117.4 90.6 114.6Z" fill="#fff" />
      <Cheeks x={98} y={109} gap={13} />
      </g>
    </>
  );
}

/* ---------- 6 King ---------- */

const ERMINE: [number, number][] = [[40, 182], [58, 168], [80, 160], [120, 160], [142, 168], [160, 182], [66, 178], [134, 178]];

function King({ p }: P) {
  const skin = '#f3d4c4', shade = '#e0b4a0';
  return (
    <>
      <defs>
        <linearGradient id={`${p}wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.plum} /><stop offset="1" stopColor="#6c4a73" />
        </linearGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}wall)`} />
      <path d="M0 0H72C62 40 42 70 32 100C24 140 28 200 22 240H0ZM200 0H128C138 40 158 70 168 100C176 140 172 200 178 240H200Z" fill={C.lavD} {...ink(1.3)} />
      <path d="M14 0C14 80 10 160 12 240M44 30C34 80 30 160 32 240M186 0C186 80 190 160 188 240M156 30C166 80 170 160 168 240" fill="none" stroke={C.lav} strokeWidth="2.2" opacity="0.6" />
      <path d="M0 0H200V12C160 36 130 26 100 20C70 26 40 36 0 12Z" fill={C.lav} {...ink(1.3)} />
      {[34, 166].map((x) => (
        <g key={x}><path d={`M${x} 26V40`} stroke={C.champ} strokeWidth="1.6" /><path d={`M${x - 4} 40Q${x} 34 ${x + 4} 40L${x + 3} 52H${x - 3}Z`} fill={C.champ} {...ink(1)} /></g>
      ))}
      <path d="M50 240V92C50 52 74 30 100 25C126 30 150 52 150 92V240Z" fill={C.champ} {...ink(1.4)} />
      <path d="M60 240V94C60 62 79 42 100 38C121 42 140 62 140 94V240Z" fill="#6a3f63" />
      {[[80, 62], [120, 62], [72, 90], [128, 90], [100, 50]].map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="1.8" fill={C.champ} opacity="0.8" />)}
      {/* figure */}
      <path d="M6 240C4 190 30 156 70 148C84 145 116 145 130 148C170 156 196 190 194 240Z" fill={C.lav} {...ink()} />
      <path d="M100 176V240" stroke={C.lavD} strokeWidth="2" />
      <path d="M22 198C28 166 56 148 100 146C144 148 172 166 178 198C150 184 128 178 100 178C72 178 50 184 22 198Z" fill={C.cream} {...ink(1.3)} />
      {ERMINE.map(([x, y]) => <path key={x + y} d={`M${x} ${y - 3}Q${x + 2} ${y} ${x} ${y + 4}Q${x - 2} ${y} ${x} ${y - 3}Z`} fill={C.plum} />)}
      <circle cx="76" cy="92" r="8" fill={C.cream} {...ink(1.2)} /><circle cx="124" cy="92" r="8" fill={C.cream} {...ink(1.2)} />
      <ellipse cx="100" cy="98" rx="23" ry="24" fill={skin} {...ink()} />
      <path d="M77 104C70 126 72 152 80 170C86 182 95 190 100 192C105 190 114 182 120 170C128 152 130 126 123 104C116 117 84 117 77 104Z" fill={C.cream} {...ink(1.3)} />
      <path d="M88 140C90 150 92 160 96 168M110 138C110 150 108 160 104 170M100 128V150" fill="none" stroke={C.lav} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M100 112C92 106 82 108 78 115C86 117 94 117 100 115C106 117 114 117 122 115C118 108 108 106 100 112Z" fill="#fff" {...ink(1.2)} />
      <path d="M94 119Q100 124 106 119" fill="none" {...ink(1.4)} />
      <circle cx="100" cy="106" r="4.4" fill="#e9a6a0" />
      <path d="M97 108Q100 110.5 103 108" fill="none" stroke={C.roseD} strokeWidth="1.1" />
      <Eye x={90} y={98} k="happy" />
      <Eye x={110} y={98} k="happy" />
      <path d="M83 90Q89 86 95 89M105 89Q111 86 117 90" fill="none" stroke="#b3a3c0" strokeWidth="3" strokeLinecap="round" />
      <Cheeks x={100} y={105} gap={14} r={5.5} o={0.55} />
      {/* crown */}
      <path d="M79 78C77 58 87 48 100 48C113 48 123 58 121 78Z" fill={C.lavD} {...ink(1.2)} />
      <path d="M74 82C74 70 72 56 70 44C78 50 84 56 88 60C92 50 96 40 100 28C104 40 108 50 112 60C116 56 122 50 130 44C128 56 126 70 126 82Z" fill={C.champ} {...ink(1.4)} />
      <path d="M80 70C80 62 80 56 79 52" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M73 74Q100 68 127 74V84Q100 78 73 84Z" fill="#d4bd90" {...ink(1.3)} />
      <circle cx="100" cy="77" r="3.6" fill={C.roseD} {...ink(1)} />
      <circle cx="84" cy="78.5" r="2.4" fill={C.blueD} {...ink(0.9)} /><circle cx="116" cy="78.5" r="2.4" fill={C.blueD} {...ink(0.9)} />
      {[[70, 44], [100, 27], [130, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.2" fill={C.cream} {...ink(1.1)} />)}
      {/* sceptre */}
      <rect x="154" y="66" width="5.5" height="180" rx="2.5" fill={C.champ} {...ink(1.2)} />
      <circle cx="156.7" cy="62" r="8" fill={C.champ} {...ink(1.3)} />
      <path d={heart(5)} transform="translate(156.7 49)" fill={C.roseD} {...ink(1)} />
      <path d="M144 240C144 220 146 204 150 192L170 190C174 206 182 222 188 240Z" fill={C.lav} {...ink()} />
      <path d="M147 184Q160 180 172 184L171 196Q160 192 149 196Z" fill={C.cream} {...ink(1.1)} />
      <Hand x={157} y={178} rx={9} ry={8} skin={skin} />
      {[[151, 173, C.champ], [157, 171, C.roseD], [163, 173, C.blueD]].map(([x, y, c]) => <circle key={x} cx={x} cy={y} r="2.1" fill={c as string} {...ink(0.8)} />)}
      <path d="M152 166Q157 162 162 166" fill="none" stroke={shade} strokeWidth="1" />
    </>
  );
}

/* ---------- 7 Countess ---------- */

function Countess({ p }: P) {
  const skin = '#7a4b36', shade = '#5e3828';
  const fan = [200, 220, 240, 260, 280, 300, 320];
  const pt = (a: number, r = 28) => `${106 + r * Math.cos((a * Math.PI) / 180)} ${146 + r * Math.sin((a * Math.PI) / 180)}`;
  return (
    <>
      <defs>
        <linearGradient id={`${p}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.plumD} /><stop offset="0.6" stopColor="#4a4a72" /><stop offset="1" stopColor={C.lavD} />
        </linearGradient>
        <pattern id={`${p}lace`} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1.6" fill="none" stroke={C.lav} strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}sky)`} />
      <circle cx="152" cy="46" r="26" fill={C.cream} opacity="0.5" filter={`url(#${p}b)`} />
      <path d="M152 26A20 20 0 1 0 168 58A16 16 0 1 1 152 26Z" fill={C.cream} />
      {[[30, 30, 3], [60, 16, 2], [180, 90, 2.4], [24, 80, 2], [130, 20, 2], [176, 20, 2.6]].map(([x, y, r]) => <Sparkle key={x} x={x} y={y} r={r} />)}
      <path d="M0 172C40 160 70 168 100 164C140 158 170 166 200 160V200H0Z" fill="#35233d" />
      <path d="M0 188H200V198H0Z" fill="#a9b7a6" {...ink(1.2)} />
      {[14, 42, 158, 186].map((x) => <path key={x} d={`M${x - 6} 198H${x + 6}C${x + 4} 206 ${x + 9} 216 ${x + 5} 228C${x + 3} 232 ${x + 6} 236 ${x + 7} 240H${x - 7}C${x - 6} 236 ${x - 3} 232 ${x - 5} 228C${x - 9} 216 ${x - 4} 206 ${x - 6} 198Z`} fill="#93a390" {...ink(1)} />)}
      {[[150, 186, 200], [166, 190, -20], [178, 186, 210]].map(([x, y, r]) => <Leaf key={x} x={x} y={y} rot={r} c={C.sage} />)}
      {/* figure */}
      {[-75, -56, -37, -19, 19, 37, 56, 75].map((a) => (
        <g key={a} transform={`translate(96 158) rotate(${a})`}>
          <path d="M0 0C-10 -12 -11 -34 0 -44C11 -34 10 -12 0 0Z" fill={C.cream} {...ink(1)} />
          <path d="M0 -8C-5 -16 -5 -30 0 -36C5 -30 5 -16 0 -8Z" fill={`url(#${p}lace)`} />
        </g>
      ))}
      <path d="M86 118V162H106V118Z" fill={shade} />
      <path d="M24 240C26 198 42 170 70 160C80 157 112 157 122 160C150 170 166 198 168 240Z" fill={C.sageD} {...ink()} />
      <path d="M78 160H114L100 240H92Z" fill={C.plum} {...ink(1.2)} />
      {[176, 196, 216].map((y, i) => <path key={y} d={`M${92 - 6 + i} ${y}Q96 ${y + 4} ${100 + 6 - i} ${y}M96 ${y + 1}V${y + 4}`} fill="none" stroke={C.blush} strokeWidth="1.8" strokeLinecap="round" />)}
      <path d="M86 150Q96 156 106 150" fill="none" stroke={C.cream} strokeWidth="2.6" strokeDasharray="0.1 3.4" strokeLinecap="round" />
      <g transform={headAt(96, 106, 4, 1.08)}>
      <ellipse cx="96" cy="106" rx="20.5" ry="23.5" fill={skin} {...ink()} />
      {/* powdered updo */}
      <path d="M116 34C128 18 140 12 152 10C146 20 136 30 120 40Z" fill={C.sage} {...ink(1.1)} />
      <path d="M74 96C64 92 60 80 66 72C58 64 60 50 70 46C68 34 78 24 90 26C96 16 112 16 118 26C130 26 136 38 130 48C138 56 136 68 128 72C132 82 128 92 118 96C112 88 82 88 74 96Z" fill="#efe9f2" {...ink(1.4)} />
      <path d="M70 72Q78 66 86 72M110 72Q118 66 126 72M76 48Q84 42 92 48M104 46Q112 40 120 46M90 30Q98 24 106 30M84 60Q92 56 98 62M100 60Q108 54 116 60" fill="none" stroke="#b7a9c6" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M72 84C84 76 108 76 124 84" fill="none" stroke="#b7a9c6" strokeWidth="1.6" strokeLinecap="round" />
      {[76, 84, 92, 100, 108, 116, 122].map((x, i) => <circle key={x} cx={x} cy={64 - Math.sin((i / 6) * Math.PI) * 10 + i * 1.2} r="1.9" fill={C.cream} {...ink(0.7)} />)}
      <path d="M126 58C134 50 142 56 136 62C144 64 140 72 132 68L126 62Z" fill={C.plum} {...ink(1)} />
      <Eye x={88} y={106} k="lid" dx={-1.6} s={1.15} c="#1a0d18" />
      <Eye x={104} y={106} k="lid" dx={-1.6} s={1.15} c="#1a0d18" />
      <path d="M84 105L81.5 103M108 105L110.5 103" stroke="#1a0d18" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M82 98Q88 95.5 94 98M100 96Q106 90 112 95" fill="none" stroke="#1a0d18" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M96 110Q99 113 95 114.5" fill="none" stroke="#3a1f18" strokeWidth="1.4" strokeLinecap="round" />
      <Cheeks x={96} y={114} gap={12} c="#d98488" o={0.5} r={4} />
      </g>
      {/* fan */}
      <Limb d="M146 176C156 194 154 210 144 212" d2="M144 212C132 206 118 178 110 158" w={16} w2={12} c={C.sageD} />
      {fan.slice(0, -1).map((a, i) => (
        <path key={a} d={`M106 146L${pt(a)}A28 28 0 0 1 ${pt(a + 20)}Z`} fill={i % 2 ? C.sage : C.plum} />
      ))}
      <path d={`M106 146L${pt(200)}A28 28 0 0 1 ${pt(340)}Z`} fill="none" {...ink(1.3)} />
      {fan.map((a) => <circle key={a} cx={pt(a, 28).split(' ')[0]} cy={pt(a, 28).split(' ')[1]} r="2.4" fill={C.cream} {...ink(0.8)} />)}
      <Hand x={106} y={148} rx={6.5} ry={5.6} rot={-30} skin={skin} />
    </>
  );
}

/* ---------- 8 Princess ---------- */

const HAIR = '#843f3c', HAIR_HI = '#b5634f';
// head tilted a touch and lifted toward the light
const PH = 'translate(100 110) rotate(-5) scale(1.12) translate(-100 -96)';

function PrincessFigure({ rich = false }: { rich?: boolean }) {
  const skin = '#eec3a5', shade = '#dba486';
  return (
    <g>
      <g transform={PH}>
        <path d="M100 58C70 58 60 82 62 108C64 132 54 150 48 172C42 196 54 212 46 232C58 236 60 222 66 214C70 230 80 236 90 230L110 230C120 236 132 230 136 214C142 222 144 236 156 232C148 212 160 196 152 172C146 150 136 132 138 108C140 82 130 58 100 58Z" fill={HAIR} {...ink(1.3)} />
        <path d="M136 124C150 142 164 150 176 144C172 158 152 162 140 150Z" fill={HAIR} {...ink(1.2)} />
        <path d="M62 140C56 160 60 180 54 200M70 150C66 170 70 190 66 210M138 140C144 160 140 180 146 200M130 150C134 170 130 190 134 210M146 140C156 148 164 150 170 148" fill="none" stroke={HAIR_HI} strokeWidth="2" strokeLinecap="round" opacity="0.75" />
      </g>
      <path d="M92 126V158H108V126Z" fill={shade} />
      <path d="M44 240C46 200 60 170 82 158C90 156 110 156 118 158C140 170 154 200 156 240Z" fill={C.blush} {...ink()} />
      <path d="M82 159C88 176 112 176 118 159L124 240H76Z" fill={C.cream} {...ink(1.2)} />
      <path d="M84 160C90 172 110 172 116 160" fill="none" stroke={C.rose} strokeWidth="2" strokeDasharray="0.1 4" strokeLinecap="round" />
      <ellipse cx="66" cy="168" rx="15" ry="13" fill={C.blush} {...ink(1.3)} />
      <ellipse cx="134" cy="168" rx="15" ry="13" fill={C.blush} {...ink(1.3)} />
      <path d="M58 164Q66 158 74 164M126 164Q134 158 142 164" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M56 214C80 220 120 220 144 214L146 228C120 234 80 234 54 228Z" fill={C.lav} {...ink(1.2)} />
      <Blossom x={78} y={222} r={5.5} c={C.cream} />
      <Blossom x={100} y={224} r={6.5} c={C.blush} rot={20} />
      <Blossom x={122} y={222} r={5.5} c={C.cream} rot={40} />
      <Leaf x={86} y={223} rot={-10} s={0.6} /><Leaf x={113} y={224} rot={190} s={0.6} />
      <path d="M95 158Q100 166 105 158" fill="none" stroke={C.cream} strokeWidth="1.2" />
      <circle cx="100" cy="166" r="2.4" fill={C.cream} {...ink(0.8)} />
      {/* face */}
      <g transform={PH}>
      <ellipse cx="100" cy="96" rx="21" ry="23.5" fill={skin} {...ink()} />
      <Eye x={91} y={98} s={1.15} dy={-1.9} dx={0.5} />
      <Eye x={109} y={98} s={1.15} dy={-1.9} dx={0.5} />
      <circle cx="90.6" cy="98" r="0.6" fill="#fff" /><circle cx="108.6" cy="98" r="0.6" fill="#fff" />
      <path d="M86.5 94Q91 91 95.5 94M104.5 94Q109 91 113.5 94" fill="none" stroke={C.plumD} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M86.6 94L84 92M113.4 94L116 92" stroke={C.plumD} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M86 88Q90.5 85.5 95 87M105 87Q109.5 85.5 114 88" fill="none" stroke={HAIR} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M100 102Q102.5 105 99.5 106" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M95 111Q100 115.5 105 111" fill="none" stroke={C.roseD} strokeWidth="1.7" strokeLinecap="round" />
      <Cheeks x={100} y={107} gap={12.5} r={4.8} o={0.5} c="#ea9a9e" />
      <path d="M100 66C86 64 78 76 78 92C78 98 79 102 80 106C82 92 90 78 101 72ZM100 66C114 64 122 76 122 92C122 98 121 102 120 106C118 92 110 78 99 72Z" fill={HAIR} />
      <path d="M80 100C74 116 76 132 70 150C80 142 84 124 83 108ZM120 100C126 116 124 132 130 150C120 142 116 124 117 108Z" fill={HAIR} />
      <path d="M84 82C88 74 94 70 99 70M116 82C112 74 106 70 101 70" fill="none" stroke={HAIR_HI} strokeWidth="2" strokeLinecap="round" />
      {/* tiara */}
      <path d="M84 70Q100 62 116 70" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
      <path d="M84 70Q100 62 116 70" fill="none" stroke={C.champ} strokeWidth="2" strokeLinecap="round" />
      <path d="M95 66Q100 52 105 66ZM87 69Q89 62 92 67ZM108 67Q111 62 113 69Z" fill={C.champ} {...ink(1)} />
      <circle cx="100" cy="62" r="2.3" fill="#e58a9a" />
      {rich && <><circle cx="79" cy="110" r="2" fill={C.cream} {...ink(0.7)} /><circle cx="121" cy="110" r="2" fill={C.cream} {...ink(0.7)} /></>}
      </g>
      {/* letter held to the heart */}
      <Limb d="M58 176C54 196 58 208 68 210" d2="M68 210C74 210 80 206 84 200" w={13} w2={11} c={C.blush} />
      <Limb d="M142 176C146 196 142 208 132 210" d2="M132 210C126 210 120 206 116 200" w={13} w2={11} c={C.blush} />
      <Envelope x={100} y={192} w={42} h={28} rot={-6} seal={0.17} />
      <Hand x={82} y={198} rx={6.4} ry={6.4} rot={-30} skin={skin} />
      <Hand x={118} y={196} rx={6.4} ry={6.4} rot={30} skin={skin} />
      {rich && <path d="M70 186C74 200 80 214 82 236M130 200C126 214 122 228 122 240" fill="none" stroke="#fff" strokeWidth="1.4" opacity="0.5" strokeDasharray="0.1 5" strokeLinecap="round" />}
    </g>
  );
}

const BRANCH_L: [number, number, number][] = [[12, 52, 7], [26, 40, 6], [40, 30, 7], [20, 70, 6], [52, 22, 5.5], [8, 92, 6]];
const BRANCH_R: [number, number, number][] = [[188, 200, 7], [176, 180, 6.5], [184, 158, 7], [170, 140, 6], [190, 130, 5.5], [178, 116, 6]];

function Princess({ p }: P) {
  return (
    <>
      <defs>
        <linearGradient id={`${p}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.lav} /><stop offset="0.5" stopColor="#efd3da" /><stop offset="1" stopColor={C.cream} />
        </linearGradient>
      </defs>
      <rect width="200" height="240" fill="#9c8ab5" />
      <path d="M0 40H30M0 120H24M176 60H200M172 150H200M10 40V120M190 60V150" stroke={C.lavD} strokeWidth="1.4" opacity="0.6" />
      <path d="M28 240V98C28 48 60 16 100 12C140 16 172 48 172 98V240Z" fill={`url(#${p}sky)`} />
      <g filter={`url(#${p}w)`} opacity="0.6">
        <ellipse cx="60" cy="70" rx="30" ry="14" fill="#fff" /><ellipse cx="150" cy="110" rx="26" ry="12" fill="#fff" />
      </g>
      <circle cx="100" cy="104" r="62" fill={C.cream} opacity="0.85" filter={`url(#${p}b)`} />
      <path d="M28 240V98C28 48 60 16 100 12C140 16 172 48 172 98V240" fill="none" stroke="#d2c5e0" strokeWidth="6" />
      <path d="M24 240V98C24 46 58 12 100 8C142 12 176 46 176 98V240" fill="none" {...ink(1.4)} />
      {[[46, 20, 44], [60, 14, 34], [140, 14, 40], [154, 20, 50], [166, 30, 34]].map(([x, y, l]) => <Wisteria key={x} x={x} y={y} len={l} s={0.85} />)}
      <PrincessFigure />
      <path d="M0 48C14 46 30 36 56 18M4 96C10 80 16 72 22 68" fill="none" stroke="#5e3a4a" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M200 216C188 196 182 170 178 112M184 158L194 128" fill="none" stroke="#5e3a4a" strokeWidth="3.2" strokeLinecap="round" />
      {[...BRANCH_L, ...BRANCH_R].map(([x, y, r], i) => <Blossom key={i} x={x} y={y} r={r} rot={i * 23} c={i % 2 ? C.blush : '#f7dfe2'} />)}
      {[[150, 70, 30], [40, 150, 120], [62, 112, 200], [160, 230, 60]].map(([x, y, r]) => <Petal key={x} x={x} y={y} rot={r} />)}
      {[[140, 56, 3.5], [56, 132, 2.6], [150, 96, 2.4], [70, 40, 2.6]].map(([x, y, r]) => <Sparkle key={x} x={x} y={y} r={r} c="#fff" />)}
    </>
  );
}

/* ---------- 0 Spy ---------- */

const DOVE = '#aeb1bf', DOVE_D = '#7f8296';

function Spy({ p }: P) {
  const skin = '#cf9f7c', shade = '#b07f5e';
  return (
    <>
      <defs>
        <linearGradient id={`${p}night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#29304a" /><stop offset="0.6" stopColor="#3f5677" /><stop offset="1" stopColor={C.blueD} />
        </linearGradient>
        <radialGradient id={`${p}candle`}>
          <stop offset="0" stopColor={C.cream} stopOpacity="0.9" /><stop offset="0.4" stopColor={C.champ} stopOpacity="0.45" /><stop offset="1" stopColor={C.champ} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}night)`} />
      <path d="M118 160V60C118 34 134 18 152 16C170 18 186 34 186 60V160Z" fill="#5d769a" {...ink(1.4)} />
      <path d="M124 160V62C124 40 136 26 152 24C168 26 180 40 180 62V160Z" fill={C.blue} opacity="0.75" />
      <path d="M152 24V160M124 76H180M124 118H180" stroke="#5d769a" strokeWidth="2.4" />
      <circle cx="166" cy="46" r="8" fill={C.cream} />
      <path d="M124 160L96 240H200V196Z" fill={C.blue} opacity="0.14" />
      <circle cx="38" cy="124" r="52" fill={`url(#${p}candle)`} />
      <path d="M38 172V138M22 140Q38 154 54 140M22 140V132M54 140V132M38 138V126" fill="none" stroke={C.champD} strokeWidth="2.6" strokeLinecap="round" />
      {[[22, 124], [38, 118], [54, 124]].map(([x, y]) => (
        <g key={x}><rect x={x - 2.6} y={y} width="5.2" height="9" rx="1" fill={C.cream} {...ink(0.9)} /><path d={`M${x} ${y - 7}C${x + 3} ${y - 3} ${x + 2} ${y - 1} ${x} ${y - 1}C${x - 2} ${y - 1} ${x - 3} ${y - 3} ${x} ${y - 7}Z`} fill="#f4d9a0" /></g>
      ))}
      <path d="M0 0H42C34 50 40 100 30 150C24 190 30 220 26 240H0Z" fill="#32406a" {...ink(1.4)} />
      <path d="M12 0C10 70 14 160 10 240M28 20C22 80 24 160 18 240" fill="none" stroke="#4f5f8c" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 150C32 146 42 150 44 158C38 162 28 160 24 150Z" fill={C.lavD} {...ink(1)} />
      {/* figure */}
      <path d="M12 240C18 196 40 166 70 156C82 153 118 153 130 156C160 166 182 196 188 240Z" fill={DOVE} {...ink()} />
      <path d="M86 160H114L120 240H80Z" fill="#3d5277" {...ink(1.2)} />
      <path d="M60 176C66 200 66 220 62 240M100 176V240" fill="none" stroke={DOVE_D} strokeWidth="1.6" opacity="0.8" />
      <path d="M46 172C38 120 62 58 106 12C114 50 142 96 154 172C132 160 68 160 46 172Z" fill={DOVE} {...ink(1.5)} />
      <path d="M104 22C96 44 84 64 74 90" fill="none" stroke="#d3d5de" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <path d="M66 162C60 122 76 82 100 72C124 82 138 122 134 162C120 154 80 154 66 162Z" fill="#26283f" />
      <g transform={headAt(99, 116, 0, 1.1)}>
      <path d="M82 112C82 96 90 92 99 92C108 92 116 96 116 112C116 128 108 140 99 141C90 140 82 128 82 112Z" fill={skin} {...ink(1.2)} />
      <path d="M82 110C84 94 92 90 99 90C106 90 114 94 116 110C110 101 88 101 82 110Z" fill="#26283f" opacity="0.85" />
      <path d="M81 106C87 99 94 100 99 104C104 100 111 99 117 106C117 113 112 117 106 116C102 115 100 112 99 112C98 112 96 115 92 116C86 117 81 113 81 106Z" fill={C.lav} {...ink(1.2)} />
      <ellipse cx="91" cy="108" rx="4.4" ry="3.2" fill="#26283f" />
      <ellipse cx="107" cy="108" rx="4.4" ry="3.2" fill="#f1ece6" />
      <Eye x={108} y={108.2} s={0.85} dx={0.6} />
      <path d="M88 108.4Q91 107 94 108.4" fill="none" stroke="#9a92b4" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M99 113L100.6 121Q99 123 97 122" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M93 129Q100 131 106 126" fill="none" {...ink(1.4)} />
      <path d="M106 126.5L107.5 125" {...ink(1.2)} />
      <Cheeks x={99} y={121} gap={11} r={3.4} o={0.4} c="#d98a8a" />
      </g>
      <circle cx="100" cy="160" r="4.6" fill={C.lav} {...ink(1.1)} />
      {/* note half-hidden behind the cloak */}
      <Envelope x={130} y={196} w={26} h={16} rot={14} seal={0} />
      <path d="M128 196L134 188" stroke={C.champD} strokeWidth="1" />
      <Hand x={124} y={202} rx={7.4} ry={6.6} rot={14} skin="#4f5f8c" />
      <path d="M118 198Q114 202 118 206" fill="none" stroke="#4f5f8c" strokeWidth="4" strokeLinecap="round" />
      <path d="M134 154C144 178 140 212 146 240H190C182 200 166 168 134 154Z" fill={DOVE} {...ink()} />
      <path d="M152 184C158 200 162 220 162 240" fill="none" stroke={DOVE_D} strokeWidth="1.6" opacity="0.8" />
    </>
  );
}

/* ---------- 6 Chancellor (2019 deck) ---------- */

function Scrolls({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={x + i * 9} y={y - 9 - (i % 2) * 2} width="8" height="9" rx="4" fill={i === 2 ? C.blush : C.cream} {...ink(0.9)} />
          <circle cx={x + 4 + i * 9} cy={y - 4.5 - (i % 2) * 2} r="1.4" fill={C.champD} />
        </g>
      ))}
      <rect x={x - 4} y={y} width="44" height="4" fill="#8a6a55" {...ink(0.9)} />
    </g>
  );
}

function Chancellor({ p }: P) {
  const skin = '#6b4432', shade = '#47291e', hair = '#2a1c24', silver = '#cdc8d3';
  return (
    <>
      <defs>
        <linearGradient id={`${p}wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ece0c6" /><stop offset="1" stopColor="#d6c39d" />
        </linearGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${p}wall)`} />
      <g filter={`url(#${p}w)`} opacity="0.45"><ellipse cx="100" cy="110" rx="56" ry="70" fill={C.cream} /></g>
      <path d="M0 20H50V210H0ZM150 20H200V210H150Z" fill="#6d5446" {...ink(1.3)} />
      <path d="M4 24H46V206H4ZM154 24H196V206H154Z" fill="#4f3a33" />
      {[60, 100, 140, 180].map((y) => <g key={y}><Scrolls x={8} y={y} /><Scrolls x={158} y={y} /></g>)}
      <path d="M6 38C14 32 24 34 30 38M162 76C170 70 182 72 188 78" fill="none" stroke={C.sage} strokeWidth="2.4" strokeLinecap="round" />
      {/* figure */}
      <path d="M88 118V150H112V118Z" fill={shade} />
      <path d="M18 240C22 196 40 166 68 156C80 152 120 152 132 156C160 166 178 196 182 240Z" fill={C.sageD} {...ink()} />
      <path d="M100 158V240" stroke="#58705a" strokeWidth="2" />
      <path d="M74 156C72 142 74 132 80 126C88 134 112 134 120 126C126 132 128 142 126 156C114 150 86 150 74 156Z" fill={C.sageD} {...ink(1.3)} />
      <path d="M80 126C88 134 112 134 120 126" fill="none" stroke={C.champ} strokeWidth="1.8" />
      <path d="M66 162C76 188 124 188 134 162" fill="none" stroke={C.champD} strokeWidth="3.8" strokeDasharray="4 2.4" strokeLinecap="round" />
      <circle cx="100" cy="183" r="7" fill={C.champ} {...ink(1.2)} />
      <circle cx="100" cy="183" r="3" fill={C.sage} />
      <g transform={headAt(100, 96, 6, 1.1)}>
      <circle cx="100" cy="62" r="12" fill={hair} {...ink(1.2)} />
      <path d="M92 58Q100 52 108 58" fill="none" stroke={silver} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="100" cy="97" rx="21.5" ry="24" fill={skin} {...ink()} />
      <path d="M78 96C76 78 86 70 100 70C114 70 124 78 122 96C118 86 110 80 100 81C90 80 82 86 78 96Z" fill={hair} {...ink(1.2)} />
      <path d="M84 88C86 80 92 75 100 74M112 76C116 80 118 84 119 90" fill="none" stroke={silver} strokeWidth="2.2" strokeLinecap="round" />
      <Eye x={91} y={99} k="lid" dy={1} c="#1a0d18" />
      <Eye x={109} y={99} k="lid" dy={1} c="#1a0d18" />
      <path d="M85 92Q91 90 96 92M104 89Q109 83 115 88" fill="none" stroke={hair} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M85 106H97Q96 111 91 111Q86 111 85 106ZM103 106H115Q114 111 109 111Q104 111 103 106Z" fill="#fff" fillOpacity="0.2" stroke={C.champ} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M97 106.5Q100 104.5 103 106.5" fill="none" stroke={C.champ} strokeWidth="1.3" />
      <path d="M85 107C78 120 80 132 86 142M115 107C122 120 120 132 114 142" fill="none" stroke={C.champ} strokeWidth="1" strokeDasharray="1.4 1.4" />
      <path d="M100 102Q102.5 106 99 107" fill="none" stroke="#2e1812" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M95 115Q99 114 105 113.5" fill="none" stroke="#2a1218" strokeWidth="1.5" strokeLinecap="round" />
      <Cheeks x={100} y={108} gap={13} r={4} o={0.45} c="#d98488" />
      <circle cx="78.5" cy="104" r="1.8" fill={C.cream} {...ink(0.7)} /><circle cx="121.5" cy="104" r="1.8" fill={C.cream} {...ink(0.7)} />
      </g>
      {/* three letters fanned in her hands */}
      <Envelope x={86} y={196} w={30} h={20} rot={-22} seal={0.16} c={C.champD} />
      <Envelope x={114} y={196} w={30} h={20} rot={20} seal={0.16} c={C.sage} />
      <Envelope x={100} y={190} w={32} h={21} rot={-2} seal={0.18} />
      <Hand x={82} y={210} rx={7} ry={6.4} rot={-20} skin={skin} />
      <Hand x={118} y={210} rx={7} ry={6.4} rot={20} skin={skin} />
      {/* desk, inkwell and quill */}
      <path d="M0 218H200V240H0Z" fill="#7a5a48" {...ink(1.4)} />
      <path d="M0 222H200" stroke="#9c7a62" strokeWidth="2" />
      <path d="M26 218C24 210 28 204 36 204C44 204 48 210 46 218Z" fill={C.plum} {...ink(1.2)} />
      <rect x="32" y="199" width="8" height="6" rx="1.5" fill={C.plumD} {...ink(1)} />
      <path d="M36 202C40 180 48 160 58 146C56 162 50 180 38 200Z" fill={C.cream} {...ink(1.1)} />
      <path d="M40 194C44 176 50 162 56 150" fill="none" stroke={C.champD} strokeWidth="0.9" />
      <path d="M156 218V206H186V218Z" fill={C.cream} {...ink(1)} /><path d="M160 211H182" stroke={C.champD} strokeWidth="1" />
    </>
  );
}

/* ---------- exports ---------- */

const SCENES: Record<CardName, (p: string) => ReactNode> = {
  spy: (p) => <Spy p={p} />,
  chancellor: (p) => <Chancellor p={p} />,
  guard: (p) => <Guard p={p} />,
  priest: (p) => <Priest p={p} />,
  baron: (p) => <Baron p={p} />,
  handmaid: (p) => <Handmaid p={p} />,
  prince: (p) => <Prince p={p} />,
  king: (p) => <King p={p} />,
  countess: (p) => <Countess p={p} />,
  princess: (p) => <Princess p={p} />,
};

export function Portrait({ card, className }: { card: CardName; className?: string }) {
  const p = usePid();
  return <Frame p={p} w={200} h={240} className={className} label={`${CARDS[card].title} portrait`}>{SCENES[card](p)}</Frame>;
}

function Corner() {
  return (
    <g>
      <path d="M0 14Q2 2 14 0" fill="none" stroke={C.champ} strokeWidth="0.9" />
      <Leaf x={6} y={6} rot={10} s={0.7} c={C.sageD} /><Leaf x={6} y={6} rot={80} s={0.7} c={C.sage} />
      <Blossom x={6} y={6} r={5} c={C.blush} />
    </g>
  );
}

export function CardBackArt({ className }: { className?: string }) {
  const p = usePid();
  const twine = { fill: 'none', stroke: '#c9a97c', strokeWidth: 2.6, strokeLinecap: 'round' as const };
  return (
    <Frame p={p} w={250} h={350} className={className} label="Card back">
      <defs>
        <linearGradient id={`${p}bg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.plumD} /><stop offset="1" stopColor={C.plum} /></linearGradient>
        <radialGradient id={`${p}gl`}><stop offset="0" stopColor={C.lavD} stopOpacity="0.45" /><stop offset="1" stopColor={C.lavD} stopOpacity="0" /></radialGradient>
        <clipPath id={`${p}env`}><rect x="39" y="120" width="172" height="116" rx="4" /></clipPath>
        <pattern id={`${p}dia`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H14" stroke={C.champ} strokeWidth="0.5" opacity="0.12" /></pattern>
      </defs>
      <rect width="250" height="350" fill={`url(#${p}bg)`} />
      <rect x="18" y="18" width="214" height="314" fill={`url(#${p}dia)`} />
      <circle cx="125" cy="178" r="130" fill={`url(#${p}gl)`} />
      <rect x="11" y="11" width="228" height="328" rx="14" fill="none" stroke={C.champ} strokeWidth="1.4" />
      <rect x="18" y="18" width="214" height="314" rx="9" fill="none" stroke={C.champ} strokeWidth="0.6" opacity="0.6" />
      <g transform="translate(24 24)"><Corner /></g>
      <g transform="translate(226 24) scale(-1 1)"><Corner /></g>
      <g transform="translate(24 326) scale(1 -1)"><Corner /></g>
      <g transform="translate(226 326) scale(-1 -1)"><Corner /></g>
      <path d="M125 46L129 50L125 54L121 50ZM125 296L129 300L125 304L121 300Z" fill={C.champ} opacity="0.8" />
      {/* envelope */}
      <rect x="41" y="124" width="172" height="116" rx="4" fill={C.plumD} opacity="0.6" filter={`url(#${p}b)`} />
      <rect x="39" y="120" width="172" height="116" rx="4" fill="#eef3f8" />
      <g clipPath={`url(#${p}env)`}>
        <g filter={`url(#${p}w)`} opacity="0.75">
          <ellipse cx="70" cy="140" rx="50" ry="30" fill={C.blue} /><ellipse cx="190" cy="220" rx="48" ry="34" fill={C.blue} />
          <ellipse cx="150" cy="150" rx="34" ry="18" fill="#d6e3ee" /><ellipse cx="60" cy="225" rx="30" ry="16" fill="#cddbe8" />
        </g>
        <path d="M39 120L125 184L211 120" fill="#e2ebf3" stroke={C.blueD} strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M39 236L106 172M211 236L144 172" fill="none" stroke={C.blueD} strokeWidth="1.1" opacity="0.8" />
      </g>
      <rect x="39" y="120" width="172" height="116" rx="4" fill="none" stroke={C.blueD} strokeWidth="1.2" />
      <path d="M39 180Q125 174 211 180M125 120V236" {...twine} />
      <path d="M39 180Q125 174 211 180M125 120V236" {...twine} stroke="#9c7d58" strokeWidth="1" strokeDasharray="2 3" />
      <path d="M118 186C104 196 98 206 102 210C108 212 116 200 120 190M132 186C146 196 152 206 148 210C142 212 134 200 130 190" {...twine} />
      <path d="M72 180C70 192 66 200 62 204" {...twine} strokeWidth="1.2" />
      <g transform="translate(60 214) rotate(-10)">
        <path d="M-18 -9H14L20 0L14 9H-18Z" fill={C.paper} {...ink(0.9)} />
        <circle cx="12" cy="0" r="1.8" fill="#d9c7a6" {...ink(0.6)} />
        <path d="M-12 -2H6M-12 3H2" stroke={C.champD} strokeWidth="1.2" />
      </g>
      <path d={heart(17)} transform="translate(125 180)" fill="#b8737d" opacity="0.5" filter={`url(#${p}b)`} />
      <path d={heart(17)} transform="translate(125 179)" fill="#d97a8a" stroke="#a8566a" strokeWidth="1.4" />
      <path d={heart(10)} transform="translate(125 179)" fill="none" stroke="#f2aeb8" strokeWidth="1.4" />
      <path d="M115 170Q118 166 122 167" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
      {/* cherry branch over the top-right corner */}
      <path d="M232 62C214 80 196 98 178 104C166 108 156 116 150 128M200 90C206 104 206 116 200 126" fill="none" stroke="#7a4a5a" strokeWidth="3" strokeLinecap="round" />
      {[[226, 68, 9], [210, 84, 8], [190, 98, 9], [170, 108, 7.5], [154, 122, 7], [204, 118, 7], [218, 98, 6]].map(([x, y, r], i) => (
        <g key={i}><Leaf x={x} y={y} rot={i * 60 + 20} s={0.8} c={C.sage} /><Blossom x={x} y={y} r={r} rot={i * 30} c={i % 2 ? C.blush : '#f7dce0'} /></g>
      ))}
      {[[176, 140, 30], [202, 146, 100], [60, 104, -20]].map(([x, y, r]) => <Petal key={x} x={x} y={y} rot={r} s={1.1} />)}
    </Frame>
  );
}

export function PrincessHero({ className }: { className?: string }) {
  const p = usePid();
  const arch = 'M60 640V272C60 152 140 68 240 68C340 68 420 152 420 272V640Z';
  const outer = 'M30 640V268C30 132 124 38 240 38C356 38 450 132 450 268V640Z';
  return (
    <Frame p={p} w={480} h={640} className={className} label="Princess Annette at her tower window, holding a sealed letter" grain={`url(#${p}out)`}>
      <defs>
        <clipPath id={`${p}in`}><path d={arch} /></clipPath>
        <clipPath id={`${p}out`}><path d={outer} /></clipPath>
        <linearGradient id={`${p}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.lavD} /><stop offset="0.35" stopColor={C.lav} /><stop offset="0.7" stopColor="#efd3da" /><stop offset="1" stopColor={C.cream} />
        </linearGradient>
        <linearGradient id={`${p}stone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b3a3cb" /><stop offset="1" stopColor="#8f7cab" />
        </linearGradient>
      </defs>
      <path d={outer} fill={`url(#${p}stone)`} {...ink(2)} />
      <path d="M30 330H60M30 420H60M30 510H60M420 330H450M420 420H450M420 510H450M78 150L56 134M402 150L424 134M156 82L142 58M324 82L338 58M240 68V38" stroke={C.plum} strokeWidth="1.6" opacity="0.45" />
      <g clipPath={`url(#${p}in)`}>
        <rect width="480" height="640" fill={`url(#${p}sky)`} />
        <g filter={`url(#${p}w)`} opacity="0.6">
          <ellipse cx="130" cy="200" rx="70" ry="26" fill="#fff" /><ellipse cx="370" cy="260" rx="60" ry="22" fill="#fff" /><ellipse cx="300" cy="150" rx="40" ry="14" fill={C.blush} />
        </g>
        {[[120, 140, 3], [360, 120, 2.5], [400, 210, 2], [90, 260, 2.2], [300, 110, 2]].map(([x, y, r]) => <Sparkle key={x} x={x} y={y} r={r * 1.6} c="#fff" o={0.9} />)}
        <circle cx="240" cy="330" r="150" fill={C.cream} opacity="0.8" filter={`url(#${p}b)`} />
        <circle cx="240" cy="330" r="110" fill="#fff" opacity="0.5" filter={`url(#${p}b)`} />
        <g transform="translate(20 112) scale(2.2)"><PrincessFigure rich /></g>
      </g>
      <path d={arch} fill="none" stroke="#d6cae3" strokeWidth="8" />
      <path d={arch} fill="none" {...ink(2)} />
      <path d="M20 604H460V640H20Z" fill="#a594bf" {...ink(2)} />
      <path d="M20 612H460" stroke="#cdbfdc" strokeWidth="3" />
      {/* wisteria draped over the arch */}
      <path d="M70 170C110 92 180 50 240 48C300 50 370 92 410 170" fill="none" stroke="#5e3a4a" strokeWidth="4" strokeLinecap="round" />
      {[[84, 146, 90], [104, 118, 120], [128, 94, 80], [156, 76, 110], [190, 60, 70], [292, 60, 76], [326, 76, 112], [354, 94, 84], [378, 118, 124], [398, 146, 92]].map(([x, y, l]) => <Wisteria key={x} x={x} y={y} len={l} s={1.9} />)}
      {[[160, 70], [220, 52], [262, 52], [320, 70], [110, 110], [372, 110]].map(([x, y], i) => <Leaf key={x} x={x} y={y} rot={i * 50 + 10} s={1.8} c={i % 2 ? C.sage : C.sageD} />)}
      {/* cherry blossom climbing the left side and the lower right */}
      <path d="M8 640C24 560 30 480 62 420C80 386 92 350 90 300M56 440C40 410 30 390 24 360M70 520C96 500 110 490 128 492" fill="none" stroke="#5e3a4a" strokeWidth="6" strokeLinecap="round" />
      <path d="M476 600C452 560 446 520 452 470M454 520C434 500 424 480 426 456" fill="none" stroke="#5e3a4a" strokeWidth="5" strokeLinecap="round" />
      {[[90, 300, 15], [84, 330, 13], [70, 360, 14], [24, 360, 13], [36, 392, 12], [62, 418, 15], [48, 452, 13], [128, 492, 14], [104, 502, 12], [40, 500, 15], [30, 540, 13], [22, 590, 14], [452, 470, 14], [426, 456, 13], [440, 500, 12], [460, 540, 15], [468, 586, 13]].map(([x, y, r], i) => (
        <g key={i}><Leaf x={x} y={y} rot={i * 67} s={1.7} c={i % 2 ? C.sage : C.sageD} /><Blossom x={x} y={y} r={r} rot={i * 29} c={i % 3 ? C.blush : '#f8e2e5'} /></g>
      ))}
      {[[150, 300, 20], [350, 360, 120], [400, 440, 60], [110, 230, 200], [410, 300, 300], [300, 600, 40], [180, 580, 160], [20, 250, 80], [462, 380, 10]].map(([x, y, r]) => <Petal key={x} x={x} y={y} rot={r} s={2} />)}
      {[[16, 200, 6], [466, 230, 5], [446, 640 - 230, 4], [12, 300, 4]].map(([x, y, r]) => <Sparkle key={x} x={x} y={y} r={r} c={C.champ} />)}
    </Frame>
  );
}
