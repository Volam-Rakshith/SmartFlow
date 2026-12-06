
// ---------------- Snake ----------------
const N = 20;
const SPEEDS = { relaxed: 170, normal: 120, fast: 80 };
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
let snake, dir, nextDir, food, score, timer = 0, running = false, paused = false;
let speed = store.get('speed', CONFIG.speed);
let best = store.get('best', 0);

function fit() {
  const size = Math.round(canvas.getBoundingClientRect().width * (window.devicePixelRatio || 1));
  if (size && canvas.width !== size) { canvas.width = size; canvas.height = size; }
  draw();
}
function placeFood() {
  const free = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
  food = free[Math.floor(Math.random() * free.length)];
}
function reset() {
  snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
  dir = nextDir = { x: 1, y: 0 };
  score = 0;
  placeFood();
  paint();
}
function paint() {
  $('#score').textContent = score;
  $('#best').textContent = best;
  $$('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.speed === speed)));
  draw();
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function draw() {
  if (!snake) return;
  const c = canvas.width / N;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = css('--border');
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if ((x + y) % 2 === 0) { ctx.globalAlpha = 0.35; ctx.fillRect(x * c, y * c, c, c); }
  ctx.globalAlpha = 1;
  // food
  ctx.fillStyle = css('--bad');
  ctx.beginPath(); ctx.arc(food.x * c + c / 2, food.y * c + c / 2, c * 0.36, 0, Math.PI * 2); ctx.fill();
  // snake
  snake.forEach((s, i) => {
    ctx.fillStyle = css('--accent');
    ctx.globalAlpha = i === 0 ? 1 : Math.max(0.45, 1 - i / (snake.length + 6));
    roundRect(s.x * c + 1.5, s.y * c + 1.5, c - 3, c - 3, c * 0.3); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const h = snake[0];
  ctx.fillStyle = css('--on-accent');
  const ex = dir.y !== 0 ? [0.32, 0.68] : [0.5 + dir.x * 0.18, 0.5 + dir.x * 0.18];
  const ey = dir.x !== 0 ? [0.32, 0.68] : [0.5 + dir.y * 0.18, 0.5 + dir.y * 0.18];
  for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(h.x * c + ex[k] * c, h.y * c + ey[k] * c, c * 0.08, 0, Math.PI * 2); ctx.fill(); }
}
function step() {
  dir = nextDir;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  const hitWall = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N;
  const hitSelf = snake.slice(0, -1).some((s) => s.x === head.x && s.y === head.y);
  if (hitWall || hitSelf) return gameOver();
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    score += 1;
    if (score > best) { best = score; store.set('best', best); }
    if (snake.length === N * N) return gameOver(true);
    placeFood();
    if (navigator.vibrate) navigator.vibrate(12);
  } else snake.pop();
  paint();
}
function loop() { clearInterval(timer); timer = setInterval(() => { if (running && !paused) step(); }, SPEEDS[speed]); }
function overlay(title, text, button) {
  $('#ov-title').textContent = title; $('#ov-text').textContent = text; $('#start').textContent = button;
  $('#overlay').hidden = false;
}
function start() { reset(); running = true; paused = false; $('#overlay').hidden = true; $('#pause').textContent = '❚❚'; loop(); }
function gameOver(won) {
  running = false; clearInterval(timer); paint();
  overlay(won ? 'You filled the board! 🏆' : 'Game over', 'Score ' + score + (score >= best && score > 0 ? ' — new best!' : ' · Best ' + best), 'Play again');
}
function togglePause() {
  if (!running) return;
  paused = !paused;
  $('#pause').textContent = paused ? '▶' : '❚❚';
  $('#pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause');
  if (paused) overlay('Paused', 'Take your time.', 'Resume'); else $('#overlay').hidden = true;
}
function turn(name) {
  const d = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[name];
  if (!d || (d.x === -dir.x && d.y === -dir.y)) return;
  nextDir = d;
  if (!running) start();
}

document.addEventListener('keydown', (e) => {
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  if (map[e.key]) { e.preventDefault(); turn(map[e.key]); }
  if (e.key === ' ' || e.key === 'p') { e.preventDefault(); if (running) togglePause(); else start(); }
});
let touch = null;
canvas.addEventListener('touchstart', (e) => { touch = e.touches[0]; }, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (!touch) return;
  const t = e.changedTouches[0], dx = t.clientX - touch.clientX, dy = t.clientY - touch.clientY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  touch = null;
});
$$('[data-dir]').forEach((b) => b.addEventListener('click', () => turn(b.dataset.dir)));
$$('[data-speed]').forEach((b) => b.addEventListener('click', () => { speed = b.dataset.speed; store.set('speed', speed); paint(); if (running) loop(); }));
$('#pause').addEventListener('click', togglePause);
$('#start').addEventListener('click', () => { if (running && paused) togglePause(); else start(); });
window.addEventListener('resize', fit);
reset();
fit();
