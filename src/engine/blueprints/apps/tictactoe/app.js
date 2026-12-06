
// ---------------- Tic-tac-toe ----------------
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const state = {
  board: Array(9).fill(''),
  turn: 'X',
  over: false,
  mode: store.get('mode', CONFIG.mode),
  level: store.get('level', CONFIG.level),
  scores: store.get('scores', { X: 0, O: 0, D: 0 }),
  starter: 'X',
};
const boardEl = $('#board');
const statusEl = $('#status');

function winnerOf(b) {
  for (const line of LINES) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { player: b[a], line };
  }
  return b.every(Boolean) ? { player: 'D', line: [] } : null;
}

// Minimax with alpha-beta: the computer never loses on "Unbeatable".
function minimax(b, player, depth, alpha, beta) {
  const w = winnerOf(b);
  if (w) return w.player === 'O' ? 10 - depth : w.player === 'X' ? depth - 10 : 0;
  let best = player === 'O' ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = player;
    const score = minimax(b, player === 'O' ? 'X' : 'O', depth + 1, alpha, beta);
    b[i] = '';
    if (player === 'O') { best = Math.max(best, score); alpha = Math.max(alpha, score); }
    else { best = Math.min(best, score); beta = Math.min(beta, score); }
    if (beta <= alpha) break;
  }
  return best;
}
function bestMove(b) {
  let best = -Infinity, moves = [];
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = 'O';
    const s = minimax(b, 'X', 0, -Infinity, Infinity);
    b[i] = '';
    if (s > best) { best = s; moves = [i]; } else if (s === best) moves.push(i);
  }
  return moves[Math.floor(Math.random() * moves.length)];
}
function computerMove() {
  const free = state.board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const random = () => free[Math.floor(Math.random() * free.length)];
  if (state.level === 'easy') return Math.random() < 0.25 ? bestMove(state.board.slice()) : random();
  if (state.level === 'medium') return Math.random() < 0.7 ? bestMove(state.board.slice()) : random();
  return bestMove(state.board.slice());
}

function names() {
  return state.mode === 'cpu' ? { X: 'You (X)', O: 'Computer (O)' } : { X: 'Player X', O: 'Player O' };
}
function render() {
  const n = names();
  $('#label-x').textContent = n.X;
  $('#label-o').textContent = n.O;
  $('#score-x').textContent = state.scores.X;
  $('#score-o').textContent = state.scores.O;
  $('#score-d').textContent = state.scores.D;
  $('.score.x').classList.toggle('turn', !state.over && state.turn === 'X');
  $('.score.o').classList.toggle('turn', !state.over && state.turn === 'O');
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  $$('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === state.level)));
  $('#levels').style.visibility = state.mode === 'cpu' ? 'visible' : 'hidden';
  const w = winnerOf(state.board);
  state.board.forEach((v, i) => {
    const cell = boardEl.children[i];
    cell.className = 'cell' + (v ? ' ' + v.toLowerCase() : '') + (w && w.line.includes(i) ? ' win' : '');
    if (cell.dataset.v !== v) { cell.innerHTML = v ? '<span>' + v + '</span>' : ''; cell.dataset.v = v; }
    cell.disabled = !!v || state.over || (state.mode === 'cpu' && state.turn === 'O');
    cell.setAttribute('aria-label', 'Square ' + (i + 1) + (v ? ', ' + v : ', empty'));
  });
}
function setStatus(text) { statusEl.textContent = text; }

function finish(w) {
  state.over = true;
  state.scores[w.player] += 1;
  store.set('scores', state.scores);
  const n = names();
  if (w.player === 'D') setStatus("It's a draw!");
  else if (state.mode === 'cpu') setStatus(w.player === 'X' ? 'You win! 🎉' : 'Computer wins — try again!');
  else setStatus(n[w.player].replace(/ \(.\)/, '') + ' wins! 🎉');
  if (w.player === 'D') { boardEl.classList.remove('shake'); void boardEl.offsetWidth; boardEl.classList.add('shake'); }
}

function play(i) {
  if (state.over || state.board[i]) return;
  state.board[i] = state.turn;
  const w = winnerOf(state.board);
  if (w) { finish(w); render(); return; }
  state.turn = state.turn === 'X' ? 'O' : 'X';
  if (state.mode === 'cpu' && state.turn === 'O') {
    setStatus('Computer is thinking…');
    render();
    setTimeout(() => { if (!state.over && state.turn === 'O') play(computerMove()); }, 420);
    return;
  }
  setStatus(state.mode === 'cpu' ? 'Your turn' : names()[state.turn].replace(/ \(.\)/, '') + "'s turn");
  render();
}

function newRound() {
  state.board = Array(9).fill('');
  state.over = false;
  // Players take turns to start; against the computer you always start the first round.
  state.starter = state.starter === 'X' ? 'O' : 'X';
  if (state.mode === 'cpu' && state.starter === 'O' && state.scores.X + state.scores.O + state.scores.D === 0) state.starter = 'X';
  state.turn = state.starter;
  setStatus(state.mode === 'cpu' ? (state.turn === 'X' ? 'Your turn' : 'Computer starts…') : names()[state.turn].replace(/ \(.\)/, '') + "'s turn");
  render();
  if (state.mode === 'cpu' && state.turn === 'O') setTimeout(() => play(computerMove()), 500);
}

for (let i = 0; i < 9; i++) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.dataset.v = '';
  cell.setAttribute('role', 'gridcell');
  cell.addEventListener('click', () => play(i));
  cell.addEventListener('keydown', (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    boardEl.children[(i + move + 9) % 9].focus();
  });
  boardEl.appendChild(cell);
}
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => { state.mode = b.dataset.mode; store.set('mode', state.mode); state.starter = 'O'; newRound(); }));
$$('[data-level]').forEach((b) => b.addEventListener('click', () => { state.level = b.dataset.level; store.set('level', state.level); render(); toast('Difficulty: ' + b.textContent); }));
$('#again').addEventListener('click', newRound);
$('#reset').addEventListener('click', () => { state.scores = { X: 0, O: 0, D: 0 }; store.set('scores', state.scores); state.starter = 'O'; newRound(); toast('Scores reset'); });

state.starter = 'O';
newRound();
