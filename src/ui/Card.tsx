import { motion, type HTMLMotionProps } from 'motion/react';
import { memo, useId, type CSSProperties } from 'react';
import { CARDS, type CardName } from '../../shared/cards.ts';

/** Each courtier's lead colour, used by the frame, ribbon and seal. */
export const LEAD: Record<CardName, { frame: string; ribbon: string; seal: 'rose' | 'lavender' | 'sage' | 'blue' }> = {
  spy: { frame: '#7d9bb8', ribbon: '#3f4f66', seal: 'blue' },
  chancellor: { frame: '#6f8a6e', ribbon: '#55704f', seal: 'sage' },
  guard: { frame: '#7d9bb8', ribbon: '#536f8c', seal: 'blue' },
  priest: { frame: '#6f8a6e', ribbon: '#4f6a4f', seal: 'sage' },
  baron: { frame: '#8d78a8', ribbon: '#5e4a78', seal: 'lavender' },
  handmaid: { frame: '#b8737d', ribbon: '#8f4f5b', seal: 'rose' },
  prince: { frame: '#7d9bb8', ribbon: '#4f6a8a', seal: 'blue' },
  king: { frame: '#8d78a8', ribbon: '#5a4475', seal: 'lavender' },
  countess: { frame: '#6f8a6e', ribbon: '#4a2b45', seal: 'sage' },
  princess: { frame: '#c98a99', ribbon: '#9a5a6c', seal: 'rose' },
};

type Props = Omit<HTMLMotionProps<'div'>, 'children'> & {
  card: CardName | null;
  width?: number | string;
  selected?: boolean;
  dim?: boolean;
  /** Short label for screen readers when the card is a back. */
  label?: string;
};

export function Card({ card, width, selected, dim, label, className = '', style, ...rest }: Props) {
  const s: CSSProperties = { ...(width != null && { ['--cw' as string]: typeof width === 'number' ? `${width}px` : width }), ...(style as CSSProperties) };
  // only cards that move pay for a motion node and their own GPU layer; still ones paint with their parent
  const moving = 'animate' in rest || 'initial' in rest || 'exit' in rest || 'layoutId' in rest;
  const Tag = (moving ? motion.div : 'div') as typeof motion.div;
  return (
    <Tag
      className={`card ${moving ? 'will-change-transform' : ''} ${className}`}
      style={s as never}
      role="img"
      aria-label={card ? `${CARDS[card].title}, ${CARDS[card].value}` : label ?? 'A face-down card'}
      {...rest}
    >
      {card ? <Face card={card} selected={selected} /> : <Back />}
      {dim && <div className="absolute inset-0 rounded-[inherit] bg-[#2e1a2c]/45 mix-blend-multiply pointer-events-none" />}
    </Tag>
  );
}

function Back() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
      <img src="/art/back.webp" alt="" draggable={false} className="w-full h-full block" />
    </div>
  );
}

