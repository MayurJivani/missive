import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useStore, playCard, keepCard } from '../store.ts';
import { play } from '../sound.ts';
import { CARDS } from '../../shared/cards.ts';
import { Seat, Tokens, DiscardTrail } from '../table/Seat.tsx';
import { Deck, Pile, Moment, Chronicle } from '../table/Stage.tsx';
import { Hand, Desk, ChancellorDesk, legalTargets, useTurnCue, type Choice } from '../table/Hand.tsx';
import { RoundEnd, MatchEnd } from '../table/RoundEnd.tsx';
import { usePacing } from '../table/story.ts';
import { SoundButton } from '../ui/chrome.tsx';
import { Icon } from '../ui/ornaments.tsx';
import { CourtSheet, CourtDock } from '../table/CourtSheet.tsx';

const EMPTY: Choice = { card: null, target: null, guess: null };

export function Table() {
  const { state, send, go } = useStore();
  const game = state!.room.game!;
  const { me, room, secret } = state!;
  const pacing = usePacing(game);
  const [choice, setChoice] = useState<Choice>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [intro, setIntro] = useState(true);
  const [court, setCourt] = useState(false);
  const [dock, setDock] = useState(() => localStorage.getItem('missive:dock') !== '0');

  const name = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const others = rotateFrom(game.seats, me).filter((id) => id !== me);
  const mine = game.players[me];
  const seated = !!mine;
  const myTurn = seated && game.phase === 'turn' && game.current === me && pacing.calm && !intro;
  const cue = useTurnCue(myTurn);
  // the server has already drawn for you; the card stays face down on the deck until you tap it
  const [drawnTurn, setDrawnTurn] = useState(-1);
  const lastDraw = [...game.log].reverse().find((e) => e.kind === 'draw');
  const drawnId = lastDraw?.kind === 'draw' && lastDraw.player === me && !game.chancellor ? lastDraw.cardId : null;
  const mustDraw = myTurn && drawnId != null && drawnTurn !== game.turn;
  const handShown = secret?.hand.filter((c) => !pacing.pendingIds.has(c.id) && !(drawnTurn !== game.turn && c.id === drawnId && game.current === me)) ?? [];

  // a fresh round: a moment to see who starts before anyone may act
  useEffect(() => {
    setIntro(true);
    setChoice(EMPTY);
    play('page');
    const t = setTimeout(() => setIntro(false), 2200);
    return () => clearTimeout(t);
  }, [game.round]);
  // keep phones awake through a match; the browser drops the lock whenever the tab is hidden
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const take = () => {
      if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => (gone ? void l.release() : (lock = l)), () => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => { gone = true; document.removeEventListener('visibilitychange', take); void lock?.release(); };
  }, []);
  // the server moved on (a play happened, or a reconnect): drop a choice that no longer fits
  useEffect(() => { setChoice(EMPTY); }, [game.turn]);

  const targeting = myTurn && choice.card && CARDS[choice.card.card].targets !== 'none' ? legalTargets(game, me, choice.card.card) : [];
  const send_ = async () => {
    if (!choice.card) return;
    setBusy(true);
    play('seal');
    await playCard(choice.card.card, choice.target, choice.guess, game.turn);
    setBusy(false);
  };

  // eliminated players show the card they were holding, face up
  const revealedOf = (id: string) => (game.players[id].out ? game.players[id].discards[game.players[id].discards.length - 1] ?? null : null);
  const roundIsOver = game.phase !== 'turn' && pacing.calm;
  const starter = game.log.find((e) => e.kind === 'round');

  return (
    // tweens by default: springs settle through long sub-pixel tails, writing styles every frame on phones
    <MotionConfig transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
      <main className={`relative min-h-dvh flex flex-col overflow-hidden ${dock ? 'lg:pr-[19rem]' : 'lg:pr-12'}`}>
        {/* the frame: room, round, how close everyone is */}
        <header className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-3 min-w-0">
            <span className="font-display text-2xl sm:text-3xl text-cream shrink-0 whitespace-nowrap">Love Letter</span>
            <span className="font-label text-xs sm:text-sm text-cream/70 truncate">Round {game.round} · first to {game.target} · room {room.code}</span>
          </div>
          <div className="flex items-center gap-1">
            <button className="grid place-items-center w-11 h-11 rounded-full text-champagne hover:bg-white/5" onClick={() => { play('page'); setCourt(true); }} aria-label="The court: every card and its rule">
              <Icon name="deck" className="w-6 h-6" />
            </button>
            <SoundButton />
          </div>
        </header>

        {/* opponents across the top of the table */}
        <section className="relative z-10 flex justify-center gap-1 sm:gap-6 px-2 pt-2" aria-label="Other players">
          {others.map((id) => (
            <Seat
              key={id}
              player={game.players[id]}
              member={room.members.find((m) => m.id === id)}
              isCurrent={game.phase === 'turn' && game.current === id}
              isHost={room.hostId === id}
              target={game.target}
              pending={pacing.pendingIds}
              revealed={revealedOf(id)}
              compact={others.length > 2 || window.innerWidth < 640}
              onPick={targeting.includes(id) ? () => { play('tap'); setChoice({ ...choice, target: id }); } : undefined}
              picked={choice.target === id}
              choosing={game.chancellor}
            />
          ))}
        </section>

        {/* the felt: deck, set-aside card, the pile */}
        <section className="felt relative z-0 mx-2 sm:mx-auto sm:w-[min(88vw,820px)] my-auto rounded-[40px] sm:rounded-[120px] px-4 py-5 sm:py-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-4 sm:gap-14" aria-label="The table">
          <Deck count={game.deckCount + (drawnTurn !== game.turn && drawnId != null && game.current === me ? 1 : 0)} removedHidden={game.removedHidden} faceUp={game.faceUp} onDraw={mustDraw ? () => { play('draw'); setDrawnTurn(game.turn); } : undefined} />
          <Pile game={game} pending={pacing.pendingIds} />
          <Chronicle game={game} me={me} name={name} pending={pacing.pendingIds} />
          <AnimatePresence>
            {intro && starter?.kind === 'round' && (
              <motion.div
                key={game.round}
                className="absolute inset-0 grid place-items-center rounded-[inherit] bg-night/60 text-center"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              >
                <div>
                  <p className="font-display text-4xl sm:text-5xl text-cream">Round {game.round}</p>
                  <p className="font-script text-3xl text-blush">{starter.starter === me ? 'You write first' : `${name(starter.starter)} writes first`}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* you */}
        <section className="relative z-10 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 px-2" aria-label="Your hand">
          {seated && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mb-3 text-cream/85">
              <span className={`font-display text-xl ${myTurn ? 'text-champagne' : ''}`}>{mine.out ? 'You are out of this round' : myTurn ? (game.chancellor ? 'Your turn: keep one card' : mustDraw ? 'Your turn: tap the deck to draw' : 'Your turn: choose a card to play') : game.phase === 'turn' ? `${name(game.current)} ${game.chancellor ? 'is consulting the Chancellor…' : 'is writing…'}` : ''}</span>
              <Tokens won={mine.tokens} target={game.target} size={18} />
              {mine.protected && <span className="inline-flex items-center gap-1 font-label text-lavender"><Icon name="veil" className="w-4 h-4" /> protected</span>}
              {targeting.includes(me) && (
                <button className={`btn !min-h-11 !py-1 ${choice.target === me ? 'btn-seal' : 'btn-quiet'}`} onClick={() => setChoice({ ...choice, target: me })}>Choose yourself</button>
              )}
              <DiscardTrail cards={mine.discards} hidden={pacing.pendingIds} />
            </div>
          )}

          <AnimatePresence>
            {myTurn && !game.chancellor && choice.card && (
              <div className="relative z-20 mb-10 px-1">
                <Desk game={game} me={me} choice={choice} setChoice={setChoice} name={name} onSend={send_} busy={busy} />
              </div>
            )}
            {myTurn && game.chancellor && secret && (
              <div className="relative z-20 mb-10 px-1">
                <ChancellorDesk key={game.turn} hand={secret.hand} busy={busy} onKeep={async (k, bottom) => {
                  setBusy(true);
                  play('page');
                  await keepCard(k, bottom, game.turn);
                  setBusy(false);
                }} />
              </div>
            )}
          </AnimatePresence>

          {secret && !(myTurn && game.chancellor) && (
            <Hand hand={handShown} canAct={myTurn && !mustDraw && !busy} countess={secret.mustPlayCountess && !mustDraw} choice={choice} setChoice={setChoice} />
          )}
          {secret?.mustPlayCountess && myTurn && !mustDraw && (
            <p className="mt-8 text-center font-label text-blush">The Countess must be played while you hold the King or Prince.</p>
          )}
        </section>

        <AnimatePresence>
          {cue && (
            <motion.div className="pointer-events-none fixed inset-x-0 top-1/3 z-30 flex justify-center will-change-transform" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <span className="font-script text-5xl sm:text-6xl text-champagne drop-shadow-[0_4px_12px_rgba(0,0,0,.6)]">Your turn</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {pacing.current && (
            <Moment key={pacing.current.seq} e={pacing.current} me={me} name={name} notes={secret?.notes ?? []} onSkip={pacing.skip} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {roundIsOver && game.phase === 'roundOver' && <RoundEnd key={`r${game.round}`} game={game} me={me} name={name} />}
          {roundIsOver && game.phase === 'matchOver' && (
            <MatchEnd
              key="match"
              game={game} me={me} name={name} isHost={room.hostId === me}
              onRematch={() => void send('room:rematch')}
              onLobby={() => void send('room:lobby')}
              onLeave={async () => { if (await send('room:leave')) go('/'); }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>{court && <CourtSheet onClose={() => setCourt(false)} />}</AnimatePresence>
        <CourtDock open={dock} setOpen={(o) => { setDock(o); localStorage.setItem('missive:dock', o ? '1' : '0'); }} />
      </main>
    </MotionConfig>
  );
}

/** Seats listed starting after `me`, so opponents keep their clockwise order. */
function rotateFrom(seats: string[], me: string) {
  const i = seats.indexOf(me);
  return i < 0 ? seats : [...seats.slice(i + 1), ...seats.slice(0, i + 1)];
}
