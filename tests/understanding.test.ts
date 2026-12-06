// Prompt understanding: portfolios built from the person's bio, business sites with real copy,
// no placeholder filler, named games recognised, and the live "understood" summary.
import { describe, expect, it } from 'vitest';
import { extractProfile, isPersonalSite } from '../src/engine/site/profile';
import { analyse } from '../src/engine/requirements';
import { planFromIdea, siteNameFor, suggestPages } from '../src/engine/site/suggest';
import { generateSite } from '../src/engine/site/generate';
import { understand } from '../src/engine/site/understand';
import { appForIdea } from '../src/engine/blueprints';
import { addPage } from '../src/engine/site/graph';
import { coerceSitePlan } from '../src/engine/site/model';

const BIO = `make me a portfolio website about me :- About Me
I'm Volam Rakshith, Born On 30 September 2008, a Diploma Engineering student from Hyderabad and the creator of VR-Developments. I enjoy building practical software—from AI-powered applications and modern web platforms to mobile apps and automation tools. I focus on creating projects that are clean, user-friendly, and production-ready while continuously learning new technologies and improving my development skills.

🌱  I'm currently learning Cloud`;

const FILLER = /hello@example\.com|90000 00000|Project one|120\+|Happy customers|Explain the first benefit|Write about|Your street/;
const allText = (plan: ReturnType<typeof planFromIdea>) => JSON.stringify(plan.pages);

