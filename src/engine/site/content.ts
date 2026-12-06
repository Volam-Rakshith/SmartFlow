// Real starting content for generated sites. Portfolios are built from the person's own words
// (see profile.ts); other sites get copy written for their kind of business (a bakery gets cakes
// and opening-hours questions, a gym gets classes and plans) using the name and town from the
// description. Contact details are only shown when the description actually contains them.
import type { Section, SiteItem } from './model';
import { newSection } from './model';
import type { Profile } from './profile';
import { describeBuild, hasProfileFacts } from './profile';

// ---------------------------------------------------------------------------------------------
// Portfolio

const listJoin = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const lower1 = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^[A-Z]{2}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const VALUE_TEXT: Record<string, string> = {
  clean: 'Readable, well-organised code and tidy interfaces.',
  'user-friendly': 'Simple to use, clear to understand, works on every screen.',
  'production-ready': 'Tested, reliable and ready for real users — not just a demo.',
  fast: 'Quick to load and quick to respond.',
  secure: 'Built with safe defaults and careful handling of data.',
  scalable: 'Designed to keep working as it grows.',
  accessible: 'Usable by everyone, including keyboard and screen-reader users.',
  responsive: 'Looks right on phones, tablets and desktops.',
  modern: 'Up-to-date tools and a fresh, clean look.',
  simple: 'No clutter — just what is needed.',
};

/** "Diploma Engineering student from Hyderabad · Creator of VR-Developments" */
export function portfolioTagline(p: Profile): string {
  const first = [p.role, p.location && `${p.role ? 'from' : 'Based in'} ${p.location}`].filter(Boolean).join(' ');
  const venture = p.ventures[0] ? `${p.ventures[0].relation} of ${p.ventures[0].name}` : '';
  const out = [first, venture].filter(Boolean).join(' · ');
  if (out) return out;
  if (p.builds.length) return `I build ${listJoin(p.builds.slice(0, 3).map(lower1))}.`;
  return 'Welcome to my portfolio.';
}

function whatIBuild(p: Profile): SiteItem[] {
  return p.builds.map((b) => { const d = describeBuild(b); return { title: b, text: d.text || `Projects in ${lower1(b)}.`, extra: d.tag }; });
}

const SKILL_LABEL: Record<string, string> = { AI: 'AI applications', Web: 'Web development', Mobile: 'Mobile apps', Automation: 'Automation', Games: 'Game development', Design: 'UI design', Desktop: 'Desktop apps', Data: 'Data & dashboards', Cloud: 'Cloud' };

function skillItems(p: Profile): SiteItem[] {
  const items: SiteItem[] = [];
  const seen = new Set<string>();
  const add = (title: string, group: string, text = '') => { const k = title.toLowerCase(); if (!title || seen.has(k)) return; seen.add(k); items.push({ title, text, extra: group }); };
  for (const b of p.builds) { const d = describeBuild(b); add(SKILL_LABEL[d.tag] ?? b, 'Building', b); }
  const learning = new Set(p.learning.map((l) => l.toLowerCase()));
  for (const s of p.skills) if (!learning.has(s.toLowerCase())) add(s, 'Tools & technologies');
  for (const v of p.values) add(v, 'How I work', VALUE_TEXT[v.toLowerCase()] ?? '');
  for (const l of p.learning) add(l, 'Currently learning');
  return items;
}

function timelineItems(p: Profile): SiteItem[] {
  const items: SiteItem[] = [];
  if (p.born) items.push({ title: p.location ? `Born — ${p.location}` : 'Born', text: '', extra: p.born });
  if (p.role) items.push({ title: p.role, text: p.location ? `Studying and building projects in ${p.location}.` : 'Studying and building projects.', extra: 'Now' });
  for (const v of p.ventures) items.push({ title: `${v.relation} of ${v.name}`, text: p.builds.length ? `Building ${listJoin(p.builds.map(lower1))}.` : '', extra: 'Now' });
  for (const l of p.learning.slice(0, 3)) items.push({ title: `Learning ${l}`, text: 'Expanding my skills with hands-on practice.', extra: 'Next' });
  return items;
}

