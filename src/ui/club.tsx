// "Sign in with Futile Club" as a sealed envelope: Nil, the club cat, is the wax seal on the flap.
import { useStore } from '../store.ts';

/** Nil's face, copied from Club's Cat.astro. */
export function Nil({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path fill="#ff2d87" stroke="#f7f1e6" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke" d="M18 6 L35 30 Q50 25 65 30 L82 6 L86 40 Q93 52 87 63 L96 66 L85 71 L90 81 L77 79 L71 93 L61 83 L50 96 L39 83 L29 93 L23 79 L10 81 L15 71 L4 66 L13 63 Q7 52 14 40 Z" />
      <path fill="#ffffff" opacity="0.35" d="M22 16 L31 30 Q26 33 23 38 Z" />
      <g fill="none" stroke="#0e0b12" strokeWidth="3.2" strokeLinecap="round">
        <path d="M28 50 Q35 45 42 50" />
        <path d="M42 61 Q46 66 50 62 Q54 66 58 61" />
        <path d="M24 60 L6 57 M24 64 L7 66 M76 60 L94 57 M76 64 L93 66" />
      </g>
      <path fill="#0e0b12" d="M47 56 L53 56 L50 59 Z" />
      <path className="nil-star" fill="#0e0b12" d="M65 37 L68 45 L76 45 L70 50 L72 58 L65 53 L58 58 L60 50 L54 45 L62 45 Z" />
    </svg>
  );
}

const Flap = () => (
  <svg className="club-flap" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden>
    <path d="M0 0 L37 50 L0 100" />
  </svg>
);
const Seal = () => <span className="club-seal"><Nil className="w-10 h-10" /></span>;

/** The envelope link to Club, or the Club name once this account is linked. */
export function ClubLetter({ join = false, className = '' }: { join?: boolean; className?: string }) {
  const { user, path } = useStore();
  if (user?.club)
    return (
      <p className={`club-letter is-signed ${className}`}>
        <Flap /><Seal />
        <span className="font-label text-[1.02rem]">{user.name} · Futile Club</span>
      </p>
    );
  return (
    <a className={`club-letter ${className}`} href={`/auth/club/start?return=${encodeURIComponent(path)}`}>
      <Flap /><Seal />
      <span className="grid text-left leading-tight">
        <span className="font-label text-sm text-ink/70">{join ? 'Join with' : 'Sign in with'}</span>{' '}
        <span className="font-display text-[1.4rem]">Futile Club</span>
      </span>
    </a>
  );
}
