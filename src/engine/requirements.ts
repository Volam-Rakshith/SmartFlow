// Requirement analysis + technology recommendation (deterministic, rule-based).
// Used by the New Project wizard and by the built-in (non-AI) assistant.

import { extractProfile, isPersonalSite } from './site/profile';
import type { StackId } from './stacks';
import { STACKS } from './stacks';
import { detectIntegrations } from './integrations';
import { toIdent, toPascal } from './expr';

export type FieldType = 'text' | 'number' | 'date' | 'email' | 'boolean';
export interface FieldDef { name: string; label: string; type: FieldType; required?: boolean }
export interface EntityDef { name: string; plural: string; fields: FieldDef[] }

export type AppType = 'static-site' | 'interactive-web' | 'complex-frontend' | 'script' | 'python-web';

export interface Requirements {
  title: string;
  summary: string;
  appType: AppType;
  features: string[];
  entities: EntityDef[];
  reports: boolean;
  integrations: string[];
  stack: StackId;
  stackReason: string;
}

interface Feature { name: string; keywords: RegExp; entity?: string; reports?: boolean }
interface Domain { id: string; title: string; keywords: RegExp; appType: AppType; features: Feature[]; entities: Record<string, string> }

// Entity shorthand: "Field:type, Field2:type"  (type defaults to text; * = required)
const D = (id: string, title: string, keywords: RegExp, appType: AppType, features: Feature[], entities: Record<string, string>): Domain => ({ id, title, keywords, appType, features, entities });
const REPORTS: Feature = { name: 'Reports', keywords: /\breports?|statistics|analytics|summary|dashboard\b/i, reports: true };

