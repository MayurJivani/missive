// The middle of the table: the deck, the card set aside, the discard pile, and the moment being told.
import { motion, useIsPresent } from 'motion/react';
import { CARDS } from '../../shared/cards.ts';
import type { CardInst, PublicGame, Note } from '../../shared/engine.ts';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/ornaments.tsx';
import { tell, type PlayEvent } from './story.ts';

const tilt = (id: number) => ((id * 37) % 15) - 7;

export function Deck({ count, removedHidden, faceUp, onDraw }: { count: number; removedHidden: boolean; faceUp: CardInst[]; onDraw?: () => void }) {
  const layers = Math.min(count, 6);
  return (
    <div className="flex items-end gap-3 sm:gap-5">
      <div className="flex flex-col items-center">
        <motion.button
          type="button"
          disabled={!onDraw}
          onClick={onDraw}
          aria-label={onDraw ? 'Draw a card from the deck' : `The deck, ${count} cards`}
          className="relative rounded-[calc(var(--cw)*.065)] disabled:cursor-default will-change-transform"
          style={{ ['--cw' as string]: 'clamp(48px, min(9vw, 9vh), 80px)' }}
          // a steady ring rather than a pulsing one: animating box-shadow repaints every frame
          animate={onDraw ? { y: [0, -6, 0], boxShadow: '0 0 0 4px rgb(230 211 172 / .45)' } : { y: 0, boxShadow: '0 0 0 0 rgb(230 211 172 / 0)' }}
          transition={onDraw ? { y: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }, boxShadow: { duration: 0.2 } } : { duration: 0.2 }}
          whileHover={onDraw ? { scale: 1.05 } : undefined}
          whileTap={onDraw ? { scale: 0.96 } : undefined}
        >
          {Array.from({ length: Math.max(layers, 1) }, (_, i) => (
            <Card
              key={i}
              card={null}
              label={`The deck, ${count} cards`}
              className={i ? '!absolute left-0' : ''}
              style={{ top: -i * 2, left: i * 0.6, opacity: count ? 1 : 0.25 }}
            />
          ))}
          <motion.span
            key={count}
            initial={{ scale: 1.5 }} animate={{ scale: 1 }}
            className="absolute -right-3 -top-3 z-10 grid place-items-center w-9 h-9 rounded-full bg-cream text-ink font-display text-lg shadow-md"
            aria-hidden
          >
            {count}
          </motion.span>
        </motion.button>
        <span className={`mt-2 font-label text-xs ${onDraw ? 'text-champagne' : 'text-cream/80'}`}>{onDraw ? 'tap to draw' : count === 1 ? 'one card left' : `${count} in the deck`}</span>
      </div>
      {removedHidden && (
        <div className="flex flex-col items-center" title="One card is set aside face down at the start of every round.">
          <Card card={null} label="The card set aside" style={{ ['--cw' as string]: 'clamp(36px, min(6.5vw, 6.5vh), 58px)', rotate: '-8deg' } as never} className="opacity-80" />
          <span className="mt-2 font-label text-xs text-cream/70">set aside</span>
        </div>
      )}
      {faceUp.length > 0 && (
        <div className="flex flex-col items-center" title="With two players, three cards are set aside face up.">
          <div className="flex -space-x-5">
            {faceUp.map((c) => <Card key={c.id} card={c.card} width={40} />)}
          </div>
          <span className="mt-2 font-label text-xs text-cream/70">face up</span>
        </div>
      )}
    </div>
  );
}

