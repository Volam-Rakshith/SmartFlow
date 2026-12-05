// Build-time configuration. The Web3Forms access key is designed for client-side use
// (it can only send messages to the owner's inbox), so it is read from a VITE_ variable here
// and nowhere else.
export const FEEDBACK = {
  accessKey: (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY || '').trim(),
  endpoint: (import.meta.env.VITE_FEEDBACK_ENDPOINT || 'https://api.web3forms.com/submit').trim(),
  /** Timezone used to decide when a "monthly" window resets. Web3Forms does not publish theirs; UTC is a consistent choice. */
  resetTimezone: 'UTC' as const,
};

export const isFeedbackConfigured = () => FEEDBACK.accessKey.length > 10 && /^https:\/\//.test(FEEDBACK.endpoint);