// memo: a face depends only on these two props, and the table re-renders on every server update
const Face = memo(function Face({ card, selected }: { card: CardName; selected?: boolean }) {
  const d = CARDS[card];
  const lead = LEAD[card];
  return (
    <div
      className="card-face paper absolute inset-0 overflow-hidden rounded-[inherit]"
      style={{ boxShadow: `inset 0 0 0 1.5px ${lead.frame}, inset 0 0 0 4px #f3e9d8, inset 0 0 0 5px ${lead.frame}55` }}
    >
      {/* arched window holding the portrait */}
      <div
        className="absolute overflow-hidden"
        style={{
          left: '7%', right: '7%', top: '5.5%', height: '58%',
          borderRadius: '50% 50% 4% 4% / 34% 34% 3% 3%',
          boxShadow: `0 0 0 1.5px ${lead.frame}, 0 0 0 3.5px #f3e9d8, 0 0 0 4.5px ${lead.frame}88`,
        }}
      >
        <img src={`/art/${card}.webp`} alt="" draggable={false} className="w-full h-full block object-cover" />
        {card === 'princess' && (
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 15%, rgb(255 244 230 / .35), transparent 60%)' }} />
        )}
      </div>

      <div className="absolute" style={{ left: '2.5%', top: '2%', width: '24%', aspectRatio: '1' }}>
        <SealValue value={d.value} tone={lead.seal} />
      </div>

      {/* name ribbon across the foot of the window */}
      <div className="absolute inset-x-0 flex justify-center" style={{ top: '55.5%' }}>
        <div
          className="card-name font-display text-cream text-center leading-none"
          style={{
            fontSize: 'calc(var(--cw) * .118)', padding: '.32em 1.1em .38em',
            background: lead.ribbon,
            clipPath: 'polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)',
            minWidth: '62%',
            boxShadow: 'inset 0 -2px 0 rgb(0 0 0 / .15)',
          }}
        >
          {d.title}
        </div>
      </div>

      <p
        className="card-rule absolute text-center text-ink"
        style={{ left: '9%', right: '9%', top: '70.5%', fontSize: 'calc(var(--cw) * .061)', lineHeight: 1.28, textWrap: 'balance' }}
      >
        {d.text}
      </p>
      {/* the Spy's rule runs to the foot of the card and would sit on this line */}
      {d.text.length <= 120 && <span
        className="card-flourish absolute font-label text-ink/60"
        style={{ right: '7%', bottom: '3%', fontSize: 'calc(var(--cw) * .052)' }}
        aria-hidden
      >
        {d.count} in the deck
      </span>}
      {selected && <div className="absolute inset-0 rounded-[inherit] pointer-events-none" style={{ boxShadow: 'inset 0 0 0 2.5px #e6d3ac, inset 0 0 22px rgb(230 211 172 / .6)' }} />}
    </div>
  );
});

/** The value, pressed into a seal in the card's lead colour. Sized by its box. */
function SealValue({ value, tone }: { value: number; tone: 'rose' | 'lavender' | 'sage' | 'blue' }) {
  const c = { rose: ['#eeb3bc', '#d68b97', '#a85f6d'], lavender: ['#d3c4e2', '#a893c1', '#76619a'], sage: ['#c3d4bd', '#93ad8d', '#5e7a5d'], blue: ['#d0e0ee', '#9ab8d4', '#6584a4'] }[tone];
  // a unique id per seal: a shared one made removing any card re-resolve every seal on the table
  const id = `sv${useId()}`;
  return (
    <svg viewBox="0 0 40 40" className="w-full h-full drop-shadow-[0_2px_2px_rgba(46,26,44,.35)]" aria-hidden>
      <defs>
        <radialGradient id={id} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor={c[0]} />
          <stop offset=".55" stopColor={c[1]} />
          <stop offset="1" stopColor={c[2]} />
        </radialGradient>
      </defs>
      <path d="M20 2c4 0 5 3 9 3s7 3 7 7-2 5-1 8 3 6 1 10-6 4-9 5-4 3-7 3-5-2-8-3-7-1-8-5 0-6-1-9-2-5 0-8 4-5 7-6 3-5 10-5z" fill={`url(#${id})`} />
      <circle cx="20" cy="20" r="11" fill="none" stroke={c[2]} strokeOpacity=".6" strokeWidth="1" />
      {/* lining Alegreya bold: Fell's old-style 0 and 1 read as o and I; the light halo lifts it off every seal tone */}
      <text x="20" y="27.5" textAnchor="middle" fontFamily="Alegreya Variable, Georgia, serif" fontSize="21" fontWeight="800" style={{ fontVariantNumeric: 'lining-nums' }} fill="#2e1a2c" stroke="#fbf3e6" strokeWidth="2.2" strokeLinejoin="round" paintOrder="stroke">{value}</text>
    </svg>
  );
}
