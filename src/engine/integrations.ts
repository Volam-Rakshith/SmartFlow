// Integration Assistant knowledge base. Pricing notes are deliberately general — providers change
// their plans, so every entry links to the official pricing page instead of quoting numbers.

import type { StackId } from './stacks';

export interface EnvVar { name: string; description: string; public: boolean }
export interface Integration {
  id: string;
  category: 'Email' | 'Maps' | 'Weather' | 'AI service' | 'Payments' | 'Database' | 'Authentication' | 'SMS';
  name: string;
  why: string;
  keywords: RegExp;
  signupUrl: string;
  docsUrl: string;
  pricingUrl: string;
  pricingNote: string;
  keyKind: 'none' | 'public' | 'private' | 'mixed';
  backendRequired: boolean;
  steps: string[];
  env: EnvVar[];
  /** Stacks where this option is the recommended choice for the category. */
  preferredFor?: StackId[];
}

export const INTEGRATIONS: Integration[] = [
  {
    id: 'emailjs', category: 'Email', name: 'EmailJS', keywords: /\b(e-?mails?|notify|notifications?|contact\s+form|newsletter)\b/i,
    why: 'Sends emails directly from a browser app without your own server (uses a public key and templates you define).',
    signupUrl: 'https://dashboard.emailjs.com/sign-up', docsUrl: 'https://www.emailjs.com/docs/', pricingUrl: 'https://www.emailjs.com/pricing/',
    pricingNote: 'Has a free plan with a monthly email limit; higher volumes are paid. Check the pricing page for current limits.',
    keyKind: 'public', backendRequired: false,
    steps: ['Create an EmailJS account.', 'Add an email service (e.g. Gmail) and create an email template.', 'Copy the Service ID, Template ID and Public Key from the dashboard.', 'Put them in your .env file (they are public identifiers, not secrets).'],
    env: [
      { name: 'EMAILJS_SERVICE_ID', description: 'EmailJS service ID', public: true },
      { name: 'EMAILJS_TEMPLATE_ID', description: 'EmailJS template ID', public: true },
      { name: 'EMAILJS_PUBLIC_KEY', description: 'EmailJS public key', public: true },
    ],
    preferredFor: ['html', 'react', 'react-ts'],
  },
  {
    id: 'smtp', category: 'Email', name: 'SMTP email (any provider)', keywords: /\b(e-?mails?|notify|notifications?|newsletter)\b/i,
    why: 'Server-side apps can send email through any SMTP provider (Gmail app password, Brevo, Mailgun, SES, …).',
    signupUrl: 'https://support.google.com/accounts/answer/185833', docsUrl: 'https://docs.python.org/3/library/smtplib.html', pricingUrl: 'https://support.google.com/accounts/answer/185833',
    pricingNote: 'Depends on the provider you choose; many offer limited free sending. Personal mailboxes have sending limits and are not meant for bulk mail.',
    keyKind: 'private', backendRequired: true,
    steps: ['Choose an SMTP provider and create SMTP credentials (for Gmail: enable 2-step verification and create an app password).', 'Store host, port, username and password in .env on the server only.', 'Never commit the .env file or expose these values to the browser.'],
    env: [
      { name: 'SMTP_HOST', description: 'SMTP server host', public: false },
      { name: 'SMTP_PORT', description: 'SMTP port (587 for STARTTLS)', public: false },
      { name: 'SMTP_USER', description: 'SMTP username', public: false },
      { name: 'SMTP_PASSWORD', description: 'SMTP password or app password (secret)', public: false },
    ],
    preferredFor: ['flask', 'django', 'python', 'javascript', 'typescript'],
  },
  {
    id: 'leaflet', category: 'Maps', name: 'Leaflet + OpenStreetMap', keywords: /\b(maps?|locations?|geo-?location|directions|addresses|nearby)\b/i,
    why: 'Interactive maps without an API key using the open-source Leaflet library and OpenStreetMap tiles.',
    signupUrl: 'https://leafletjs.com/download.html', docsUrl: 'https://leafletjs.com/reference.html', pricingUrl: 'https://operations.osmfoundation.org/policies/tiles/',
    pricingNote: 'Free and open source. The public OpenStreetMap tile servers have a usage policy (attribution required, no heavy traffic) — use a commercial tile provider for high-traffic production apps.',
    keyKind: 'none', backendRequired: false,
    steps: ['Install Leaflet (npm install leaflet) or include it from a CDN.', 'Show the required "© OpenStreetMap contributors" attribution.', 'Read the tile usage policy before going to production.'],
    env: [],
    preferredFor: ['html', 'react', 'react-ts', 'flask', 'django'],
  },
  {
    id: 'google-maps', category: 'Maps', name: 'Google Maps Platform', keywords: /\bgoogle\s+maps?\b/i,
    why: 'Google maps, places search and directions.',
    signupUrl: 'https://console.cloud.google.com/google/maps-apis/start', docsUrl: 'https://developers.google.com/maps/documentation', pricingUrl: 'https://mapsplatform.google.com/pricing/',
    pricingNote: 'Requires a Google Cloud billing account. Usage is billed per request after any included free usage — check the pricing page and set budget alerts.',
    keyKind: 'public', backendRequired: false,
    steps: ['Create a Google Cloud project and enable the Maps JavaScript API.', 'Create an API key and restrict it to your website domains (HTTP referrer restriction).', 'Add the key to .env. Browser keys are visible to users, so the restriction is what protects it.'],
    env: [{ name: 'GOOGLE_MAPS_API_KEY', description: 'Browser key restricted to your domains', public: true }],
  },
  {
    id: 'open-meteo', category: 'Weather', name: 'Open-Meteo', keywords: /\b(weather|forecast|temperature|rain(?:fall)?|climate)\b/i,
    why: 'Weather forecasts over a simple HTTP API; no API key needed for non-commercial use.',
    signupUrl: 'https://open-meteo.com/', docsUrl: 'https://open-meteo.com/en/docs', pricingUrl: 'https://open-meteo.com/en/pricing',
    pricingNote: 'Free for non-commercial use without a key; commercial use requires a paid API plan. Check the terms.',
    keyKind: 'none', backendRequired: false,
    steps: ['No sign-up needed for non-commercial use.', 'Call https://api.open-meteo.com/v1/forecast with latitude/longitude parameters.', 'For commercial use, subscribe and add your API key.'],
    env: [],
    preferredFor: ['html', 'react', 'react-ts', 'python', 'flask', 'django', 'javascript', 'typescript'],
  },
  {
    id: 'openai', category: 'AI service', name: 'OpenAI API', keywords: /\b(ai|gpt|chat-?bot|openai|llm|summari[sz]e|generate\s+text|artificial\s+intelligence)\b/i,
    why: 'Adds hosted AI text generation to the app you are building (separate from this platform, which runs AI locally).',
    signupUrl: 'https://platform.openai.com/signup', docsUrl: 'https://platform.openai.com/docs', pricingUrl: 'https://openai.com/api/pricing/',
    pricingNote: 'Paid per usage (tokens). Do not assume free usage is available.',
    keyKind: 'private', backendRequired: true,
    steps: ['Create an account and add billing.', 'Create a secret API key in the dashboard.', 'Store it in .env on a server you control. NEVER put it in browser code — anyone could copy it and spend your credit.', 'Have your frontend call your own backend endpoint, which then calls the API.'],
    env: [{ name: 'OPENAI_API_KEY', description: 'Secret key — server only', public: false }],
  },
  {
    id: 'stripe', category: 'Payments', name: 'Stripe', keywords: /\b(payments?|pay|checkout|stripe|subscriptions?|billing|purchase|buy)\b/i,
    why: 'Card payments and subscriptions. The publishable key is public; the secret key must stay on a server.',
    signupUrl: 'https://dashboard.stripe.com/register', docsUrl: 'https://docs.stripe.com/payments/checkout', pricingUrl: 'https://stripe.com/pricing',
    pricingNote: 'No monthly fee on the standard plan; fees are charged per successful transaction and vary by country and payment method.',
    keyKind: 'mixed', backendRequired: true,
    steps: ['Create a Stripe account and stay in test mode while developing.', 'Copy the publishable key (public) and secret key (private) from Developers → API keys.', 'Create Checkout Sessions on your server using the secret key; the browser only receives the session URL.', 'Verify payments with webhooks on the server before fulfilling orders.'],
    env: [
      { name: 'STRIPE_PUBLISHABLE_KEY', description: 'Publishable key (safe in the browser)', public: true },
      { name: 'STRIPE_SECRET_KEY', description: 'Secret key — server only', public: false },
    ],
  },
  {
    id: 'razorpay', category: 'Payments', name: 'Razorpay', keywords: /\b(razorpay|upi|india|rupees?|inr)\b/i,
    why: 'Payments in India (cards, UPI, net banking). Key ID is public; key secret must stay on a server.',
    signupUrl: 'https://dashboard.razorpay.com/signup', docsUrl: 'https://razorpay.com/docs/payments/', pricingUrl: 'https://razorpay.com/pricing/',
    pricingNote: 'Per-transaction fees apply; check the pricing page.',
    keyKind: 'mixed', backendRequired: true,
    steps: ['Create a Razorpay account and generate test-mode API keys.', 'Create orders on your server with the key secret.', 'Open Razorpay Checkout in the browser with the key ID and order ID.', 'Verify the payment signature on the server.'],
    env: [
      { name: 'RAZORPAY_KEY_ID', description: 'Key ID (public)', public: true },
      { name: 'RAZORPAY_KEY_SECRET', description: 'Key secret — server only', public: false },
    ],
  },
  {
    id: 'supabase', category: 'Database', name: 'Supabase', keywords: /\b(cloud\s+database|online\s+database|sync|multi-?user|shared\s+data|supabase|postgres(?:ql)?|real-?time)\b/i,
    why: 'Hosted Postgres database with an API, so several users/devices can share data.',
    signupUrl: 'https://supabase.com/dashboard/sign-up', docsUrl: 'https://supabase.com/docs', pricingUrl: 'https://supabase.com/pricing',
    pricingNote: 'Free tier with limits (projects can pause when inactive); paid plans for production. Check the pricing page.',
    keyKind: 'mixed', backendRequired: false,
    steps: ['Create a project and copy the Project URL and anon (public) key.', 'Enable Row Level Security on every table — the anon key is public, RLS is what protects your data.', 'Never ship the service_role key to the browser.'],
    env: [
      { name: 'SUPABASE_URL', description: 'Project URL', public: true },
      { name: 'SUPABASE_ANON_KEY', description: 'Anon key (public; protect data with RLS)', public: true },
    ],
  },
  {
    id: 'firebase-auth', category: 'Authentication', name: 'Firebase Authentication', keywords: /\b(log-?in|sign-?in|sign-?up|authentication|auth|user\s+accounts?|register\s+users?|passwords?)\b/i,
    why: 'Secure user sign-in (email/password, Google, …) for apps without their own server. Client-side login checks alone are not secure.',
    signupUrl: 'https://console.firebase.google.com/', docsUrl: 'https://firebase.google.com/docs/auth/web/start', pricingUrl: 'https://firebase.google.com/pricing',
    pricingNote: 'Has a no-cost tier with limits; some features (e.g. phone auth) are billed. Check the pricing page.',
    keyKind: 'public', backendRequired: false,
    steps: ['Create a Firebase project and add a Web app.', 'Enable the sign-in providers you need under Authentication.', 'Copy the web config values into .env (they identify the project; they are not secrets).', 'Protect data with Firebase Security Rules or verify ID tokens on your server.'],
    env: [
      { name: 'FIREBASE_API_KEY', description: 'Web API key (public identifier)', public: true },
      { name: 'FIREBASE_AUTH_DOMAIN', description: 'Auth domain', public: true },
      { name: 'FIREBASE_PROJECT_ID', description: 'Project ID', public: true },
    ],
    preferredFor: ['html', 'react', 'react-ts'],
  },
  {
    id: 'twilio', category: 'SMS', name: 'Twilio SMS', keywords: /\b(sms|text\s+messages?|twilio|whatsapp)\b/i,
    why: 'Sends SMS / WhatsApp messages from a server.',
    signupUrl: 'https://www.twilio.com/try-twilio', docsUrl: 'https://www.twilio.com/docs/sms', pricingUrl: 'https://www.twilio.com/en-us/sms/pricing',
    pricingNote: 'Paid per message (prices vary by country); trial accounts have restrictions.',
    keyKind: 'private', backendRequired: true,
    steps: ['Create an account and get a phone number.', 'Copy Account SID and Auth Token (secret).', 'Send messages from your server only.'],
    env: [
      { name: 'TWILIO_ACCOUNT_SID', description: 'Account SID', public: false },
      { name: 'TWILIO_AUTH_TOKEN', description: 'Auth token — server only', public: false },
      { name: 'TWILIO_FROM_NUMBER', description: 'Your Twilio phone number', public: false },
    ],
  },
];

