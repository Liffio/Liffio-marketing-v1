'use client';

import { useState } from 'react';
import { CircleQuestionMark, Gift, ReceiptText, Send, ShoppingBag, TicketPercent } from 'lucide-react';
import { StoryPhone, type Beat, type Story } from '@/components/auth-v2/AuthStoryPanel';
import { CheckIcon } from '@/lib/auth/ui';
import { commentMatchesKeywords } from '@/lib/onboarding/keyword-match';
import {
  goalOptionsForRole,
  templateForGoal,
  type OnboardingGoal,
  type OnboardingRole,
} from '@/lib/onboarding/templates';
import { Options, StepHead } from './parts';

const ICONS = {
  resource: Gift,
  link: ShoppingBag,
  code: TicketPercent,
  prices: ReceiptText,
  unsure: CircleQuestionMark,
};

/**
 * Five starting points and Try it on one page. Trying is only a picture: it matches the comment as
 * the server would (`keyword-match.ts`), and nothing is sent, saved or posted.
 */
export function StepFirstDm({
  role,
  value,
  posted,
  story,
  beat,
  finished,
  onPick,
  onPost,
  onBack,
  onNext,
  onSkip,
}: {
  role: OnboardingRole | null;
  value: OnboardingGoal | null;
  /** Their own comment, once it matched. */
  posted: string;
  story: Story;
  beat: Beat;
  finished: boolean;
  onPick: (goal: OnboardingGoal) => void;
  onPost: (comment: string) => void;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const options = goalOptionsForRole(role).map((o) => ({
    key: o.goal,
    title: o.title,
    text: o.subtitle,
    Icon: ICONS[o.goal],
    end: o.goal === 'unsure' ? null : <span className="kw">{templateForGoal(o.goal).displayKeyword}</span>,
  }));
  const keyword = templateForGoal(value).displayKeyword;

  return (
    <section className="ob" aria-labelledby="h-step">
      <StepHead step={2} onBack={onBack} />
      <h1 id="h-step" tabIndex={-1} className="a2-h1">
        What do you want to DM people when they comment?
      </h1>
      <p className="a2-sub">Pick one to start. You can set up others later.</p>
      <Options label="What to send" options={options} value={value} onPick={onPick} />

      {value ? (
        // A new starting point starts the trial over.
        <TryIt key={value} goal={value} posted={posted} story={story} beat={beat} finished={finished} onPost={onPost} />
      ) : null}

      <button className="a2-go" type="button" disabled={!value} onClick={onNext}>
        <span>{value ? `Use the ${keyword} Auto DM` : 'Pick one to continue'}</span>
      </button>
      <button className="ob-skip" type="button" onClick={onSkip}>
        Skip
      </button>
    </section>
  );
}

function TryIt({
  goal,
  posted,
  story,
  beat,
  finished,
  onPost,
}: {
  goal: OnboardingGoal;
  posted: string;
  story: Story;
  beat: Beat;
  finished: boolean;
  onPost: (comment: string) => void;
}) {
  const template = templateForGoal(goal);
  const keyword = template.displayKeyword;
  const [comment, setComment] = useState(posted);
  const [missed, setMissed] = useState(false);
  const steps = [`Someone comments ${keyword}`, 'Liffio replies to the comment', 'They get your DM in seconds'];

  return (
    <form
      className="ob-try"
      onSubmit={(e) => {
        e.preventDefault();
        const matches = commentMatchesKeywords(comment, template.demoKeywords);
        setMissed(!matches);
        onPost(matches ? comment.trim() : '');
      }}
    >
      <h2>Try it</h2>
      <p>
        Comment like one of your followers would<span className="ob-wide"> and watch the phone on the right</span>. Nothing
        posts to Instagram.
      </p>
      <div className="ob-tryrow">
        <label className="sr-only" htmlFor="tryin">
          Comment on the sample post
        </label>
        <input
          id="tryin"
          className="a2-input"
          autoComplete="off"
          maxLength={80}
          placeholder={`Type ${keyword}`}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setMissed(false);
          }}
          aria-invalid={missed || undefined}
          aria-describedby="trymsg"
        />
        <button className="ob-post" type="submit">
          <Send size={16} aria-hidden />
          Post
        </button>
      </div>
      <div id="trymsg" role="status">
        {missed ? <div className="ob-miss">Use the keyword {keyword} to see it work.</div> : null}
        {posted ? (
          <span className="sr-only">
            It matched. Liffio replies &quot;{template.publicReply}&quot; and sends this DM: {template.dmMessage}
          </span>
        ) : null}
      </div>
      <div className="ob-steps">
        {steps.map((text, i) => {
          const on = posted !== '' && (finished || beat.ev > i);
          return (
            <div key={text} className={on ? 'on' : ''}>
              <i>{on ? <CheckIcon size={11} /> : null}</i>
              {text}
            </div>
          );
        })}
      </div>
      <div className="ob-mini">
        <StoryPhone story={story} beat={beat} />
      </div>
    </form>
  );
}
