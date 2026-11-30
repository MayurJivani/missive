// A quick reference during play: every card and its rule.
import { motion } from 'motion/react';
import { CARDS, ORDER } from '../../shared/cards.ts';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/ornaments.tsx';

export function CourtSheet({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button className="absolute inset-0 bg-night/70 cursor-default" onClick={onClose} aria-label="Close the court" />
      <motion.section
        role="dialog" aria-modal="true" aria-label="The court"
        initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}
        className="paper sheet relative w-full sm:max-w-3xl max-h-[85dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl px-4 sm:px-8 py-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl text-ink">The court</h2>
          <button className="grid place-items-center w-11 h-11 rounded-full text-ink hover:bg-ink/5" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <ul className="mt-4 grid gap-3">
          {ORDER.map((c) => (
            <li key={c} className="grid grid-cols-[auto_1fr] items-center gap-3 border-t border-dashed border-ink/20 pt-3">
              <Card card={c} width={56} />
              <div>
                <p className="font-display text-xl text-ink">{CARDS[c].title} <span className="font-label text-sm text-ink/60">value {CARDS[c].value} · {CARDS[c].count} in the deck</span></p>
                <p className="text-ink/80 text-[.95rem] leading-snug">{CARDS[c].text}</p>
              </div>
            </li>
          ))}
        </ul>
      </motion.section>
    </motion.div>
  );
}