function projectItems(p: Profile): SiteItem[] {
  if (p.projects.length) return p.projects.map((x) => ({ title: x.title, text: x.text || 'Details coming soon.', extra: x.tag }));
  const items: SiteItem[] = [];
  for (const v of p.ventures) items.push({ title: v.name, text: p.builds.length ? `My ${v.relation === 'Works at' || v.relation === 'Intern' ? 'workplace' : 'software brand'} — ${listJoin(p.builds.map(lower1))}.` : `${v.relation} of ${v.name}.`, extra: v.relation === 'Works at' || v.relation === 'Intern' ? 'Work' : 'Brand' });
  for (const b of p.builds) { const d = describeBuild(b); items.push({ title: b, text: d.text || `Projects in ${lower1(b)}.`, extra: d.tag }); }
  return items;
}

/** Contact cards that only use real details from the description. */
function contactItems(email: string, phone: string, location: string, links: Array<{ label: string; url: string }>): SiteItem[] {
  const items: SiteItem[] = [];
  if (email) items.push({ title: 'Email', text: email, extra: '' });
  if (phone) items.push({ title: 'Phone', text: phone, extra: '' });
  for (const l of links) items.push({ title: l.label, text: l.url, extra: '' });
  if (location) items.push({ title: 'Location', text: location, extra: '' });
  return items;
}

/** Pages for a portfolio, given what the person wrote. */
export function portfolioPages(p: Profile): string[] {
  // Nothing about the person yet: the standard portfolio layout (the builder asks for the details).
  if (!hasProfileFacts(p)) return ['Home', 'Projects', 'Skills', 'Contact'];
  const pages = ['Home'];
  if (p.about.split(/\s+/).length > 12 || timelineItems(p).length >= 2) pages.push('About');
  pages.push('Projects');
  if (skillItems(p).length) pages.push('Skills');
  pages.push('Contact');
  return pages;
}

