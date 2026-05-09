import './style.css';
import Phaser from 'phaser';
import { createGame, GAME_EVENTS } from './game/createGame';
import { CHARACTER_SHEET_COLS, IDLE_FRAME } from './game/config';
import { mountAdminPanel } from './admin/EmployeeEditor';
import { store } from './state/store';
import type { Employee } from './shared/types';

const AVATAR_COL = IDLE_FRAME % CHARACTER_SHEET_COLS;
const AVATAR_ROW = Math.floor(IDLE_FRAME / CHARACTER_SHEET_COLS);

type Screen = 'start' | 'game' | 'result';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const screens: Record<Screen, HTMLElement> = {
  start: $('start-screen'),
  game: $('game-screen'),
  result: $('result-screen'),
};

function showScreen(name: Screen): void {
  for (const key of Object.keys(screens) as Screen[]) {
    screens[key].classList.toggle('is-active', key === name);
  }
}

// ---------- Game lifecycle ------------------------------------------------

let game: Phaser.Game | null = null;
let gameReady = false;
const gameRoot = $('game-root');

function ensureGame(): Phaser.Game {
  if (game) return game;
  game = createGame(gameRoot);
  game.events.once(GAME_EVENTS.READY, () => {
    gameReady = true;
  });
  game.events.on(GAME_EVENTS.ROUND_COMPLETE, (employeeId: string | null) => {
    if (!employeeId) {
      showStart();
      return;
    }
    showResult(employeeId);
  });
  return game;
}

function startRound(): void {
  const active = store.getActiveEmployees();
  if (active.length < 2) {
    renderStart();
    return;
  }
  ensureGame();
  showScreen('game');
  const launch = () => {
    game!.scene.stop('MusicalChairsScene');
    game!.scene.start('MusicalChairsScene');
    requestAnimationFrame(() => game?.scale.refresh());
  };
  if (gameReady) {
    launch();
  } else {
    game!.events.once(GAME_EVENTS.READY, launch);
  }
}

// ---------- Start screen --------------------------------------------------

const headerCycle = $('header-cycle');
const startActive = $('start-active');
const startWaiting = $('start-waiting');
const startCycle = $('start-cycle');
const startRoster = $('start-roster');
const startButton = $<HTMLButtonElement>('start-button');
const startWarning = $('start-warning');

function renderStart(): void {
  const state = store.getState();
  const active = store.getActiveEmployees();
  const waiting = store.getWaitingEmployees();

  headerCycle.textContent = `Cycle ${state.cycleNumber} · ${state.teamName}`;
  startActive.textContent = String(active.length);
  startWaiting.textContent = String(waiting.length);
  startCycle.textContent = String(state.cycleNumber);

  startRoster.innerHTML = '';
  if (active.length === 0 && waiting.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'roster-empty';
    empty.textContent = 'No one in the roster yet. Add people from "Manage roster".';
    startRoster.appendChild(empty);
  } else {
    for (const emp of active) startRoster.appendChild(rosterChip(emp, 'active'));
    for (const emp of waiting) startRoster.appendChild(rosterChip(emp, 'waiting'));
  }

  const ready = active.length >= 2;
  startButton.disabled = !ready;
  startWarning.classList.toggle('hidden', ready);
}

function rosterChip(emp: Employee, status: 'active' | 'waiting'): HTMLElement {
  const chip = document.createElement('div');
  chip.className = `roster-chip${status === 'waiting' ? ' is-waiting' : ''}`;

  const avatar = makePixelAvatar(emp.spriteKey ?? 'character_1', 'md');
  chip.appendChild(avatar);

  const text = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'roster-name';
  name.textContent = emp.name;
  const stat = document.createElement('div');
  stat.className = 'roster-status';
  stat.textContent = status === 'active' ? 'Active' : 'Already master';
  text.append(name, stat);
  chip.appendChild(text);

  return chip;
}