/** The communal pile: everything played this round, the latest on top. */
export function Pile({ game, pending }: { game: PublicGame; pending: Set<number> }) {
  const cards: CardInst[] = [];
  for (const e of game.log) {
    if (e.kind !== 'play') continue;
    cards.push(e.card);
    if (e.outcome.kind === 'prince') cards.push(e.outcome.discarded);
  }
  const shown = cards.filter((c) => !pending.has(c.id)).slice(-5);
  return (
    <div className="relative grid place-items-center" style={{ ['--cw' as string]: 'clamp(64px, min(11vw, 12vh), 104px)', width: 'calc(var(--cw) * 1.5)', aspectRatio: '1 / 1.1' }} aria-label="The discard pile">
      {!shown.length && (
        <div className="card grid place-items-center border-2 border-dashed border-cream/25 !shadow-none text-cream/40 font-script text-lg text-center p-2">discards</div>
      )}
      {shown.map((c, i) => (
        <Card
          key={c.id}
          layoutId={`c-${c.id}`}
          layoutDependency={c.id}
          card={c.card}
          className="!absolute"
          style={{ zIndex: i }}
          animate={{ rotate: tilt(c.id), x: tilt(c.id * 3) * 1.2 }}
        />
      ))}
    </div>
  );
}

/** The last few plays this round, newest first, so anyone who looked away can catch up. */
export function Chronicle({ game, me, name, pending }: { game: PublicGame; me: string; name: (id: string) => string; pending: Set<number> }) {
  const plays = game.log.filter((e): e is PlayEvent => e.kind === 'play' && !pending.has(e.card.id)).slice(-3).reverse();
  return (
    <ol className="basis-full sm:basis-auto sm:w-64 grid gap-1.5 text-left" aria-label="What just happened" aria-live="polite">
      {!plays.length && <li className="font-script text-lg text-cream/50 text-center sm:text-left">No letters sent yet this round.</li>}
      {plays.map((e, i) => {
        const { line, aside } = tell(e, name, me);
        return (
          <motion.li
            key={e.seq}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: i ? 0.6 : 1, x: 0 }}
            className={`gap-2 items-start rounded-lg px-2 py-1.5 ${i ? 'hidden sm:flex' : 'flex bg-night/35'}`}
          >
            <Card card={e.card.card} width={26} className="!shadow-none mt-0.5" />
            <span className="text-[13px] leading-snug text-cream">
              {line}
              {aside && <span className="block text-blush/90">{aside}</span>}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

interface MomentProps {
  e: PlayEvent;
  me: string;
  name: (id: string) => string;
  notes: Note[];
  onSkip: () => void;
}

/** One play, told large in the middle: the card, a line of narration, and any secret it showed you. */
export function Moment({ e, me, name, notes, onSkip }: MomentProps) {
  const { line, aside } = tell(e, name, me);
  const note = notes.find((n) => n.seq === e.seq);
  const o = e.outcome;
  // an exiting moment can linger invisibly while its card flies to the pile; it must not eat taps meant for the hand
  const present = useIsPresent();
  return (
    <motion.div
      className="absolute inset-0 z-30 grid place-items-center px-3"
      style={{ pointerEvents: present ? 'auto' : 'none' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onClick={present ? onSkip : undefined}
    >
      <div className="absolute inset-0 bg-night/65" />
      <div className="relative flex flex-col items-center text-center max-w-xl" aria-live="polite">
        <div className="flex items-center gap-4 sm:gap-8">
          <Card
            layoutId={`c-${e.card.id}`}
            card={e.card.card}
            style={{ ['--cw' as string]: 'clamp(130px, 30vw, 210px)', zIndex: 2 } as never}
            initial={{ rotateY: 100 }}
            animate={o.kind === 'princess' ? { rotateY: 0, rotate: [0, -3, 3, -2, 0] } : { rotateY: 0, rotate: 0 }}
            transition={{ rotateY: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } }}
          />
          {o.kind === 'guard' && <GuessBubble card={o.guess} hit={o.hit} />}
          {o.kind === 'handmaid' && <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }}><Icon name="veil" className="w-16 h-16 text-lavender" /></motion.div>}
          {o.kind === 'king' && <motion.div initial={{ rotate: -180, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ delay: 0.25 }}><Icon name="swap" className="w-14 h-14 text-champagne" /></motion.div>}
          {o.kind === 'prince' && <SmallFlip card={o.discarded.card} label="discarded" />}
          {o.kind === 'baron' && !note && <Clash />}
        </div>

        <motion.p initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="mt-5 font-display text-2xl sm:text-3xl text-cream" style={{ textWrap: 'balance' }}>
          {line}
        </motion.p>
        {aside && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-1 font-script text-3xl text-blush">
            {aside}
          </motion.p>
        )}
        {note && <Secret note={note} name={name} />}
        <span className="mt-4 text-xs text-cream/50 font-label">tap to continue</span>
      </div>
    </motion.div>
  );
}

function GuessBubble({ card, hit }: { card: keyof typeof CARDS; hit: boolean }) {
  return (
    <motion.div initial={{ scale: 0.6, opacity: 0, x: -20 }} animate={{ scale: 1, opacity: 1, x: 0 }} transition={{ delay: 0.35 }} className="flex flex-col items-center">
      <span className="font-script text-2xl text-champagne">"Is it the…"</span>
      <Card card={card} width={96} className={hit ? '' : 'opacity-80'} />
      <motion.span initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1 }} className={`mt-1 font-label ${hit ? 'text-blush' : 'text-cream/70'}`}>
        {hit ? 'Caught!' : 'No.'}
      </motion.span>
    </motion.div>
  );
}

