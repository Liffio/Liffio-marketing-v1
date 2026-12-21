'use client';

import { useRef, type ComponentType, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { Step } from '@/lib/onboarding/progress';

const LABELS: Record<Step, string> = {
  1: "who it's for",
  2: 'your first Auto DM',
  3: 'connect Instagram',
};

export function StepHead({ step, onBack }: { step: Step; onBack?: () => void }) {
  return (
    <>
      {onBack ? (
        <button className="a2-back" type="button" onClick={onBack}>
          <ChevronLeft size={14} strokeWidth={2.4} aria-hidden />
          Back
        </button>
      ) : null}
      <div className="ob-pg">
        <div className="a2-prog" aria-hidden="true">
          {([1, 2, 3] as const).map((i) => (
            <span key={i} className={i < step ? 'a2-done' : i === step ? 'a2-now' : ''} />
          ))}
        </div>
        <div className="a2-progtxt">
          Step {step} of 3, {LABELS[step]}
        </div>
      </div>
    </>
  );
}

export type Option<K extends string> = {
  key: K;
  title: string;
  text: string;
  Icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  end?: ReactNode;
};

/**
 * One answer out of a few. Tab reaches the list once; the arrow keys move in it, and pick too
 * unless picking leaves the page (`movesOn`), where only Enter, Space or a tap does.
 */
export function Options<K extends string>({
  label,
  options,
  value,
  onPick,
  movesOn = false,
}: {
  label: string;
  options: Option<K>[];
  value: K | null;
  onPick: (key: K) => void;
  movesOn?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const reachable = value !== null && options.some((o) => o.key === value) ? value : options[0].key;

  function onKeyDown(e: KeyboardEvent, at: number) {
    const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = (at + by + options.length) % options.length;
    (list.current?.children[next] as HTMLElement | undefined)?.focus();
    if (!movesOn) onPick(options[next].key);
  }

  return (
    <div className="ob-opts" role="radiogroup" aria-label={label} ref={list}>
      {options.map(({ key, title, text, Icon, end }, i) => (
        <button
          key={key}
          type="button"
          className="ob-opt"
          role="radio"
          aria-checked={value === key}
          tabIndex={key === reachable ? 0 : -1}
          onClick={() => onPick(key)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          <span className="oi">
            <Icon size={19} aria-hidden />
          </span>
          <span className="tx">
            <b>{title}</b>
            <small>{text}</small>
          </span>
          {end}
        </button>
      ))}
    </div>
  );
}
