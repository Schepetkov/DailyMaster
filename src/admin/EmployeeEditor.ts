import { store } from '../state/store';
import type { Employee } from '../shared/types';
import { CHARACTER_SPRITE_KEYS } from '../shared/types';
import { CHARACTER_SHEET_COLS, IDLE_FRAME } from '../game/config';
import { alertDialog, confirmDialog } from './dialog';

const AVATAR_COL = IDLE_FRAME % CHARACTER_SHEET_COLS;
const AVATAR_ROW = Math.floor(IDLE_FRAME / CHARACTER_SHEET_COLS);

export function mountAdminPanel(root: HTMLElement): void {
  root.innerHTML = '';
  root.classList.add('admin-panel');

  const header = document.createElement('div');
  header.className = 'admin-header';
  header.innerHTML = `
    <h2>Employees</h2>
    <p class="admin-sub">Configured in JSON. Changes save instantly to <code>localStorage</code>.</p>
  `;
  root.appendChild(header);

  const teamRow = document.createElement('div');
  teamRow.className = 'admin-team';
  teamRow.innerHTML = `
    <label>Team name</label>
    <input id="admin-team-name" type="text" />
  `;
  root.appendChild(teamRow);

  const audioBlock = document.createElement('div');
  audioBlock.className = 'admin-audio';
  audioBlock.innerHTML = `
    <h3 class="section-title">Audio</h3>
    <label class="slider-row">
      <span>Music</span>
      <input id="admin-music-volume" type="range" min="0" max="100" step="1" />
      <output id="admin-music-volume-out">0%</output>
    </label>
    <label class="slider-row">
      <span>SFX</span>
      <input id="admin-sfx-volume" type="range" min="0" max="100" step="1" />
      <output id="admin-sfx-volume-out">0%</output>
    </label>
  `;
  root.appendChild(audioBlock);

  const musicSlider = audioBlock.querySelector<HTMLInputElement>('#admin-music-volume')!;
  const musicOut = audioBlock.querySelector<HTMLOutputElement>('#admin-music-volume-out')!;
  const sfxSlider = audioBlock.querySelector<HTMLInputElement>('#admin-sfx-volume')!;
  const sfxOut = audioBlock.querySelector<HTMLOutputElement>('#admin-sfx-volume-out')!;

  musicSlider.addEventListener('input', () => {
    const pct = Number(musicSlider.value);
    musicOut.value = `${pct}%`;
    store.setMusicVolume(pct / 100);
  });
  sfxSlider.addEventListener('input', () => {
    const pct = Number(sfxSlider.value);
    sfxOut.value = `${pct}%`;
    store.setSfxVolume(pct / 100);
  });

  const list = document.createElement('div');
  list.className = 'admin-list';
  root.appendChild(list);

  const addRow = document.createElement('div');
  addRow.className = 'admin-add';
  addRow.innerHTML = `
    <input id="admin-new-name" type="text" placeholder="New employee name" />
    <button id="admin-add-btn" type="button">Add</button>
  `;
  root.appendChild(addRow);

  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  actions.innerHTML = `
    <button id="admin-reset-cycle" type="button" class="ghost">Reset cycle</button>
    <button id="admin-reset-all" type="button" class="danger">Reset all (incl. history)</button>
    <button id="admin-export" type="button" class="ghost">Export JSON</button>
    <button id="admin-import" type="button" class="ghost">Import JSON</button>
    <input id="admin-import-file" type="file" accept="application/json" hidden />
  `;
  root.appendChild(actions);

  const history = document.createElement('div');
  history.className = 'admin-history';
  root.appendChild(history);

  const teamInput = teamRow.querySelector<HTMLInputElement>('#admin-team-name')!;
  teamInput.addEventListener('change', () => store.setTeamName(teamInput.value));

  const newNameInput = addRow.querySelector<HTMLInputElement>('#admin-new-name')!;
  const addBtn = addRow.querySelector<HTMLButtonElement>('#admin-add-btn')!;
  addBtn.addEventListener('click', () => {
    const name = newNameInput.value.trim();
    if (!name) return;
    store.upsertEmployee({ name });
    newNameInput.value = '';
  });
  newNameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addBtn.click();
  });

  actions.querySelector<HTMLButtonElement>('#admin-reset-cycle')!.addEventListener('click', async () => {
    const ok = await confirmDialog(
      'Everyone moves back to active and the cycle number bumps by one. History stays.',
      { title: 'Reset current cycle?', confirmLabel: 'Reset cycle' },
    );
    if (ok) store.resetCycle();
  });

  actions.querySelector<HTMLButtonElement>('#admin-reset-all')!.addEventListener('click', async () => {
    const ok = await confirmDialog(
      'This wipes the selection history and sets the cycle back to 1. The action cannot be undone.',
      { title: 'Reset everything?', confirmLabel: 'Wipe history', danger: true },
    );
    if (ok) store.resetAll();
  });

  actions.querySelector<HTMLButtonElement>('#admin-export')!.addEventListener('click', () => {
    downloadJson('daily-master-state.json', store.exportJson());
  });

  const importInput = actions.querySelector<HTMLInputElement>('#admin-import-file')!;
  actions.querySelector<HTMLButtonElement>('#admin-import')!.addEventListener('click', () => {
    importInput.click();
  });
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJson(text);
    } catch (err) {
      await alertDialog(`Could not import JSON: ${(err as Error).message}`, 'Import failed');
    } finally {
      importInput.value = '';
    }
  });

  const render = () => {
    const state = store.getState();
    teamInput.value = state.teamName;

    const settings = store.getSettings();
    const musicPct = Math.round(settings.musicVolume * 100);
    const sfxPct = Math.round(settings.sfxVolume * 100);
    if (document.activeElement !== musicSlider) musicSlider.value = String(musicPct);
    if (document.activeElement !== sfxSlider) sfxSlider.value = String(sfxPct);
    musicOut.value = `${musicPct}%`;
    sfxOut.value = `${sfxPct}%`;

    list.innerHTML = '';
    const sorted = [...state.employees].sort((a, b) => a.name.localeCompare(b.name));
    for (const emp of sorted) {
      list.appendChild(renderRow(emp, state.activeEmployeeIds, state.waitingEmployeeIds));
    }

    history.innerHTML = '';
    const h = document.createElement('h3');
    h.textContent = `History (${state.selectionHistory.length})`;
    history.appendChild(h);
    if (state.selectionHistory.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'admin-sub';
      empty.textContent = 'Nobody has been selected yet.';
      history.appendChild(empty);
    } else {
      const ul = document.createElement('ul');
      [...state.selectionHistory].reverse().slice(0, 30).forEach(item => {
        const li = document.createElement('li');
        const when = new Date(item.selectedAtUtc).toLocaleString();
        li.innerHTML = `<strong>${escapeHtml(item.employeeName)}</strong> · cycle ${item.cycleNumber} · <span class="admin-sub">${when}</span>`;
        ul.appendChild(li);
      });
      history.appendChild(ul);
    }
  };

  store.subscribe(render);
  render();
}

