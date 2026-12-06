
// ---------------- Memory match ----------------
const EMOJI = CONFIG.emoji;
let size = store.get('size', 16);
let deck = [], open = [], moves = 0, matched = 0, started = 0, tick = 0, lock = false;
const grid = $('#grid');

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function bestKey() { return 'best-' + size; }
function paintStats() {
  $('#moves').textContent = moves;
  $('#time').textContent = fmt(started ? Math.floor((Date.now() - started) / 1000) : 0);
  const b = store.get(bestKey(), null);
  $('#best').textContent = b ? b.moves + ' moves' : '—';
  $$('[data-size]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.size) === size)));
}
function deal() {
  clearInterval(tick); started = 0; moves = 0; matched = 0; open = []; lock = false;
  const pick = shuffle(EMOJI.slice()).slice(0, size / 2);
  deck = shuffle(pick.concat(pick));
  grid.style.gridTemplateColumns = 'repeat(' + (size === 12 ? 3 : size === 20 ? 5 : 4) + ', 1fr)';
  grid.innerHTML = '';
  deck.forEach((e, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.setAttribute('aria-label', 'Hidden card ' + (i + 1));
    b.innerHTML = '<div class="inner"><div class="face back"></div><div class="face front">' + e + '</div></div>';
    b.addEventListener('click', () => flip(i, b));
    grid.appendChild(b);
  });
  $('#status').textContent = 'Find all the pairs.';
  paintStats();
}
function flip(i, el) {
  if (lock || el.classList.contains('open') || el.classList.contains('done')) return;
  if (!started) { started = Date.now(); tick = setInterval(paintStats, 500); }
  el.classList.add('open');
  el.setAttribute('aria-label', 'Card ' + deck[i]);
  open.push({ i, el });
  if (open.length < 2) return;
  moves += 1;
  const [a, b] = open;
  if (deck[a.i] === deck[b.i]) {
    a.el.classList.add('done'); b.el.classList.add('done');
    open = []; matched += 2;
    if (matched === deck.length) win();
  } else {
    lock = true;
    setTimeout(() => {
      [a, b].forEach((x) => { x.el.classList.remove('open'); x.el.classList.add('miss'); x.el.setAttribute('aria-label', 'Hidden card'); setTimeout(() => x.el.classList.remove('miss'), 320); });
      open = []; lock = false;
    }, 750);
  }
  paintStats();
}
function win() {
  clearInterval(tick);
  const secs = Math.floor((Date.now() - started) / 1000);
  const prev = store.get(bestKey(), null);
  const record = !prev || moves < prev.moves;
  if (record) store.set(bestKey(), { moves, secs });
  $('#status').textContent = 'All pairs found in ' + moves + ' moves and ' + fmt(secs) + (record ? ' — new best! 🏆' : '!');
  paintStats();
}
$$('[data-size]').forEach((b) => b.addEventListener('click', () => { size = Number(b.dataset.size); store.set('size', size); deal(); }));
$('#restart').addEventListener('click', deal);
deal();
