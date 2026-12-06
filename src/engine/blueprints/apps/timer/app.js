
// ---------------- Focus timer & stopwatch ----------------
const LENGTHS = { focus: CONFIG.focus * 60, short: 5 * 60, long: 15 * 60 };
const LABELS = { focus: 'Focus', short: 'Short break', long: 'Long break', stopwatch: 'Stopwatch' };
let mode = 'focus', running = false, endAt = 0, startedAt = 0, elapsed = 0, remaining = LENGTHS.focus, tick = 0, laps = [];
let sessions = store.get('sessions-' + new Date().toISOString().slice(0, 10), 0);
const C = 339.3;

function fmt(s, ms) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0') + (ms ? '.' + String(Math.floor((s * 10) % 10)) : '');
}
function paint() {
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('#label').textContent = LABELS[mode];
  $('#toggle').textContent = running ? 'Pause' : (mode === 'stopwatch' ? (elapsed ? 'Resume' : 'Start') : (remaining < LENGTHS[mode] ? 'Resume' : 'Start'));
  $('#lap').hidden = mode !== 'stopwatch';
  $('#lap').disabled = !running;
  if (mode === 'stopwatch') {
    const t = elapsed + (running ? (Date.now() - startedAt) / 1000 : 0);
    $('#time').textContent = fmt(t, true);
    $('#arc').style.strokeDashoffset = String(C - ((t % 60) / 60) * C);
  } else {
    const r = running ? Math.max(0, (endAt - Date.now()) / 1000) : remaining;
    $('#time').textContent = fmt(Math.ceil(r));
    $('#arc').style.strokeDashoffset = String(C * (1 - r / LENGTHS[mode]));
    document.title = (running ? fmt(Math.ceil(r)) + ' · ' : '') + CONFIG.title;
    if (running && r <= 0) done();
  }
  $('#sessions').textContent = sessions ? sessions + ' focus session' + (sessions === 1 ? '' : 's') + ' today' : 'Stay with one task until the timer ends.';
  $('#laps').innerHTML = laps.map((l, i) => '<li>Lap ' + (i + 1) + ' — ' + fmt(l, true) + '</li>').join('');
}
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((d) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.2, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.2); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.22); });
  } catch { /* sound not available */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
function done() {
  running = false; clearInterval(tick); remaining = LENGTHS[mode];
  beep();
  if (mode === 'focus') { sessions += 1; store.set('sessions-' + new Date().toISOString().slice(0, 10), sessions); toast('Focus session done — take a break!', 3000); setMode(sessions % 4 === 0 ? 'long' : 'short'); }
  else { toast('Break over — ready to focus?', 3000); setMode('focus'); }
}
function toggle() {
  if (running) {
    running = false; clearInterval(tick);
    if (mode === 'stopwatch') elapsed += (Date.now() - startedAt) / 1000; else remaining = Math.max(0, (endAt - Date.now()) / 1000);
  } else {
    running = true;
    if (mode === 'stopwatch') startedAt = Date.now(); else endAt = Date.now() + remaining * 1000;
    tick = setInterval(paint, mode === 'stopwatch' ? 100 : 250);
  }
  paint();
}
function reset() { running = false; clearInterval(tick); elapsed = 0; laps = []; remaining = LENGTHS[mode] || 0; document.title = CONFIG.title; paint(); }
function setMode(m) { mode = m; reset(); }
$('#toggle').addEventListener('click', toggle);
$('#reset').addEventListener('click', reset);
$('#lap').addEventListener('click', () => { laps.push(elapsed + (Date.now() - startedAt) / 1000); paint(); });
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); toggle(); } });
paint();
