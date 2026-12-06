
// ---------------- To-do list ----------------
let tasks = store.get('tasks', CONFIG.starter);
let filter = 'all';
let query = '';
const list = $('#tasks');
const today = () => new Date().toISOString().slice(0, 10);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function save() { store.set('tasks', tasks); }
function fmtDate(d) { try { return new Date(d + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch { return d; } }
function render() {
  $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  const order = { high: 0, normal: 1, low: 2 };
  const shown = tasks
    .filter((t) => (filter === 'all' ? true : filter === 'done' ? t.done : !t.done))
    .filter((t) => !query || t.text.toLowerCase().includes(query))
    .sort((a, b) => Number(a.done) - Number(b.done) || order[a.priority] - order[b.priority] || (a.due || '9').localeCompare(b.due || '9'));
  list.innerHTML = '';
  list.dataset.empty = tasks.length ? 'Nothing here.' : 'No tasks yet — add your first one above.';
  for (const t of shown) {
    const li = document.createElement('li');
    li.className = 'task' + (t.done ? ' done' : '');
    const late = t.due && !t.done && t.due < today();
    li.innerHTML = '<input type="checkbox"><div class="t"><strong></strong><small></small></div><div class="acts"><button type="button" class="edit" aria-label="Edit">✎</button><button type="button" class="del" aria-label="Delete">✕</button></div>';
    const box = li.querySelector('input');
    box.checked = t.done;
    box.setAttribute('aria-label', 'Mark "' + t.text + '" as done');
    li.querySelector('strong').textContent = t.text;
    const meta = li.querySelector('small');
    meta.innerHTML = '<span class="pri ' + t.priority + '"></span>' + t.priority[0].toUpperCase() + t.priority.slice(1) + (t.due ? ' · <span class="' + (late ? 'late' : '') + '">' + (late ? 'Overdue · ' : 'Due ') + fmtDate(t.due) + '</span>' : '');
    box.addEventListener('change', () => { t.done = box.checked; save(); render(); if (t.done) toast('Nice work! ✓'); });
    li.querySelector('.del').addEventListener('click', () => { tasks = tasks.filter((x) => x.id !== t.id); save(); render(); toast('Task deleted'); });
    li.querySelector('.edit').addEventListener('click', () => {
      const text = prompt('Edit task', t.text);
      if (text && text.trim()) { t.text = text.trim().slice(0, 200); save(); render(); }
    });
    list.appendChild(li);
  }
  const done = tasks.filter((t) => t.done).length;
  $('#count').textContent = tasks.length ? done + ' of ' + tasks.length + ' done' : '';
  $('#bar').style.width = tasks.length ? (done / tasks.length) * 100 + '%' : '0';
  $('#clear').disabled = !done;
}
$('#add').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#text').value.trim();
  if (!text) return;
  tasks.push({ id: uid(), text, priority: $('#priority').value, due: $('#due').value || '', done: false });
  save();
  $('#text').value = ''; $('#due').value = ''; $('#priority').value = 'normal';
  if (filter === 'done') filter = 'all';
  render();
  $('#text').focus();
});
$$('[data-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; render(); }));
$('#search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
$('#clear').addEventListener('click', () => { tasks = tasks.filter((t) => !t.done); save(); render(); });
render();
