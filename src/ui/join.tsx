import { useEffect, useRef, useState } from 'react';
import { announceRoom, listenForRoom, parseRoomCode } from '../knock.ts';
import { Icon } from './ornaments.tsx';

const QUIET = 'btn btn-quiet !text-ink !shadow-[inset_0_0_0_1.5px_#8d78a8]';
const Beta = () => <span className="rounded-full border border-rose-deep/60 px-1.5 text-[10px] leading-4 tracking-wider text-rose-deep">Beta</span>;

type Stoppable = { stop(): void } | null;
// Leaving the screen with a speaker or microphone still open would keep it running.
function useStopOnUnmount() {
  const ref = useRef<Stoppable>(null);
  useEffect(() => () => { ref.current?.stop(); ref.current = null; }, []);
  return ref;
}

/** Host: play the room code as near-ultrasound. A press, since an AudioContext needs a user gesture. */
export function KnockAnnounce({ code }: { code: string }) {
  const tx = useStopOnUnmount();
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);
  const toggle = async () => {
    if (tx.current) { tx.current.stop(); tx.current = null; setOn(false); return; }
    setFailed(false);
    try { tx.current = await announceRoom(code); setOn(true); } catch { setFailed(true); }
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" className={on ? 'btn btn-seal' : QUIET} aria-pressed={on} onClick={() => void toggle()}>
        <Icon name="sound" /> {on ? 'Announcing, phones nearby can join' : 'Announce by sound'} <Beta />
      </button>
      <span className="text-xs text-ink/60">
        {failed ? 'This device would not play the signal. Share the code instead.' : 'Silent, above hearing. Players tap Listen on the cover.'}
      </span>
    </div>
  );
}

type ListenState = 'idle' | 'starting' | 'listening' | 'unusable' | 'denied' | 'blocked';
const LABEL: Record<ListenState, string> = {
  idle: 'Listen for a room nearby',
  starting: 'Starting…',
  listening: 'Listening, hold near the host',
  unusable: 'This browser cannot hear it',
  denied: 'Microphone permission needed',
  blocked: 'Audio setup failed on this device',
};
const HELP: Partial<Record<ListenState, string>> = {
  unusable: 'Firefox resamples the microphone too low to hear the signal. Scan or type the code.',
  denied: 'Allow microphone access, or scan or type the code instead.',
  blocked: 'The browser refused the audio processor. Reload the page, or scan or type the code.',
};

/** Joiner: opt-in, since it opens the microphone. Stops on the first valid code. */
export function KnockListen({ onCode }: { onCode: (code: string) => void }) {
  const rx = useStopOnUnmount();
  const [state, setState] = useState<ListenState>('idle');
  const stop = () => { rx.current?.stop(); rx.current = null; };
  const start = async () => {
    if (rx.current) { stop(); setState('idle'); return; }
    setState('starting');
    try {
      const l = await listenForRoom((code) => { stop(); setState('idle'); onCode(code); });
      rx.current = l;
      setState(l.usable ? 'listening' : 'unusable');
      if (!l.usable) stop();
    } catch (err) {
      // The mic opens first and the worklet second: only a permission error is a permission error.
      const name = err instanceof Error ? err.name : '';
      setState(name === 'NotAllowedError' || name === 'NotFoundError' ? 'denied' : 'blocked');
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <button type="button" className={`${state === 'listening' ? 'btn btn-seal' : QUIET} w-full`} aria-pressed={state === 'listening'} disabled={state === 'starting'} onClick={() => void start()}>
        <Icon name="sound" /> {LABEL[state]} <Beta />
      </button>
      {HELP[state] && <span className="text-xs text-ink/70 text-center" role="status">{HELP[state]}</span>}
    </div>
  );
}

interface Detector { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
type DetectorCtor = new (o?: { formats?: string[] }) => Detector;

/** Camera scanner on the browser's BarcodeDetector; says so plainly where that is missing. */
export function QrScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    let active = true, frame = 0, stream: MediaStream | null = null;
    const Ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (typeof Ctor !== 'function') { setError('This browser cannot scan QR codes. Type the code instead.'); return; }
    const detector = new Ctor({ formats: ['qr_code'] });
    const tick = async () => {
      if (!active) return;
      const v = video.current;
      if (v && v.readyState === v.HAVE_ENOUGH_DATA) {
        try {
          for (const r of await detector.detect(v)) {
            const code = parseRoomCode(r.rawValue);
            if (code && active) { active = false; onScanRef.current(code); return; }
          }
        } catch { /* a blurry frame; try the next */ }
      }
      frame = requestAnimationFrame(() => void tick());
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = stream;
        await video.current.play();
        void tick();
      } catch (err) {
        if (active) setError(err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera permission denied. Type the code instead.'
          : 'Could not open the camera. Type the code instead.');
      }
    })();
    return () => { active = false; cancelAnimationFrame(frame); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-xl bg-night">
        <video ref={video} playsInline muted className="h-full w-full object-cover" aria-label="Camera viewfinder" />
        <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-champagne/70" />
        {error && <p className="absolute inset-0 grid place-items-center bg-night/85 px-6 text-center text-cream" role="status">{error}</p>}
      </div>
      <span className="text-xs text-ink/60">Point at the room's QR code</span>
      <button type="button" className={`${QUIET} w-full`} onClick={onClose}>Cancel</button>
    </div>
  );
}
