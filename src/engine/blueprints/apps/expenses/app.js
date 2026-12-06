
// ---------------- Expense tracker ----------------
const CATEGORIES = { expense: CONFIG.categories, income: ['Salary', 'Pocket money', 'Gift', 'Other'] };
let items = store.get('items', []);
let type = 'expense';
const money = (n) => CONFIG.currency + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const monthOf = (d) => d.slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function setType(t) {
  type = t;
  $$('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === t)));
  $('#category').innerHTML = CATEGORIES[t].map((c) => '<option>' + c + '</option>').join('');
}
function months() {
  const set = new Set(items.map((i) => monthOf(i.date)));
  set.add(new Date().toISOString().slice(0, 7));
  return Array.from(set).sort().reverse();
}
function render() {
  const sel = $('#month');
  const current = sel.value || new Date().toISOString().slice(0, 7);
  sel.innerHTML = months().map((m) => '<option value="' + m + '">' + new Date(m + '-01T00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) + '</option>').join('');
  sel.value = current;
  const inMonth = items.filter((i) => monthOf(i.date) === sel.value);
  const income = inMonth.filter((i) => i.type === 'income').reduce((s, i) => s + i.amount, 0);
  const spent = inMonth.filter((i) => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
  $('#income').textContent = money(income);
  $('#spent').textContent = money(spent);
  $('#balance').textContent = money(income - spent);
  const byCat = {};
  inMonth.filter((i) => i.type === 'expense').forEach((i) => { byCat[i.category] = (byCat[i.category] || 0) + i.amount; });
  const top = Math.max(1, ...Object.values(byCat));
  $('#bars').innerHTML = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => '<div class="bar"><span>' + c + '</span><div class="track"><div class="fill" style="width:' + (v / top) * 100 + '%"></div></div><b>' + money(v) + '</b></div>').join('');
  const list = $('#list');
  list.innerHTML = '';
  inMonth.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((i) => {
    const li = document.createElement('li');
    li.innerHTML = '<div><strong></strong><small></small></div><b class="amt ' + (i.type === 'income' ? 'in' : 'out') + '"></b><button type="button" aria-label="Delete">✕</button>';
    li.querySelector('strong').textContent = i.what;
    li.querySelector('small').textContent = i.category + ' · ' + new Date(i.date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    li.querySelector('.amt').textContent = (i.type === 'income' ? '+' : '−') + money(i.amount);
    li.querySelector('button').addEventListener('click', () => { items = items.filter((x) => x.id !== i.id); store.set('items', items); render(); });
    list.appendChild(li);
  });
}
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = Number($('#amount').value);
  if (!(amount > 0)) return toast('Enter an amount above 0');
  items.push({ id: uid(), type, what: $('#what').value.trim(), amount, category: $('#category').value, date: $('#date').value });
  store.set('items', items);
  $('#month').value = monthOf($('#date').value);
  $('#what').value = ''; $('#amount').value = '';
  render();
  toast(type === 'income' ? 'Income added' : 'Expense added');
});
$('#month').addEventListener('change', render);
$$('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
$('#export').addEventListener('click', () => {
  const rows = [['Date', 'Type', 'Description', 'Category', 'Amount']].concat(items.map((i) => [i.date, i.type, i.what, i.category, i.amount]));
  const csv = rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'expenses.csv';
  a.click();
});
$('#date').value = new Date().toISOString().slice(0, 10);
setType('expense');
render();
