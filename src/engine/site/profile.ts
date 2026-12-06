// Reads a personal description ("make me a portfolio website about me — I'm Volam Rakshith, a
// Diploma student from Hyderabad and the creator of VR-Developments …") and pulls out the facts
// a portfolio needs. Everything is rule-based and only uses what the person actually wrote: when
// something isn't there, it is left empty instead of being filled with made-up text.

export interface ProfileProject { title: string; text: string; tag: string }
export interface ProfileLink { label: string; url: string }

export interface Profile {
  name: string;
  /** "Diploma Engineering student", "Full-stack developer" … */
  role: string;
  location: string;
  born: string;
  /** Brands / companies they created or work at: "VR-Developments". */
  ventures: Array<{ name: string; relation: string }>;
  /** What they build or do: "AI-powered applications", "mobile apps" … */
  builds: string[];
  /** Named technologies and skills (Python, React, Figma …). */
  skills: string[];
  learning: string[];
  /** Values / qualities: "Clean", "User-friendly" … */
  values: string[];
  projects: ProfileProject[];
  email: string;
  phone: string;
  links: ProfileLink[];
  /** The person's own about text (instruction removed), paragraphs separated by blank lines. */
  about: string;
}

export const emptyProfile = (): Profile => ({ name: '', role: '', location: '', born: '', ventures: [], builds: [], skills: [], learning: [], values: [], projects: [], email: '', phone: '', links: [], about: '' });

/** "portfolio", "website about me", "personal website", "my resume site" … */
export function isPersonalSite(text: string): boolean {
  return /\bportfolio\b|\bpersonal\s+(?:web\s*)?(?:site|website|page|brand)\b|\b(?:web\s*)?(?:site|website|page)\s+(?:about|for)\s+(?:me|myself)\b|\babout\s+me\s+(?:site|website|page)\b|\b(?:resume|cv|résumé)\s+(?:site|website|page)\b|\bonline\s+(?:resume|cv)\b/i.test(text);
}

