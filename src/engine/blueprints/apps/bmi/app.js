
// ---------------- BMI calculator ----------------
let units = store.get('units', 'metric');
function setUnits(u) {
  units = u; store.set('units', u);
  $$('[data-units]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.units === u)));
  $('#metric').hidden = u !== 'metric';
  $('#imperial').hidden = u !== 'imperial';
}
function category(bmi) {
  if (bmi < 18.5) return ['Underweight', 'You may be under a healthy weight. Eating regular, balanced meals can help.'];
  if (bmi < 25) return ['Healthy weight', 'You are in the healthy range. Keep up balanced meals and regular activity.'];
  if (bmi < 30) return ['Overweight', 'A little above the healthy range. Small changes like daily walks can make a difference.'];
  return ['Obese', 'Above the healthy range. A doctor can help you make a plan that suits you.'];
}
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  let m, kg;
  if (units === 'metric') { m = Number($('#cm').value) / 100; kg = Number($('#kg').value); }
  else { m = (Number($('#ft').value) * 12 + Number($('#in').value || 0)) * 0.0254; kg = Number($('#lb').value) * 0.45359237; }
  if (!(m >= 0.5 && m <= 2.6) || !(kg >= 10 && kg <= 400)) { toast('Please enter a realistic height and weight'); return; }
  const bmi = kg / (m * m);
  const [name, advice] = category(bmi);
  $('#bmi').textContent = bmi.toFixed(1);
  $('#cat').textContent = name;
  $('#advice').textContent = advice + ' A healthy weight for your height is about ' + (18.5 * m * m).toFixed(0) + '–' + (24.9 * m * m).toFixed(0) + ' kg.';
  $('#marker').style.left = Math.min(100, Math.max(0, ((bmi - 0) / 40) * 100)) + '%';
  $('#result').hidden = false;
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$$('[data-units]').forEach((b) => b.addEventListener('click', () => setUnits(b.dataset.units)));
setUnits(units);