export const DOMAINS: Domain[] = [
  D('student', 'Student Management', /\b(students?|school|college|classroom|pupils?|teachers?)\b/i, 'interactive-web', [
    { name: 'Student registration', keywords: /\b(registration|register|enrol|student\s+records?|profiles?)\b/i, entity: 'Student' },
    { name: 'Attendance tracking', keywords: /\battendance\b/i, entity: 'Attendance' },
    { name: 'Marks management', keywords: /\b(marks?|grades?|scores?|results?|exams?)\b/i, entity: 'Mark' },
    REPORTS,
  ], { Student: 'Name*, Roll number*, Email:email, Class', Attendance: 'Student name*, Date:date*, Present:boolean', Mark: 'Student name*, Subject*, Score:number*' }),
  D('library', 'Library Management', /\b(library|books?|librarian)\b/i, 'interactive-web', [
    { name: 'Book catalogue', keywords: /\b(books?|catalog(?:ue)?)\b/i, entity: 'Book' },
    { name: 'Member management', keywords: /\b(members?|borrowers?)\b/i, entity: 'Member' },
    { name: 'Loans and returns', keywords: /\b(loans?|borrow|issue|returns?|lend)\b/i, entity: 'Loan' },
    REPORTS,
  ], { Book: 'Title*, Author*, ISBN, Copies:number', Member: 'Name*, Email:email, Phone', Loan: 'Book title*, Member name*, Borrowed on:date*, Returned:boolean' }),
  D('inventory', 'Inventory Management', /\b(inventory|stock|warehouse|products?|items?\s+in\s+stock)\b/i, 'interactive-web', [
    { name: 'Product catalogue', keywords: /\b(products?|items?|catalog(?:ue)?)\b/i, entity: 'Product' },
    { name: 'Supplier management', keywords: /\bsuppliers?|vendors?\b/i, entity: 'Supplier' },
    { name: 'Stock movements', keywords: /\b(stock\s+(?:in|out|movements?)|restock|movements?)\b/i, entity: 'Movement' },
    REPORTS,
  ], { Product: 'Name*, SKU, Price:number, Quantity:number*', Supplier: 'Name*, Email:email, Phone', Movement: 'Product name*, Quantity:number*, Date:date, Type' }),
  D('tasks', 'Task Manager', /\b(to-?do|tasks?|checklist|kanban)\b/i, 'interactive-web', [
    { name: 'Task list', keywords: /\b(tasks?|to-?dos?)\b/i, entity: 'Task' },
    { name: 'Projects / categories', keywords: /\b(projects?|categories|lists)\b/i, entity: 'Category' },
    REPORTS,
  ], { Task: 'Title*, Due date:date, Priority, Done:boolean', Category: 'Name*, Description' }),
  D('expenses', 'Expense Tracker', /\b(expenses?|budget|spending|finance|income|money)\b/i, 'interactive-web', [
    { name: 'Expense records', keywords: /\b(expenses?|spending)\b/i, entity: 'Expense' },
    { name: 'Income records', keywords: /\bincome|salary|earnings\b/i, entity: 'Income' },
    { name: 'Budgets', keywords: /\bbudgets?\b/i, entity: 'Budget' },
    REPORTS,
  ], { Expense: 'Description*, Amount:number*, Date:date*, Category', Income: 'Source*, Amount:number*, Date:date*', Budget: 'Category*, Limit:number*' }),
  D('clinic', 'Clinic Management', /\b(hospital|clinic|patients?|doctors?|appointments?)\b/i, 'interactive-web', [
    { name: 'Patient records', keywords: /\bpatients?\b/i, entity: 'Patient' },
    { name: 'Appointments', keywords: /\bappointments?|bookings?\b/i, entity: 'Appointment' },
    { name: 'Doctor directory', keywords: /\bdoctors?|staff\b/i, entity: 'Doctor' },
    REPORTS,
  ], { Patient: 'Name*, Age:number, Phone, Email:email', Appointment: 'Patient name*, Doctor name*, Date:date*, Notes', Doctor: 'Name*, Specialty, Phone' }),
  D('restaurant', 'Restaurant Management', /\b(restaurant|cafe|menu|food\s+orders?|dishes)\b/i, 'interactive-web', [
    { name: 'Menu management', keywords: /\bmenu|dishes|food\b/i, entity: 'MenuItem' },
    { name: 'Orders', keywords: /\borders?\b/i, entity: 'Order' },
    { name: 'Table reservations', keywords: /\breservations?|tables?|bookings?\b/i, entity: 'Reservation' },
    REPORTS,
  ], { MenuItem: 'Name*, Price:number*, Category, Available:boolean', Order: 'Customer name*, Items*, Total:number, Date:date', Reservation: 'Name*, Party size:number*, Date:date*, Phone' }),
  D('employees', 'Employee Management', /\b(employees?|staff|hr|human\s+resources|payroll|workers?)\b/i, 'interactive-web', [
    { name: 'Employee records', keywords: /\bemployees?|staff\b/i, entity: 'Employee' },
    { name: 'Leave requests', keywords: /\bleaves?|holidays?|time\s+off\b/i, entity: 'LeaveRequest' },
    { name: 'Departments', keywords: /\bdepartments?\b/i, entity: 'Department' },
    REPORTS,
  ], { Employee: 'Name*, Email:email, Department, Salary:number, Joined on:date', LeaveRequest: 'Employee name*, From:date*, To:date*, Approved:boolean', Department: 'Name*, Manager' }),
  D('contacts', 'Contact Manager', /\b(contacts?|address\s+book|crm|customers?|clients?|leads?)\b/i, 'interactive-web', [
    { name: 'Contacts', keywords: /\bcontacts?|customers?|clients?|leads?\b/i, entity: 'Contact' },
    { name: 'Companies', keywords: /\bcompan(?:y|ies)|organi[sz]ations?\b/i, entity: 'Company' },
    { name: 'Notes / interactions', keywords: /\bnotes?|interactions?|follow-?ups?\b/i, entity: 'Note' },
  ], { Contact: 'Name*, Email:email, Phone, Company', Company: 'Name*, Website, Industry', Note: 'Contact name*, Date:date, Text*' }),
  D('events', 'Event Management', /\b(events?|conference|workshop|registrations?|tickets?)\b/i, 'interactive-web', [
    { name: 'Events', keywords: /\bevents?|conference|workshop\b/i, entity: 'Event' },
    { name: 'Attendee registration', keywords: /\battendees?|registrations?|participants?|tickets?\b/i, entity: 'Attendee' },
    REPORTS,
  ], { Event: 'Title*, Date:date*, Venue, Capacity:number', Attendee: 'Name*, Email:email*, Event title*' }),
  D('blog', 'Blog', /\b(blog|articles?|posts?)\b/i, 'interactive-web', [
    { name: 'Posts', keywords: /\bposts?|articles?\b/i, entity: 'Post' },
    { name: 'Comments', keywords: /\bcomments?\b/i, entity: 'Comment' },
    { name: 'Categories', keywords: /\bcategor(?:y|ies)|tags?\b/i, entity: 'Category' },
  ], { Post: 'Title*, Author, Published on:date, Body*', Comment: 'Post title*, Name*, Text*', Category: 'Name*' }),
  D('shop', 'Online Store', /\b(e-?commerce|online\s+(?:store|shop)|shop|store|cart|sell)\b/i, 'interactive-web', [
    { name: 'Product catalogue', keywords: /\bproducts?|catalog(?:ue)?|items?\b/i, entity: 'Product' },
    { name: 'Orders', keywords: /\borders?|cart|checkout\b/i, entity: 'Order' },
    { name: 'Customers', keywords: /\bcustomers?|users?\b/i, entity: 'Customer' },
    REPORTS,
  ], { Product: 'Name*, Price:number*, Stock:number, Description', Order: 'Customer name*, Product name*, Quantity:number*, Date:date', Customer: 'Name*, Email:email*, Address' }),
  D('portfolio', 'Portfolio Website', /\b(portfolio|personal\s+(?:website|site|page)|resume|cv|landing\s+page|brochure)\b/i, 'static-site', [
    { name: 'Projects showcase', keywords: /\bprojects?|work|gallery\b/i, entity: 'Project' },
    { name: 'Skills', keywords: /\bskills?\b/i, entity: 'Skill' },
  ], { Project: 'Title*, Description, Link', Skill: 'Name*, Level' }),
  D('quiz', 'Quiz App', /\b(quiz|trivia|questions?\s+and\s+answers?|test\s+app)\b/i, 'interactive-web', [
    { name: 'Question bank', keywords: /\bquestions?\b/i, entity: 'Question' },
    { name: 'Results', keywords: /\bresults?|scores?\b/i, entity: 'Result' },
  ], { Question: 'Question*, Answer*, Points:number', Result: 'Player*, Score:number*, Date:date' }),
];

