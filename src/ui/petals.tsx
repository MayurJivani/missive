// Drifting cherry petals, and the little bursts that answer a tap on anything precious.
import { useCallback, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export function Petal({ size = 14, color = '#f2c4cc' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden>
      <path d="M10 1c5 3 8 8 4 15-1 2-3 3-4 3s-3-1-4-3C2 9 5 4 10 1z" fill={color} />
      <path d="M10 4c0 5 0 9-1 13" stroke="#d68b97" strokeOpacity=".6" strokeWidth=".8" fill="none" />
    </svg>
  );
}

/** A slow fall of petals behind a scene. Pure decoration, so it is hidden from assistive tech. */
export function PetalFall({ count = 12 }: { count?: number }) {
  const [petals] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: (i * 97) % 100, size: 10 + ((i * 7) % 10), delay: (i * 1.7) % 14, dur: 14 + ((i * 5) % 9), sway: 30 + ((i * 13) % 50),
      color: ['#f2c4cc', '#f6d9de', '#e8b6c4', '#efd0e6'][i % 4],
    })),
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {petals.map((p, i) => (
        // CSS keyframes run on the compositor; the old JS loop woke the main thread every frame forever
        <div
          key={i}
          className="petal absolute -top-8"
          style={{ left: `${p.left}%`, ['--sway' as string]: `${p.sway}px`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }}
        >
          <Petal size={p.size} color={p.color} />
        </div>
      ))}
    </div>
  );
}

interface Burst { id: number; x: number; y: number }
/** Wrap anything: a tap scatters petals from the tap point. */
export function useBurst() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const burst = useCallback((x: number, y: number) => {
    const id = Math.random();
    setBursts((b) => [...b.slice(-3), { id, x, y }]);
    setTimeout(() => setBursts((b) => b.filter((q) => q.id !== id)), 1300);
  }, []);
  const layer: ReactNode = (
    <div className="pointer-events-none fixed inset-0 z-40" aria-hidden>
      <AnimatePresence>
        {bursts.map((b) => (
          <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
            {Array.from({ length: 9 }, (_, i) => {
              const a = (i / 9) * Math.PI * 2 + b.id;
              const r = 50 + (i % 3) * 22;
              return (
                <motion.div
                  key={i}
                  className="absolute -ml-2 -mt-2"
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
                  animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r + 40, opacity: 0, scale: 1, rotate: 200 }}
                  transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Petal size={14} />
                </motion.div>
              );
            })}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
  return { burst, layer };
}
