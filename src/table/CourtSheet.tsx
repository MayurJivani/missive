// A quick reference: every card and its rule. A sheet on phones, a docked side panel on wide screens.
import { memo } from 'react';
import { motion } from 'motion/react';
import { CARDS, ORDER } from '../../shared/cards.ts';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/ornaments.tsx';

// memo: static content inside the table, which re-renders on every server update
export const CourtList = memo(function CourtList({ small }: { small?: boolean }) {
  return (
    <ul className="grid gap-3">
      {ORDER.map((c) => (
        <li key={c} className="grid grid-cols-[auto_1fr] items-center gap-3 border-t border-dashed border-ink/20 pt-3">
          <Card card={c} width={small ? 44 : 56} />
          <div>
            <p className={`font-display text-ink ${small ? 'text-lg' : 'text-xl'}`}>{CARDS[c].value} · {CARDS[c].title} <span className="font-label text-xs text-ink/60">×{CARDS[c].count}</span></p>
            <p className={`text-ink/80 leading-snug ${small ? 'text-[13px]' : 'text-[.95rem]'}`}>{CARDS[c].text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
});

export function CourtSheet({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button className="absolute inset-0 bg-night/70 cursor-default" onClick={onClose} aria-label="Close the court" />
      <motion.section
        role="dialog" aria-modal="true" aria-label="The court"
        initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}
        className="paper sheet relative w-full sm:max-w-3xl max-h-[85dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl px-4 sm:px-8 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-3xl text-ink">The court</h2>
          <button className="grid place-items-center w-11 h-11 rounded-full text-ink hover:bg-ink/5" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <CourtList />
      </motion.section>
    </motion.div>
  );
}

/** Wide screens: the court stays docked at the side of the table, collapsible to a tab. */
export function CourtDock({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  return (
    <aside className="hidden lg:block fixed right-3 top-16 bottom-3 z-20" aria-label="The twenty-one cards">
      {open ? (
        <motion.div initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="paper h-full w-72 overflow-y-auto rounded-2xl px-4 py-4 shadow-2xl">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-display text-2xl text-ink">The court</h2>
            <button className="grid place-items-center w-11 h-11 rounded-full text-ink hover:bg-ink/5" onClick={() => setOpen(false)} aria-label="Hide the card list"><Icon name="close" className="w-4 h-4" /></button>
          </div>
          <CourtList small />
        </motion.div>
      ) : (
        <button className="paper rounded-l-xl rounded-r-md px-2 py-4 shadow-xl text-ink font-label text-sm [writing-mode:vertical-rl]" onClick={() => setOpen(true)}>
          The twenty-one cards
        </button>
      )}
    </aside>
  );
}