function parseEntity(name: string, spec: string): EntityDef {
  const fields: FieldDef[] = spec.split(',').map((raw) => {
    const [labelRaw, typeRaw] = raw.trim().split(':');
    const required = labelRaw.endsWith('*') || (typeRaw ?? '').endsWith('*');
    const label = labelRaw.replace('*', '').trim();
    const type = ((typeRaw ?? 'text').replace('*', '').trim() || 'text') as FieldType;
    return { name: toIdent(label), label, type, required };
  });
  return { name, plural: pluralise(name), fields };
}

export function pluralise(word: string) {
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + 'es';
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  return word + 's';
}

export interface UnsupportedTech { tech: string; suggestion: StackId; note: string }
const UNSUPPORTED: Array<{ re: RegExp; tech: string; suggestion: StackId; note: string }> = [
  { re: /\bvue(?:\.?js)?\b/i, tech: 'Vue', suggestion: 'react', note: 'React is the closest supported option for interactive frontends.' },
  { re: /\bangular\b/i, tech: 'Angular', suggestion: 'react-ts', note: 'React + TypeScript is the closest supported option.' },
  { re: /\bsvelte(?:kit)?\b/i, tech: 'Svelte', suggestion: 'react', note: 'React is the closest supported option.' },
  { re: /\bnext\.?js\b|\bnuxt\b/i, tech: 'Next.js / Nuxt', suggestion: 'react', note: 'A Vite React app is supported; server rendering is not.' },
  { re: /\bphp\b|\blaravel\b|\bwordpress\b/i, tech: 'PHP', suggestion: 'flask', note: 'Flask or Django are the supported server-side options.' },
  { re: /\bruby\b|\brails\b/i, tech: 'Ruby / Rails', suggestion: 'django', note: 'Django is the closest supported full-stack framework.' },
  { re: /\bjava\b(?!\s*script)|\bspring\s*boot\b|\bkotlin\b/i, tech: 'Java / Kotlin', suggestion: 'typescript', note: 'TypeScript or Python are supported instead.' },
  { re: /\bc#|\.net\b|\basp\.net\b/i, tech: 'C# / .NET', suggestion: 'typescript', note: 'TypeScript or Python are supported instead.' },
  { re: /\bswift\b|\bios\s+app\b|\bflutter\b|\breact\s+native\b|\bnative\s+android\b/i, tech: 'Native mobile', suggestion: 'react', note: 'A responsive React web app works on phones; native mobile code generation is not supported.' },
  { re: /\bgolang\b|\bgo\s+lang\b|\brust\b|\bc\+\+|\bcpp\b/i, tech: 'Go / Rust / C++', suggestion: 'python', note: 'Python or TypeScript are supported instead.' },
];

export interface Analysis {
  text: string;
  title: string;
  domain?: Domain;
  appType: AppType;
  suggestedFeatures: string[];
  mentionedFeatures: string[];
  wantsAll: boolean;
  preferred?: StackId;
  unsupported?: UnsupportedTech;
  recommended: { stack: StackId; reason: string };
  integrations: string[];
  customEntities: string[];
  questions: string[];
  enoughInfo: boolean;
}

function detectPreference(t: string): StackId | undefined {
  const webContext = /\b(website|web\s*site|web\s*app|webpage|web\s+page|frontend|front-end|browser|site|page)\b/i.test(t);
  if (/\breact\b/i.test(t)) return /\b(typescript|ts|tsx)\b/i.test(t) ? 'react-ts' : 'react';
  if (/\bdjango\b/i.test(t)) return 'django';
  if (/\bflask\b/i.test(t)) return 'flask';
  if (/\b(typescript|ts)\b/i.test(t)) return 'typescript';
  if (/\b(html|css|vanilla\s+js|plain\s+javascript|static\s+(?:site|website|page))\b/i.test(t)) return 'html';
  if (/\b(node(?:\.?js)?)\b/i.test(t)) return 'javascript';
  if (/\b(javascript|js)\b/i.test(t)) return webContext ? 'html' : 'javascript';
  if (/\bpython\b/i.test(t)) return webContext ? 'flask' : 'python';
  return undefined;
}

function classifyAppType(t: string, domain?: Domain): AppType {
  if (/\b(script|automat\w*|cli|command[-\s]line|terminal|console\s+app|batch|scrap\w*|csv|excel\s+files?|convert\w*|calculator|algorithm|program\s+that)\b/i.test(t) && !/\b(website|web\s*app|webpage)\b/i.test(t)) return 'script';
  if (/\b(python|flask|django)\b/i.test(t) && /\b(website|web\s*app|web|server|backend|api|admin)\b/i.test(t)) return 'python-web';
  if (/\b(server|backend|multi-?user|shared\s+database|admin\s+panel|user\s+accounts?)\b/i.test(t) && /\bpython\b/i.test(t)) return 'python-web';
  if (/\b(complex|large|enterprise|scalable|type-?safe|many\s+pages|multi-?page\s+dashboard)\b/i.test(t)) return 'complex-frontend';
  if (/\b(static|portfolio|landing\s+page|brochure|personal\s+(?:website|site|page)|simple\s+(?:website|site|page)|informational)\b/i.test(t)) return 'static-site';
  if (domain) return domain.appType;
  if (/\b(website|web\s*app|webpage|app|application|dashboard|interactive|manage|management|tracker|portal|page|form|login|log-?in|sign-?up|register|screen)\b/i.test(t)) return 'interactive-web';
  return 'script';
}

const TYPE_TO_STACK: Record<AppType, { stack: StackId; reason: string }> = {
  'static-site': { stack: 'html', reason: 'A simple static website needs no framework — plain HTML, CSS and JavaScript load fast and host anywhere.' },
  'interactive-web': { stack: 'react', reason: 'React suits interactive apps with forms, lists and several screens, and builds to static files you can host for free.' },
  'complex-frontend': { stack: 'react-ts', reason: 'For a larger frontend, React with TypeScript catches mistakes early and keeps the code maintainable.' },
  script: { stack: 'python', reason: 'Python is concise and beginner-friendly for scripts, automation and data processing.' },
  'python-web': { stack: 'flask', reason: 'Flask is a lightweight Python web framework; choose Django if you want a built-in admin and authentication.' },
};

/** Analyses the user's description (all user messages joined). */
export function analyse(text: string): Analysis {
  const t = text.replace(/\s+/g, ' ').trim();
  // Intent first: "a portfolio website about me … I'm a student …" is a personal website, even when
  // the bio mentions words like "student" or "projects" more often than "portfolio".
  const personal = isPersonalSite(t);
  const domain = personal ? undefined : DOMAINS.map((d) => ({ d, hits: (t.match(new RegExp(d.keywords.source, 'gi')) ?? []).length })).filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits)[0]?.d;
  const appType = personal ? 'static-site' : classifyAppType(t, domain);
  // In a bio, "I know Python and React" are skills — only "build it in React" is a preference.
  const preferred = personal
    ? detectPreference(/\b(?:in|using|with|built\s+(?:with|in)|use)\s+(?:react(?:\s*(?:\+|and|with)?\s*(?:typescript|ts))?|html(?:\s*,?\s*css)?|plain\s+javascript|vanilla\s+js)\b/i.exec(t)?.[0] ?? '')
    : detectPreference(t);
  let unsupported: UnsupportedTech | undefined;
  for (const u of UNSUPPORTED) if (u.re.test(t)) { unsupported = { tech: u.tech, suggestion: u.suggestion, note: u.note }; break; }
  const wantsAll = /\b(all\s+(?:of\s+)?(?:them|those|these|features|of\s+it)|everything|all\s+the\s+(?:above|features)|the\s+full\s+set|yes,?\s+all)\b/i.test(t);
  const suggestedFeatures = domain ? domain.features.map((f) => f.name) : [];
  const mentionedFeatures = domain ? domain.features.filter((f) => f.keywords.test(t.replace(domain.keywords, ' '))).map((f) => f.name) : [];
  const recommendedBase = TYPE_TO_STACK[appType];
  const recommended = preferred
    ? { stack: preferred, reason: preferenceReason(preferred, appType) }
    : unsupported ? { stack: unsupported.suggestion, reason: `${unsupported.tech} is not supported yet. ${unsupported.note}` } : recommendedBase;
  const customEntities = domain || personal ? [] : extractEntities(t);
  const integrations = detectIntegrations(t, recommended.stack);
  const questions: string[] = [];
  const meaningful = personal || domain || customEntities.length || appType === 'script' && t.split(' ').length > 5;
  if (!meaningful) questions.push('What should the application do, and who will use it?');
  if (domain && !wantsAll && mentionedFeatures.length === 0) questions.push(`What features should it include? ${listJoin(suggestedFeatures)} — or something else?`);
  const title = personal ? (extractProfile(t).name || 'My Portfolio') : domain ? domain.title : titleFrom(t);
  return {
    text: t, title, domain, appType, suggestedFeatures, mentionedFeatures, wantsAll, preferred, unsupported, recommended, integrations, customEntities, questions,
    enoughInfo: questions.length === 0,
  };
}

