import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { DEMO_ACCOUNT, validateRegister, validateSignIn, type FieldErrors, type RegisterInput } from '../services/authService';
import { checkPassword, cn, EMAIL_RE } from '../lib/utils';
import { usePrefersReducedMotion } from '../hooks/useEnvironment';
import { Logo } from '../components/ui/Logo';
import { SoundToggle } from '../components/ui/SoundToggle';
import { Magnetic } from '../components/ui/Magnetic';
import { SITE } from '../data/site';

type View = 'signin' | 'register' | 'forgot';

/* -------------------------------------------------------------------------- */
/*  Small form primitives                                                     */
/* -------------------------------------------------------------------------- */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-coral">
      ▲ {message}
    </p>
  );
}

function ArrowIcon() {
  return (
    <svg width="15" height="12" viewBox="0 0 15 12" fill="none" aria-hidden="true">
      <path d="M1 6h12M9 1.5 13.5 6 9 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
      style={{ animationDuration: '0.7s' }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */
export default function AccessPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, ready, demo, signIn, signUp, requestReset } = useAuth();
  const { play } = useSound();
  const reducedMotion = usePrefersReducedMotion();

  const dest = useMemo(() => {
    const next = params.get('next');
    const mission = params.get('mission');
    if (next && next.startsWith('/') && !next.startsWith('//')) {
      const [path, query] = next.split('?');
      const sp = new URLSearchParams(query || '');
      if (mission && !sp.has('mission')) sp.set('mission', mission);
      const qs = sp.toString();
      return qs ? `${path}?${qs}` : path;
    }
    return mission ? `/world?mission=${mission}` : '/world';
  }, [params]);

  const [view, setView] = useState<View>('signin');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [success, setSuccess] = useState<null | { title: string; sub: string; name: string; team: string }>(null);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | undefined>(undefined);

  // sign-in fields
  const [siEmail, setSiEmail] = useState('');
  const [siPassword, setSiPassword] = useState('');
  // register fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamSize, setTeamSize] = useState(1);
  // forgot fields
  const [fpEmail, setFpEmail] = useState('');

  const panelRef = useRef<HTMLDivElement>(null);

  // Entrance animation for the terminal. Skipped for reduced motion and when the page only redirects.
  useEffect(() => {
    if (!panelRef.current || reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('.access-card', { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'power3.out', delay: 0.1 });
      gsap.fromTo('.access-side > *', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.09, ease: 'power3.out', delay: 0.35 });
    }, panelRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  // Already signed in (and not showing the success state) -> go straight on.
  if (ready && user && !success) {
    return <Navigate to={dest} replace />;
  }

  const switchView = (next: View) => {
    if (busy) return;
    play('click');
    setView(next);
    setErrors({});
    setFormError(null);
    setResetSent(null);
    setResetError(undefined);
  };

  const pwCheck = checkPassword(regPassword);

  /* ------------------------------ sign in ------------------------------ */
  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const errs = validateSignIn(siEmail, siPassword);
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length > 0) {
      play('hover');
      return;
    }
    setBusy(true);
    play('click');
    try {
      const session = await signIn(siEmail, siPassword);
      play('confirm');
      setSuccess({
        title: 'ACCESS GRANTED',
        sub: 'Opening the world map. Demo session started in this browser.',
        name: session.name,
        team: `${session.teamName} · ${session.teamSize} ${session.teamSize === 1 ? 'MEMBER' : 'MEMBERS'}`,
      });
      window.setTimeout(() => navigate(dest, { replace: true }), 1500);
    } catch (err) {
      const fields = (err as { fields?: FieldErrors }).fields;
      if (fields) setErrors(fields);
      setFormError((err as Error).message || 'Could not sign in. Try again.');
      setBusy(false);
    }
  };

  /* ------------------------------ register ----------------------------- */
  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const input: RegisterInput = {
      fullName,
      email: regEmail,
      password: regPassword,
      confirmPassword,
      teamName,
      teamSize,
    };
    const errs = validateRegister(input);
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length > 0) {
      play('hover');
      return;
    }
    setBusy(true);
    play('click');
    try {
      const session = await signUp(input);
      play('confirm');
      setSuccess({
        title: 'PROFILE READY',
        sub: 'Demo profile saved in this browser. No password was stored or sent.',
        name: session.name,
        team: `${session.teamName} · ${session.teamSize} ${session.teamSize === 1 ? 'MEMBER' : 'MEMBERS'}`,
      });
      window.setTimeout(() => navigate(dest, { replace: true }), 1500);
    } catch (err) {
      const fields = (err as { fields?: FieldErrors }).fields;
      if (fields) setErrors(fields);
      setFormError((err as Error).message || 'Could not create the demo profile. Try again.');
      setBusy(false);
    }
  };

  /* ------------------------------ forgot ------------------------------- */
  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!EMAIL_RE.test(fpEmail.trim())) {
      setResetError('Enter a valid email address.');
      return;
    }
    setResetError(undefined);
    setBusy(true);
    play('click');
    try {
      const res = await requestReset(fpEmail);
      setResetSent(res.message);
      play('confirm');
    } catch (err) {
      setResetError((err as { fields?: FieldErrors }).fields?.email || (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const autofillDemo = () => {
    setSiEmail(DEMO_ACCOUNT.email);
    setSiPassword(DEMO_ACCOUNT.password);
    setErrors({});
    setFormError(null);
    play('click');
  };

  return (
    <div ref={panelRef} className="relative min-h-[100svh] overflow-hidden bg-ink text-cream">
      {/* ---------- cinematic background ---------- */}
      <div className="pointer-events-none absolute inset-0">
        <img src="/assets/scenes/scene-night.jpg" alt="" className="h-full w-full scale-105 object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0c0d1b]/92 via-[#1f1f38]/80 to-[#0c0d1b]/96" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_12%,rgba(247,102,133,0.22),transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_90%,rgba(255,169,72,0.14),transparent_55%)]" />
      </div>
      <div className="grain pointer-events-none absolute inset-0 z-10 overflow-hidden" />
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(5,4,8,0.6)_100%)]" />
      <style>{`@keyframes auth-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes stamp-in { 0% { opacity: 0; transform: scale(1.5) rotate(-8deg); } 60% { opacity: 1; transform: scale(0.96) rotate(-3deg); } 100% { opacity: 1; transform: scale(1) rotate(-3deg); } }`}</style>

      {/* ---------- top HUD strip ---------- */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 py-4 md:gap-4 md:px-9 md:py-5">
        <Link to="/" className="flex min-w-0 items-center gap-2 text-cream md:gap-3" aria-label="DATAVISTA landing" data-cursor="BACK">
          <Logo />
        </Link>
        <div className="flex shrink-0 items-center gap-2 md:gap-4">
          <SoundToggle className="!px-1" />
          <Link
            to="/"
            className="t-condensed inline-flex items-center gap-1.5 whitespace-nowrap border border-cream/25 px-2.5 py-2 text-xs tracking-[0.18em] text-cream/85 transition-colors hover:border-amber/80 hover:text-amber md:gap-2 md:px-3 md:tracking-[0.2em]"
            data-cursor="HOME"
          >
            ← <span className="hidden sm:inline">BACK TO LANDING</span>
            <span className="sm:hidden">BACK</span>
          </Link>
        </div>
      </header>

      {/* ---------- terminal card ---------- */}
      <main className="relative z-20 flex min-h-[calc(100svh-150px)] items-center justify-center px-4 pb-14 pt-4 md:px-8 md:pb-20 md:pt-8">
        <div className="access-card grid w-full max-w-[1080px] overflow-hidden rounded-sm border border-cream/15 bg-[#12132a]/85 shadow-[0_50px_120px_-40px_rgba(0,0,0,0.85)] backdrop-blur-md lg:grid-cols-[0.88fr_1fr]">
          {/* ============ left — editorial panel ============ */}
          <aside className="access-side relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#1f2452] via-[#4a2a76] to-[#0c0d1b] p-9 lg:flex xl:p-11">
            <div className="pointer-events-none absolute inset-0 opacity-30">
              <img src="/assets/scenes/scene-night.jpg" alt="" className="h-full w-full object-cover mix-blend-luminosity" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#1f2452]/80 via-[#4a2a76]/70 to-[#0c0d1b]" />
            </div>
            <span className="t-numeral pointer-events-none absolute -right-3 top-4 text-[9.5rem] opacity-25" aria-hidden="true">
              DV
            </span>
            <div className="relative">
              <div className="t-mono-sm text-amber/90">THE DATA ANALYTICS CLUB · MIT MANIPAL</div>
              <h1 className="t-wordmark mt-6 text-[clamp(3rem,4.4vw,4.4rem)] text-cream">
                YOUR CITY
                <br />
                NEEDS A
                <br />
                <span className="t-grad">PASSPORT.</span>
              </h1>
              <p className="t-body mt-6 max-w-sm text-cream/75">
                Create a demo profile, open the event map and save the events you want to attend.
              </p>
            </div>

            <ol className="relative mt-10 space-y-4">
              {[
                ['01', 'Create your demo profile', 'Name, team and team size.'],
                ['02', 'Open the event map', 'Four destinations across the coast.'],
                ['03', 'Save your events', 'Your picks stay in this browser.'],
              ].map(([n, t, s]) => (
                <li key={n} className="flex items-start gap-4">
                  <span className="t-mono-sm mt-1 w-7 shrink-0 text-amber">{n}</span>
                  <div>
                    <div className="t-condensed text-sm tracking-[0.18em] text-cream">{t}</div>
                    <div className="mt-0.5 text-xs font-light tracking-wide text-cream/55">{s}</div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="relative mt-10 h-[3px] w-full bg-gradient-to-r from-dusk via-coral to-amber opacity-70" />
          </aside>

          {/* ============ right — form panel ============ */}
          <section className="relative">
            <div className="flex items-center justify-between border-b border-cream/10 px-6 py-4 md:px-10">
              <div className="t-mono text-cream/75">DATAVISTA · ACCOUNT</div>
              <div className="t-mono-sm flex items-center gap-2 text-cream/50">
                <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
                DEMO MODE
              </div>
            </div>

            <div className="px-6 py-7 md:px-10 md:py-9">
              {/* compact mobile brand */}
              <div className="mb-6 lg:hidden">
                <h1 className="t-wordmark text-4xl leading-none text-cream">
                  YOUR CITY NEEDS A <span className="t-grad">PASSPORT.</span>
                </h1>
              </div>

              {success ? (
                /* ---------------- success state ---------------- */
                <div key="success" className="flex min-h-[420px] flex-col items-center justify-center py-6 text-center" style={{ animation: 'auth-in .5s cubic-bezier(0.16,1,0.3,1)' }}>
                  <div
                    className="grid h-24 w-24 place-items-center rounded-full border-[3px] border-amber text-amber"
                    style={{ animation: 'stamp-in .6s cubic-bezier(0.16,1,0.3,1) both' }}
                  >
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                      <path d="M8 21l8 8L32 11" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <h2 className="t-display mt-7 text-5xl leading-none text-cream">{success.title}</h2>
                  <p className="t-mono mt-3 max-w-sm text-cream/60">{success.sub}</p>
                  <div className="mt-7 w-full max-w-sm border border-cream/15 bg-ink/40 px-5 py-4 text-left">
                    <div className="flex justify-between gap-4 border-b border-cream/10 pb-2">
                      <span className="field-label">NAME</span>
                      <span className="t-condensed text-sm tracking-[0.14em] text-cream">{success.name}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="field-label">TEAM</span>
                      <span className="t-condensed text-sm tracking-[0.14em] text-cream">{success.team}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => navigate(dest, { replace: true })} className="btn-primary mt-7" data-cursor="ENTER">
                    ENTER THE WORLD <ArrowIcon />
                  </button>
                </div>
              ) : (
                <>
                  {/* ---------------- tabs ---------------- */}
                  {view !== 'forgot' && (
                    <div className="relative mb-7 grid grid-cols-2 border-b border-cream/12" role="tablist" aria-label="Access mode">
                      {(['signin', 'register'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          role="tab"
                          aria-selected={view === v}
                          onClick={() => switchView(v)}
                          data-cursor={v === 'signin' ? 'SIGN IN' : 'JOIN'}
                          className={cn(
                            't-condensed pb-3 pt-1 text-left text-sm tracking-[0.22em] transition-colors',
                            view === v ? 'text-cream' : 'text-cream/40 hover:text-cream/75',
                          )}
                        >
                          {v === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT'}
                        </button>
                      ))}
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-1px] left-0 h-[2px] w-1/2 bg-gradient-to-r from-amber to-coral transition-transform duration-500 ease-cinema"
                        style={{ transform: view === 'signin' ? 'translateX(0%)' : 'translateX(100%)' }}
                      />
                    </div>
                  )}

                  {/* ---------------- SIGN IN ---------------- */}
                  {view === 'signin' && (
                    <form key="signin" noValidate onSubmit={handleSignIn} className="space-y-6" style={{ animation: 'auth-in .45s cubic-bezier(0.16,1,0.3,1)' }}>
                      <div>
                        <div className="t-tagline text-xl text-cream">Welcome back.</div>
                        <p className="mt-1 text-sm text-cream/60">Sign in to open your profile and the event map.</p>
                      </div>

                      <div>
                        <label htmlFor="si-email" className="field-label">EMAIL</label>
                        <input
                          id="si-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          className="field-input"
                          placeholder="you@example.com"
                          value={siEmail}
                          onChange={(e) => setSiEmail(e.target.value)}
                          aria-invalid={!!errors.email}
                          aria-describedby={errors.email ? 'si-email-err' : undefined}
                          disabled={busy}
                        />
                        <FieldError id="si-email-err" message={errors.email} />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label htmlFor="si-password" className="field-label">PASSWORD</label>
                          <button type="button" onClick={() => setShowPw((s) => !s)} className="field-label underline decoration-cream/25 underline-offset-4 hover:text-cream" data-cursor={showPw ? 'HIDE' : 'SHOW'}>
                            {showPw ? 'HIDE' : 'SHOW'}
                          </button>
                        </div>
                        <input
                          id="si-password"
                          type={showPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          className="field-input"
                          placeholder="••••••••"
                          value={siPassword}
                          onChange={(e) => setSiPassword(e.target.value)}
                          aria-invalid={!!errors.password}
                          aria-describedby={errors.password ? 'si-password-err' : undefined}
                          disabled={busy}
                        />
                        <FieldError id="si-password-err" message={errors.password} />
                      </div>

                      {formError && (
                        <div role="alert" className="border-l-2 border-coral bg-coral/10 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-coral">
                          {formError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                        <button type="button" onClick={() => switchView('forgot')} className="t-mono-sm text-cream/60 underline decoration-cream/25 underline-offset-4 hover:text-cream" data-cursor="RESET">
                          FORGOT PASSWORD?
                        </button>
                        <Magnetic>
                          <button type="submit" className="btn-primary" disabled={busy} data-cursor="ENTER">
                            {busy ? (<><Spinner /> AUTHORISING…</>) : (<>SIGN IN <ArrowIcon /></>)}
                          </button>
                        </Magnetic>
                      </div>

                      {/* demo hint */}
                      <div className="flex flex-col gap-2 border border-dashed border-amber/35 bg-amber/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="field-label">DEMO ACCOUNT</div>
                          <div className="mt-1 font-mono text-[11px] tracking-wide text-cream/85">
                            {DEMO_ACCOUNT.email} · {DEMO_ACCOUNT.password}
                          </div>
                        </div>
                        <button type="button" onClick={autofillDemo} className="t-mono-sm shrink-0 border border-amber/50 px-3 py-2 text-amber transition-colors hover:bg-amber hover:text-ink" data-cursor="FILL">
                          AUTOFILL
                        </button>
                      </div>
                    </form>
                  )}

                  {/* ---------------- REGISTER ---------------- */}
                  {view === 'register' && (
                    <form key="register" noValidate onSubmit={handleRegister} className="space-y-5" style={{ animation: 'auth-in .45s cubic-bezier(0.16,1,0.3,1)' }}>
                      <div>
                        <div className="t-tagline text-xl text-cream">Create your demo profile.</div>
                        <p className="mt-1 text-sm text-cream/60">This creates a labelled demo profile on this device only.</p>
                      </div>

                      <div>
                        <label htmlFor="reg-name" className="field-label">FULL NAME</label>
                        <input
                          id="reg-name"
                          type="text"
                          autoComplete="name"
                          className="field-input"
                          placeholder="Your full name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          aria-invalid={!!errors.fullName}
                          aria-describedby={errors.fullName ? 'reg-name-err' : undefined}
                          disabled={busy}
                        />
                        <FieldError id="reg-name-err" message={errors.fullName} />
                      </div>

                      <div>
                        <label htmlFor="reg-email" className="field-label">EMAIL</label>
                        <input
                          id="reg-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          className="field-input"
                          placeholder="you@example.com"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          aria-invalid={!!errors.email}
                          aria-describedby={errors.email ? 'reg-email-err' : undefined}
                          disabled={busy}
                        />
                        <FieldError id="reg-email-err" message={errors.email} />
                      </div>

                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <div className="flex items-center justify-between">
                            <label htmlFor="reg-password" className="field-label">PASSWORD</label>
                            <button type="button" onClick={() => setShowPw((s) => !s)} className="field-label underline decoration-cream/25 underline-offset-4 hover:text-cream">
                              {showPw ? 'HIDE' : 'SHOW'}
                            </button>
                          </div>
                          <input
                            id="reg-password"
                            type={showPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            className="field-input"
                            placeholder="8+ chars, letter + number"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            aria-invalid={!!errors.password}
                            aria-describedby={errors.password ? 'reg-password-rules reg-password-err' : 'reg-password-rules'}
                            disabled={busy}
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between">
                            <label htmlFor="reg-confirm" className="field-label">CONFIRM PASSWORD</label>
                            <button type="button" onClick={() => setShowConfirm((s) => !s)} className="field-label underline decoration-cream/25 underline-offset-4 hover:text-cream">
                              {showConfirm ? 'HIDE' : 'SHOW'}
                            </button>
                          </div>
                          <input
                            id="reg-confirm"
                            type={showConfirm ? 'text' : 'password'}
                            autoComplete="new-password"
                            className="field-input"
                            placeholder="Repeat password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            aria-invalid={!!errors.confirmPassword}
                            aria-describedby={errors.confirmPassword ? 'reg-confirm-err' : undefined}
                            disabled={busy}
                          />
                        </div>
                      </div>

                      <ul id="reg-password-rules" className="flex flex-wrap gap-x-5 gap-y-1.5">
                        {[
                          ['8+ characters', pwCheck.length],
                          ['1 letter', pwCheck.letter],
                          ['1 number', pwCheck.number],
                        ].map(([label, ok]) => (
                          <li key={String(label)} className={cn('font-mono text-[10px] uppercase tracking-[0.16em] transition-colors', ok ? 'text-amber' : 'text-cream/40')}>
                            {ok ? '●' : '○'} {label}
                          </li>
                        ))}
                      </ul>
                      <FieldError id="reg-password-err" message={errors.password} />
                      <FieldError id="reg-confirm-err" message={errors.confirmPassword} />

                      <div className="grid gap-5 border-t border-cream/10 pt-5 sm:grid-cols-[1fr_auto]">
                        <div>
                          <label htmlFor="reg-team" className="field-label">TEAM NAME</label>
                          <input
                            id="reg-team"
                            type="text"
                            autoComplete="organization"
                            className="field-input"
                            placeholder="e.g. Night Shift Analytics"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            aria-invalid={!!errors.teamName}
                            disabled={busy}
                          />
                          <FieldError id="reg-team-err" message={errors.teamName} />
                        </div>
                        <div>
                          <span id="team-size-label" className="field-label">TEAM SIZE</span>
                          <div role="group" aria-labelledby="team-size-label" className="mt-2.5 flex border border-cream/20">
                            {[1, 2, 3, 4].map((n) => (
                              <button
                                key={n}
                                type="button"
                                aria-pressed={teamSize === n}
                                onClick={() => {
                                  setTeamSize(n);
                                  play('hover');
                                }}
                                disabled={busy}
                                className={cn(
                                  'h-10 w-10 font-mono text-sm transition-colors',
                                  teamSize === n ? 'bg-amber text-ink' : 'text-cream/70 hover:bg-cream/10',
                                  n > 1 && 'border-l border-cream/20',
                                )}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <FieldError id="reg-size-err" message={errors.teamSize} />

                      {formError && (
                        <div role="alert" className="border-l-2 border-coral bg-coral/10 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-coral">
                          {formError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                        <p className="max-w-[220px] font-mono text-[9px] uppercase leading-relaxed tracking-[0.14em] text-cream/45">
                          Passwords are checked locally and never stored.
                        </p>
                        <Magnetic>
                          <button type="submit" className="btn-primary" disabled={busy} data-cursor="JOIN">
                            {busy ? (<><Spinner /> CREATING PROFILE…</>) : (<>CREATE DEMO PROFILE <ArrowIcon /></>)}
                          </button>
                        </Magnetic>
                      </div>
                    </form>
                  )}

                  {/* ---------------- FORGOT PASSWORD ---------------- */}
                  {view === 'forgot' && (
                    <form key="forgot" noValidate onSubmit={handleForgot} className="space-y-6" style={{ animation: 'auth-in .45s cubic-bezier(0.16,1,0.3,1)' }}>
                      <div>
                        <div className="t-tagline text-xl text-cream">Reset your password.</div>
                        <p className="mt-1 text-sm text-cream/60">
                          Enter your email. A live build would send a secure reset link.
                        </p>
                      </div>

                      {resetSent ? (
                        <div className="border-l-2 border-amber bg-amber/10 px-4 py-4" role="status">
                          <div className="t-mono text-amber">RESET REQUEST LOGGED</div>
                          <p className="mt-2 text-sm font-light leading-relaxed tracking-wide text-cream/85">{resetSent}</p>
                        </div>
                      ) : (
                        <>
                          <div>
                            <label htmlFor="fp-email" className="field-label">EMAIL</label>
                            <input
                              id="fp-email"
                              type="email"
                              inputMode="email"
                              autoComplete="email"
                              className="field-input"
                              placeholder="you@example.com"
                              value={fpEmail}
                              onChange={(e) => setFpEmail(e.target.value)}
                              aria-invalid={!!resetError}
                              disabled={busy}
                            />
                            <FieldError id="fp-email-err" message={resetError} />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <button type="button" onClick={() => switchView('signin')} className="t-mono-sm text-cream/60 underline decoration-cream/25 underline-offset-4 hover:text-cream">
                              ← BACK TO SIGN IN
                            </button>
                            <Magnetic>
                              <button type="submit" className="btn-primary" disabled={busy} data-cursor="SEND">
                                {busy ? (<><Spinner /> SENDING…</>) : (<>SEND RESET LINK <ArrowIcon /></>)}
                              </button>
                            </Magnetic>
                          </div>
                        </>
                      )}

                      {resetSent && (
                        <button type="button" onClick={() => switchView('signin')} className="btn-ghost justify-center !py-3.5" data-cursor="BACK">
                          ← BACK TO SIGN IN
                        </button>
                      )}
                    </form>
                  )}
                </>
              )}
            </div>

            {/* footer notice */}
            <div className="border-t border-cream/10 bg-ink/40 px-6 py-3.5 md:px-10">
              <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.16em] text-cream/45">
                {demo ? 'DEMO AUTHENTICATION · ' : ''}
                {SITE.demoNotice}
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