function makePixelAvatar(spriteKey: string, size: 'sm' | 'md' | 'xl' = 'sm'): HTMLDivElement {
  const div = document.createElement('div');
  div.className = `pixel-avatar${size === 'md' ? ' avatar-md' : size === 'xl' ? ' avatar-xl' : ''}`;
  div.style.backgroundImage = `url(assets/characters/${spriteKey}.png)`;
  div.style.setProperty('--avatar-col', String(AVATAR_COL));
  div.style.setProperty('--avatar-row', String(AVATAR_ROW));
  return div;
}

startButton.addEventListener('click', () => startRound());

function showStart(): void {
  renderStart();
  showScreen('start');
}

// ---------- Result screen -------------------------------------------------

const resultAvatar = $('result-avatar');
const resultName = $('result-name');
const resultTime = $('result-time');
const resultCycle = $('result-cycle');
const resultCycleNote = $('result-cycle-note');
const resultNext = $<HTMLButtonElement>('result-next');
const resultBack = $<HTMLButtonElement>('result-back');
const confettiLayer = $('confetti-layer');

function showResult(employeeId: string): void {
  const employee = store.getEmployee(employeeId);
  if (!employee) {
    showStart();
    return;
  }
  const state = store.getState();
  const totalEnabled = state.employees.filter(e => e.isEnabled).length;
  const selectedThisCycle = state.waitingEmployeeIds.length;

  resultAvatar.style.backgroundImage = `url(assets/characters/${employee.spriteKey ?? 'character_1'}.png)`;
  resultAvatar.style.setProperty('--avatar-col', String(AVATAR_COL));
  resultAvatar.style.setProperty('--avatar-row', String(AVATAR_ROW));

  resultName.textContent = `${employee.name} is the Daily Master!`;
  resultTime.textContent = `Selected ${new Date().toLocaleString()}`;
  resultCycle.textContent = `Cycle ${state.cycleNumber} · ${selectedThisCycle} of ${totalEnabled} already selected`;

  const willResetNext = store.getActiveEmployees().length < 2;
  resultCycleNote.classList.toggle('hidden', !willResetNext);
  resultCycleNote.textContent = willResetNext
    ? 'All employees have been selected. The next round starts a new cycle.'
    : '';

  spawnConfetti();
  showScreen('result');
}

function spawnConfetti(): void {
  confettiLayer.innerHTML = '';
  const colors = ['#ffb84a', '#ff7a59', '#ff5c7a', '#6f8cff', '#4ade80', '#c084fc'];
  for (let i = 0; i < 80; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = `${2.4 + Math.random() * 2.6}s`;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    piece.style.width = `${6 + Math.random() * 6}px`;
    piece.style.height = `${10 + Math.random() * 8}px`;
    confettiLayer.appendChild(piece);
  }
  setTimeout(() => (confettiLayer.innerHTML = ''), 5500);
}

resultNext.addEventListener('click', () => startRound());
resultBack.addEventListener('click', () => showStart());

// ---------- Admin drawer --------------------------------------------------

const adminRoot = $('admin-root');
const scrim = $('admin-scrim');
const toggleBtn = $('toggle-admin');
mountAdminPanel(adminRoot);

function setAdminOpen(open: boolean): void {
  document.body.classList.toggle('admin-open', open);
  adminRoot.setAttribute('aria-hidden', open ? 'false' : 'true');
  scrim.setAttribute('aria-hidden', open ? 'false' : 'true');
}

toggleBtn.addEventListener('click', () => setAdminOpen(!document.body.classList.contains('admin-open')));
scrim.addEventListener('click', () => setAdminOpen(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('admin-open')) setAdminOpen(false);
});

// Re-render the start screen whenever state changes (only matters when we're on it).
store.subscribe(() => {
  if (screens.start.classList.contains('is-active')) renderStart();
});

// First paint.
renderStart();
showScreen('start');

// ---------- HMR safety ----------------------------------------------------

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (game) {
      game.destroy(true);
      game = null;
      gameReady = false;
    }
  });
}
