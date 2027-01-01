// The frame around every screen: the error note, the offline ribbon, the sound drawer, and the book page.
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../store.ts';
import { useSound, setSound, play } from '../sound.ts';
import { Icon, Flourish, Corners } from './ornaments.tsx';

export function Toast() {
  const { error, clearError } = useStore();
  useEffect(() => {
    if (!error) return;
    play('error');
    const t = setTimeout(clearError, 4200);
    return () => clearTimeout(t);
  }, [error, clearError]);
  return (
    <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-4 pointer-events-none" aria-live="assertive">
      <AnimatePresence>
        {error && (
          <motion.button
            onClick={clearError}
            initial={{ y: 20, opacity: 0, rotate: -1 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: 10, opacity: 0 }}
            className="paper pointer-events-auto max-w-md rounded-lg px-5 py-3 text-left shadow-xl"
            style={{ boxShadow: 'inset 0 0 0 1.5px #b8737d, 0 16px 30px -10px rgb(0 0 0 / .6)' }}
          >
            <span className="font-script text-2xl text-rose-deep mr-2">Alas,</span>
            <span className="text-ink">{error}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Host: someone on a new device asks for a dropped seat. Requester: waiting for that answer. */
export function SeatClaims() {
  const requests = useStore((s) => s.state?.requests) ?? []; // a fresh [] inside the selector would loop
  const waiting = useStore((s) => s.waiting);
  const send = useStore((s) => s.send);
  return (
    <div className="fixed inset-x-0 top-[max(2.5rem,env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {requests.map((r) => (
          <motion.div
            key={r.id}
            role="alertdialog"
            aria-label={`${r.name} wants their seat back`}
            initial={{ y: -20, opacity: 0, rotate: 1 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: -10, opacity: 0 }}
            className="paper pointer-events-auto w-full max-w-sm rounded-xl px-5 py-4 shadow-2xl"
          >
            <p className="text-ink"><span className="font-script text-2xl text-rose-deep mr-1">{r.name}</span> wants their seat back.</p>
            <div className="mt-3 flex gap-2 justify-end">
              <button className="btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_rgb(74_43_69/.35)] !min-h-10 !px-4" onClick={() => void send('claim:answer', { id: r.id, allow: false })}>Deny</button>
              <button className="btn btn-seal !min-h-10 !px-5" onClick={() => { play('seal'); void send('claim:answer', { id: r.id, allow: true }); }}>Allow</button>
            </div>
          </motion.div>
        ))}
        {waiting && (
          <motion.div key="waiting" role="status" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}
            className="paper pointer-events-auto max-w-md rounded-lg px-5 py-3 shadow-xl text-ink">
            {waiting}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Offline() {
  const connected = useStore((s) => s.connected);
  const [show, setShow] = useState(false);
  // a blip under two seconds is not worth announcing
  useEffect(() => {
    if (connected) return setShow(false);
    const t = setTimeout(() => setShow(true), 2000);
    return () => clearTimeout(t);
  }, [connected]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          initial={{ y: -40 }} animate={{ y: 0 }} exit={{ y: -40 }}
          className="fixed top-0 inset-x-0 z-50 flex justify-center"
        >
          <span className="bg-ink text-cream font-label text-sm px-5 py-1.5 rounded-b-lg shadow-lg">
            The courier has lost the road. Reconnecting…
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Sound toggle with a drawer for the two volumes. */
export function SoundButton({ className = '' }: { className?: string }) {
  const s = useSound();
  const [open, setOpen] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <button
        className="grid place-items-center w-11 h-11 rounded-full text-champagne hover:bg-white/5"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Sound settings"
      >
        <Icon name={s.on ? 'sound' : 'mute'} className="w-6 h-6" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
            className="paper absolute right-0 top-12 z-40 w-64 rounded-xl p-4 shadow-2xl"
            style={{ transformOrigin: 'top right' }}
          >
            <label className="flex items-center justify-between gap-3 font-label text-ink">
              Sound
              <input type="checkbox" className="w-5 h-5 accent-[#b8737d]" checked={s.on} onChange={(e) => { setSound({ on: e.target.checked }); play('chime'); }} />
            </label>
            <Slider label="Effects" value={s.fx} disabled={!s.on} onChange={(fx) => setSound({ fx })} onCommit={() => play('seal')} />
            <Slider label="Music box" value={s.music} disabled={!s.on} onChange={(music) => setSound({ music })} />
            <button className="mt-3 text-sm text-ink/70 link" onClick={() => setOpen(false)}>Close</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Slider({ label, value, disabled, onChange, onCommit }: { label: string; value: number; disabled: boolean; onChange: (v: number) => void; onCommit?: () => void }) {
  return (
    <label className={`mt-3 block text-ink ${disabled ? 'opacity-50' : ''}`}>
      <span className="font-label text-sm">{label}</span>
      <input
        type="range" min={0} max={1} step={0.05} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        className="w-full accent-[#8d78a8]"
      />
    </label>
  );
}

/** A book page for the reading screens: rules, the court, credits, your ledger. */
export function BookPage({ title, sub, children, wide = false }: { title: string; sub?: string; children: ReactNode; wide?: boolean }) {
  const go = useStore((s) => s.go);
  const fromRoom = useStore((s) => !!s.state?.room);
  return (
    <div className="min-h-dvh px-3 sm:px-6 py-4 sm:py-8">
      <nav className="mx-auto flex items-center justify-between" style={{ maxWidth: wide ? 1180 : 860 }}>
        <button className="btn btn-quiet !min-h-10 !px-4 !text-sm" onClick={() => { play('page'); if (fromRoom) history.back(); else go('/'); }}>
          <Icon name="back" className="w-4 h-4" /> {fromRoom ? 'Back to the room' : 'Back to the cover'}
        </button>
        <SoundButton />
      </nav>
      <article className="paper relative mx-auto mt-4 rounded-2xl px-5 sm:px-12 py-10 sm:py-14 shadow-2xl" style={{ maxWidth: wide ? 1180 : 860 }}>
        <Corners className="w-8 h-8 text-lavender-deep" inset={10} />
        <header className="text-center mb-8">
          <h1 className="font-display text-4xl sm:text-6xl text-ink" style={{ textWrap: 'balance' }}>{title}</h1>
          {sub && <p className="font-script text-2xl sm:text-3xl text-rose-deep mt-1">{sub}</p>}
          <Flourish className="w-56 mx-auto mt-3 text-lavender-deep" />
        </header>
        {children}
      </article>
    </div>
  );
}
