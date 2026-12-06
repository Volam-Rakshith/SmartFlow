// App guide: how to use SketchFlow. Used two ways:
//  1. As knowledge in the local model's system prompt (APP_GUIDE), so the AI can show people around.
//  2. As a built-in, no-model help system (matchHelp / helpReply), so help works before any download.
// Keep the texts in sync with the real button names in the UI.
import { BRAND } from '../config/branding';
import { KIND_INFO } from '../engine/ir';
import type { Workflow } from '../engine/ir';
import { validateWorkflow } from '../engine/validate';

export interface HelpLink { label: string; path: string }
export interface HelpTopic { id: string; title: string; prompt: string; match: RegExp; answer: string; links: HelpLink[] }

const N = BRAND.name;

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'tour', title: 'Show me around', prompt: 'Show me around the app',
    match: /\b(show me around|tour|walk ?me ?through|get(ting)? started|where (do|should) i (start|begin)|what can (you|this app|i) do|how does (this|the) app work|i'?m new|first time|beginner|explain (the|this) app|guide me)\b/i,
    answer: [
      `Welcome to **${N}**! Here is the quickest way around:`,
      '1. **AI Assistant** (this page) — describe an idea in your own words. I help you plan it and turn it into a flowchart or a page-by-page website plan. I don’t write code; the app generates it for you.',
      '2. **Website & App Builder** — build a site as a flowchart: pages are boxes, buttons are arrows. Pick a starter, drag arrows between pages, tap a page to change what is on it, try it in the live preview, then generate real working code.',
      '3. **Flowchart Editor** — build the logic of a program from boxes and arrows, then press **Generate code**.',
      '4. **Sketch2Code** — take a photo of a flowchart drawn on paper; it becomes an editable flowchart.',
      '5. **Code Editor** — read and change the generated files. Ask the AI there to explain any file in plain words.',
      '6. **Preview & Testing** — run your program or website inside the app.',
      '7. **Project Export** — download everything as a ZIP when you are happy.',
      '',
      'Everything is saved on this device automatically. Ask me “how do I make a flowchart?” or “how do I make my website interactive?” any time.',
    ].join('\n'),
    links: [{ label: 'Plan a website', path: '/site?new=1' }, { label: 'New project', path: '/new' }],
  },
  {
    id: 'flowchart', title: 'Make a flowchart', prompt: 'How do I make a flowchart easily?',
    match: /\b(flow ?chart|flow ?diagram|diagram)s?\b.*\b(make|create|draw|build|start|easy|easily|new)\b|\b(make|create|draw|build|start)\b.*\b(flow ?chart|diagram)s?\b/i,
    answer: [
      'The easiest ways to make a flowchart, from quickest to most hands-on:',
      '1. **Describe it here.** Write the steps in plain words, e.g. “ask for marks, if marks are 40 or more show Pass, otherwise show Fail”. Then press **Make a flowchart**.',
      '2. **From text** in the Flowchart Editor: paste numbered steps (Start, Read…, If…, Otherwise…, Display…, End) and press **Build flowchart**.',
      '3. **Sketch2Code:** draw it on paper, take a photo, press **Recognise**, fix any words it misread, then **Create flowchart**.',
      '4. **By hand:** press **+** (Add node), pick a shape, then drag from the small dot on one box to another to connect them.',
      '',
      '**Tips:** every flowchart needs one **Start** and at least one **End**. A **Decision** needs two arrows labelled **Yes** and **No**. Press **Auto-layout** to tidy it, and write steps like “set total = 0” or “add price to total” so they become real code.',
    ].join('\n'),
    links: [{ label: 'New project', path: '/new' }, { label: 'Sketch2Code', path: '/sketch' }],
  },
  {
    id: 'fix', title: 'Fix my flowchart', prompt: 'Check my flowchart for problems',
    match: /\b(fix|check|problem|issue|error|wrong|broken|invalid|warning|missing branch|unreachable|not working|won'?t generate|can'?t generate)\b.*\b(flow ?chart|diagram|node|branch|decision|arrow|connection)s?\b|\b(flow ?chart|diagram|node|branch|decision)s?\b.*\b(fix|problem|issue|error|wrong|broken|invalid|warning|unreachable|not working)\b/i,
    answer: [
      'The Flowchart Editor checks your flowchart all the time; open the **Check** tab in the side panel to see the problems (tap one to jump to the box). The common ones and how to fix them:',
      '- **No Start / no End:** add them from **+** (Add node). Only one Start is allowed.',
      '- **Has no outgoing connection:** drag from the dot at the bottom of that box to the next step.',
      '- **Needs two branches (Yes and No):** a Decision needs two arrows — drag from its bottom dot for Yes and its right dot for No, or click an arrow and set its label.',
      '- **Can never be reached from Start:** connect something to it, or delete it.',
      '- **Use a Decision node to branch:** only Decisions may have two arrows going out; other boxes need exactly one.',
      '- **Will be generated as a TODO:** write the step as “set x = 5”, “add price to total” or “read age”.',
      '',
      'Open a project and ask me again — I’ll check its flowchart and list exactly what to fix.',
    ].join('\n'),
    links: [{ label: 'My projects', path: '/projects' }],
  },
  {
    id: 'website', title: 'Make a website interactive', prompt: 'How do I make my website interactive?',
    match: /\b(website|web ?site|site|web ?app|app|page|landing)\b.*\b(interactive|button|form|work|working|clickable|link|menu|navigation|list|save|build|make|create)\b|\b(interactive|button|buttons|form|forms)\b.*\b(website|site|page|app)\b|\bwebsite builder|app builder|site builder\b/i,
    answer: [
      'In the **Website & App Builder** you build the site as a flowchart, and everything in it really works:',
      '1. Open **Website & App Builder** and pick a starter (Business, Restaurant, Portfolio, Shop, Task app or Blank) — or describe it in one line.',
      '2. **Pages are boxes, buttons are arrows.** Drag from the round dot under a page onto another page to add a button that opens it. Drop it on empty space to create a new linked page.',
      '3. **Tap a page** to change what is on it (add a form, list, gallery, prices…) with the **Section** button. **Tap an arrow** to rename the button or change where it goes. Use **Button** for links, email, phone calls, messages, theme switch or back-to-top.',
      '4. **Forms** check required fields and email addresses, then show your success message. **Lists** let visitors add, edit, delete and search items (great for trackers and to-do apps).',
      '5. Use **Tidy** to straighten the flowchart and **Undo** if you change your mind. Open **Preview** to tap every button yourself.',
      '6. Press **Generate code** and choose HTML/CSS/JS, React + JavaScript or React + TypeScript.',
      '',
      'Note: form entries and list items are saved in each visitor’s own browser. To receive them by email or share them between devices, connect a form service or a database later.',
    ].join('\n'),
    links: [{ label: 'Open the builder', path: '/site' }, { label: 'Plan a new site', path: '/site?new=1' }],
  },
  {
    id: 'preview', title: 'Preview and test', prompt: 'How do I preview and test my project?',
    match: /\b(preview|test|tests|testing|run|try)\b.*\b(project|program|app|site|website|code|it)\b|\bhow (do|can) i (run|test|preview)\b/i,
    answer: [
      'Open **Preview & Testing** from the menu:',
      '- **Websites** open live in the preview. Tap through every page and button; use **Reset data** to clear saved form entries and list items.',
      '- **Programs** run in the **Console**: type answers when the program asks, press **Send**, and **Stop** if it runs too long.',
      '- **Workflow tests:** press **Add test**, enter the inputs and the output you expect, then **Run all tests**.',
      '- Python runs inside the app too (the first run downloads Python once).',
      '',
      'In the Website & App Builder the **Preview** shows your site live while you edit the flowchart, before generating any code.',
    ].join('\n'),
    links: [{ label: 'Preview & Testing', path: '/preview' }],
  },
  {
    id: 'export', title: 'Download my project', prompt: 'How do I download my project?',
    match: /\b(download|export|zip|save|share|publish|host|deploy|github pages|upload)\b/i,
    answer: [
      '- **Project Export → Download ZIP** gives you all the generated files with a README that explains how to run them.',
      '- **Export project file** saves the whole project (plan, flowchart, files) so you can import it on another device from **My Projects → Import a project**.',
      '- Flowchart pictures: **PNG** or **SVG** in the Flowchart Editor.',
      '- **Settings → Back up everything** saves all projects and chats; **Restore from backup** brings them back.',
      '- Websites: upload the unzipped folder (or the `dist/` folder after `npm run build` for React) to GitHub Pages, Netlify or Vercel.',
      '',
      'Your work is saved automatically on this device while you edit.',
    ].join('\n'),
    links: [{ label: 'Project Export', path: '/export' }, { label: 'Settings', path: '/settings' }],
  },
  {
    id: 'sketch', title: 'Turn a drawing into a flowchart', prompt: 'How does Sketch2Code work?',
    match: /\b(sketch|photo|picture|camera|paper|drawing|draw on paper|hand ?drawn|scan|ocr|image)\b/i,
    answer: [
      '**Sketch2Code** turns a photo of a hand-drawn flowchart into an editable one, all on your device:',
      '1. Draw clear shapes with a dark pen: oval = Start/End, rectangle = step, diamond = decision, parallelogram = input/output.',
      '2. Open **Sketch2Code**, choose or take a photo, and allow processing (nothing is uploaded).',
      '3. Press **Recognise**. Check each shape and fix any misread words (≥ is sometimes read as =).',
      '4. Use **Add shape** / **Add connection** for anything it missed, then **Create flowchart**.',
    ].join('\n'),
    links: [{ label: 'Sketch2Code', path: '/sketch' }],
  },
  {
    id: 'code', title: 'Understand the code', prompt: 'How do I read and change the generated code?',
    match: /\b(code editor|(edit|change|read) (the |my )?(generated )?(code|files?)|generated (code|files)|which file)\b/i,
    answer: [
      'Open **Code Editor**: files are on the left, open files are tabs, and the search box finds text in all files.',
      '- Open the **AI** panel and press **Ask** to get the open file explained in plain words — what it does, possible problems, and what to change (it does not write code for you).',
      '- Your edits are saved automatically. If you generate code again, the app asks before replacing files you edited.',
      '- For websites made in the builder, change pages and buttons in the flowchart (**Edit pages**), then generate again.',
    ].join('\n'),
    links: [{ label: 'Code Editor', path: '/code' }],
  },
  {
    id: 'ai', title: 'About the AI models', prompt: 'Which AI model should I use?',
    match: /\b(model|quick ai|advanced ai|webgpu|download (the )?ai|load (the )?ai|offline|llm|ai (is )?slow)\b/i,
    answer: [
      'The AI runs fully on your device — nothing is sent to a server.',
      '- **Quick AI** (about 280 MB) is fast and fine for planning and short explanations.',
      '- **Advanced AI** (about 870 MB) gives better answers but needs more memory.',
      '- Open **AI model** at the top of this page to load one. It downloads once and is cached for next time; you can cancel at any time.',
      '- It needs WebGPU (recent Chrome or Edge, many Android phones). Without a model, this built-in guide still answers app questions and plans flowcharts.',
    ].join('\n'),
    links: [],
  },
  {
    id: 'projects', title: 'Projects and saving', prompt: 'Where are my projects saved?',
    match: /\b(my projects|where (is|are) (my )?(project|work|data|chat)s?|saved|autosave|lost|backup|restore|delete (a )?project|rename|duplicate)\b/i,
    answer: [
      'Projects and chats are saved automatically in this browser or app on this device.',
      '- **My Projects** lists everything: open, rename, duplicate, export or delete a project.',
      '- **Chat history** (top of this page) keeps your old chats; a fresh chat opens each time you start the app.',
      '- Use **Settings → Back up everything** now and then, and **Restore from backup** on a new device.',
    ].join('\n'),
    links: [{ label: 'My Projects', path: '/projects' }],
  },
];

