import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CARDS, ORDER, type CardName } from '../../shared/cards.ts';
import { Card } from '../ui/Card.tsx';
import { BookPage } from '../ui/chrome.tsx';
import { play } from '../sound.ts';

/** The whole court, each card face up. Tap a card to turn it over and read its story. */
export function Collection() {
  const [open, setOpen] = useState<CardName | null>(null);
  const [backs, setBacks] = useState<Set<CardName>>(new Set());
  return (
    <BookPage title="The court" sub="twenty-one cards, ten courtiers" wide>
      <p className="text-center text-ink/80 max-w-[56ch] mx-auto">
        Every card is a person close to the Princess. The higher the number, the closer they stand to her, and the
        riskier they are to keep. Tap a card to see it up close.
      </p>
      <ul className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 justify-items-center" style={{ ['--cw' as string]: 'clamp(140px, 40vw, 220px)' }}>
        {ORDER.map((c, i) => (
          <motion.li key={c} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05 }} className="flex flex-col items-center">
            <motion.button
              className="rounded-[calc(var(--cw)*.065)]"
              whileHover={{ y: -8, rotate: i % 2 ? 1.5 : -1.5 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { play('reveal'); setOpen(c); }}
              aria-label={`Look closer at the ${CARDS[c].title}`}
            >
              <Card layoutId={`col-${c}`} card={backs.has(c) ? null : c} />
            </motion.button>
            <p className="mt-2 font-label text-sm text-ink/70">{CARDS[c].count} {CARDS[c].count === 1 ? 'copy' : 'copies'}</p>
          </motion.li>
        ))}
        <li className="flex flex-col items-center">
          <motion.button
            whileHover={{ y: -8 }}
            onClick={() => { play('page'); setBacks((b) => (b.size ? new Set() : new Set(ORDER))); }}
            aria-label="Turn every card over"
            className="rounded-[calc(var(--cw)*.065)]"
          >
            <Card card={null} label="The back of every card" />
          </motion.button>
          <p className="mt-2 font-label text-sm text-ink/70">the back · tap to turn them all</p>
        </li>
      </ul>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button className="fixed inset-0 bg-night/80 cursor-default" onClick={() => setOpen(null)} aria-label="Close" />
            <div role="dialog" aria-modal="true" aria-label={CARDS[open].title} className="relative flex flex-col sm:flex-row items-center gap-6 max-w-3xl">
              <Card layoutId={`col-${open}`} card={open} style={{ ['--cw' as string]: 'min(78vw, 320px)' } as never} />
              <motion.div initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="paper rounded-xl p-6 max-w-sm shadow-2xl">
                <h2 className="font-display text-4xl text-ink">{CARDS[open].title}</h2>
                <p className="font-label text-ink/60">value {CARDS[open].value} · {CARDS[open].count} in the deck</p>
                <p className="mt-3 text-ink">{CARDS[open].text}</p>
                <p className="mt-3 font-script text-2xl text-rose-deep leading-snug">{CARDS[open].lore}</p>
                <button className="btn btn-ink mt-4" onClick={() => setOpen(null)}>Put it back</button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </BookPage>
  );
}