function preferenceReason(stack: StackId, appType: AppType): string {
  const fit: Partial<Record<StackId, AppType[]>> = {
    react: ['interactive-web', 'complex-frontend'], 'react-ts': ['interactive-web', 'complex-frontend'], html: ['static-site', 'interactive-web'],
    python: ['script'], javascript: ['script'], typescript: ['script'], flask: ['python-web', 'interactive-web'], django: ['python-web', 'interactive-web'],
  };
  const name = STACKS[stack].name;
  if (fit[stack]?.includes(appType)) return `${name} is suitable for this kind of application.`;
  if (appType === 'script' && STACKS[stack].kind !== 'cli') return `${name} works, though a script might be simpler in Python — you chose ${name}, so I'll use it.`;
  if (STACKS[stack].kind === 'cli' && appType !== 'script') return `${name} generates a command-line program. For a website, React or HTML would be more typical — but I'll use your choice.`;
  return `Using ${name} as requested.`;
}

function extractEntities(t: string): string[] {
  const m = /\b(?:manage|track|store|record|keep\s+track\s+of|list\s+of|catalog(?:ue)?\s+of|organi[sz]e)\s+(?:my\s+|the\s+|our\s+)?([a-z][a-z ,]+?)(?:[.!?]|$|\s+(?:with|for|using|in|so|that|which|where)\b)/i.exec(t);
  if (!m) return [];
  return m[1].split(/\s*(?:,|\band\b)\s*/).map((s) => s.trim()).filter((s) => s && s.split(' ').length <= 3).slice(0, 5);
}

