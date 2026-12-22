'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, CircleAlert, Repeat, ShieldCheck } from 'lucide-react';
import { CheckIcon, InstagramIcon, Spinner } from '@/lib/auth/ui';
import type { ConnectProblem } from '@/lib/onboarding/connect-errors';
import type { OnboardingRole } from '@/lib/onboarding/templates';
import { StepHead } from './parts';

export function StepConnect({
  role,
  connecting,
  leaving,
  problem,
  onBack,
  onConnect,
  onLater,
}: {
  role: OnboardingRole | null;
  connecting: boolean;
  leaving: boolean;
  problem: ConnectProblem | null;
  onBack: () => void;
  onConnect: () => void;
  onLater: () => void;
}) {
  const [open, setOpen] = useState<{ can?: boolean; switch?: boolean }>({});

  return (
    <section className="ob" aria-labelledby="h-step">
      <StepHead step={3} onBack={onBack} />
      <h1 id="h-step" tabIndex={-1} className="a2-h1">
        Now connect your Instagram
      </h1>
      <p className="a2-sub">
        {role === 'agency'
          ? "Connect a client's account, or your own to try it out first."
          : 'Auto DMs send from your own account, like the one you just tried.'}
      </p>

      {problem ? (
        <div className="ob-err" role="alert">
          <CircleAlert size={18} aria-hidden />
          <div>
            <b>{problem.title}</b> {problem.text}{' '}
            {problem.howTo ? (
              <button type="button" onClick={() => setOpen((o) => ({ ...o, switch: true }))}>
                How to switch
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="ob-card">
        <span className="igm">
          <InstagramIcon size={24} />
        </span>
        <div>
          <b>Instagram</b>
          <small>Business or Creator account · Official Instagram API</small>
        </div>
      </div>

      <div className="ob-next">
        <h2>What happens next</h2>
        <ol>
          <li>Instagram asks you to log in</li>
          <li>You allow Liffio</li>
          <li>You come back here, done</li>
        </ol>
      </div>

      <Fold
        id="can"
        icon={<ShieldCheck size={18} aria-hidden />}
        title="What Liffio can do"
        open={open.can}
        onToggle={() => setOpen((o) => ({ ...o, can: !o.can }))}
      >
        <ul>
          <li>
            <b>See your profile and posts</b> so you can pick a post for an Auto DM
          </li>
          <li>
            <b>Read and reply to comments</b> on your posts
          </li>
          <li>
            <b>Send DMs</b> to people who comment or message you
          </li>
          <li>
            <b>See insights</b> for your Analytics page
          </li>
          <li>
            <b>Publish posts</b> only when you schedule one
          </li>
        </ul>
        <p>Liffio never sees your password. You can disconnect any time on the Accounts page.</p>
      </Fold>
      <Fold
        id="switch"
        icon={<Repeat size={18} aria-hidden />}
        title="On a personal account?"
        open={open.switch}
        onToggle={() => setOpen((o) => ({ ...o, switch: !o.switch }))}
      >
        <ol>
          <li>In Instagram, open your profile and tap the menu</li>
          <li>
            Go to <b>Settings and activity</b>, then <b>Account type and tools</b>
          </li>
          <li>
            Tap <b>Switch to professional account</b> and pick Creator or Business
          </li>
        </ol>
        <p>It&apos;s free, keeps your followers and posts, and takes about a minute.</p>
      </Fold>

      <button className="a2-go" type="button" disabled={connecting || leaving} onClick={onConnect}>
        <span>
          {connecting ? (
            <>
              <Spinner size={16} />
              Opening Instagram…
            </>
          ) : (
            'Connect Instagram'
          )}
        </span>
      </button>
      <button className="ob-later" type="button" disabled={leaving} onClick={onLater}>
        {leaving ? 'Taking you in…' : 'Do this later'}
      </button>

      <div className="ob-fb">
        <span className="fb">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
            <path d="M14 8.5V7c0-.8.2-1.3 1.4-1.3H17V3h-2.6C11.6 3 10.5 4.4 10.5 6.8v1.7H8.5v2.9h2V21H14v-9.6h2.5l.4-2.9H14z" />
          </svg>
        </span>
        <span>
          No Facebook Page needed. You can add one later on the Accounts page for polls, music and the paid partnership label.
        </span>
      </div>
    </section>
  );
}

function Fold({
  id,
  icon,
  title,
  open = false,
  onToggle,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  open?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="ob-acc">
      <button type="button" aria-expanded={open} aria-controls={`fold-${id}`} onClick={onToggle}>
        {icon}
        {title}
        <ChevronDown size={18} className="ch" aria-hidden />
      </button>
      <div className="ab" id={`fold-${id}`} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

export function Connected({
  handle,
  keyword,
  leaving,
  onContinue,
}: {
  handle: string | null;
  keyword: string;
  leaving: boolean;
  onContinue: () => void;
}) {
  return (
    <section className="ob-ok animate-otp-success-pop" aria-labelledby="h-step">
      <StepHead step={3} />
      <div className="av" aria-hidden="true">
        <span />
        <i>
          <CheckIcon size={13} />
        </i>
      </div>
      <h1 id="h-step" tabIndex={-1} className="a2-h1">
        You&apos;re connected
      </h1>
      <p className="a2-sub">
        {handle ? <span className="rr-mask">@{handle.replace(/^@/, '')}</span> : 'Your account'} is ready. Your {keyword} Auto DM is
        saved as a draft, so nothing sends until you go live.
      </p>
      <div className="ob-bar" aria-hidden="true">
        <div className="animate-otp-progress" />
      </div>
      <button className="a2-go" type="button" disabled={leaving} onClick={onContinue}>
        <span>Go to dashboard</span>
      </button>
    </section>
  );
}
