// Your two cards, and the small letter-writing desk that asks who and what before a card is sent.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { CARDS, ORDER, type CardName } from '../../shared/cards.ts';
import type { CardInst, PublicGame } from '../../shared/engine.ts';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/ornaments.tsx';
import { play } from '../sound.ts';

export interface Choice { card: CardInst | null; target: string | null; guess: CardName | null }

/** Who this card may name right now, mirroring the server's rule. */
export function legalTargets(g: PublicGame, me: string, card: CardName): string[] {
  const t = CARDS[card].targets;
  if (t === 'none') return [];
  const others = g.seats.filter((id) => id !== me && !g.players[id].out && !g.players[id].protected);
  return t === 'any' ? [...others, me] : others;
}

export function Hand({ hand, canAct, countess, choice, setChoice }: {
  hand: CardInst[]; canAct: boolean; countess: boolean; choice: Choice; setChoice: (c: Choice) => void;
}) {
  return (
    <div className="flex justify-center items-end gap-3 sm:gap-6" style={{ ['--cw' as string]: 'clamp(80px, min(36vw, 20dvh), 168px)' }}>
      <AnimatePresence mode="popLayout" initial={false}>
        {hand.map((c, i) => (
          <HandCard
            key={c.id}
            c={c}
            i={i}
            n={hand.length}
            selected={choice.card?.id === c.id}
            canAct={canAct}
            blocked={countess && (c.card === 'king' || c.card === 'prince')}
            onPick={() => setChoice({ card: choice.card?.id === c.id ? null : c, target: null, guess: null })}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

function HandCard({ c, i, n, selected, canAct, blocked, onPick }: { c: CardInst; i: number; n: number; selected: boolean; canAct: boolean; blocked: boolean; onPick: () => void }) {
  const shake = useAnimationControls();
  const fan = n > 1 ? (i - (n - 1) / 2) * 5 : 0;
  return (
    <motion.button
      layout
      // re-measure only when the hand itself changes, not on every reflow of the table above
      layoutDependency={`${i}/${n}`}
      type="button"
      className="relative rounded-[calc(var(--cw)*.065)] disabled:cursor-default will-change-transform"
      disabled={!canAct}
      aria-pressed={selected}
      aria-label={`${CARDS[c.card].title}${blocked ? ', blocked by the Countess' : ''}`}
      onClick={() => {
        if (blocked) { play('error'); void shake.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.4 } }); return; }
        play('tap');
        onPick();
      }}
      initial={{ y: -260, x: 80, rotate: -20, opacity: 0, scale: 0.6 }}
      animate={{ y: selected ? -30 : 0, x: 0, rotate: selected ? 0 : fan, opacity: 1, scale: selected ? 1.05 : 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
      whileHover={canAct && !selected ? { y: -14, rotate: 0 } : undefined}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div animate={shake}>
        <Card layoutId={`c-${c.id}`} layoutDependency={c.id} card={c.card} selected={selected} dim={blocked && canAct} style={{ boxShadow: selected ? 'var(--shadow-lift)' : undefined }} />
      </motion.div>
      {blocked && canAct && (
        <span className="absolute inset-x-0 -bottom-7 text-center text-xs font-label text-blush">the Countess forbids</span>
      )}
    </motion.button>
  );
}

/** Once a card is chosen: pick a player, maybe name a card, then send it. */
export function Desk({ game, me, choice, setChoice, name, onSend, busy }: {
  game: PublicGame; me: string; choice: Choice; setChoice: (c: Choice) => void; name: (id: string) => string; onSend: () => void; busy: boolean;
}) {
  const card = choice.card!.card;
  const def = CARDS[card];
  const targets = legalTargets(game, me, card);
  const needsTarget = def.targets !== 'none' && targets.length > 0;
  const needsGuess = card === 'guard' && needsTarget;
  const ready = (!needsTarget || choice.target) && (!needsGuess || choice.guess);

  // a lone legal target is chosen for you
  useEffect(() => {
    if (needsTarget && targets.length === 1 && !choice.target) setChoice({ ...choice, target: targets[0] });
  }, [needsTarget, targets, choice, setChoice]);

  let prompt = `Play the ${def.title}?`;
  if (card === 'princess') prompt = 'Discarding the Princess puts you out of the round.';
  else if (def.targets !== 'none' && !targets.length) prompt = 'Everyone else is protected. It will have no effect.';
  else if (needsTarget && !choice.target) prompt = card === 'prince' ? 'Choose who discards, yourself included.' : 'Choose a player.';
  else if (needsGuess && !choice.guess) prompt = `Which card does ${name(choice.target!)} hold?`;

  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
      className="paper relative mx-auto w-full max-w-2xl rounded-2xl px-4 sm:px-6 py-4 shadow-2xl will-change-transform"
    >
      <p className="font-display text-xl sm:text-2xl text-ink text-center" aria-live="polite">{prompt}</p>

      {needsTarget && (
        <div className="mt-3 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Choose a player">
          {targets.map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={choice.target === id}
              className={`min-h-11 px-4 rounded-full font-label border-2 transition-colors ${choice.target === id ? 'bg-ink text-cream border-ink' : 'border-ink/30 text-ink hover:border-ink/60'}`}
              onClick={() => { play('tap'); setChoice({ ...choice, target: id, guess: choice.guess }); }}
            >
              {id === me ? 'Yourself' : name(id)}
            </button>
          ))}
        </div>
      )}

      {needsGuess && choice.target && (
        <div className="mt-4 grid grid-cols-5 sm:grid-cols-9 gap-2 justify-items-center" role="radiogroup" aria-label="Name a card">
          {ORDER.filter((c) => c !== 'guard').map((c) => (
            <motion.button
              key={c}
              role="radio"
              aria-checked={choice.guess === c}
              aria-label={CARDS[c].title}
              whileHover={{ y: -4 }}
              animate={{ y: choice.guess === c ? -8 : 0, scale: choice.guess === c ? 1.06 : 1 }}
              className={`rounded-md ${choice.guess === c ? 'ring-2 ring-rose-deep ring-offset-2 ring-offset-paper' : ''}`}
              onClick={() => { play('tap'); setChoice({ ...choice, guess: c }); }}
            >
              <Card card={c} width="min(60px, 14.5vw)" />
            </motion.button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap-reverse justify-center gap-3 whitespace-nowrap">
        <button className="btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_rgb(74_43_69/.35)]" onClick={() => setChoice({ card: null, target: null, guess: null })}>
          <Icon name="close" className="w-4 h-4" /> Not this one
        </button>
        <button className="btn btn-seal !px-7" disabled={!ready || busy} onClick={onSend}>
          <Icon name="quill" /> Send the {def.title}
        </button>
      </div>
    </motion.div>
  );
}

/** The Chancellor's choice: keep one card, the others go face down under the deck in the order shown. */
export function ChancellorDesk({ hand, onKeep, busy }: { hand: CardInst[]; onKeep: (keep: number, bottom: number[]) => void; busy: boolean }) {
  const [keepId, setKeepId] = useState<number | null>(null);
  const [flip, setFlip] = useState(false);
  const rest = hand.filter((c) => c.id !== keepId);
  const order = flip ? rest.slice().reverse() : rest;
  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
      className="paper relative mx-auto w-full max-w-2xl rounded-2xl px-4 sm:px-6 py-4 shadow-2xl text-ink will-change-transform"
    >
      <p className="font-display text-xl sm:text-2xl text-center" aria-live="polite">
        {keepId == null ? 'The Chancellor files your letters. Which one do you keep?' : 'The others go to the bottom of the deck.'}
      </p>
      <div className="mt-3 flex justify-center gap-3" role="radiogroup" aria-label="Card to keep">
        {hand.map((c) => (
          <motion.button
            key={c.id}
            role="radio"
            aria-checked={keepId === c.id}
            aria-label={`Keep the ${CARDS[c.card].title}`}
            whileHover={{ y: -4 }}
            animate={{ y: keepId === c.id ? -10 : 0, opacity: keepId == null || keepId === c.id ? 1 : 0.55 }}
            className={`rounded-md ${keepId === c.id ? 'ring-2 ring-rose-deep ring-offset-2 ring-offset-paper' : ''}`}
            onClick={() => { play('tap'); setKeepId(c.id); setFlip(false); }}
          >
            <Card card={c.card} width={84} />
          </motion.button>
        ))}
      </div>
      {keepId != null && order.length > 1 && (
        <div className="mt-4 border-t border-dashed border-ink/20 pt-3">
          <p className="text-center font-label text-sm">Under the deck, in this order. Tap a card to swap.</p>
          <div className="mt-2 flex justify-center items-end gap-4" role="group" aria-label="Order under the deck">
            {[order[1], order[0]].map((c, i) => (
              <motion.button
                key={c.id}
                layout
                aria-label={`${CARDS[c.card].title}, ${i ? 'very bottom' : 'second from the bottom'}. Swap`}
                whileHover={{ y: -3 }}
                className="flex flex-col items-center"
                onClick={() => { play('tap'); setFlip(!flip); }}
              >
                <Card card={c.card} width={64} />
                <span className="mt-1 font-label text-xs text-ink/70">{i ? 'very bottom' : 'above it'}</span>
              </motion.button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4 flex justify-center">
        <button className="btn btn-seal !px-7" disabled={keepId == null || busy} onClick={() => onKeep(keepId!, order.map((c) => c.id))}>
          <Icon name="quill" /> Keep it and file the rest
        </button>
      </div>
    </motion.div>
  );
}

/** Briefly says whose move it is when it changes. */
export function useTurnCue(myTurn: boolean) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!myTurn) return setShown(false);
    play('turn');
    navigator.vibrate?.(60);
    setShown(true);
    const t = setTimeout(() => setShown(false), 1800);
    // another tab in front: say so in its title until they come back
    const title = document.title;
    const mark = () => { document.title = document.hidden ? `Your turn · ${title}` : title; };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', mark); document.title = title; };
  }, [myTurn]);
  return shown;
}
