// Hand-drawn ornaments shared by every screen: flourishes, corners, wax seals, ribbons and line icons.
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';

/** Join link as round ink dots on paper; finder eyes stay solid so scanners lock on. */
export function JoinQR({ url, className = '' }: { url: string; className?: string }) {
  const qr = useMemo(() => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q; }, [url]);
  const n = qr.getModuleCount(), q = 2;
  const eye = (r: number, c: number) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7);
  return (
    <svg viewBox={`${-q} ${-q} ${n + 2 * q} ${n + 2 * q}`} className={`rounded-lg bg-cream ${className}`} role="img" aria-label={`QR code to join at ${url}`}>
      <g fill="#4a2b45">
        {Array.from({ length: n * n }, (_, i) => { const r = (i / n) | 0, c = i % n; return qr.isDark(r, c) && !eye(r, c) && <circle key={i} cx={c + 0.5} cy={r + 0.5} r={0.48} />; })}
        {[[0, 0], [0, n - 7], [n - 7, 0]].map(([y, x]) => <g key={`${y}-${x}`}><path fillRule="evenodd" d={`M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5z`} /><rect x={x + 2} y={y + 2} width={3} height={3} rx={0.6} /></g>)}
      </g>
    </svg>
  );
}

/** A vine flourish used as a divider under headings. */
export function Flourish({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 240 24" className={className} fill="none" stroke={color} strokeWidth="1.2" strokeLinecap="round" aria-hidden>
      <path d="M8 12h80M152 12h80" opacity=".55" />
      <path d="M88 12c8-9 18-9 22-2-6 4-14 4-22 2zM152 12c-8-9-18-9-22-2 6 4 14 4 22 2z" />
      <path d="M120 4c-5 3-7 6-7 8s2 5 7 8c5-3 7-6 7-8s-2-5-7-8z" fill={color} fillOpacity=".25" />
      <circle cx="120" cy="12" r="1.6" fill={color} />
      <path d="M60 12c-4-5-10-6-14-3M180 12c4-5 10-6 14-3M60 12c-4 5-10 6-14 3M180 12c4 5 10 6 14 3" opacity=".7" />
    </svg>
  );
}

/** A corner rose-and-scroll ornament; rotate it for the other corners. */
export function Corner({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
      <path d="M3 37V12C3 7 7 3 12 3h25" opacity=".8" />
      <path d="M8 32V14c0-3.5 2.5-6 6-6h18" opacity=".45" />
      <path d="M12 12c5 0 8 3 8 8-4 0-8-3-8-8z" fill="currentColor" fillOpacity=".25" />
      <circle cx="13" cy="13" r="2.2" fill="currentColor" fillOpacity=".5" />
    </svg>
  );
}

/** Four corners laid over a box. Parent must be positioned. */
export function Corners({ className = 'w-7 h-7', inset = 6 }: { className?: string; inset?: number }) {
  const at = (r: number, pos: CSSProperties) => (
    <Corner className={`absolute pointer-events-none ${className}`} style={{ ...pos, transform: `rotate(${r}deg)` }} />
  );
  return (
    <>
      {at(0, { top: inset, left: inset })}
      {at(90, { top: inset, right: inset })}
      {at(180, { bottom: inset, right: inset })}
      {at(270, { bottom: inset, left: inset })}
    </>
  );
}