export const byIntegrationId = (id: string) => INTEGRATIONS.find((i) => i.id === id);

/** Detects which third-party services a description implies, picking one option per category. */
export function detectIntegrations(text: string, stack: StackId): string[] {
  const found: string[] = [];
  const cats = new Set<string>();
  // explicit provider mentions first
  for (const i of INTEGRATIONS) {
    if (new RegExp(`\\b${i.name.split(/[\s(]/)[0]}\\b`, 'i').test(text) && i.keywords.test(text)) { found.push(i.id); cats.add(i.category); }
  }
  for (const i of INTEGRATIONS) {
    if (cats.has(i.category) || !i.keywords.test(text)) continue;
    const options = INTEGRATIONS.filter((o) => o.category === i.category && o.keywords.test(text));
    const preferred = options.find((o) => o.preferredFor?.includes(stack)) ?? options[0];
    if (i.category === 'Authentication' && stack === 'django') { cats.add(i.category); continue; } // Django has built-in auth
    found.push(preferred.id);
    cats.add(i.category);
  }
  return found;
}

export function integrationEnv(ids: string[]): EnvVar[] {
  const out: EnvVar[] = [];
  for (const id of ids) for (const e of byIntegrationId(id)?.env ?? []) if (!out.some((o) => o.name === e.name)) out.push(e);
  return out;
}
