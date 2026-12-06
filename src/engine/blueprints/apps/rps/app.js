
// ---------------- Rock, paper, scissors ----------------
const ICON = { rock: '✊', paper: '✋', scissors: '✌️' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
let target = store.get('target', 0);
let score = { you: 0, cpu: 0 };
let history = [];

function paint() {
  $('#sy').textContent = score.you;
  $('#sc').textContent = score.cpu;
  $$('[data-target]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.target) === target)));
  $('#history').innerHTML = history.slice(-10).map((h) => '<li class="' + h.r + '">' + ICON[h.you] + ' vs ' + ICON[h.cpu] + '</li>').join('');
}
function setHand(id, move, win) {
  const el = $('#' + id);
  el.textContent = ICON[move];
  el.classList.remove('pop', 'win'); void el.offsetWidth; el.classList.add('pop');
  if (win) el.classList.add('win');
}
function play(you) {
  const moves = Object.keys(ICON);
  const cpu = moves[Math.floor(Math.random() * 3)];
  const r = you === cpu ? 'd' : BEATS[you] === cpu ? 'w' : 'l';
  if (r === 'w') score.you += 1; else if (r === 'l') score.cpu += 1;
  setHand('you', you, r === 'w');
  setHand('cpu', cpu, r === 'l');
  history.push({ you, cpu, r });
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  let msg = r === 'd' ? 'Draw — both chose ' + you + '.' : r === 'w' ? cap(you) + ' beats ' + cpu + '. You win this round!' : cap(cpu) + ' beats ' + you + '. Computer wins this round.';
  if (target && (score.you === target || score.cpu === target)) {
    msg = score.you === target ? 'You won the match ' + score.you + '–' + score.cpu + '! 🏆' : 'Computer won the match ' + score.cpu + '–' + score.you + '. Rematch?';
    $$('.choice').forEach((b) => (b.disabled = true));
  }
  $('#status').textContent = msg;
  paint();
}
function reset() {
  score = { you: 0, cpu: 0 }; history = [];
  $('#you').textContent = '❔'; $('#cpu').textContent = '❔';
  $('#you').classList.remove('win'); $('#cpu').classList.remove('win');
  $$('.choice').forEach((b) => (b.disabled = false));
  $('#status').textContent = target ? 'First to ' + target + ' wins the match.' : 'Make your move!';
  paint();
}
$$('.choice').forEach((b) => b.addEventListener('click', () => play(b.dataset.move)));
$$('[data-target]').forEach((b) => b.addEventListener('click', () => { target = Number(b.dataset.target); store.set('target', target); reset(); }));
$('#reset').addEventListener('click', reset);
document.addEventListener('keydown', (e) => { const m = { r: 'rock', p: 'paper', s: 'scissors' }[e.key]; if (m && !$('.choice').disabled) play(m); });
reset();