function titleFrom(t: string): string {
  const m = /\b(?:create|build|make|develop|write)\s+(?:a|an|me\s+a|my)?\s*(.+?)(?:[.!?,]|\s+(?:that|which|with|using|in)\b|$)/i.exec(t);
  const raw = (m?.[1] ?? t).split(' ').slice(0, 5).join(' ');
  return raw ? raw.replace(/\b\w/g, (c) => c.toUpperCase()) : 'New Project';
}

export function listJoin(items: string[]) {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' or ' + items[items.length - 1];
}

/** Builds full requirements from an analysis plus user overrides. */
export function buildRequirements(a: Analysis, opts: { features?: string[]; stack?: StackId; title?: string; summary?: string } = {}): Requirements {
  const stack = opts.stack ?? a.recommended.stack;
  const features = opts.features ?? (a.wantsAll || !a.mentionedFeatures.length ? a.suggestedFeatures : a.mentionedFeatures);
  const entities: EntityDef[] = [];
  let reports = false;
  if (a.domain) {
    for (const f of a.domain.features) {
      if (!features.includes(f.name)) continue;
      if (f.reports) reports = true;
      if (f.entity && !entities.some((e) => e.name === f.entity)) entities.push(parseEntity(f.entity, a.domain.entities[f.entity]));
    }
  } else {
    for (const name of a.customEntities) {
      const singular = toPascal(name.replace(/ies$/i, 'y').replace(/(?<!s)s$/i, ''));
      entities.push({ name: singular, plural: pluralise(singular), fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'notes', label: 'Notes', type: 'text' }, { name: 'date', label: 'Date', type: 'date' }] });
    }
  }
  return {
    title: opts.title ?? a.title,
    summary: opts.summary ?? '',
    appType: a.appType,
    features,
    entities,
    reports,
    integrations: detectIntegrations(`${a.text} ${opts.summary ?? ''}`, stack),
    stack,
    stackReason: opts.stack && opts.stack !== a.recommended.stack ? `Selected by you (recommended: ${STACKS[a.recommended.stack].name}).` : a.recommended.reason,
  };
}

/** Validates an entity definition coming from the UI or an import. */
export function sanitiseEntities(list: EntityDef[]): EntityDef[] {
  const seen = new Set<string>();
  return list
    .map((e) => {
      const name = toPascal(e.name || 'Item');
      const fields: FieldDef[] = [];
      const fnames = new Set<string>();
      for (const f of e.fields ?? []) {
        let n = toIdent(f.label || f.name || 'field');
        if (n === 'id_value' || n === 'id') n = 'item_id';
        while (fnames.has(n)) n += '_2';
        fnames.add(n);
        fields.push({ name: n, label: (f.label || f.name || 'Field').slice(0, 40), type: (['text', 'number', 'date', 'email', 'boolean'] as FieldType[]).includes(f.type) ? f.type : 'text', required: !!f.required });
      }
      if (!fields.length) fields.push({ name: 'name', label: 'Name', type: 'text', required: true });
      return { name, plural: pluralise(name), fields: fields.slice(0, 20) };
    })
    .filter((e) => (seen.has(e.name) ? false : (seen.add(e.name), true)))
    .slice(0, 12);
}
