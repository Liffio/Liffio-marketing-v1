'use client';

import { Briefcase, ChevronRight, User, Users } from 'lucide-react';
import type { OnboardingRole } from '@/lib/onboarding/templates';
import { Options, StepHead, type Option } from './parts';

const go = <ChevronRight size={18} className="go" aria-hidden />;

const ROLES: Option<OnboardingRole>[] = [
  { key: 'creator', title: 'My own account', text: "I'm a creator or I run my own page", Icon: User, end: go },
  { key: 'business', title: 'My business', text: 'A brand, shop, or service', Icon: Briefcase, end: go },
  { key: 'agency', title: 'My clients', text: 'I manage Instagram for other people', Icon: Users, end: go },
];

export function StepWho({
  value,
  onPick,
  onSkip,
}: {
  value: OnboardingRole | null;
  onPick: (role: OnboardingRole) => void;
  onSkip: () => void;
}) {
  return (
    <section className="ob" aria-labelledby="h-step">
      <StepHead step={1} />
      <h1 id="h-step" tabIndex={-1} className="a2-h1">
        Who are you setting Liffio up for?
      </h1>
      <p className="a2-sub">We&apos;ll use this to show you the right examples.</p>
      <Options label="Who are you setting Liffio up for" options={ROLES} value={value} onPick={onPick} movesOn />
      <button className="ob-skip" type="button" onClick={onSkip}>
        Skip
      </button>
    </section>
  );
}
