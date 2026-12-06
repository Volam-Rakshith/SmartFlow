
// ---------------- Number guessing ----------------
let max = store.get('max', CONFIG.max);
let secret, low, high, tries, done;
const status = $('#status');

function paint() {
  $$('[data-max]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.max) === max)));
  $('#tries').textContent = tries;
  $('#bounds').textContent = done ? 'The number was ' + secret : 'Between ' + low + ' and ' + high;
  const fill = $('#fill');
  fill.style.left = ((low - 1) / max) * 100 + '%';
  fill.style.width = ((high - low + 1) / max) * 100 + '%';
  const best = store.get('best-' + max, null);
  $('#best').textContent = best ? best + ' tries' : '—';
}
function newGame() {
  secret = 1 + Math.floor(Math.random() * max);
  low = 1; high = max; tries = 0; done = false;
  status.className = 'big';
  status.textContent = "I'm thinking of a number between 1 and " + max + '.';
  $('#history').innerHTML = '';
  $('#guess').value = '';
  $('#guess').min = 1; $('#guess').max = max;
  paint();
}
function guess(n) {
  if (done) return;
  if (!Number.isInteger(n) || n < 1 || n > max) {
    status.className = 'big'; status.textContent = 'Type a whole number from 1 to ' + max + '.';
    const f = $('#form'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
    return;
  }
  tries += 1;
  const li = document.createElement('li');
  li.textContent = n;
  if (n === secret) {
    done = true;
    li.className = 'ok';
    status.className = 'big win';
    status.textContent = 'Yes! It was ' + secret + '. You got it in ' + tries + (tries === 1 ? ' try 🎯' : ' tries 🎉');
    const best = store.get('best-' + max, null);
    if (!best || tries < best) { store.set('best-' + max, tries); toast('New best!'); }
  } else {
    const gap = Math.abs(n - secret) / max;
    if (n < secret) { low = Math.max(low, n + 1); li.className = 'up'; } else { high = Math.min(high, n - 1); li.className = 'down'; }
    status.className = 'big ' + (gap <= 0.05 ? 'hot' : gap >= 0.3 ? 'cold' : '');
    status.textContent = (n < secret ? 'Higher' : 'Lower') + ' than ' + n + (gap <= 0.05 ? ' — very close! 🔥' : gap >= 0.3 ? ' — far away ❄️' : '.');
  }
  $('#history').appendChild(li);
  paint();
}
$('#form').addEventListener('submit', (e) => { e.preventDefault(); guess(Number($('#guess').value)); $('#guess').value = ''; $('#guess').focus(); });
$$('[data-max]').forEach((b) => b.addEventListener('click', () => { max = Number(b.dataset.max); store.set('max', max); newGame(); }));
$('#new').addEventListener('click', newGame);
newGame();
