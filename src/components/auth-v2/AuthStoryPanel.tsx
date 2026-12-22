'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

/**
 * The right-hand story panel shared by register, confirm-email, login and onboarding, and the
 * phone in it. Onboarding plays its own story (the starting point they picked, their own comment)
 * and shows the same phone inside the form on a small screen.
 *
 * Ports the comment -> DM animation from `auth-design-reference.html` 1:1:
 * same beats, same durations, same 4-step timeline sync. The static preview
 * drove this with direct DOM manipulation (`classList.toggle`); here each
 * beat is a derived render of a single `step` counter, which is what let the
 * reduced-motion branch become a plain early return instead of a second copy
 * of the DOM-manipulation code.
 */

const DURATIONS_MS = [700, 1500, 1300, 500, 500, 1100, 2400, 500, 700, 2200];

export type Beat = {
  ev: 0 | 1 | 2 | 3 | 4;
  row1: boolean;
  row2: boolean;
  row3: boolean;
  chat: boolean;
  b1: boolean;
  typing: boolean;
  b2: boolean;
};

const BEATS: Beat[] = [
  { ev: 0, row1: false, row2: false, row3: false, chat: false, b1: false, typing: false, b2: false },
  { ev: 1, row1: true, row2: false, row3: false, chat: false, b1: false, typing: false, b2: false },
  { ev: 2, row1: true, row2: false, row3: false, chat: false, b1: false, typing: false, b2: false },
  { ev: 2, row1: true, row2: false, row3: false, chat: true, b1: false, typing: false, b2: false },
  { ev: 2, row1: true, row2: false, row3: false, chat: true, b1: true, typing: false, b2: false },
  { ev: 2, row1: true, row2: false, row3: false, chat: true, b1: true, typing: true, b2: false },
  { ev: 3, row1: true, row2: false, row3: false, chat: true, b1: true, typing: false, b2: true },
  { ev: 3, row1: true, row2: false, row3: false, chat: false, b1: true, typing: false, b2: true },
  { ev: 4, row1: true, row2: true, row3: false, chat: false, b1: true, typing: false, b2: true },
  { ev: 4, row1: true, row2: true, row3: true, chat: false, b1: true, typing: false, b2: true },
];

const REDUCED_MOTION_BEAT: Beat = {
  ev: 4,
  row1: true,
  row2: true,
  row3: true,
  chat: true,
  b1: true,
  typing: false,
  b2: true,
};

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}
function getReducedMotionSnapshot(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotionSnapshot, () => false);
}

/**
 * The story's clock. A new `play` starts it over: with somebody's own comment (play above 0) it
 * skips the empty opening. `finished` turns true once the whole story has been shown.
 */
export function useStoryBeat(play = 0): { beat: Beat; finished: boolean } {
  const reduced = usePrefersReducedMotion();
  const [at, setAt] = useState({ play, index: 0, finished: false });

  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;

    function run(index: number) {
      setAt((was) => ({
        play,
        index,
        finished: (was.play === play && was.finished) || index === BEATS.length - 1,
      }));
      timer = setTimeout(() => run((index + 1) % BEATS.length), DURATIONS_MS[index]);
    }
    run(play > 0 ? 1 : 0);

    return () => clearTimeout(timer);
  }, [reduced, play]);

  if (reduced) return { beat: REDUCED_MOTION_BEAT, finished: true };
  // The render between a new story and its first beat.
  if (at.play !== play) return { beat: BEATS[0], finished: false };
  return { beat: BEATS[at.index], finished: at.finished };
}

export type Story = {
  headline: string;
  lede: string;
  /** The account that posted, and what it wrote. */
  brand: string;
  caption: string;
  comments: [first: Comment, second: Comment, third: Comment];
  keyword: string;
  /** The public reply, the DM and its button. */
  reply: string;
  dm: string;
  link: string;
  log: [label: string, note: string][];
};
type Comment = { by: string; text: string };

