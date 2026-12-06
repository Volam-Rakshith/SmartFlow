
// ---------------- Unit converter ----------------
// Each unit is defined by how many base units it is worth (temperature uses formulas).
const UNITS = {
  Length: { base: 'm', units: { Millimetre: 0.001, Centimetre: 0.01, Metre: 1, Kilometre: 1000, Inch: 0.0254, Foot: 0.3048, Yard: 0.9144, Mile: 1609.344 } },
  Weight: { base: 'kg', units: { Gram: 0.001, Kilogram: 1, Tonne: 1000, Ounce: 0.028349523125, Pound: 0.45359237 } },
  Temperature: { units: { Celsius: 0, Fahrenheit: 0, Kelvin: 0 } },
  Volume: { base: 'L', units: { Millilitre: 0.001, Litre: 1, 'Cubic metre': 1000, Teaspoon: 0.00492892, Cup: 0.24, 'Gallon (US)': 3.785411784 } },
  Speed: { base: 'm/s', units: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, Knot: 0.514444 } },
  Data: { base: 'B', units: { Byte: 1, Kilobyte: 1e3, Megabyte: 1e6, Gigabyte: 1e9, Terabyte: 1e12 } },
  Time: { base: 's', units: { Second: 1, Minute: 60, Hour: 3600, Day: 86400, Week: 604800 } },
};
let cat = store.get('cat', CONFIG.category in UNITS ? CONFIG.category : 'Length');

function toC(v, u) { return u === 'Celsius' ? v : u === 'Fahrenheit' ? (v - 32) * 5 / 9 : v - 273.15; }
function fromC(c, u) { return u === 'Celsius' ? c : u === 'Fahrenheit' ? c * 9 / 5 + 32 : c + 273.15; }
function convert(v, from, to) {
  if (cat === 'Temperature') return fromC(toC(v, from), to);
  const u = UNITS[cat].units;
  return (v * u[from]) / u[to];
}
function nice(n) {
  if (!isFinite(n)) return '—';
  const a = Math.abs(n);
  return a !== 0 && (a < 1e-4 || a >= 1e12) ? n.toExponential(4) : Number(n.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 8 });
}
function fillSelects() {
  const names = Object.keys(UNITS[cat].units);
  $('#from').innerHTML = names.map((n) => '<option>' + n + '</option>').join('');
  $('#to').innerHTML = $('#from').innerHTML;
  $('#from').value = store.get('from-' + cat, names[cat === 'Length' ? 3 : 0]);
  $('#to').value = store.get('to-' + cat, names[cat === 'Length' ? 7 : 1]);
  if (!$('#from').value) $('#from').value = names[0];
  if (!$('#to').value) $('#to').value = names[1];
}
function update() {
  const v = Number($('#value').value);
  const from = $('#from').value, to = $('#to').value;
  store.set('from-' + cat, from); store.set('to-' + cat, to);
  if ($('#value').value === '' || isNaN(v)) { $('#result').textContent = '—'; $('#all').innerHTML = ''; $('#formula').textContent = 'Type a number to convert.'; return; }
  $('#result').textContent = nice(convert(v, from, to)) + ' ' + to;
  $('#formula').textContent = '1 ' + from + ' = ' + nice(convert(1, from, to)) + ' ' + to;
  $('#all').innerHTML = Object.keys(UNITS[cat].units).filter((u) => u !== from).map((u) => '<li><span>' + u + '</span><b>' + nice(convert(v, from, u)) + '</b></li>').join('');
}
function setCat(c) {
  cat = c; store.set('cat', c);
  $$('#cats button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === c)));
  fillSelects(); update();
}
$('#cats').innerHTML = Object.keys(UNITS).map((c) => '<button type="button">' + c + '</button>').join('');
$$('#cats button').forEach((b) => b.addEventListener('click', () => setCat(b.textContent)));
['value', 'from', 'to'].forEach((id) => $('#' + id).addEventListener('input', update));
$('#swap').addEventListener('click', () => { const f = $('#from').value; $('#from').value = $('#to').value; $('#to').value = f; update(); });
setCat(cat);
