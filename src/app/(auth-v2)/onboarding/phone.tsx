import type { Story } from '@/components/auth-v2/AuthStoryPanel';
import type { OnboardingTemplate } from '@/lib/onboarding/templates';

/** The other people under the sample post. */
const OTHERS: Record<OnboardingTemplate['id'], [second: string, third: string]> = {
  resource: ['guide please', 'GUIDE!!'],
  link: ['link pls', 'LINK!!'],
  code: ['code pls', 'CODE!!'],
  prices: ['price?', 'PRICE pls'],
};

/**
 * The picked starting point, playing on the phone. `comment` is what they typed in Try it; without
 * one somebody else comments.
 */
export function storyFor(template: OnboardingTemplate, comment: string, step: 2 | 3, handle?: string | null): Story {
  const keyword = template.displayKeyword;
  const first = comment ? { by: 'you', text: comment } : { by: 'priya.bakes', text: `${keyword} please` };
  const [second, third] = OTHERS[template.id];
  return {
    headline: step === 3 ? `Your ${keyword} Auto DM, ready for your account.` : `Here's your ${keyword} Auto DM at work.`,
    lede:
      step === 3
        ? 'Once you connect, this is what your followers get. It stays a draft until you go live.'
        : 'Comment on the post like a follower would. Nothing posts to Instagram.',
    brand: handle?.replace(/^@/, '') || 'yourpage',
    caption: template.demoCaption,
    comments: [first, { by: 'chef.arjun', text: second }, { by: 'mia.eats', text: third }],
    keyword,
    reply: template.publicReply,
    dm: template.dmMessage,
    link: template.dmButtonLabel,
    log: [
      [`Comment matches ${keyword}`, comment ? 'your comment' : 'priya.bakes'],
      ['Public reply posted', template.publicReply],
      ['DM delivered', 'seconds later'],
      ['Next comment, same thing', 'all day, every day'],
    ],
  };
}