const SAMPLE_STORY: Omit<Story, 'headline'> = {
  lede: 'You pick the keyword once. Liffio replies to every comment, even the ones at 3am.',
  brand: 'yourbrand',
  caption: 'Full recipe in your DMs. Comment RECIPE 👇',
  comments: [
    { by: 'priya.bakes', text: 'need this asap RECIPE' },
    { by: 'chef.arjun', text: 'recipe pls' },
    { by: 'mia.eats', text: 'RECIPE!!' },
  ],
  keyword: 'RECIPE',
  reply: 'Sent you a DM 💌',
  dm: "Hey Priya! Here's the full recipe 🍰",
  link: 'Open recipe',
  log: [
    ['Comment matches RECIPE', 'priya.bakes'],
    ['Public reply posted', 'under the comment'],
    ['DM delivered', '12 seconds later'],
    ['Next comment, same thing', 'all day, every day'],
  ],
};

function withKeyword(text: string, keyword: string): ReactNode {
  const at = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (at < 0) return text;
  const end = at + keyword.length;
  return (
    <>
      {text.slice(0, at)}
      <span className="a2-kw">{text.slice(at, end)}</span>
      {text.slice(end)}
    </>
  );
}

/** A picture of the story: hidden from screen readers, which get the words around it. */
export function StoryPhone({ story, beat }: { story: Omit<Story, 'headline'>; beat: Beat }) {
  const [first, second, third] = story.comments;
  const shown = (on: boolean) => (on ? ' a2-in' : '');
  return (
    <div className="a2-phone" aria-hidden="true">
      <div className={`a2-screen${beat.chat ? ' a2-chat' : ''}`}>
        <div className="a2-bar">
          <span>9:41</span>
          <span>●●● ▮</span>
        </div>
        <div className="a2-post">
          <div className="a2-ph">
            <span className="a2-pav" />
            {story.brand}
          </div>
          <div className="a2-img" />
          <div className="a2-cm">
            <b>{story.brand}</b> {story.caption}
          </div>
          <div className={`a2-row${shown(beat.row1)}`}>
            <span className="a2-cav a2-y" />
            <p>
              <b>{first.by}</b> {withKeyword(first.text, story.keyword)}
              <span className="a2-reply" style={{ display: 'block' }}>
                Reply · {story.reply}
              </span>
            </p>
          </div>
          <div className={`a2-row${shown(beat.row2)}`}>
            <span className="a2-cav a2-g" />
            <p>
              <b>{second.by}</b> {withKeyword(second.text, story.keyword)}
            </p>
          </div>
          <div className={`a2-row${shown(beat.row3)}`}>
            <span className="a2-cav" />
            <p>
              <b>{third.by}</b> {third.text}
            </p>
          </div>
        </div>
        <div className="a2-dm">
          <div className="a2-dmh">
            <span className="a2-pav" />
            {story.brand}
          </div>
          <div className="a2-msgs">
            <div className={`a2-b a2-them${shown(beat.b1)}`}>{first.text}</div>
            <div className={`a2-typing${shown(beat.typing)}`}>
              <i />
              <i />
              <i />
            </div>
            <div className={`a2-b a2-me${shown(beat.b2)}`}>
              {story.dm}
              <span className="a2-lnk">{story.link}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The sample story with its own clock, or a page's own `story` on the page's clock. */
export function AuthStoryPanel(props: { headline: string } | { story: Story; beat: Beat }) {
  return 'story' in props ? (
    <StoryPanel story={props.story} beat={props.beat} />
  ) : (
    <SampleStoryPanel headline={props.headline} />
  );
}

function SampleStoryPanel({ headline }: { headline: string }) {
  const { beat } = useStoryBeat();
  return <StoryPanel story={{ ...SAMPLE_STORY, headline }} beat={beat} />;
}

function StoryPanel({ story, beat }: { story: Story; beat: Beat }) {
  return (
    <aside className="a2-story" aria-label="How Liffio works">
      <h2>{story.headline}</h2>
      <p className="a2-lede">{story.lede}</p>

      <div className="a2-scene">
        <StoryPhone story={story} beat={beat} />

        <div className="a2-log" aria-hidden="true">
          {story.log.map(([label, note], i) => (
            <div key={label} className={`a2-ev${beat.ev === i + 1 ? ' a2-on' : ''}`}>
              {label}
              <small>{note}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="a2-facts">
        <span>
          <strong>Razorpay</strong> billing
        </span>
        <span>
          <strong>Cancel</strong> any time
        </span>
      </div>
    </aside>
  );
}
