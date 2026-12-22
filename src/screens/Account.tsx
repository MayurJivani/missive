// Optional accounts: a ledger of matches won, and a way back in when the password is forgotten.
import { useState, type FormEvent } from 'react';
import { useStore, api } from '../store.ts';
import { BookPage } from '../ui/chrome.tsx';
import { WaxSeal } from '../ui/ornaments.tsx';
import { ClubLetter } from '../ui/club.tsx';
import { play } from '../sound.ts';
import type { PublicUser } from '../../shared/protocol.ts';

type Mode = 'in' | 'up' | 'forgot';

export function Account() {
  const { user, refreshUser } = useStore();
  if (user) return <Ledger user={user} onOut={async () => { await api('logout'); await refreshUser(); }} />;
  return <SignIn />;
}

function Ledger({ user, onOut }: { user: PublicUser; onOut: () => void }) {
  const s = user.stats;
  const rows: [string, number][] = [['Matches played', s.matches], ['Matches won', s.wins], ['Rounds won', s.rounds], ['Tokens of affection', s.tokens]];
  return (
    <BookPage title={`${user.name}'s ledger`} sub="every letter you have sent">
      <dl className="max-w-md mx-auto grid grid-cols-[1fr_auto] gap-y-3 text-ink">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-label border-b border-dashed border-ink/25 pb-2">{k}</dt>
            <dd className="font-display text-2xl text-right border-b border-dashed border-ink/25 pb-2 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <ClubLetter className="max-w-sm mx-auto mt-6" />
      <p className="text-center text-ink/70 mt-6">Signed in as {user.email}. Your name fills in by itself when you join a room.</p>
      <div className="text-center mt-4"><button className="btn btn-ink" onClick={onOut}>Sign out</button></div>
    </BookPage>
  );
}

function SignIn() {
  const { refreshUser, go, setName } = useStore();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setNameField] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    if (mode === 'forgot') {
      const r = await api('forgot', { email });
      setBusy(false);
      if (r.error) return setErr(r.error);
      play('seal');
      return setSent(true);
    }
    const r = await api<{ user: PublicUser }>(mode === 'in' ? 'login' : 'register', mode === 'in' ? { email, password } : { email, password, name });
    setBusy(false);
    if (r.error) return setErr(r.error);
    play('chime');
    setName(r.user.name);
    await refreshUser();
    go('/');
  };

  const title = mode === 'in' ? 'Sign in' : mode === 'up' ? 'Join the court' : 'A forgotten password';
  return (
    <BookPage title={title} sub="accounts are optional; they keep your ledger">
      {sent ? (
        <div className="text-center text-ink max-w-sm mx-auto">
          <WaxSeal size={64} />
          <p className="mt-4 font-display text-2xl">A letter is on its way</p>
          <p className="mt-2 text-ink/80">If {email} belongs to an account, it will receive a link to choose a new password. The link lasts one hour.</p>
          <button className="mt-4 link text-ink" onClick={() => { setSent(false); setMode('in'); }}>Back to sign in</button>
        </div>
      ) : (
        <form className="max-w-sm mx-auto grid gap-4 text-ink" onSubmit={submit} noValidate>
          <ClubLetter />
          {mode === 'up' && (
            <label className="grid gap-1"><span className="font-label text-sm">Your name at the table</span>
              <input className="field" required maxLength={16} value={name} onChange={(e) => setNameField(e.target.value)} autoComplete="nickname" />
            </label>
          )}
          <label className="grid gap-1"><span className="font-label text-sm">Email</span>
            <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          {mode !== 'forgot' && (
            <label className="grid gap-1"><span className="font-label text-sm">Password</span>
              <input className="field" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
              {mode === 'up' && <span className="text-sm text-ink/65">At least 8 characters. A short sentence is easier to remember and harder to guess.</span>}
            </label>
          )}
          {err && <p className="text-rose-deep" role="alert">{err}</p>}
          <button className="btn btn-seal" disabled={busy}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create my account' : 'Send me a reset letter'}</button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {mode !== 'in' && <button type="button" className="link" onClick={() => setMode('in')}>I have an account</button>}
            {mode !== 'up' && <button type="button" className="link" onClick={() => setMode('up')}>Create an account</button>}
            {mode !== 'forgot' && <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot your password?</button>}
          </div>
        </form>
      )}
    </BookPage>
  );
}

/** The page the reset letter links to. The token rides in the hash so it never reaches a server log. */
export function Reset() {
  const { refreshUser, go } = useStore();
  const [token] = useState(() => location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await api('reset', { token, password });
    setBusy(false);
    if (r.error) return setErr(r.error);
    history.replaceState(null, '', '/reset');
    play('chime');
    await refreshUser();
    go('/account');
  };
  return (
    <BookPage title="Choose a new password" sub="and seal it">
      {!token ? (
        <p className="text-center text-ink">This link is missing its key. Ask for a new reset letter from the sign-in page.</p>
      ) : (
        <form className="max-w-sm mx-auto grid gap-4 text-ink" onSubmit={submit}>
          <label className="grid gap-1"><span className="font-label text-sm">New password</span>
            <input className="field" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
          </label>
          {err && <p className="text-rose-deep" role="alert">{err}</p>}
          <button className="btn btn-seal" disabled={busy}>Save and sign in</button>
        </form>
      )}
    </BookPage>
  );
}
