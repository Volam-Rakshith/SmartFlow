// Classifies Web3Forms responses. The provider enforces the monthly quota on its servers, so the
// ONLY reliable signal is its response. Ordinary failures (network, invalid key, short-term rate
// limits, spam filter, server errors) must never be treated as "monthly limit reached".

export type FeedbackOutcome =
  | { kind: 'success' }
  | { kind: 'quota' }
  | { kind: 'rate-limit'; retryAfterSec?: number }
  | { kind: 'invalid-key' }
  | { kind: 'blocked-network' }
  | { kind: 'spam' }
  | { kind: 'validation' }
  | { kind: 'network' }
  | { kind: 'server' }
  | { kind: 'unknown'; status: number };

const QUOTA = /(month(?:ly)?[^.]{0,40}(?:limit|quota|submissions?))|((?:limit|quota)[^.]{0,40}month)|(submission\s+limit\s+(?:has\s+been\s+)?(?:reached|exceeded))|(quota\s+(?:reached|exceeded))|(reached\s+(?:your|the)\s+(?:plan\s+)?(?:submission\s+)?limit)|(exceeded\s+(?:your|the)\s+(?:plan|plan's|monthly|submission)\s*(?:limit|quota)?)|(upgrade\s+(?:your\s+plan|to\s+(?:a\s+)?(?:pro|paid)))/i;
const SHORT_TERM = /(per\s+(?:hour|minute|second))|(too\s+many\s+requests)|(rate[\s-]?limit)|(slow\s+down)|(try\s+again\s+in\s+\d+)/i;
const INVALID_KEY = /(invalid[^.]{0,20}(?:access[_\s]?key|key))|(access[_\s]?key[^.]{0,30}(?:invalid|not\s+found|missing|required|disabled))|(form\s+not\s+found)|(unauthori[sz]ed)/i;
// Free plans refuse requests from server/data-centre IPs (some VPNs, proxies, CI machines).
const BLOCKED_NETWORK = /(server\s+ip)|(use\s+our\s+api\s+(?:in|on|from)\s+(?:the\s+)?client)|(method\s+is\s+not\s+allowed)/i;
const SPAM = /(spam)|(bot\s+detected)|(captcha)|(blocked)/i;

export function extractMessage(body: unknown): string {
  if (!body || typeof body !== 'object') return typeof body === 'string' ? body : '';
  const b = body as Record<string, unknown>;
  const parts = [b.message, b.error, b.body && typeof b.body === 'object' ? (b.body as Record<string, unknown>).message : undefined];
  if (b.error && typeof b.error === 'object') parts.push((b.error as Record<string, unknown>).message, (b.error as Record<string, unknown>).code);
  return parts.filter((x) => typeof x === 'string').join(' ');
}

export function classifyResponse(status: number, body: unknown, retryAfterHeader?: string | null): FeedbackOutcome {
  const success = body && typeof body === 'object' && (body as Record<string, unknown>).success === true;
  if (status >= 200 && status < 300 && success) return { kind: 'success' };
  const msg = extractMessage(body);
  const retry = retryAfterHeader && /^\d+$/.test(retryAfterHeader) ? Number(retryAfterHeader) : undefined;
  // A monthly-quota message wins only when it is not describing a short-term throttle.
  if (QUOTA.test(msg) && !SHORT_TERM.test(msg)) return { kind: 'quota' };
  if (status === 429) return { kind: 'rate-limit', retryAfterSec: retry };
  if (SHORT_TERM.test(msg)) return { kind: 'rate-limit', retryAfterSec: retry };
  if (BLOCKED_NETWORK.test(msg)) return { kind: 'blocked-network' };
  if (status === 401 || status === 403 || INVALID_KEY.test(msg)) return { kind: 'invalid-key' };
  if (SPAM.test(msg)) return { kind: 'spam' };
  if (status >= 500) return { kind: 'server' };
  if (status === 400 || status === 422) return { kind: 'validation' };
  if (status >= 200 && status < 300) return { kind: 'unknown', status }; // 2xx without success:true is not a success
  return { kind: 'unknown', status };
}
