import { useState } from 'react';
import { motion } from 'motion/react';
import { useStore } from '../store.ts';
import { play } from '../sound.ts';
import { Flourish, Corners, Icon } from '../ui/ornaments.tsx';
import { SoundButton } from '../ui/chrome.tsx';
import { PetalFall, useBurst } from '../ui/petals.tsx';
import { KnockListen, QrScanner } from '../ui/join.tsx';
import { ClubLetter } from '../ui/club.tsx';

const SIGHS = [
  'The Princess blushes.',
  'She tucks the letter closer.',
  '"Is it from you?"',
  'A petal lands on her sleeve.',
  'She pretends not to notice you.',
];

export function Landing() {
  const { name, setName, send, go, user } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [sigh, setSigh] = useState<string | null>(null);
  const { burst, layer } = useBurst();
  const display = name || user?.name || '';

  const create = async () => {
    setBusy(true);
    play('seal');
    if (!name && user) setName(user.name);
    await send('room:create', { name: display });
    setBusy(false);
  };
  const join = async () => {
    setBusy(true);
    play('page');
    await send('room:join', { code: code.trim().toUpperCase(), name: display });
    setBusy(false);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <PetalFall count={14} />
      {layer}
      <div className="absolute right-3 top-3 z-20"><SoundButton /></div>

      {/* the cover of the book: lavender bookcloth, champagne tooling */}
      <div className="relative mx-auto max-w-6xl px-3 sm:px-6 py-6 sm:py-10 lg:py-14">
        <div
          className="relative rounded-[22px] px-4 sm:px-10 lg:px-14 pt-8 pb-16 lg:py-12 grid lg:grid-cols-[1fr_1.05fr] gap-6 lg:gap-12 items-center"
          style={{
            background: 'radial-gradient(ellipse at 30% 20%, #6c5288 0%, #563f6e 45%, #3f2b52 100%)',
            boxShadow: 'inset 0 0 0 2px rgb(230 211 172 / .55), inset 0 0 0 12px rgb(46 26 44 / .25), inset 0 0 0 13px rgb(230 211 172 / .3), 0 40px 80px -30px rgb(0 0 0 / .8)',
          }}
        >
          <Corners className="w-10 h-10 text-champagne/70" inset={20} />

          <motion.button
            type="button"
            className="relative mx-auto w-[min(78vw,420px)] lg:w-full max-w-[460px] cursor-pointer"
            onClick={(e) => { burst(e.clientX, e.clientY); play('chime'); setSigh(SIGHS[Math.floor(Math.random() * SIGHS.length)]); }}
            whileHover={{ y: -4 }}
            aria-label="The Princess, holding a sealed love letter"
          >
            <img src="/art/hero.webp" alt="" width={480} height={640} className="w-full h-auto drop-shadow-[0_24px_30px_rgba(20,8,18,.55)]" />
            {sigh && (
              <motion.span
                key={sigh}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className="absolute left-1/2 -translate-x-1/2 bottom-2 font-script text-2xl text-cream whitespace-nowrap drop-shadow"
              >
                {sigh}
              </motion.span>
            )}
          </motion.button>

          <div className="text-center lg:text-left">
            <h1 className="font-display text-cream leading-[0.9]" style={{ fontSize: 'clamp(3.6rem, 10vw, 7.2rem)' }}>
              Love Letter
            </h1>
            <p className="font-script text-blush text-3xl sm:text-4xl -mt-1">a new illustrated edition</p>
            <Flourish className="w-60 mt-3 mx-auto lg:mx-0 text-champagne/80" />
            <p className="mt-4 text-cream/90 max-w-[46ch] mx-auto lg:mx-0 text-[1.08rem]">
              The Princess has shut herself away in the tower, and every suitor in the kingdom wants a letter in her hands.
              Pass yours through the court: the guard, the priest, the handmaid, the king himself. Hold one card, draw one,
              play one. The last letter standing reaches her heart. For two to six players, about twenty minutes.
            </p>

            <form
              className="paper mt-6 rounded-xl p-4 sm:p-5 text-left max-w-md mx-auto lg:mx-0 shadow-xl"
              onSubmit={(e) => { e.preventDefault(); void (code.trim() ? join() : create()); }}
            >
              <ClubLetter className="mb-4" />
              <label className="block font-label text-ink text-sm" htmlFor="name">Sign your letter</label>
              <input
                id="name" className="field mt-1 font-script !text-2xl" placeholder="your name" maxLength={16}
                value={display} onChange={(e) => setName(e.target.value)} autoComplete="nickname"
              />
              <div className="mt-4 grid sm:grid-cols-[1fr_auto] gap-3">
                <button type="button" className="btn btn-seal w-full" disabled={busy || !display.trim()} onClick={create}>
                  Create a room
                </button>
                <button type="button" className="btn btn-ink" onClick={() => go('/rules')}>
                  <Icon name="book" /> How to play
                </button>
              </div>
              <div className="mt-4 pt-4 border-t border-dashed border-ink/25">
                <label className="block font-label text-ink text-sm" htmlFor="code">Or join a friend's room</label>
                {scanning ? (
                  <div className="mt-2"><QrScanner onScan={(c) => go(`/r/${c}`)} onClose={() => setScanning(false)} /></div>
                ) : (
                  <>
                    <div className="mt-1 flex gap-2">
                      <button type="button" className="btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_#8d78a8] !px-3 shrink-0" onClick={() => setScanning(true)} aria-label="Scan a QR code to join" title="Scan a QR code">
                        <Icon name="qr" />
                      </button>
                      <input
                        id="code" className="field min-w-0 font-label tracking-[.3em] uppercase" placeholder="CODE" maxLength={5}
                        value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, ''))} autoCapitalize="characters" autoComplete="off"
                      />
                      <button type="submit" className="btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_#8d78a8]" disabled={busy || code.length !== 5 || !display.trim()}>
                        Join
                      </button>
                    </div>
                    <div className="mt-3"><KnockListen onCode={(c) => go(`/r/${c}`)} /></div>
                  </>
                )}
              </div>
            </form>

            <nav className="mt-6 flex flex-wrap gap-x-6 gap-y-2 justify-center lg:justify-start font-label text-champagne">
              <button className="link" onClick={() => { play('page'); go('/cards'); }}>The court</button>
              <button className="link" onClick={() => { play('page'); go('/rules'); }}>Rules</button>
              <button className="link" onClick={() => { play('page'); go('/account'); }}>{user ? `${user.name}'s ledger` : 'Sign in'}</button>
              <button className="link" onClick={() => { play('page'); go('/credits'); }}>Credits</button>
            </nav>
          </div>
        </div>
      </div>
    </main>
  );
}
