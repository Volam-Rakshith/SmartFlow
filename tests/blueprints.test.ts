import { describe, expect, it } from 'vitest';
import { BLUEPRINTS, blueprintWorkflow, coerceAppChoice, colourVars, defaultsFor, generateApp, matchBlueprint } from '../src/engine/blueprints';
import { quizBankFor, QUIZ_BANKS } from '../src/engine/blueprints/quizBank';
import { validateWorkflow } from '../src/engine/validate';

const ids = (t: string) => matchBlueprint(t)?.blueprint.id ?? null;

describe('built-in app matching', () => {
  it('recognises the apps people ask for', () => {
    expect(ids('tic tac Toe')).toBe('tictactoe');
    expect(ids('make me a tic-tac-toe game')).toBe('tictactoe');
    expect(ids('noughts and crosses')).toBe('tictactoe');
    expect(ids('snake game')).toBe('snake');
    expect(ids('snake')).toBe('snake');
    expect(ids('memory matching game with cards')).toBe('memory');
    expect(ids('rock paper scissors')).toBe('rps');
    expect(ids('stone paper scissors game')).toBe('rps');
    expect(ids('number guessing game')).toBe('guess');
    expect(ids('guess the number between 1 and 1000')).toBe('guess');
    expect(ids('build a calculator')).toBe('calculator');
    expect(ids('to-do list app')).toBe('todo');
    expect(ids('todo app')).toBe('todo');
    expect(ids('a quiz about space')).toBe('quiz');
    expect(ids('expense tracker')).toBe('expenses');
    expect(ids('pomodoro timer')).toBe('timer');
    expect(ids('unit converter')).toBe('converter');
    expect(ids('BMI calculator')).toBe('bmi');
    expect(ids('random password generator')).toBe('password');
  });

  it('does not grab unrelated requests', () => {
    expect(ids('make me a portfolio website about me')).toBeNull();
    expect(ids('a website about snakes and other reptiles for my school project')).toBeNull();
    expect(ids('library management system with books and members')).toBeNull();
    expect(ids('a website to do my homework planning')).toBeNull();
    expect(ids('simple interest calculator')).toBeNull();
    expect(ids('age calculator')).toBeNull();
    expect(ids('')).toBeNull();
  });

  it('reads options and the language from the request', () => {
    const m = matchBlueprint('unbeatable tic tac toe in python')!;
    expect(m.stack).toBe('python');
    expect(m.options.level).toBe('hard');
    expect(matchBlueprint('tic tac toe for two players')!.options.mode).toBe('2p');
    expect(matchBlueprint('snake game in python')!.stack).toBe('html'); // no terminal version
    expect(matchBlueprint('guess the number 1 to 1000')!.options.max).toBe(1000);
    expect(matchBlueprint('quiz about planets')!.options.topic).toBe('space');
    expect(matchBlueprint('expense tracker in dollars')!.options.currency).toBe('$');
  });

  it('picks quiz topics', () => {
    expect(quizBankFor('maths quiz').id).toBe('maths');
    expect(quizBankFor('quiz on india').id).toBe('india');
    expect(quizBankFor('make a quiz app in python').id).toBe('general');
    for (const b of QUIZ_BANKS) for (const q of b.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(4);
    }
  });
});

describe('built-in app generation', () => {
  for (const b of BLUEPRINTS) {
    it(`${b.id}: web files are complete and the JavaScript parses`, () => {
      const { files, warnings } = generateApp({ id: b.id, accent: b.accent, theme: 'auto', options: defaultsFor(b) }, 'html', `My ${b.title}`);
      expect(warnings).toEqual([]);
      expect(Object.keys(files).sort()).toEqual(['README.md', 'app.js', 'index.html', 'style.css']);
      for (const content of Object.values(files)) expect(content).not.toMatch(/__[A-Z_]{3,}__/);
      expect(files['index.html']).toContain(`<title>My ${b.title}</title>`);
      expect(files['index.html']).toContain('src="app.js"');
      expect(() => new Function(files['app.js'])).not.toThrow();
      // every id the script looks up exists in the page
      for (const m of files['app.js'].matchAll(/\$\('#([\w-]+)'\)/g)) expect(files['index.html']).toContain(`id="${m[1]}"`);
    });
    it(`${b.id}: the "how it works" flowchart is valid`, () => {
      const wf = blueprintWorkflow(b.id);
      const v = validateWorkflow(wf);
      expect(v.issues.filter((i) => i.severity !== 'info')).toEqual([]);
      expect(wf.nodes.length).toBeGreaterThanOrEqual(8);
    });
    if (b.python) {
      it(`${b.id}: terminal Python version is filled in`, () => {
        const { files } = generateApp({ id: b.id, accent: b.accent, theme: 'auto', options: defaultsFor(b) }, 'python', 'Test "app"');
        expect(Object.keys(files).sort()).toEqual(['README.md', 'main.py']);
        expect(files['main.py']).not.toMatch(/__[A-Z_]{3,}__/);
        expect(files['main.py']).toContain('def main()');
        expect(files['main.py']).toContain('Test app');
      });
    }
  }

  it('falls back to the web version when there is no terminal version', () => {
    const r = generateApp({ id: 'snake', accent: '#16a34a', theme: 'auto', options: {} }, 'python', 'Snake');
    expect(r.files['index.html']).toBeTruthy();
    expect(r.warnings[0]).toMatch(/HTML\/CSS\/JS/);
  });

  it('escapes the name in HTML and keeps dark-mode buttons visible for a black accent', () => {
    const { files } = generateApp({ id: 'tictactoe', accent: '#111111', theme: 'dark', options: {} }, 'html', '<b>X & O</b>');
    expect(files['index.html']).toContain('&lt;b&gt;X &amp; O&lt;/b&gt;');
    expect(files['app.js']).not.toContain('</b>');
    expect(colourVars('#111111').__ACCENT_DARK__).not.toBe('#111111');
    expect(colourVars('#ffd400').__ON_ACCENT__).toBe('#111111');
  });

  it('cleans untrusted app settings', () => {
    expect(coerceAppChoice({ id: 'nope' })).toBeUndefined();
    const c = coerceAppChoice({ id: 'tictactoe', accent: 'red;}', theme: 'x', options: { level: 'god', mode: '2p' } })!;
    expect(c).toEqual({ id: 'tictactoe', accent: '#2563eb', theme: 'auto', options: { mode: '2p', level: 'medium' } });
  });
});
