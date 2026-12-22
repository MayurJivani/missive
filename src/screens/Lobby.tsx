import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../store.ts';
import { play } from '../sound.ts';
import { TOKENS_TO_WIN, MAX_PLAYERS, ORDER } from '../../shared/cards.ts';
import { Flourish, Corners, Icon, WaxSeal, JoinQR } from '../ui/ornaments.tsx';
import { CourtSheet } from '../table/CourtSheet.tsx';
import { SoundButton } from '../ui/chrome.tsx';
import { Card } from '../ui/Card.tsx';
import { KnockAnnounce } from '../ui/join.tsx';
import { ClubLetter } from '../ui/club.tsx';

export function Lobby() {
  const { state, send, go } = useStore();
  const [copied, setCopied] = useState(false);
  const [court, setCourt] = useState(false);
  if (!state) return null;
  const { room, me } = state;
  const isHost = room.hostId === me;
  const mine = room.members.find((m) => m.id === me)!;
  const n = room.members.length;
  const link = `${location.origin}/r/${room.code}`;
  const unready = room.members.filter((m) => m.id !== room.hostId && !m.ready);
  const away = room.members.filter((m) => !m.connected);
  const why = n < 2 ? 'Waiting for at least one more suitor.' : away.length ? `${away[0].name} has stepped away.` : unready.length ? `Waiting for ${unready.map((m) => m.name).join(', ')}.` : null;

  const invite = async () => {
    play('seal');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Love Letter', text: `Join my table at Love Letter. Room ${room.code}.`, url: link }); return; } catch { /* fell back */ }
    }
    await navigator.clipboard?.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <main className="min-h-dvh px-3 sm:px-6 py-4 sm:py-10">
      <nav className="mx-auto max-w-3xl flex items-center justify-between">
        <button className="btn btn-quiet !min-h-10 !px-4 !text-sm" onClick={async () => { if (await send('room:leave')) go('/'); }}>
          <Icon name="back" className="w-4 h-4" /> Leave the room
        </button>
        <SoundButton />
      </nav>

      <section className="paper relative mx-auto mt-4 max-w-3xl rounded-2xl px-5 sm:px-12 py-10 shadow-2xl text-center">
        <Corners className="w-8 h-8 text-rose-deep" inset={10} />
        <p className="font-script text-3xl text-rose-deep">You are invited to the court of</p>
        <h1 className="font-display text-5xl sm:text-6xl text-ink mt-1">Room {room.code}</h1>
        <Flourish className="w-56 mx-auto mt-2 text-lavender-deep" />
        <p className="mt-3 text-ink/80 max-w-[48ch] mx-auto">
          Send this code or the link to up to five friends. With {Math.max(n, 2)} players, the first to win
          <strong> {TOKENS_TO_WIN[Math.max(2, n)]} tokens of affection</strong> wins the Princess.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-5">
          <JoinQR url={link} className="w-32 h-32 shadow-md" />
          <div className="flex flex-col items-center gap-2">
            <button className="btn btn-seal" onClick={invite}>
              <Icon name="link" /> {copied ? 'Link copied' : 'Send an invitation'}
            </button>
            <span className="text-sm text-ink/70">or scan the code with a phone</span>
            {isHost && <KnockAnnounce code={room.code} />}
          </div>
        </div>

        <ul className="mt-8 grid grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4" aria-label="Seats at the table">
          {Array.from({ length: MAX_PLAYERS }, (_, i) => {
            const m = room.members[i];
            return (
              <li key={m?.id ?? `empty-${i}`} className="flex flex-col items-center">
                <AnimatePresence mode="popLayout">
                  {m ? (
                    <motion.div key={m.id} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} className="relative">
                      <Card card={null} width={92} dim={!m.connected} label={`${m.name}'s seat`} />
                      <span className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                        {m.id === room.hostId ? (
                          <WaxSeal size={36} tone="lavender" title="Host"><Icon name="crown" className="w-4 h-4" /></WaxSeal>
                        ) : m.ready ? (
                          <motion.span initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-block">
                            <WaxSeal size={36} tone="rose" title="Ready" />
                          </motion.span>
                        ) : (
                          <span className="inline-block w-9 h-9 rounded-full border-2 border-dashed border-ink/30 bg-paper" title="Not ready yet" />
                        )}
                      </span>
                    </motion.div>
                  ) : (
                    <div className="grid place-items-center rounded-lg border-2 border-dashed border-ink/20 text-ink/40 font-script text-xl" style={{ width: 92, aspectRatio: '5/7' }}>
                      an empty chair
                    </div>
                  )}
                </AnimatePresence>
                <span className="mt-5 font-display text-xl text-ink truncate max-w-full">
                  {m ? m.name : '\u00a0'}
                </span>
                {m?.id === me && <span className="text-ink/60 text-sm -mt-1">(you)</span>}
                {m && !m.connected && <span className="text-sm text-rose-deep italic">stepped away</span>}
              </li>
            );
          })}
        </ul>

        <div className="mt-10">
          {isHost ? (
            <>
              <button className="btn btn-seal !px-8 !text-lg" disabled={!!why} onClick={() => { play('page'); void send('room:start'); }}>
                Deal the cards
              </button>
              <p className="mt-2 text-ink/70 text-sm min-h-6" aria-live="polite">{why ?? 'Everyone is ready. The first player is chosen by lot.'}</p>
            </>
          ) : (
            <>
              <button className={`btn ${mine.ready ? 'btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_#8d78a8]' : 'btn-seal'} !px-8`} onClick={() => { play('seal'); void send('room:ready', !mine.ready); }}>
                {mine.ready ? 'Not ready after all' : 'Seal it, I am ready'}
              </button>
              <p className="mt-2 text-ink/70 text-sm">The host deals when everyone is ready.</p>
            </>
          )}
        </div>
      </section>

      {/* while waiting: meet the court and read the rules */}
      <section className="mx-auto mt-6 max-w-3xl text-center">
        <h2 className="font-display text-3xl text-cream">While you wait, meet the court</h2>
        <button className="mt-3 w-full overflow-x-auto no-scrollbar flex gap-2 justify-start sm:justify-center px-1 pb-2" onClick={() => { play('page'); setCourt(true); }} aria-label="See all twenty-one cards and their rules">
          {ORDER.map((c) => <Card key={c} card={c} width={64} />)}
        </button>
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          <button className="btn btn-quiet" onClick={() => { play('page'); setCourt(true); }}><Icon name="deck" /> Every card's rule</button>
          <button className="btn btn-quiet" onClick={() => { play('page'); go('/rules'); }}><Icon name="book" /> How to play</button>
        </div>
      </section>
      <AnimatePresence>{court && <CourtSheet onClose={() => setCourt(false)} />}</AnimatePresence>
    </main>
  );
}