/** Sections for one portfolio page, or null when the page name isn't a portfolio page. */
export function portfolioSections(page: string, p: Profile, site: string): Section[] | null {
  const name = p.name || site;
  if (/^(home|landing|welcome|main|start)$/i.test(page)) {
    const out = [newSection('hero', { heading: p.name ? `Hi, I'm ${p.name.split(' ')[0]}` : name, text: portfolioTagline(p) })];
    const build = whatIBuild(p);
    if (build.length) out.push(newSection('cards', { heading: 'What I build', items: build }));
    else if (p.values.length) out.push(newSection('cards', { heading: 'How I work', items: p.values.map((v) => ({ title: v, text: VALUE_TEXT[v.toLowerCase()] ?? '', extra: '' })) }));
    return out;
  }
  if (/about|story|who|bio/i.test(page)) {
    const out: Section[] = [];
    out.push(newSection('text', { heading: 'About me', text: p.about || `${name} — ${portfolioTagline(p)}` }));
    const tl = timelineItems(p);
    if (tl.length >= 2) out.push(newSection('timeline', { heading: 'My journey', items: tl }));
    return out;
  }
  if (/projects?|work|portfolio|case\s+stud/i.test(page)) {
    const items = projectItems(p);
    return [newSection('cards', { heading: 'Projects', text: p.ventures[0] ? `What I work on at ${p.ventures[0].name}.` : '', items: items.length ? items : [{ title: 'My first project', text: 'Describe a project you are proud of — what it does and what you used to build it.', extra: '' }] })];
  }
  if (/skills?|expertise|tech|stack|tools/i.test(page)) {
    const items = skillItems(p);
    return [newSection('skills', { heading: 'Skills', text: p.learning.length ? `Always learning — right now: ${listJoin(p.learning)}.` : '', items: items.length ? items : [{ title: 'Add a skill', text: 'Edit this section to list what you are good at.', extra: 'Skills' }] })];
  }
  if (/contact|reach|hire|connect/i.test(page)) {
    const out: Section[] = [newSection('form', {
      heading: 'Send me a message',
      text: 'Have a project in mind or just want to say hi? Leave a message.',
      fields: [{ label: 'Name', type: 'text', required: true }, { label: 'Email', type: 'email', required: true }, { label: 'Message', type: 'textarea', required: true }],
      submitLabel: 'Send', successMessage: 'Thanks! Your message has been saved.',
    })];
    const items = contactItems(p.email, p.phone, p.location, p.links);
    if (items.length) out.push(newSection('contact', { heading: 'Find me', items }));
    return out;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Businesses

export interface Business {
  kind: 'bakery' | 'cafe' | 'restaurant' | 'shop' | 'gym' | 'school' | 'agency' | 'event' | 'blog' | 'clinic' | 'salon' | 'general';
  /** What the business is ("bakery", "café") for sentences. */
  noun: string;
  location: string;
  email: string;
  phone: string;
  address: string;
}

const KINDS: Array<[RegExp, Business['kind'], string]> = [
  [/\b(bakery|bakes?|cakes?|pastr(?:y|ies)|cupcakes?)\b/i, 'bakery', 'bakery'],
  [/\b(caf[eé]|coffee|tea\s+(?:house|shop))\b/i, 'cafe', 'café'],
  [/\b(restaurant|food|pizza|biryani|kitchen|dhaba|diner|bistro)\b/i, 'restaurant', 'restaurant'],
  [/\b(gym|fitness|yoga|workout|crossfit)\b/i, 'gym', 'gym'],
  [/\b(school|college|academy|courses?|tuition|coaching|classes)\b/i, 'school', 'academy'],
  [/\b(clinic|doctor|dental|dentist|hospital|physio)\b/i, 'clinic', 'clinic'],
  [/\b(salon|spa|barber|beauty|parlou?r)\b/i, 'salon', 'salon'],
  [/\b(shop|store|e-?commerce|boutique|sell|products)\b/i, 'shop', 'shop'],
  [/\b(event|wedding|conference|party|fest|meetup)\b/i, 'event', 'event'],
  [/\b(blog|articles?|news|journal)\b/i, 'blog', 'blog'],
  [/\b(agency|company|business|startup|services?|consult\w*|studio)\b/i, 'agency', 'studio'],
];

/** "my bakery Sweet Crumbs", "called Sweet Crumbs", "for Sweet Crumbs Bakery" → the business name, or ''. */
export function businessName(text: string): string {
  const N = "([A-Z][\\w'&.-]*(?:\\s+(?:&\\s+)?[A-Z][\\w'&.-]*){0,3})";
  const res = [
    new RegExp(`\\b(?:called|named|name\\s+is)\\s+["“']?${N}`),
    new RegExp(`\\bmy\\s+(?:[a-z]+\\s+)?(?:bakery|caf[eé]|restaurant|shop|store|gym|studio|salon|clinic|academy|school|agency|company|business|startup|blog|boutique)\\s+["“']?${N}`),
    new RegExp(`\\b(?:website|site|page|app)\\s+for\\s+["“']?${N}`),
  ];
  for (const re of res) {
    const m = re.exec(text);
    if (m && !/^(?:I|In|At|With|And|The|A|My|Hyderabad)$/.test(m[1])) return m[1].replace(/[.,]+$/, '').replace(/\s+(?:In|At|With|And|The)$/, '').trim();
  }
  return '';
}

export function detectBusiness(text: string): Business {
  const k = KINDS.find(([re]) => re.test(text));
  const loc = /\b(?:in|at|from|based\s+in|located\s+in)\s+([A-Z][a-zA-Z]+(?:[\s,]+[A-Z][a-zA-Z]+){0,2})/.exec(text);
  const email = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/.exec(text)?.[0] ?? '';
  const phone = /(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9,12}\d/.exec(text)?.[0]?.trim() ?? '';
  const address = /\baddress\s*(?:is|:|-)\s*([^\n.]{5,120})/i.exec(text)?.[1]?.trim() ?? '';
  return { kind: k?.[1] ?? 'general', noun: k?.[2] ?? 'business', location: loc?.[1]?.replace(/\s*,\s*/g, ', ') ?? '', email, phone, address };
}

const it = (title: string, text: string, extra = ''): SiteItem => ({ title, text, extra });
const where = (b: Business) => (b.location ? ` in ${b.location}` : '');

interface Copy { hero: string; highlights: SiteItem[]; offerHeading: string; offers: SiteItem[]; about: string; faq: SiteItem[]; pricing?: SiteItem[] }

function copyFor(site: string, b: Business): Copy {
  const w = where(b);
  switch (b.kind) {
    case 'bakery': return {
      hero: `Freshly baked cakes, breads and pastries${w} — made every morning.`,
      highlights: [it('Baked fresh daily', 'Everything comes out of our ovens the same morning.'), it('Custom cakes', 'Birthdays, weddings and celebrations — designed with you.'), it('Quality ingredients', 'Real butter, fresh fruit and no shortcuts.')],
      offerHeading: 'Our menu',
      offers: [it('Chocolate truffle cake', 'Rich, moist and layered with dark chocolate ganache.', '₹650'), it('Butter croissant', 'Flaky, golden and baked every morning.', '₹90'), it('Red velvet cupcake', 'Soft sponge with cream-cheese frosting.', '₹120'), it('Whole-wheat bread', 'Hearty and wholesome — sliced to order.', '₹80'), it('Fruit tart', 'Crisp pastry with custard and seasonal fruit.', '₹150'), it('Custom celebration cake', 'Tell us the theme — we design it with you.', 'From ₹1,200')],
      about: `${site} is a neighbourhood ${b.noun}${w}. We bake in small batches every day so everything you take home is fresh.\n\nFrom morning bread to custom celebration cakes, every order is made with care and quality ingredients.`,
      faq: [it('Do you take custom cake orders?', 'Yes — order at least 2 days ahead and tell us the size, flavour and theme.'), it('Do you have eggless options?', 'Most of our cakes and cupcakes can be made eggless on request.'), it('Do you deliver?', 'We deliver nearby; ask when you place your order.')],
    };
    case 'cafe': return {
      hero: `Good coffee, fresh food and a cosy place to sit${w}.`,
      highlights: [it('Freshly brewed', 'Coffee made to order from freshly ground beans.'), it('All-day menu', 'Breakfast, sandwiches and snacks whenever you drop in.'), it('Free Wi-Fi', 'A calm spot to work, read or catch up with friends.')],
      offerHeading: 'Our menu',
      offers: [it('Cappuccino', 'Espresso with silky steamed milk.', '₹160'), it('Cold coffee', 'Chilled, creamy and lightly sweet.', '₹180'), it('Masala chai', 'Brewed with ginger and spices.', '₹90'), it('Grilled sandwich', 'Cheese, vegetables and house chutney.', '₹190'), it('Blueberry muffin', 'Baked fresh every morning.', '₹130'), it('Pasta of the day', 'Ask what the kitchen is making today.', '₹260')],
      about: `${site} is a ${b.noun}${w} for slow mornings and good conversations.\n\nWe brew every cup to order and keep the menu simple, fresh and affordable.`,
      faq: [it('Do you have Wi-Fi?', 'Yes, free Wi-Fi for all guests.'), it('Can I book a table?', 'Walk-ins are welcome; for groups, send us a message first.'), it('Do you have vegan options?', 'Plant-based milk and several vegan dishes are available.')],
    };
    case 'restaurant': return {
      hero: `Delicious food made fresh${w}. Dine in, take away or book a table.`,
      highlights: [it('Fresh ingredients', 'Cooked to order with fresh, local produce.'), it('Family friendly', 'Comfortable seating for families and groups.'), it('Takeaway', 'Order ahead and pick up hot, packed food.')],
      offerHeading: 'Our menu',
      offers: [it('Chef’s special biryani', 'Fragrant basmati rice slow-cooked with spices.', '₹320'), it('Paneer tikka', 'Char-grilled cottage cheese with mint chutney.', '₹260'), it('Butter naan', 'Soft, buttery and straight from the tandoor.', '₹60'), it('Dal makhani', 'Black lentils simmered overnight.', '₹220'), it('Veg thali', 'A full meal with the dishes of the day.', '₹280'), it('Gulab jamun', 'Warm and soaked in rose syrup.', '₹110')],
      about: `${site} is a ${b.noun}${w} serving freshly cooked food in a warm, friendly setting.\n\nEvery dish is made to order — come hungry and bring your family.`,
      faq: [it('Do I need to book?', 'Walk-ins are welcome; booking is recommended for weekends and groups.'), it('Do you have vegetarian dishes?', 'Yes — a large part of our menu is vegetarian.'), it('Do you offer takeaway?', 'Yes, call or message us to order ahead.')],
    };
    case 'gym': return {
      hero: `Get stronger, fitter and healthier${w} — with coaches who care.`,
      highlights: [it('Expert trainers', 'Certified coaches who build a plan around you.'), it('Modern equipment', 'Strength, cardio and functional training zones.'), it('Flexible timings', 'Open early mornings to late evenings.')],
      offerHeading: 'Classes',
      offers: [it('Strength training', 'Build muscle with guided weight sessions.', 'Mon · Wed · Fri'), it('HIIT', 'Short, intense workouts that burn calories.', 'Tue · Thu'), it('Yoga', 'Improve flexibility, balance and calm.', 'Daily, 7 am'), it('Personal training', 'One-to-one coaching with a tailored plan.', 'By appointment')],
      about: `${site} is a ${b.noun}${w} for every fitness level — from first-timers to athletes.\n\nOur trainers help you set goals, learn good technique and stay consistent.`,
      faq: [it('Is there a free trial?', 'Yes — your first session is free.'), it('Do I need experience?', 'Not at all. Trainers will show you everything step by step.'), it('What are the timings?', 'Open 6 am – 10 pm, Monday to Saturday.')],
      pricing: [it('Monthly', 'Full gym access\nLocker room', '₹1,499/mo'), it('Quarterly', 'Full gym access\nAll group classes\nDiet guidance', '₹3,999'), it('Personal training', '12 one-to-one sessions\nCustom plan\nProgress tracking', '₹6,999')],
    };
    case 'school': return {
      hero: `Learn with experienced teachers${w}. Small batches, real results.`,
      highlights: [it('Experienced faculty', 'Teachers who explain clearly and patiently.'), it('Small batches', 'Personal attention for every student.'), it('Regular tests', 'Track progress with weekly practice tests.')],
      offerHeading: 'Courses',
      offers: [it('Mathematics', 'Concepts, practice and exam preparation.', 'Grades 6–12'), it('Science', 'Physics, chemistry and biology with experiments.', 'Grades 6–12'), it('English', 'Grammar, writing and spoken English.', 'All levels'), it('Coding for beginners', 'Learn programming by building small projects.', 'Ages 12+')],
      about: `${site} is an ${b.noun}${w} focused on clear teaching and steady progress.\n\nWe keep batches small so every student gets the attention they need.`,
      faq: [it('How do I enrol?', 'Fill in the form on the contact page and we will call you back.'), it('Is there a demo class?', 'Yes, the first class is a free demo.'), it('Are classes online or offline?', 'Both — choose what suits you.')],
      pricing: [it('Single subject', '3 classes a week\nWeekly tests', '₹2,000/mo'), it('Two subjects', '6 classes a week\nWeekly tests\nDoubt sessions', '₹3,600/mo'), it('All subjects', 'Full timetable\nMock exams\nParent meetings', '₹6,000/mo')],
    };
    case 'clinic': return {
      hero: `Caring, trusted healthcare${w}. Book your appointment today.`,
      highlights: [it('Experienced doctors', 'Qualified specialists who take time to listen.'), it('Short waiting times', 'Book ahead and be seen on time.'), it('Clean & safe', 'Strict hygiene in every room.')],
      offerHeading: 'Services',
      offers: [it('General consultation', 'Check-ups, advice and treatment.'), it('Preventive health check', 'Tests and a full report with guidance.'), it('Follow-up care', 'Ongoing support after treatment.')],
      about: `${site} is a ${b.noun}${w} providing friendly, professional care for the whole family.`,
      faq: [it('Do I need an appointment?', 'Appointments are recommended; walk-ins are seen when possible.'), it('What should I bring?', 'Any previous prescriptions and reports.'), it('What are your hours?', 'Monday to Saturday, 9 am – 8 pm.')],
    };
    case 'salon': return {
      hero: `Look and feel your best${w}. Walk in or book a slot.`,
      highlights: [it('Skilled stylists', 'Trained professionals who listen to what you want.'), it('Quality products', 'Gentle, trusted brands for hair and skin.'), it('Relaxing space', 'A calm, clean place to unwind.')],
      offerHeading: 'Services',
      offers: [it('Haircut & styling', 'Cut, wash and blow-dry.', 'From ₹400'), it('Hair colour', 'Global colour, highlights or touch-ups.', 'From ₹1,500'), it('Facial', 'Deep-cleansing and glow treatments.', 'From ₹900'), it('Manicure & pedicure', 'Clean, shape and polish.', 'From ₹700')],
      about: `${site} is a ${b.noun}${w} where every visit feels like a treat.`,
      faq: [it('Do I need to book?', 'Booking is recommended, especially at weekends.'), it('Which products do you use?', 'Professional, skin-friendly brands.'), it('Do you offer bridal packages?', 'Yes — send us a message for details.')],
    };
    case 'shop': return {
      hero: `Quality products at fair prices${w}. Browse our latest collection.`,
      highlights: [it('Carefully chosen', 'Every product is checked for quality.'), it('Fair prices', 'Honest pricing with regular offers.'), it('Easy returns', 'Not happy? Return it within 7 days.')],
      offerHeading: 'Products',
      offers: [it('Bestseller', 'Our most-loved product — a customer favourite.', '₹999'), it('New arrival', 'Just in this week.', '₹1,299'), it('Gift set', 'A ready-to-gift bundle for any occasion.', '₹1,499'), it('Everyday essential', 'Simple, useful and great value.', '₹499')],
      about: `${site} is a ${b.noun}${w} offering carefully selected products and friendly service.`,
      faq: [it('How do I order?', 'Send us a message or visit the store.'), it('Do you deliver?', 'Yes — delivery charges depend on your location.'), it('What is your return policy?', 'Unused items can be returned within 7 days.')],
      pricing: undefined,
    };
    case 'event': return {
      hero: `Join us${w} — everything you need to know is right here.`,
      highlights: [it('When', 'Date and time are on the schedule page.'), it('Where', b.location ? `${b.location}.` : 'Venue details are on the schedule page.'), it('RSVP', 'Let us know you are coming.')],
      offerHeading: 'Highlights',
      offers: [it('Welcome', 'Arrive, meet everyone and settle in.'), it('Main programme', 'The main part of the event.'), it('Dinner & celebrations', 'Food, music and good company.')],
      about: `${site}${w}. We can’t wait to see you there!`,
      faq: [it('Is there parking?', 'Yes, parking is available at the venue.'), it('Can I bring a guest?', 'Please mention guests in your RSVP.'), it('What should I wear?', 'Smart casual.')],
    };
    case 'blog': return {
      hero: 'Stories, ideas and notes — new posts every week.',
      highlights: [it('Latest posts', 'Fresh writing on the topics I care about.'), it('Easy to read', 'Short, clear and to the point.'), it('Stay in touch', 'Send a message any time.')],
      offerHeading: 'Featured posts',
      offers: [it('Welcome to the blog', 'Why I started writing and what to expect.', 'Intro'), it('Lessons learned this year', 'A few things I wish I had known earlier.', 'Life'), it('My favourite tools', 'The apps and habits that help me every day.', 'Tips')],
      about: `${site} is a place to share ideas, lessons and stories.`,
      faq: [it('How often do you post?', 'Usually once a week.'), it('Can I suggest a topic?', 'Yes — use the contact form.'), it('Can I share your posts?', 'Of course, with a link back.')],
    };
    case 'agency': return {
      hero: `We help businesses grow${w} — with clear strategy and great work.`,
      highlights: [it('Clear process', 'You always know what happens next.'), it('On time', 'Realistic plans and dependable delivery.'), it('Real results', 'Work that is measured by your goals.')],
      offerHeading: 'Services',
      offers: [it('Websites', 'Fast, modern websites that bring in customers.'), it('Branding', 'Logos, colours and a voice people remember.'), it('Digital marketing', 'Social media, search and ads that work.'), it('Consulting', 'Honest advice to help you decide what to do next.')],
      about: `${site} is a ${b.noun}${w}. We work closely with every client to understand their goals and deliver work that makes a difference.`,
      faq: [it('How do we start?', 'Send us a message — we will set up a free call.'), it('How long does a project take?', 'Most projects take 2–6 weeks.'), it('How much does it cost?', 'It depends on the scope; we always quote upfront.')],
      pricing: [it('Starter', 'One-page website\nBasic SEO', '₹9,999'), it('Business', 'Up to 6 pages\nContact form\nSEO setup', '₹24,999'), it('Growth', 'Website + branding\nMonthly marketing support', '₹49,999')],
    };
    default: return {
      hero: `Welcome to ${site}${w}.`,
      highlights: [it('What we do', `${site} — a short summary of what you offer.`), it('Why choose us', 'The main reason people pick you.'), it('Get in touch', 'Questions? We are happy to help.')],
      offerHeading: 'What we offer',
      offers: [it('Main service', 'What it is and who it is for.'), it('Second service', 'The problem it solves.'), it('Third service', 'What makes it different.')],
      about: `${site}${w}. Tell visitors who you are, what you do and why it matters.`,
      faq: [it('How do I get started?', 'Send us a message using the contact page.'), it('Where are you located?', b.location || 'See the contact page.'), it('How can I contact you?', 'Use the form on the contact page.')],
    };
  }
}

/** Real starting content for a business site section, or null to let the caller use its default. */
export function businessSection(type: Section['type'], page: string, site: string, b: Business): Section | null {
  const c = copyFor(site, b);
  const home = /^(home|landing|welcome|main|start)$/i.test(page);
  switch (type) {
    case 'hero': return newSection('hero', { heading: home ? site : page, text: home ? c.hero : `${page} at ${site}.` });
    case 'text': return newSection('text', { heading: /about|story|who/i.test(page) ? `About ${site}` : page, text: /about|story|who/i.test(page) || home ? c.about : `${page} at ${site}${where(b)}.` });
    case 'cards': {
      const offer = /menu|food|dish|product|shop|store|price|service|class|course|programme|program|treatment|post|highlight/i.test(page) && !home;
      return newSection('cards', { heading: offer ? (/menu/i.test(page) ? 'Our menu' : page) : home ? 'Why choose us' : page, items: offer ? c.offers : c.highlights });
    }
    case 'faq': return newSection('faq', { heading: 'Frequently asked questions', items: c.faq });
    case 'pricing': return c.pricing ? newSection('pricing', { heading: 'Pricing', items: c.pricing }) : null;
    case 'contact': {
      const items = contactItems(b.email, b.phone, b.address || b.location, []);
      return items.length ? newSection('contact', { heading: 'Contact details', items }) : null;
    }
    default: return null;
  }
}