/** Short version of the topics for the model's system prompt. */
export const APP_GUIDE = [
  `How ${N} works (use this to guide people around the app; use these exact button names):`,
  '- AI Assistant: chat to plan; buttons “Make a flowchart” and “Build it as a flowchart” (websites/apps, opens the page flowchart builder). History and New chat at the top.',
  '- Website & App Builder: built as a flowchart — page boxes, button arrows. Start from a starter, a one-line idea or the optional guided interview. Drag from a page’s bottom dot to another page to add a button; drop on empty space for a new page; tap a page to edit sections; tap an arrow to edit the button. Toolbar: Page, Button, Section, Undo, Redo, Tidy, Fit. Tabs on phones: Flowchart, Preview, Page list. Buttons can open a page, a link, an email, a phone call, show a message, switch theme or scroll to top. Forms validate and show a success message; lists add/edit/delete/search. “Generate code” in HTML/CSS/JS, React + JavaScript or React + TypeScript. Data is saved in each visitor’s browser.',
  '- Flowchart Editor: “+” adds a node, drag between dots to connect, click an arrow to label Yes/No, “Auto-layout”, Undo/Redo, “From text” → “Build flowchart”, export PNG/SVG, “Generate code”. Problems are listed in the “Check” tab of the side panel; a Decision has a bottom dot (Yes) and a right dot (No).',
  '- Flowchart rules: one Start, at least one End, every box needs an outgoing arrow, Decisions need exactly two arrows labelled Yes and No, other boxes exactly one, every box reachable from Start. Steps like “set total = 0”, “add price to total”, “read age”, “display total” become real code.',
  '- Sketch2Code: photo of a hand-drawn flowchart → “Recognise” → fix words → “Create flowchart”. Runs on the device.',
  '- Code Editor: file tree, tabs, search, AI panel explains a file in plain words. Preview & Testing: live website preview, Console for programs, Workflow tests (“Add test”, “Run all tests”). Project Export: “Download ZIP”, “Export project file”. Settings: theme, “Back up everything”, “Restore from backup”.',
].join('\n');

