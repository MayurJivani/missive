import { AnimatePresence, motion } from 'motion/react';
import { CARDS } from '../../shared/cards.ts';
import type { PublicPlayer } from '../../shared/engine.ts';
import type { Member } from '../../shared/protocol.ts';
import { Card } from '../ui/Card.tsx';
import { WaxSeal, Icon } from '../ui/ornaments.tsx';

/** Affection tokens: filled seals for those won, faint outlines for those still to win. */
export function Tokens({ won, target, size = 18 }: { won: number; target: number; size?: number }) {
  return (
    <span className="inline-flex flex-wrap gap-0.5" aria-label={`${won} of ${target} tokens of affection`}>
      {Array.from({ length: target }, (_, i) => (
        <motion.span key={i} initial={false} animate={{ scale: i < won ? 1 : 0.8, opacity: i < won ? 1 : 0.35 }} className="inline-flex">
          <WaxSeal size={size} tone={i < won ? 'rose' : 'dim'} />
        </motion.span>
      ))}
    </span>
  );
}

/** What a player has thrown in front of them this round, as small value seals in play order. */
export function DiscardTrail({ cards, hidden }: { cards: PublicPlayer['discards']; hidden: Set<number> }) {
  const shown = cards.filter((c) => !hidden.has(c.id));
  if (!shown.length) return <span className="text-xs italic opacity-60">no cards played yet</span>;
  return (
    <ol className="flex flex-wrap gap-1" aria-label="Cards played this round">
      <AnimatePresence initial={false}>
        {shown.map((c) => (
          <motion.li key={c.id} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="inline-flex items-center gap-1 rounded-full bg-cream/90 pl-0.5 pr-2 py-0.5 text-ink text-xs font-label shadow-sm" title={CARDS[c.card].title}>
            <WaxSeal size={18} tone={c.card === 'princess' ? 'rose' : 'lavender'}>{CARDS[c.card].value}</WaxSeal>
            <span className="hidden sm:inline">{CARDS[c.card].title}</span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

interface SeatProps {
  player: PublicPlayer;
  member: Member | undefined;
  isCurrent: boolean;
  isHost: boolean;
  target: number;
  /** Set while the local player is choosing a target and this seat may be chosen. */
  onPick?: () => void;
  picked?: boolean;
  /** Ids still being told on the stage; their cards are not drawn here yet. */
  pending: Set<number>;
  revealed: PublicPlayer['discards'][number] | null;
  compact?: boolean;
}

export function Seat({ player, member, isCurrent, isHost, target, onPick, picked, pending, revealed, compact }: SeatProps) {
  const name = member?.name ?? 'Someone';
  const handIds = player.hand.filter((id) => !pending.has(id));
  const Tag = onPick ? motion.button : motion.div;
  return (
    <Tag
      layout
      onClick={onPick}
      aria-pressed={onPick ? !!picked : undefined}
      aria-label={onPick ? `Choose ${name}` : undefined}
      className={`relative rounded-2xl text-left transition-colors ${compact ? 'p-2' : 'p-3'} ${
        picked ? 'bg-champagne/25 ring-2 ring-champagne' : onPick ? 'bg-cream/10 ring-2 ring-champagne/50 hover:bg-cream/15' : isCurrent ? 'bg-cream/10' : ''
      } ${player.out ? 'opacity-70' : ''}`}
      animate={onPick && !picked ? { y: [0, -3, 0] } : { y: 0 }}
      transition={onPick && !picked ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
    >
      <div className="flex items-center gap-2">
        <span className={`font-display ${compact ? 'text-lg' : 'text-2xl'} text-cream truncate max-w-[10ch]`}>{name}</span>
        {isHost && <Icon name="crown" className="w-4 h-4 text-champagne shrink-0" />}
        {member && !member.connected && (
          <span className="inline-flex items-center gap-1 text-xs text-blush italic" title="Disconnected">
            <Icon name="away" className="w-3.5 h-3.5" /> away
          </span>
        )}
      </div>
      <Tokens won={player.tokens} target={target} size={compact ? 14 : 18} />

      <div className="mt-2 flex items-end gap-2 min-h-[56px]">
        <div className="relative flex" style={{ ['--cw' as string]: compact ? '40px' : '58px' }}>
          <AnimatePresence mode="popLayout">
            {handIds.map((id, i) => (
              <Card
                key={id}
                layoutId={`c-${id}`}
                card={null}
                label={`${name}'s hidden card`}
                className={i ? '-ml-[60%]' : ''}
                initial={{ opacity: 0, y: -30, rotate: -8 }}
                animate={{ opacity: 1, y: 0, rotate: i ? 6 : -2 }}
                exit={{ opacity: 0, scale: 0.8 }}
              />
            ))}
          </AnimatePresence>
          {revealed && !pending.has(revealed.id) && (
            <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} className="relative">
              <Card card={revealed.card} width={compact ? 40 : 58} dim />
            </motion.div>
          )}
          {/* the Handmaid's veil */}
          <AnimatePresence>
            {player.protected && (
              <motion.div
                className="absolute -inset-2 rounded-xl pointer-events-none"
                initial={{ opacity: 0, scale: 1.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.2 }}
                style={{ background: 'radial-gradient(ellipse, rgb(185 167 201 / .45), transparent 70%)', boxShadow: '0 0 0 1.5px rgb(211 196 226 / .8), 0 0 18px rgb(185 167 201 / .6)' }}
              />
            )}
          </AnimatePresence>
        </div>
        <div className="text-xs leading-tight">
          {player.out ? (
            <motion.span initial={{ scale: 1.6, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} className="inline-block font-label text-blush">
              out of the round
            </motion.span>
          ) : player.protected ? (
            <span className="inline-flex items-center gap-1 font-label text-lavender"><Icon name="veil" className="w-4 h-4" /> protected</span>
          ) : isCurrent ? (
            <span className="font-script text-xl text-champagne">is writing…</span>
          ) : null}
        </div>
      </div>
      {!compact && (
        <div className="mt-2 text-cream/80">
          <DiscardTrail cards={player.discards} hidden={pending} />
        </div>
      )}
    </Tag>
  );
}
