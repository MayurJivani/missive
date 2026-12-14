import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useStore, roomCodeInPath } from './store.ts';
import { armSound } from './sound.ts';
import { Landing } from './screens/Landing.tsx';
import { Lobby, JoinByLink } from './screens/Lobby.tsx';
import { Table } from './screens/Table.tsx';
import { Collection } from './screens/Collection.tsx';
import { HowToPlay } from './screens/HowToPlay.tsx';
import { Credits } from './screens/Credits.tsx';
import { Account, Reset } from './screens/Account.tsx';
import { Toast, Offline } from './ui/chrome.tsx';

export function App() {
  const { path, state, refreshUser } = useStore();
  useEffect(() => { armSound(); void refreshUser(); }, [refreshUser]);

  const code = roomCodeInPath(path);
  let key = path;
  let screen: React.ReactNode;
  if (code) {
    const inRoom = state && state.room.code === code;
    key = inRoom ? (state.room.game ? 'table' : 'lobby') : 'join';
    screen = !inRoom ? <JoinByLink code={code} /> : state.room.game ? <Table /> : <Lobby />;
  } else if (path === '/cards') screen = <Collection />;
  else if (path === '/rules') screen = <HowToPlay />;
  else if (path === '/credits') screen = <Credits />;
  else if (path === '/account') screen = <Account />;
  else if (path === '/reset') screen = <Reset />;
  else { key = '/'; screen = <Landing />; }

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 200, damping: 28 }}>
      <div className="desk min-h-dvh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" style={{ perspective: 2200 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            className="min-h-dvh"
            style={{ transformOrigin: key === '/' ? '0% 50%' : '50% 50%' }}
            // the cover swings open like a book; every other page turns in from the right
            initial={{ opacity: 0, rotateY: key === '/' ? 0 : 8, x: key === '/' ? 0 : 24 }}
            animate={{ opacity: 1, rotateY: 0, x: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
            exit={key === '/' ? { rotateY: -75, opacity: 0, transition: { duration: 0.55, ease: [0.6, 0, 0.8, 0.4] } } : { opacity: 0, transition: { duration: 0.26, ease: 'easeOut' } }}
          >
            {screen}
          </motion.div>
        </AnimatePresence>
        <Toast />
        <Offline />
      </div>
    </MotionConfig>
  );
}