function SmallFlip({ card, label }: { card: keyof typeof CARDS; label: string }) {
  return (
    <motion.div initial={{ rotateY: 90, y: -20 }} animate={{ rotateY: 0, y: 0 }} transition={{ delay: 0.5 }} className="flex flex-col items-center">
      <Card card={card} width={96} />
      <span className="mt-1 font-label text-sm text-cream/80">{label}</span>
    </motion.div>
  );
}

function Clash() {
  return (
    <div className="flex" style={{ ['--cw' as string]: '70px' }}>
      <motion.div initial={{ x: -40, rotate: -12 }} animate={{ x: [-40, 6, 0], rotate: [-12, 4, -4] }} transition={{ duration: 0.6, delay: 0.3 }}><Card card={null} /></motion.div>
      <motion.div initial={{ x: 40, rotate: 12 }} animate={{ x: [40, -6, 0], rotate: [12, -4, 4] }} transition={{ duration: 0.6, delay: 0.3 }} className="-ml-4"><Card card={null} /></motion.div>
    </div>
  );
}

/** Only you see this: the Priest's glimpse, the Baron's comparison, the King's trade. */
function Secret({ note, name }: { note: Note; name: (id: string) => string }) {
  const pair = (l: string, a: CardInst, r: string, b: CardInst) => (
    <div className="flex items-end gap-4">
      <figure className="flex flex-col items-center"><Card card={a.card} width={92} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: 0.4 }} /><figcaption className="mt-1 font-label text-sm">{l}</figcaption></figure>
      <figure className="flex flex-col items-center"><Card card={b.card} width={92} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: 0.7 }} /><figcaption className="mt-1 font-label text-sm">{r}</figcaption></figure>
    </div>
  );
  return (
    <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="paper mt-4 rounded-xl px-5 py-4 shadow-xl">
      <p className="font-label text-sm text-rose-deep mb-2 flex items-center justify-center gap-1"><Icon name="eye" className="w-4 h-4" /> only you can see this</p>
      {note.kind === 'peek' && (
        <figure className="flex flex-col items-center"><Card card={note.card.card} width={104} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: 0.4 }} /><figcaption className="mt-1 font-label text-sm">{name(note.target)} holds the {CARDS[note.card.card].title}</figcaption></figure>
      )}
      {note.kind === 'compare' && pair('yours', note.mine, `${name(note.target)}'s`, note.theirs)}
      {note.kind === 'trade' && pair('you gave', note.gave, 'you received', note.got)}
    </motion.div>
  );
}