describe('portfolio from a bio', () => {
  it('extracts the facts the person wrote', () => {
    const p = extractProfile(BIO);
    expect(p.name).toBe('Volam Rakshith');
    expect(p.role).toBe('Diploma Engineering student');
    expect(p.location).toBe('Hyderabad');
    expect(p.born).toBe('30 September 2008');
    expect(p.ventures).toEqual([{ name: 'VR-Developments', relation: 'Creator' }]);
    expect(p.builds).toEqual(['AI-powered applications', 'Modern web platforms', 'Mobile apps', 'Automation tools']);
    expect(p.learning).toEqual(['Cloud']);
    expect(p.values).toEqual(['Clean', 'User-friendly', 'Production-ready']);
    expect(p.about).not.toMatch(/make me a portfolio/i);
    expect(p.about).toMatch(/^I'm Volam Rakshith/);
  });

  it('is not mistaken for a student-management app', () => {
    expect(isPersonalSite(BIO)).toBe(true);
    const a = analyse(BIO);
    expect(a.domain).toBeUndefined();
    expect(a.appType).toBe('static-site');
    expect(a.title).toBe('Volam Rakshith');
  });

  it('plans a portfolio built from the bio, with no filler', () => {
    const plan = planFromIdea(BIO);
    expect(plan.name).toBe('Volam Rakshith');
    expect(plan.pages.map((p) => p.name)).toEqual(['Home', 'About', 'Projects', 'Skills', 'Contact']);
    const home = plan.pages[0];
    expect(home.sections[0]).toMatchObject({ type: 'hero', heading: "Hi, I'm Volam" });
    expect(home.sections[0].text).toContain('VR-Developments');
    expect(home.sections[0].buttons.map((b) => b.label)).toEqual(['See my projects', 'Contact me']);
    const about = plan.pages[1];
    expect(about.sections.map((s) => s.type)).toEqual(['text', 'timeline']);
    expect(about.sections[1].items[0].extra).toBe('30 September 2008');
    const skills = plan.pages[3].sections[0];
    expect(skills.type).toBe('skills');
    expect(skills.items.find((i) => i.title === 'Cloud')?.extra).toBe('Currently learning');
    expect(allText(plan)).not.toMatch(FILLER);
    // Contact shows only real details (here: the location), never example addresses.
    const contact = plan.pages[4].sections.find((s) => s.type === 'contact');
    expect(contact?.items).toEqual([{ title: 'Location', text: 'Hyderabad', extra: '' }]);
  });

  it('generates working HTML with skills chips and a timeline', () => {
    const { files } = generateSite(planFromIdea(BIO), 'html');
    expect(files['index.html']).toContain('class="chip"');
    expect(files['index.html']).toContain('class="timeline"');
    expect(files['index.html']).toContain('Volam Rakshith');
    expect(files['index.html']).not.toMatch(FILLER);
    expect(() => new Function(files['app.js'])).not.toThrow();
  });

  it('generates a React project that includes the new sections', () => {
    const { files } = generateSite(planFromIdea(BIO), 'react');
    const all = Object.values(files).join('\n');
    expect(all).toContain('function Skills');
    expect(all).toContain('function Timeline');
  });

  it('reads skills, projects and links from other bios', () => {
    const p = extractProfile('Create a portfolio for me. My name is Priya Sharma, a UI/UX designer based in Pune. Skills: Figma, HTML, CSS, JavaScript and React. Projects: FoodieGo - a food delivery app design; TaskPilot - a productivity web app. Email priya@mail.com, github.com/priyas. I am learning TypeScript.');
    expect(p.name).toBe('Priya Sharma');
    expect(p.role).toBe('UI/UX designer');
    expect(p.skills).toEqual(expect.arrayContaining(['Figma', 'HTML', 'CSS', 'JavaScript', 'React']));
    expect(p.projects.map((x) => x.title)).toEqual(['FoodieGo', 'TaskPilot']);
    expect(p.email).toBe('priya@mail.com');
    expect(p.links).toEqual([{ label: 'GitHub', url: 'https://github.com/priyas' }]);
  });

  it('asks about the person when the request has no details', () => {
    const u = understand('make me a portfolio website');
    expect(u?.label).toBe('Portfolio website');
    expect(u?.ask?.question).toMatch(/about yourself/i);
    expect(suggestPages('make me a portfolio website')).toEqual(['Home', 'Projects', 'Skills', 'Contact']);
  });

  it('keeps the idea on the plan so pages added later still use the profile', () => {
    const plan = coerceSitePlan(JSON.parse(JSON.stringify(planFromIdea(BIO))))!;
    expect(plan.idea).toContain('Volam Rakshith');
    const { plan: next, pageId } = addPage({ ...plan, pages: plan.pages.filter((p) => p.name !== 'Skills') }, 'Skills');
    const page = next.pages.find((p) => p.id === pageId)!;
    expect(page.sections[0].type).toBe('skills');
    expect(page.sections[0].items.some((i) => i.title === 'Cloud')).toBe(true);
  });
});

describe('business websites', () => {
  it('uses the business name, real menu copy and only real contact details', () => {
    const t = 'A website for my bakery Sweet Crumbs in Hyderabad with a menu and contact form. Call 9876543210';
    const plan = planFromIdea(t);
    expect(plan.name).toBe('Sweet Crumbs');
    expect(plan.pages.map((p) => p.name)).toEqual(['Home', 'Menu', 'About', 'Contact']);
    const menu = plan.pages[1].sections[0];
    expect(menu.type).toBe('cards');
    expect(menu.items.length).toBeGreaterThanOrEqual(4);
    expect(menu.items[0].extra).toMatch(/₹/);
    const contact = plan.pages[3].sections.find((s) => s.type === 'contact');
    expect(contact?.items.map((i) => i.title)).toEqual(['Phone', 'Location']);
    expect(allText(plan)).not.toMatch(FILLER);
  });

  it('leaves out the contact-details block when there are none', () => {
    const plan = planFromIdea('gym website');
    expect(plan.name).toBe('My Gym');
    expect(plan.pages.find((p) => p.name === 'Contact')?.sections.map((s) => s.type)).toEqual(['form']);
    expect(allText(plan)).not.toMatch(FILLER);
  });

  it('still plans data apps as apps', () => {
    const plan = planFromIdea('student management app to manage students and attendance');
    expect(plan.kind).toBe('app');
    expect(plan.pages.some((p) => p.sections.some((s) => s.type === 'list'))).toBe(true);
    expect(siteNameFor('student management app to manage students and attendance')).toBe('Student Management');
  });
});

describe('named games and tools', () => {
  it('recognises "tic tac toe" in many spellings', () => {
    for (const t of ['tic tac toe', 'Tic Tac toe', 'make a tic-tac-toe game', 'noughts and crosses', 'create tictactoe in python']) {
      expect(appForIdea(t)?.blueprint.id, t).toBe('tictactoe');
    }
    expect(appForIdea('create tictactoe in python')?.stack).toBe('python');
  });

  it('does not hijack website or logic descriptions', () => {
    expect(appForIdea(BIO)).toBeNull();
    expect(appForIdea('a website for my bakery with a menu')).toBeNull();
  });
});

describe('skill parsing details', () => {
  it('keeps "Node.js" whole and does not invent JavaScript from it', () => {
    const p = extractProfile("I'm Asha Rao, a web developer from Pune. Skills: React, Node.js, Figma. Email asha@mail.com");
    expect(p.skills).toEqual(['React', 'Node.js', 'Figma']);
    expect(p.location).toBe('Pune');
  });
});