/** A heart-shaped wax seal: the affection token, and the value badge on every card. */
export function WaxSeal({ size = 28, children, tone = 'rose', className = '', title }: {
  size?: number; children?: ReactNode; tone?: 'rose' | 'lavender' | 'sage' | 'blue' | 'dim'; className?: string; title?: string;
}) {
  const fills: Record<string, [string, string, string]> = {
    rose: ['#eeb3bc', '#d68b97', '#a85f6d'],
    lavender: ['#d3c4e2', '#a893c1', '#76619a'],
    sage: ['#c3d4bd', '#93ad8d', '#5e7a5d'],
    blue: ['#d0e0ee', '#9ab8d4', '#6584a4'],
    dim: ['#7b6476', '#5e4759', '#47303f'],
  };
  const [hi, mid, lo] = fills[tone];
  const id = `ws-${tone}`;
  return (
    <span className={`relative inline-grid place-items-center ${className}`} style={{ width: size, height: size }} title={title}>
      <svg viewBox="0 0 40 40" width={size} height={size} className="absolute inset-0" aria-hidden>
        <defs>
          <radialGradient id={id} cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor={hi} />
            <stop offset=".55" stopColor={mid} />
            <stop offset="1" stopColor={lo} />
          </radialGradient>
        </defs>
        {/* the spilled wax around the stamp */}
        <path d="M20 2c4 0 5 3 9 3s7 3 7 7-2 5-1 8 3 6 1 10-6 4-9 5-4 3-7 3-5-2-8-3-7-1-8-5 0-6-1-9-2-5 0-8 4-5 7-6 3-5 10-5z" fill={`url(#${id})`} />
        <path d="M20 31c-7-4.5-10.5-8.5-10.5-12.4A5.2 5.2 0 0 1 20 16a5.2 5.2 0 0 1 10.5 2.6C30.5 22.5 27 26.5 20 31z" fill="none" stroke={lo} strokeOpacity=".7" strokeWidth="1.3" />
        <path d="M12 10c2-2 5-3 8-3" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </svg>
      {children != null && (
        <span className="relative font-body font-extrabold leading-none" style={{ fontSize: size * 0.6, color: '#2e1a2c', fontVariantNumeric: 'lining-nums', WebkitTextStroke: '2.5px #fbf3e6', paintOrder: 'stroke fill' }}>{children}</span>
      )}
    </span>
  );
}

/** A ribbon banner carrying a name. */
export function Ribbon({ children, className = '', color = '#4a2b45' }: { children: ReactNode; className?: string; color?: string }) {
  return (
    <span className={`relative inline-flex items-center justify-center px-5 ${className}`}>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
        <path d="M0 8h14l-6 12 6 12H0zM200 8h-14l6 12-6 12h14z" fill={color} opacity=".55" />
        <path d="M10 4h180v32H10z" fill={color} />
        <path d="M14 8h172M14 32h172" stroke="#e6d3ac" strokeOpacity=".5" strokeWidth="1" strokeDasharray="2 3" />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

type IconName = 'veil' | 'quill' | 'eye' | 'scales' | 'swap' | 'sound' | 'mute' | 'close' | 'crown' | 'link' | 'away' | 'deck' | 'book' | 'heart' | 'gear' | 'back' | 'qr';
/** Line icons in one stroke weight, drawn for this edition. */
export function Icon({ name, className = 'w-5 h-5' }: { name: IconName; className?: string }) {
  const p: Record<IconName, ReactNode> = {
    veil: <><path d="M12 3c-4 0-7 3-7 7v8l2-1 2 2 3-2 3 2 2-2 2 1v-8c0-4-3-7-7-7z" /><path d="M9 10h.01M15 10h.01" /></>,
    quill: <><path d="M20 3C12 4 7 10 5 19l1 1c2-5 6-9 11-11" /><path d="M20 3c-1 6-4 10-9 12" /><path d="M4 21l2-2" /></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
    scales: <><path d="M12 3v18M7 21h10M5 7h14" /><path d="M5 7l-3 6c0 2 6 2 6 0zM19 7l-3 6c0 2 6 2 6 0z" /></>,
    swap: <><path d="M4 8h14l-4-4M20 16H6l4 4" /></>,
    sound: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 9c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12" /></>,
    mute: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 9l5 6M22 9l-5 6" /></>,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    crown: <path d="M3 18h18M4 16l-1-9 5 4 4-7 4 7 5-4-1 9z" />,
    link: <><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1" /><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" /></>,
    away: <><path d="M12 21c-5-3-8-7-8-11a8 8 0 0 1 16 0c0 4-3 8-8 11z" /><path d="M9 10c1 1 2 1 3 0s2-1 3 0" /></>,
    deck: <><rect x="6" y="3" width="12" height="17" rx="2" /><path d="M9 21h9a2 2 0 0 0 2-2V7" /></>,
    book: <><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z" /><path d="M12 6v14" /></>,
    heart: <path d="M12 20c-6-4-9-7.5-9-11a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-3 7-9 11z" />,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
    back: <path d="M15 5l-7 7 7 7" />,
    qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2M20 14v.01M14 20h.01M17 17v3h3" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {p[name]}
    </svg>
  );
}