const TECH: Array<[RegExp, string]> = [
  [/\bpython\b/i, 'Python'], [/\bjava(?!\s*script)\b/i, 'Java'], [/\bjavascript\b|(?<![.\w])js\b/i, 'JavaScript'], [/\btypescript\b|\bts\b(?=\s|,|$)/i, 'TypeScript'],
  [/\bhtml5?\b/i, 'HTML'], [/\bcss3?\b/i, 'CSS'], [/\breact(?:\.js|js)?\b(?!\s+native)/i, 'React'], [/\breact\s+native\b/i, 'React Native'], [/\bnext\.?js\b/i, 'Next.js'],
  [/\bnode(?:\.js|js)?\b/i, 'Node.js'], [/\bexpress(?:\.js)?\b/i, 'Express'], [/\bflask\b/i, 'Flask'], [/\bdjango\b/i, 'Django'], [/\bfastapi\b/i, 'FastAPI'],
  [/\bflutter\b/i, 'Flutter'], [/\bdart\b/i, 'Dart'], [/\bkotlin\b/i, 'Kotlin'], [/\bswift\b/i, 'Swift'], [/\bandroid\b/i, 'Android'],
  [/\bc\+\+|\bcpp\b/i, 'C++'], [/\bc#|\bc\s*sharp\b/i, 'C#'], [/(?:^|[\s,(])c(?=\s+(?:language|programming)|[\s,]*(?:,|and)\s+c\+\+)/i, 'C'], [/\bgo(?:lang)?\b(?=\s+(?:language|programming)|,)/i, 'Go'], [/\brust\b/i, 'Rust'], [/\bphp\b/i, 'PHP'],
  [/\bsql\b|\bmysql\b|\bpostgres(?:ql)?\b/i, 'SQL'], [/\bmongo(?:db)?\b/i, 'MongoDB'], [/\bfirebase\b/i, 'Firebase'], [/\bsupabase\b/i, 'Supabase'],
  [/\baws\b|\bamazon\s+web\s+services\b/i, 'AWS'], [/\bazure\b/i, 'Azure'], [/\bgcp\b|\bgoogle\s+cloud\b/i, 'Google Cloud'], [/\bdocker\b/i, 'Docker'], [/\bkubernetes\b|\bk8s\b/i, 'Kubernetes'],
  [/\bgit\b|\bgithub\b/i, 'Git & GitHub'], [/\blinux\b/i, 'Linux'], [/\bfigma\b/i, 'Figma'], [/\bui\s*\/?\s*ux\b/i, 'UI/UX design'], [/\btailwind\b/i, 'Tailwind CSS'],
  [/\bmachine\s+learning\b|\bml\b(?=[\s,.]|$)/i, 'Machine learning'], [/\bdeep\s+learning\b/i, 'Deep learning'], [/\btensorflow\b/i, 'TensorFlow'], [/\bpytorch\b/i, 'PyTorch'],
  [/\bdata\s+(?:science|analysis|analytics)\b/i, 'Data analysis'], [/\bphotoshop\b/i, 'Photoshop'], [/\bvideo\s+editing\b/i, 'Video editing'], [/\barduino\b/i, 'Arduino'], [/\biot\b/i, 'IoT'],
];

const BUILD_INFO: Array<[RegExp, string, string]> = [
  [/\bai\b|artificial\s+intelligence|machine\s+learning/i, 'AI', 'Apps that use AI to automate tasks, understand data and help people.'],
  [/\bweb\b|website|platform/i, 'Web', 'Modern, fast websites and web platforms that work on every screen.'],
  [/\bmobile\b|android|ios|phone/i, 'Mobile', 'Mobile apps that feel at home on Android and iOS.'],
  [/\bautomation\b|\bbots?\b|scripts?/i, 'Automation', 'Tools that save time by automating repetitive work.'],
  [/\bgames?\b/i, 'Games', 'Fun, polished games people enjoy playing.'],
  [/\bdesign\b|\bui\b|\bux\b/i, 'Design', 'Clean interfaces that are easy to use.'],
  [/\bdesktop\b|windows/i, 'Desktop', 'Desktop apps for everyday tasks.'],
  [/\bdata\b|dashboards?|analytics/i, 'Data', 'Dashboards and tools that turn data into answers.'],
  [/\bcloud\b|devops|servers?/i, 'Cloud', 'Reliable cloud setups and deployments.'],
];

/** Short tag and one-line description for something the person builds. */
export function describeBuild(item: string): { tag: string; text: string } {
  for (const [re, tag, text] of BUILD_INFO) if (re.test(item)) return { tag, text };
  return { tag: '', text: '' };
}

const INSTRUCTION = /^\s*(?:(?:please|pls|hey|hi|can\s+you|could\s+you)\s+)*(?:make|create|build|design|generate|develop|code|write)\s+(?:me\s+)?(?:a|an|my)?\s*(?:simple\s+|modern\s+|nice\s+|beautiful\s+|personal\s+|professional\s+)*(?:portfolio|personal)?\s*(?:web\s*site|site|page|portfolio)?(?:\s+(?:about|for|on)\s+(?:me|myself))?\s*(?:[:\-–—.,!]+\s*|\s+)/i;
const HEADERS = /^\s*(?:about\s+me|about|bio|profile|summary|introduction|intro)\s*[:\-–—]*\s*$/i;

const cleanSpaces = (s: string) => s.replace(/[ \t]+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
const titleCase = (s: string) => s.replace(/\b([a-z])/g, (c) => c.toUpperCase());
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NOT_NAME = /^(?:a|an|the|from|currently|also|very|really|just|here|interested|passionate|learning|studying|working|building|based|living|born|creator|founder|student|developer|engineer|designer|i|me|my|so|and|not|now|still|always|new|good|happy|excited|glad)$/i;

/** Removes "make me a portfolio website about me :-" and "About Me" headings, keeps the person's words. */
export function aboutText(text: string): string {
  let t = text.replace(/\r/g, '');
  t = t.replace(INSTRUCTION, '');
  // A leading "About Me" on its own line or before the bio.
  t = t.replace(/^\s*about\s+me\s*[:\-–—]*\s*(?:\n|(?=[A-Z]))/i, '');
  const paras = t.split(/\n{2,}|\n(?=\s*(?:[-•*]|\p{Extended_Pictographic}))/u)
    .map((p) => p.split('\n').filter((l) => !HEADERS.test(l)).join(' '))
    .map((p) => cleanSpaces(p.replace(/^\s*[-•*]\s*/, '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')))
    .filter((p) => p.length > 1);
  return paras.map((p) => capFirst(/[.!?]$/.test(p) ? p : `${p}.`)).join('\n\n');
}

function splitList(s: string): string[] {
  return s.split(/\s*(?:,|;|\/|\band\b|&|\bto\b(?=\s+(?:[a-z]+\s+){0,3}(?:apps?|applications?|tools?|platforms?|sites?|websites?|games?|bots?|software|systems?)))\s*/i)
    .map((x) => x.replace(/^(?:also|even|plus|from)\s+/i, '').replace(/[.!]+$/, '').trim())
    .filter((x) => x && x.split(/\s+/).length <= 5 && !/^(?:more|others?|etc|stuff|things)$/i.test(x));
}

/** Extracts a profile from free text. */
export function extractProfile(text: string): Profile {
  const p = emptyProfile();
  const t = text.replace(/\r/g, '').replace(/[’]/g, "'");
  p.about = aboutText(t);
  // Facts come from the person's own words — never from the instruction ("make me a portfolio …").
  const flat = (p.about || t).replace(/\s+/g, ' ');

  // Name: "I'm X Y", "My name is X", "Name: X", "This is X".
  const nameRe = /\b(?:[Ii]'?m|[Ii]\s+am|[Mm]y\s+name\s+is|[Tt]his\s+is|[Nn]ame\s*[:\-–]|[Cc]all\s+me)\s+([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+){0,3})/g;
  for (const m of flat.matchAll(nameRe)) {
    const words = m[1].split(/\s+/);
    while (words.length && NOT_NAME.test(words[words.length - 1])) words.pop();
    if (words.length && !NOT_NAME.test(words[0]) && !/^(?:Born|From|Currently)$/i.test(words[0])) { p.name = words.join(' '); break; }
  }

  // Born
  const born = /\bborn\s+(?:on\s+|in\s+)?(\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4})/i.exec(flat);
  if (born) p.born = titleCase(born[1].replace(/\s+of\s+/i, ' ').replace(/,/g, ''));

  // Role: "a Diploma Engineering student", "a full-stack developer"
  const roleRe = /\b(?:i'?m|i\s+am|,|as)\s+(?:a|an)\s+((?:[A-Za-z+#./-]+\s+){0,4}?(?:student|developer|engineer|designer|programmer|coder|artist|photographer|writer|teacher|freelancer|entrepreneur|founder|analyst|scientist|maker|creator|consultant|marketer|editor|architect|manager|researcher|enthusiast))\b/i;
  const role = roleRe.exec(flat);
  if (role) p.role = capFirst(cleanSpaces(role[1]));

  // Location: "from Hyderabad", "based in Pune, India", "live in Delhi"
  const loc = /\b(?:from|based\s+in|living\s+in|live\s+in|lives\s+in|located\s+in)\s+([A-Z][a-zA-Z]+(?:[\s,]+(?!And\b|The\b|I\b)[A-Z][a-zA-Z]+){0,2})/.exec(flat);
  if (loc) p.location = loc[1].replace(/\s*,\s*/g, ', ').trim();

  // Ventures: "creator of VR-Developments", "founder of X", "I run X", "work at X"
  for (const m of flat.matchAll(/\b([Cc]reator|[Ff]ounder|[Cc]o-?[Ff]ounder|[Oo]wner|CEO|CTO|[Ll]ead|[Hh]ead|[Pp]resident)\s+(?:of|at)\s+([A-Z][\w&'-]*(?:\.[A-Za-z]{2,4}\b)?(?:\s+[A-Z][\w&'-]*){0,3})/g)) {
    const name = m[2].replace(/[.,]+$/, '').replace(/\s+(?:I|And|The|We)$/, '');
    if (!p.ventures.some((v) => v.name === name)) p.ventures.push({ name, relation: capFirst(m[1].toLowerCase().replace('cofounder', 'co-founder')) });
  }
  for (const m of flat.matchAll(/\b(?:[Ii]\s+)?(?:work|working|intern(?:ing)?)\s+(?:at|for|with)\s+([A-Z][\w&'-]*(?:\s+[A-Z][\w&'-]*){0,3})/g)) {
    const name = m[1].replace(/[.,]+$/, '').replace(/\s+(?:I|And|The|We)$/, '');
    if (!p.ventures.some((v) => v.name === name)) p.ventures.push({ name, relation: /intern/i.test(m[0]) ? 'Intern' : 'Works at' });
  }

  // What they build: "building practical software—from A and B to C and D", "I build A, B and C"
  const buildFrom = /\b(?:build(?:ing)?|creat(?:e|ing)|mak(?:e|ing)|develop(?:ing)?)\b[^.]{0,60}?\bfrom\s+([^.]+?)\s+to\s+([^.!\n]+)/i.exec(flat);
  if (buildFrom) p.builds.push(...splitList(buildFrom[1]), ...splitList(buildFrom[2]));
  else {
    const buildList = /\b(?:i\s+)?(?:build|create|make|develop|design)\s+((?:[\w-]+\s+){0,3}(?:apps?|applications?|websites?|sites?|games?|tools?|bots?|software|platforms?)(?:\s*(?:,|and|&)\s*(?:[\w-]+\s+){0,3}(?:apps?|applications?|websites?|sites?|games?|tools?|bots?|software|platforms?))*)/i.exec(flat);
    if (buildList) p.builds.push(...splitList(buildList[1]));
  }
  // "where I build AI, web, mobile and automation apps"
  const adjList = /\b(?:build|create|make|develop)\s+((?:[\w-]+\s*,\s*)+[\w-]+\s+(?:and|&)\s+[\w-]+)\s+(apps?|applications?|tools?|projects?)\b/i.exec(flat);
  if (adjList && !p.builds.length) p.builds.push(...splitList(adjList[1]).map((x) => `${x} ${adjList[2]}`));
  p.builds = [...new Set(p.builds.map((b) => capFirst(b.replace(/^(?:modern|practical|cool)\s+(?=\w+\s+\w+)/i, (m) => m))))].slice(0, 8);

  // Skills: named technologies anywhere + "skills: a, b" lists.
  for (const [re, name] of TECH) if (re.test(t) && !p.skills.includes(name)) p.skills.push(name);
  const skillList = /\b(?:skills?|tech\s*stack|technologies|tools|languages)\s*(?:are|include|:|-|–)\s*((?:[^\n.]|\.(?=[A-Za-z0-9]))+)/i.exec(t);
  if (skillList) for (const s of splitList(skillList[1])) { const n = s.length <= 3 ? s.toUpperCase() : capFirst(s); if (!p.skills.some((x) => x.toLowerCase() === n.toLowerCase())) p.skills.push(n); }

  // Learning: "I'm currently learning Cloud", "learning Docker and AWS"
  for (const m of flat.matchAll(/\blearning\s+(?!new\b|more\b|about\s+new\b)([^.!\n;]+)/gi)) {
    for (const x of splitList(m[1])) {
      const v = x.replace(/\b(?:right\s+now|currently|these\s+days|at\s+the\s+moment)\b/gi, '').trim();
      if (v && v.split(' ').length <= 4 && !p.learning.includes(capFirst(v))) p.learning.push(capFirst(v));
    }
  }

  // Values: "projects that are clean, user-friendly, and production-ready"
  const vals = /\b(?:that\s+are|which\s+are|to\s+be|focus\s+on\s+being)\s+([a-z-]+(?:\s*,\s*(?:and\s+)?[a-z-]+)+(?:\s*,?\s*and\s+[a-z-]+)?)/i.exec(flat);
  if (vals) p.values = splitList(vals[1]).map(capFirst).slice(0, 4);

  // Projects: "Projects: A - does x; B - does y", "I built X, a ...", "I made X which ..."
  const projBlock = /\bprojects?\s*(?:include|are|:|-|–)\s*([^\n]+(?:\n\s*[-•*\d.]+\s*[^\n]+)*)/i.exec(t);
  if (projBlock) {
    for (const raw of projBlock[1].split(/\n|;|,(?![^(]*\))/)) {
      const part = raw.split(/\.\s/)[0];
      const m = /^\s*[-•*\d.)]*\s*([^—–:-]{2,40}?)\s*(?:[—–:-]\s*(.+))?$/.exec(part);
      if (m && m[1].trim()) p.projects.push({ title: capFirst(m[1].trim()), text: capFirst((m[2] ?? '').trim()), tag: describeBuild(`${m[1]} ${m[2] ?? ''}`).tag });
    }
  }
  for (const m of flat.matchAll(/\b[Ii]\s+(?:built|made|created|developed|launched|designed)\s+(?:an?\s+|the\s+)?([A-Z][\w-]*(?:\s+[A-Z][\w-]*){0,3})\s*(?:,\s*(?:an?|the)\s+|\s+(?:which|that|—|–|-)\s+)?([^.!\n]*)/g)) {
    if (!p.projects.some((x) => x.title === m[1])) p.projects.push({ title: m[1], text: capFirst(m[2].trim()), tag: describeBuild(m[0]).tag });
  }
  p.projects = p.projects.filter((x) => !/[@/]|\.(?:com|in|io|dev|app|org|net)\b|^(?:email|e-mail|phone|mobile|contact|github|linkedin|instagram)\b/i.test(x.title)).slice(0, 8);

  // Contact
  p.email = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/.exec(t)?.[0] ?? '';
  p.phone = /(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9,12}\d/.exec(t.replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, ''))?.[0]?.trim() ?? '';
  for (const m of t.matchAll(/\b((?:https?:\/\/)?(?:www\.)?(github\.com|linkedin\.com\/in|instagram\.com|x\.com|twitter\.com|youtube\.com|behance\.net|dribbble\.com)\/[\w.@/-]+)/gi)) {
    const host = m[2].toLowerCase();
    const label = host.startsWith('github') ? 'GitHub' : host.startsWith('linkedin') ? 'LinkedIn' : host.startsWith('instagram') ? 'Instagram' : host.startsWith('youtube') ? 'YouTube' : host.startsWith('behance') ? 'Behance' : host.startsWith('dribbble') ? 'Dribbble' : 'X';
    const clean = m[1].replace(/[.,;:!?)]+$/, '');
    const url = /^https?:/i.test(clean) ? clean : `https://${clean}`;
    if (!p.links.some((l) => l.url === url)) p.links.push({ label, url });
  }

  return p;
}

/** True when the text holds real facts about the person (not just "make me a portfolio"). */
export function hasProfileFacts(p: Profile): boolean {
  return !!(p.name || p.role || p.builds.length || p.skills.length || p.projects.length || p.ventures.length || p.about.split(/\s+/).length > 12);
}
