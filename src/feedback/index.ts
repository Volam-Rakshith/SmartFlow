import { FEEDBACK } from '../config/env';
import { BRAND } from '../config/branding';
import { FeedbackService, browserStore } from './service';

/** Single shared instance so every page sees the same submission window state. */
export const feedback = new FeedbackService({
  endpoint: FEEDBACK.endpoint,
  accessKey: FEEDBACK.accessKey,
  appName: BRAND.name,
  store: browserStore(`${BRAND.storageKey}.`),
});

export { CATEGORIES } from './service';
export type { Category, FeedbackDraft, Availability } from './service';

/** Exact wording required for the closed-window states (do not paraphrase). */
export const CLOSED_MESSAGES = {
  'just-closed': {
    title: "We're currently reviewing your feedback!",
    paragraphs: [
      "Thank you for helping us improve the platform. We're currently processing the feedback and suggestions we've received. Our feedback submission window is temporarily closed.",
      'Please visit us again next month to share your ideas and suggestions.',
      'We appreciate your patience and support!',
    ],
  },
  'reopen-soon': {
    title: 'Our feedback window will reopen soon!',
    paragraphs: [
      "We're currently reviewing the feedback and suggestions we've received. We look forward to hearing from you again next month.",
      'Thank you for helping us make the platform better!',
    ],
  },
} as const;
