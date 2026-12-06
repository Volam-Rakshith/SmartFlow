
// ---------------- Password generator ----------------
// Uses crypto.getRandomValues (a secure random source), never Math.random.
const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/' };
const SIMILAR = /[0O1lI|]/g;
let recent = store.get('recent', []);

function randInt(n) { const a = new Uint32Array(1); const lim = Math.floor(0xffffffff / n) * n; do { crypto.getRandomValues(a); } while (a[0] >= lim); return a[0] % n; }
function generate() {
  const len = Number($('#len').value);
  const chosen = Object.keys(SETS).filter((k) => $('#' + k).checked);
  if (!chosen.length) { $('#lower').checked = true; chosen.push('lower'); toast('At least one kind of character is needed'); }
  const pools = chosen.map((k) => ($('#similar').checked ? SETS[k].replace(SIMILAR, '') : SETS[k]));
  const all = pools.join('');
  const chars = pools.map((p) => p[randInt(p.length)]); // one of each chosen kind
  while (chars.length < len) chars.push(all[randInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  const pw = chars.join('');
  $('#pw').textContent = pw;
  $('#len-text').textContent = len;
  const bits = Math.round(len * Math.log2(all.length));
  const level = bits < 40 ? ['Weak', 25, 'var(--bad)'] : bits < 64 ? ['Okay', 50, '#f59e0b'] : bits < 90 ? ['Strong', 78, 'var(--good)'] : ['Very strong', 100, 'var(--good)'];
  $('#meter').style.width = level[1] + '%';
  $('#meter').style.background = level[2];
  $('#strength-text').textContent = level[0] + ' · about ' + bits + ' bits of randomness';
  store.set('opts', { len, ...Object.fromEntries(['upper', 'lower', 'digits', 'symbols', 'similar'].map((k) => [k, $('#' + k).checked])) });
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { const r = document.createRange(); r.selectNodeContents($('#pw')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Press Ctrl+C / long-press to copy'); }
  recent = [text].concat(recent.filter((x) => x !== text)).slice(0, 5);
  store.set('recent', recent);
  paintRecent();
}
function paintRecent() {
  $('#recent').innerHTML = '';
  recent.forEach((p) => { const li = document.createElement('li'); li.textContent = p; li.title = 'Copy again'; li.addEventListener('click', () => copy(p)); $('#recent').appendChild(li); });
}
const saved = store.get('opts', null);
if (saved) { $('#len').value = saved.len; ['upper', 'lower', 'digits', 'symbols', 'similar'].forEach((k) => { if (k in saved) $('#' + k).checked = saved[k]; }); }
['len', 'upper', 'lower', 'digits', 'symbols', 'similar'].forEach((id) => $('#' + id).addEventListener('input', generate));
$('#regen').addEventListener('click', generate);
$('#copy').addEventListener('click', () => copy($('#pw').textContent));
$('#clear').addEventListener('click', () => { recent = []; store.set('recent', recent); paintRecent(); });
generate();
paintRecent();