// A message counts as a help question when it is phrased as a question or request for help about the
// app — not when it describes something to build ("an app to track expenses").
const QUESTION = /^\s*(how|where|what|which|why|can i|could i|should i|is there|do i|does|help|show|explain|guide|tell me|i (can'?t|cannot|don'?t know)|teach|check my|fix my|my (flow ?chart|diagram|project|site|website))\b|\?\s*$/i;
const BUILD_IDEA = /^\s*(an?|my|the)\s+\w+.*\b(to|for|that|which|with)\b/i;

export function matchHelp(text: string): HelpTopic | undefined {
  const t = text.trim();
  if (!t || t.length > 400) return undefined;
  const tour = HELP_TOPICS[0];
  if (tour.match.test(t)) return tour;
  if (!QUESTION.test(t) || BUILD_IDEA.test(t)) return undefined;
  // "fix" before "flowchart" so problem questions get the troubleshooting answer.
  const order = ['fix', 'flowchart', 'website', 'preview', 'sketch', 'code', 'export', 'ai', 'projects'];
  for (const id of order) {
    const topic = HELP_TOPICS.find((h) => h.id === id)!;
    if (topic.match.test(t)) return topic;
  }
  if (/^\s*help\b/i.test(t)) return tour;
  return undefined;
}

/** Plain-words list of what is wrong with a flowchart and how to fix each problem. */
export function flowIssuesHelp(wf: Workflow, projectName: string): string {
  const res = validateWorkflow(wf);
  const label = (id?: string) => { const n = wf.nodes.find((x) => x.id === id); return n ? `${KIND_INFO[n.kind].title} “${(n.label || '').slice(0, 40)}”` : ''; };
  const errors = res.issues.filter((i) => i.severity === 'error');
  const notes = res.issues.filter((i) => i.severity !== 'error');
  if (!wf.nodes.length) return `The flowchart of **${projectName}** is empty. In the Flowchart Editor press **From text** and type your steps, or ask me to plan it with you here.`;
  const how: Record<string, string> = {
    'no-start': 'Press + (Add node) → Start, and connect it to the first step.',
    'multi-start': 'Delete the extra Start node.',
    'no-end': 'Press + (Add node) → End, and connect the last step to it.',
    'missing-connection': 'Drag from the dot at the bottom of this box to the next step (or to End).',
    'missing-branch': 'Add the second arrow and label the two arrows Yes and No.',
    'too-many-branches': 'Keep only two arrows (Yes and No); delete the others.',
    'unlabelled-branch': 'Click each arrow and set its label to Yes or No.',
    'multiple-outgoing': 'Keep one arrow, or turn the box into a Decision if it should branch.',
    'unreachable': 'Connect an earlier step to it, or delete it.',
    'self-loop': 'Remove the arrow that points back to the same box.',
    'start-incoming': 'Remove arrows that point into Start.',
    'end-outgoing': 'Remove arrows that leave End.',
    'dangling-edge': 'Delete the broken arrow.',
  };
  const lines = [`I checked the flowchart of **${projectName}** (${wf.nodes.length} boxes).`];
  if (!errors.length) lines.push('', '✅ No blocking problems — you can press **Generate code**.');
  else {
    lines.push('', `**${errors.length} problem${errors.length === 1 ? '' : 's'} to fix before generating code:**`);
    errors.slice(0, 8).forEach((i, k) => lines.push(`${k + 1}. ${i.message}${how[i.code] ? ` → ${how[i.code]}` : ''}`));
  }
  if (notes.length) {
    lines.push('', '**Tips (not blocking):**');
    notes.slice(0, 5).forEach((i) => lines.push(`- ${i.message}${i.nodeId && !i.message.includes('“') && !i.message.includes('"') ? ` (${label(i.nodeId)})` : ''}`));
  }
  lines.push('', 'Boxes with problems are outlined in the Flowchart Editor, and the **Check** tab lists them — tap one to jump to the box.');
  return lines.join('\n');
}

export function helpReply(topic: HelpTopic, opts: { workflow?: Workflow; projectName?: string } = {}): { content: string; links: HelpLink[] } {
  if (topic.id === 'fix' && opts.workflow && opts.projectName) return { content: flowIssuesHelp(opts.workflow, opts.projectName), links: [{ label: 'Open the flowchart', path: '/flow' }] };
  return { content: topic.answer, links: topic.links };
}

/** Quick prompts shown in the empty chat. */
export const HELP_PROMPTS = ['tour', 'flowchart', 'website', 'fix'].map((id) => HELP_TOPICS.find((h) => h.id === id)!);