/** Someone opened an invitation link: ask for a name, then join. */
export function JoinByLink({ code }: { code: string }) {
  const { name, setName, send, go, connected, user } = useStore();
  const display = name || user?.name || '';
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setBusy(true);
    play('seal');
    if (!(await send('room:join', { code, name: display }))) setBusy(false);
  };
  return (
    <main className="min-h-dvh grid place-items-center px-4 py-10">
      <form className="paper relative w-full max-w-md rounded-2xl p-8 text-center shadow-2xl" onSubmit={(e) => { e.preventDefault(); void join(); }}>
        <Corners className="w-7 h-7 text-rose-deep" inset={8} />
        <p className="font-script text-3xl text-rose-deep">A letter arrived for you</p>
        <h1 className="font-display text-4xl text-ink mt-1">Room {code}</h1>
        <Flourish className="w-48 mx-auto mt-2 text-lavender-deep" />
        <ClubLetter join className="mt-6" />
        <label className="block mt-5 font-label text-ink text-sm text-left" htmlFor="jname">Sign your name</label>
        <input id="jname" className="field mt-1 font-script !text-2xl" placeholder="your name" maxLength={16} value={display} onChange={(e) => setName(e.target.value)} autoFocus />
        <button className="btn btn-seal w-full mt-4" disabled={busy || !connected || !display.trim()}>Take a seat</button>
        <button type="button" className="mt-4 text-ink/70 link text-sm" onClick={() => go('/')}>Back to the cover</button>
      </form>
    </main>
  );
}
