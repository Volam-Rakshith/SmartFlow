// A short, live summary of how a description was understood — shown while the person types so
// they can see (and fix) the interpretation before anything is generated.
import { analyse } from '../requirements';
import { detectBusiness } from './content';
import { extractProfile, hasProfileFacts, isPersonalSite } from './profile';
import { detectKind, isBusinessWebsite, siteNameFor, suggestPages } from './suggest';

export interface Understanding {
  /** "Portfolio", "Bakery website", "App" … */
  label: string;
  name: string;
  pages: string[];
  /** Facts picked up from the text ("Role: Diploma Engineering student"). */
  facts: string[];
  /** A follow-up question when something important is missing. */
  ask?: { question: string; placeholder: string };
}

export function understand(text: string): Understanding | null {
  const t = text.trim();
  if (t.split(/\s+/).length < 2) return null;
  const a = analyse(t);
  const pages = suggestPages(t, a);
  const name = siteNameFor(t, a);
  if (isPersonalSite(t)) {
    const p = extractProfile(t);
    const facts: string[] = [];
    if (p.name) facts.push(`Name: ${p.name}`);
    if (p.role) facts.push(`Role: ${p.role}`);
    if (p.location) facts.push(`From: ${p.location}`);
    if (p.born) facts.push(`Born: ${p.born}`);
    for (const v of p.ventures) facts.push(`${v.relation} of ${v.name}`);
    if (p.builds.length) facts.push(`Builds: ${p.builds.join(', ')}`);
    if (p.skills.length) facts.push(`Skills: ${p.skills.join(', ')}`);
    if (p.learning.length) facts.push(`Learning: ${p.learning.join(', ')}`);
    if (p.projects.length) facts.push(`Projects: ${p.projects.map((x) => x.title).join(', ')}`);
    if (p.email) facts.push(`Email: ${p.email}`);
    for (const l of p.links) facts.push(`${l.label}: ${l.url}`);
    const ask = !hasProfileFacts(p)
      ? { question: 'Tell me about yourself — I’ll build the portfolio from it.', placeholder: "I'm … a … student / developer from … I build … My skills: … Projects: … Email: …" }
      : !p.projects.length && !p.ventures.length
        ? { question: 'Any projects to show? (optional)', placeholder: 'Projects: Weather app - shows live weather; Chat bot - answers questions' }
        : !p.email && !p.links.length
          ? { question: 'How should visitors contact you? (optional)', placeholder: 'Email: you@mail.com, github.com/you, linkedin.com/in/you' }
          : undefined;
    return { label: 'Portfolio website', name, pages, facts, ask };
  }
  if (isBusinessWebsite(t)) {
    const b = detectBusiness(t);
    const facts: string[] = [];
    if (b.location) facts.push(`Location: ${b.location}`);
    if (b.phone) facts.push(`Phone: ${b.phone}`);
    if (b.email) facts.push(`Email: ${b.email}`);
    const label = b.kind === 'general' ? 'Website' : `${b.noun.charAt(0).toUpperCase()}${b.noun.slice(1)} website`;
    const ask = !b.phone && !b.email && b.kind !== 'blog' && b.kind !== 'general'
      ? { question: 'Contact details for the site? (optional)', placeholder: 'Phone 98xxxxxxxx, email, address is …' }
      : undefined;
    return { label, name, pages, facts, ask };
  }
  const kind = detectKind(t);
  const facts = a.domain ? [`Type: ${a.domain.title}`] : [];
  return { label: kind === 'app' ? 'App' : 'Website', name, pages, facts };
}
