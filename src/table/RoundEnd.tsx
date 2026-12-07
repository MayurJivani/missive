// Between rounds: who reached the Princess, the hands and the hidden card turned over, a token
// pressed, then the reshuffle. At the end of the match, the wedding of words.
import { useEffect } from 'react';
import { motion } from 'motion/react';
import { CARDS } from '../../shared/cards.ts';
import type { PublicGame } from '../../shared/engine.ts';
import { Card } from '../ui/Card.tsx';
import { Portrait } from '../art/portraits.tsx';
import { Flourish, WaxSeal, Corners } from '../ui/ornaments.tsx';
import { PetalFall } from '../ui/petals.tsx';
import { Tokens } from './Seat.tsx';
import { play } from '../sound.ts';

const list = (names: string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function RoundEnd({ game, me, name }: { game: PublicGame; me: string; name: (id: string) => string }) {
  const r = game.result!;
  const iWon = r.winners.includes(me);
  useEffect(() => { play(iWon ? 'victory' : 'seal'); }, [iWon]);
  const who = r.winners.map((id) => (id === me ? 'you' : name(id)));
  const title = r.winners.length > 1 ? `${list(who)} share the Princess's favour` : iWon ? 'Your letter reached the Princess' : `${name(r.winners[0])}'s letter reached the Princess`;

  return (
    <motion.div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto px-3 py-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-night/75 backdrop-blur-sm" />
      <motion.section
        initial={{ y: 40, rotateX: 12, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }} transition={{ delay: 0.1, type: 'spring', stiffness: 160, damping: 22 }}
        className="paper relative w-full max-w-2xl rounded-2xl px-5 sm:px-10 py-8 text-center shadow-2xl"
        aria-live="polite"
      >
        <Corners className="w-7 h-7 text-rose-deep" inset={8} />
        <p className="font-label text-sm text-ink/70">Round {game.round}</p>
        <h2 className="font-display text-3xl sm:text-4xl text-ink mt-1" style={{ textWrap: 'balance' }}>{title}</h2>
        <p className="mt-1 text-ink/75">
          {r.reason === 'last' ? 'Everyone else was put out of the round.' : 'The deck ran out, so the highest card wins.'}
          {r.winners.length > 1 && ' A tie: every tied player wins the round.'}
        </p>
        {r.spy && (
          <p className="mt-2 text-ink">
            <span className="font-script text-2xl text-rose-deep">And the Spy…</span> {r.spy === me ? 'you were' : `${name(r.spy)} was`} the only one still in the round who played a Spy: one more token.
          </p>
        )}
        <Flourish className="w-48 mx-auto mt-2 text-lavender-deep" />

        {r.hands && (
          <div className="mt-4 flex flex-wrap justify-center gap-4">
            {Object.entries(r.hands).map(([id, c], i) => (
              <figure key={id} className="flex flex-col items-center">
                <Card
                  card={c.card} width={96}
                  initial={{ rotateY: 180, y: 10 }} animate={{ rotateY: 0, y: r.winners.includes(id) ? -6 : 0 }}
                  transition={{ delay: 0.4 + i * 0.25, duration: 0.6 }}
                  selected={r.winners.includes(id)}
                />
                <figcaption className="mt-1 font-label text-sm text-ink">{id === me ? 'You' : name(id)}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {r.removed && (
          <div className="mt-4 flex items-center justify-center gap-3 text-ink/80">
            <Card card={r.removed.card} width={44} initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ delay: 1.2 }} />
            The card set aside was the {CARDS[r.removed.card].title}.
          </div>
        )}

        <ul className="mt-6 grid gap-2 text-left">
          {game.seats.map((id) => (
            <li key={id} className="flex items-center justify-between gap-3 border-t border-dashed border-ink/20 pt-2">
              <span className="font-display text-xl text-ink">{id === me ? 'You' : name(id)}</span>
              <span className="relative">
                <Tokens won={game.players[id].tokens} target={game.target} size={20} />
                {r.winners.includes(id) && (
                  // the new token arrives from above, pressed like a seal
                  <motion.span className="absolute" style={{ left: (game.players[id].tokens - (r.spy === id ? 2 : 1)) * 22 }} initial={{ y: -120, scale: 3, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ delay: 1.6, type: 'spring', stiffness: 220, damping: 16 }} onAnimationComplete={() => play('seal')}>
                    <WaxSeal size={20} />
                  </motion.span>
                )}
              </span>
            </li>
          ))}
        </ul>

        {game.phase === 'roundOver' && <Reshuffle />}
      </motion.section>
    </motion.div>
  );
}

function Reshuffle() {
  return (
    <div className="mt-6 flex flex-col items-center">
      <div className="relative h-16 w-24" style={{ ['--cw' as string]: '40px' }} aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            className="absolute left-7 top-0"
            animate={{ x: [0, i % 2 ? 22 : -22, 0], rotate: [0, i % 2 ? 10 : -10, 0], zIndex: [i, 4 - i, i] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
          >
            <Card card={null} />
          </motion.div>
        ))}
      </div>
      <p className="font-script text-2xl text-rose-deep">Shuffling for the next round…</p>
    </div>
  );
}

export function MatchEnd({ game, me, name, isHost, onRematch, onLobby, onLeave }: {
  game: PublicGame; me: string; name: (id: string) => string; isHost: boolean; onRematch: () => void; onLobby: () => void; onLeave: () => void;
}) {
  const winners = game.matchWinners;
  const iWon = winners.includes(me);
  useEffect(() => { play('victory'); }, []);
  const standings = [...game.seats].sort((a, b) => game.players[b].tokens - game.players[a].tokens);
  return (
    <motion.div className="fixed inset-0 z-40 overflow-y-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="absolute inset-0 bg-night/85" />
      <PetalFall count={22} />
      <div className="relative min-h-full grid place-items-center px-3 py-8">
        <motion.section
          initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 20 }}
          className="paper relative w-full max-w-3xl rounded-2xl px-5 sm:px-12 py-10 shadow-2xl grid sm:grid-cols-[auto_1fr] gap-6 sm:gap-10 items-center"
        >
          <Corners className="w-9 h-9 text-rose-deep" inset={10} />
          <motion.div
            className="mx-auto w-44 sm:w-56 overflow-hidden"
            style={{ aspectRatio: '5 / 6', borderRadius: '50% 50% 6px 6px / 38% 38% 6px 6px', boxShadow: '0 0 0 2px #c98a99, 0 0 0 6px #f3e9d8, 0 0 0 7px #c98a9988, 0 20px 40px -16px rgb(46 26 44 / .6)' }}
            initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: 0.3, duration: 0.8 }}
          >
            <Portrait card="princess" className="w-full h-full block" />
          </motion.div>
          <div className="text-center sm:text-left">
            <p className="font-script text-3xl text-rose-deep">and so the letter was answered</p>
            <h2 className="font-display text-4xl sm:text-5xl text-ink mt-1" style={{ textWrap: 'balance' }}>
              {iWon ? (winners.length > 1 ? 'You share the Princess\'s heart' : 'You won the Princess\'s heart') : `${list(winners.map(name))} won the Princess's heart`}
            </h2>
            <Flourish className="w-52 mt-2 mx-auto sm:mx-0 text-lavender-deep" />
            <ol className="mt-4 grid gap-2">
              {standings.map((id, i) => (
                <motion.li key={id} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.6 + i * 0.15 }} className="flex items-center justify-between gap-3">
                  <span className="font-display text-xl text-ink">{id === me ? 'You' : name(id)}</span>
                  <Tokens won={game.players[id].tokens} target={game.target} size={18} />
                </motion.li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap justify-center sm:justify-start gap-3">
              {isHost ? (
                <>
                  <button className="btn btn-seal" onClick={onRematch}>Write another letter</button>
                  <button className="btn btn-ink" onClick={onLobby}>Back to the lobby</button>
                </>
              ) : (
                <p className="text-ink/70 italic">The host may deal a rematch or return to the lobby.</p>
              )}
              <button className="btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_rgb(74_43_69/.35)]" onClick={onLeave}>Leave the table</button>
            </div>
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}
