
// ---------------- Quiz ----------------
// Edit CONFIG.questions to change the quiz: { q, options: [...], answer: index, why }.
const QUESTIONS = CONFIG.questions;
let order = [], index = 0, score = 0, answers = [], timer = 0, left = 0;
const show = (id) => ['start-screen', 'quiz-screen', 'end-screen'].forEach((s) => ($('#' + s).hidden = s !== id));

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function intro() {
  $('#topic').textContent = CONFIG.topic;
  $('#intro').textContent = QUESTIONS.length + ' questions. Pick the right answer — you will see an explanation after each one.';
  const best = store.get('best', null);
  $('#best').textContent = best === null ? '' : 'Your best: ' + best + ' / ' + QUESTIONS.length;
  $('#timed').checked = store.get('timed', false);
  show('start-screen');
}
function start() {
  store.set('timed', $('#timed').checked);
  order = shuffle(QUESTIONS.map((_, i) => i));
  index = 0; score = 0; answers = [];
  show('quiz-screen');
  ask();
}
function ask() {
  const q = QUESTIONS[order[index]];
  $('#progress-text').textContent = 'Question ' + (index + 1) + ' of ' + order.length;
  $('#bar').style.width = (index / order.length) * 100 + '%';
  $('#score').textContent = score;
  $('#question').textContent = q.q;
  $('#explain').textContent = '';
  $('#next').hidden = true;
  const box = $('#answers');
  box.innerHTML = '';
  q.options.forEach((opt, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'answer';
    b.innerHTML = '<b>' + 'ABCD'[i] + '</b><span></span>';
    b.lastChild.textContent = opt;
    b.addEventListener('click', () => choose(i));
    box.appendChild(b);
  });
  clearInterval(timer);
  const timed = $('#timed').checked;
  $('#timer').hidden = !timed;
  if (timed) {
    left = 20;
    $('#timer').textContent = '⏱ ' + left;
    timer = setInterval(() => { left -= 1; $('#timer').textContent = '⏱ ' + left; if (left <= 0) choose(-1); }, 1000);
  }
}
function choose(i) {
  clearInterval(timer);
  const q = QUESTIONS[order[index]];
  const buttons = $$('.answer');
  if (buttons[0].disabled) return;
  buttons.forEach((b, j) => { b.disabled = true; if (j === q.answer) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
  const correct = i === q.answer;
  if (correct) score += 1;
  answers.push({ q: q.q, chosen: i, answer: q.answer, options: q.options });
  $('#score').textContent = score;
  $('#explain').textContent = (i === -1 ? "Time's up! " : correct ? 'Correct! ' : 'Not quite. ') + (q.why || 'The answer is ' + q.options[q.answer] + '.');
  $('#next').textContent = index === order.length - 1 ? 'See results' : 'Next question';
  $('#next').hidden = false;
  $('#next').focus();
}
function next() {
  index += 1;
  if (index < order.length) ask(); else finish();
}
function finish() {
  const pct = Math.round((score / order.length) * 100);
  const best = store.get('best', null);
  if (best === null || score > best) store.set('best', score);
  $('#ring').style.setProperty('--p', String(pct));
  $('#percent').textContent = pct + '%';
  $('#verdict').textContent = pct === 100 ? 'Perfect score! 🏆' : pct >= 70 ? 'Great job! 🎉' : pct >= 40 ? 'Good effort!' : 'Keep practising!';
  $('#summary').textContent = 'You answered ' + score + ' of ' + order.length + ' correctly' + (best !== null && score > best ? ' — a new best!' : '.');
  $('#review').hidden = true;
  $('#review').innerHTML = answers.map((a) => '<li><span class="' + (a.chosen === a.answer ? 'ok">✓ ' : 'no">✗ ') + '</span>' + esc(a.q) + '<small>Answer: ' + esc(a.options[a.answer]) + (a.chosen !== a.answer ? ' · You chose: ' + (a.chosen === -1 ? 'no answer' : esc(a.options[a.chosen])) : '') + '</small></li>').join('');
  show('end-screen');
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
$('#start').addEventListener('click', start);
$('#next').addEventListener('click', next);
$('#again').addEventListener('click', start);
$('#review-btn').addEventListener('click', () => { $('#review').hidden = !$('#review').hidden; });
document.addEventListener('keydown', (e) => {
  if ($('#quiz-screen').hidden) return;
  const i = 'abcd'.indexOf(e.key.toLowerCase());
  if (i >= 0 && $$('.answer')[i] && !$$('.answer')[i].disabled) choose(i);
  else if (e.key === 'Enter' && !$('#next').hidden) next();
});
intro();