function renderRow(emp: Employee, activeIds: string[], waitingIds: string[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'admin-row';
  if (!emp.isEnabled) row.classList.add('disabled');

  const status = activeIds.includes(emp.id)
    ? '<span class="badge active">active</span>'
    : waitingIds.includes(emp.id)
      ? '<span class="badge waiting">waiting</span>'
      : '<span class="badge off">off</span>';

  const spriteOptions = CHARACTER_SPRITE_KEYS.map(
    key => `<option value="${key}" ${emp.spriteKey === key ? 'selected' : ''}>${key}</option>`,
  ).join('');

  const spriteKey = emp.spriteKey ?? 'character_1';

  row.innerHTML = `
    <div class="admin-row-head">
      <div class="admin-row-avatar pixel-avatar"
           data-field="avatar"
           style="background-image: url(assets/characters/${spriteKey}.png);
                  --avatar-col: ${AVATAR_COL}; --avatar-row: ${AVATAR_ROW};"></div>
      <input data-field="name" type="text" value="${escapeHtml(emp.name)}" />
      ${status}
    </div>
    <div class="admin-row-controls">
      <label class="row-sprite">
        Character
        <select data-field="spriteKey">${spriteOptions}</select>
      </label>
      <label class="enable">
        <input data-field="isEnabled" type="checkbox" ${emp.isEnabled ? 'checked' : ''} />
        enabled
      </label>
      <button data-field="remove" type="button" class="row-remove">Remove</button>
    </div>
  `;

  row.querySelectorAll<HTMLElement>('[data-field]').forEach(el => {
    const field = el.getAttribute('data-field')!;
    if (field === 'remove') {
      el.addEventListener('click', async () => {
        const ok = await confirmDialog(
          `${emp.name} will be removed from the roster. Selection history is kept.`,
          { title: `Remove ${emp.name}?`, confirmLabel: 'Remove', danger: true },
        );
        if (ok) store.removeEmployee(emp.id);
      });
      return;
    }
    el.addEventListener('change', () => {
      const update: Partial<Employee> & { id: string; name: string } = { id: emp.id, name: emp.name };
      const target = el as HTMLInputElement | HTMLSelectElement;
      const value = target instanceof HTMLInputElement && target.type === 'checkbox' ? target.checked : target.value;
      (update as any)[field] = value;
      store.upsertEmployee(update);
    });
  });

  return row;
}

function downloadJson(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c] as string);
}

