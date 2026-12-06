
// ---------------- Calculator ----------------
// A small, safe expression parser (no eval): + - * / % and brackets with normal precedence.
let expr = '';
let history = store.get('history', []);
const exprEl = $('#expr'), outEl = $('#out');

function evaluate(src) {
  const tokens = src.match(/\d+\.?\d*|\.\d+|[-+*/%()]/g) || [];
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];
  function primary() {
    const t = next();
    if (t === '(') { const v = sum(); if (next() !== ')') throw new Error('Missing )'); return v; }
    if (t === '-') return -primary();
    if (t === '+') return primary();
    if (t === undefined || isNaN(Number(t))) throw new Error('Incomplete');
    let v = Number(t);
    while (peek() === '%') { next(); v = v / 100; }
    return v;
  }
  function product() {
    let v = primary();
    while (peek() === '*' || peek() === '/') {
      const op = next(), r = primary();
      if (op === '/' && r === 0) throw new Error("Can't divide by 0");
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() === '+' || peek() === '-') { const op = next(); const r = product(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  const v = sum();
  if (i < tokens.length) throw new Error('Check the expression');
  return Math.round(v * 1e10) / 1e10;
}
function pretty(s) { return s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−'); }
function preview() {
  exprEl.textContent = pretty(expr);
  outEl.classList.remove('err');
  if (!expr) { outEl.textContent = '0'; return; }
  try { outEl.textContent = evaluate(expr).toLocaleString(undefined, { maximumFractionDigits: 10 }); } catch { /* keep last value while typing */ }
}
function paintHistory() {
  $('#history').innerHTML = '';
  history.slice().reverse().forEach((h) => {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><b></b>';
    li.firstChild.textContent = pretty(h.expr) + ' =';
    li.lastChild.textContent = h.result;
    li.title = 'Use this result';
    li.addEventListener('click', () => { expr = String(h.raw); preview(); });
    $('#history').appendChild(li);
  });
}
function press(k) {
  if (k === 'C') expr = '';
  else if (k === 'back') expr = expr.slice(0, -1);
  else if (k === '=') {
    if (!expr) return;
    try {
      const v = evaluate(expr);
      history.push({ expr, result: v.toLocaleString(undefined, { maximumFractionDigits: 10 }), raw: v });
      history = history.slice(-30);
      store.set('history', history);
      exprEl.textContent = pretty(expr) + ' =';
      expr = String(v);
      outEl.textContent = v.toLocaleString(undefined, { maximumFractionDigits: 10 });
      paintHistory();
      return;
    } catch (e) { outEl.textContent = e.message; outEl.classList.add('err'); return; }
  } else {
    const last = expr.slice(-1);
    if ('+*/%'.includes(k) && (expr === '' || '+-*/'.includes(last))) { if (expr) expr = expr.slice(0, -1) + k; preview(); return; }
    if (k === '.') { const num = expr.split(/[-+*/()%]/).pop(); if (num.includes('.')) return; if (!num) expr += '0'; }
    expr += k;
  }
  preview();
}
$$('#keys button').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
document.addEventListener('keydown', (e) => {
  const map = { Enter: '=', '=': '=', Backspace: 'back', Escape: 'C', Delete: 'C' };
  const k = map[e.key] || (/^[\d.+\-*/%()]$/.test(e.key) ? e.key : null);
  if (k) { e.preventDefault(); press(k); }
});
$('#clear-history').addEventListener('click', () => { history = []; store.set('history', history); paintHistory(); });
paintHistory();
preview();
