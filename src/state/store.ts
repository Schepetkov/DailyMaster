import type {
  AudioSettings,
  DailyMasterState,
  Employee,
  ModelType,
  SkinTone,
} from '../shared/types';
import { CHARACTER_SPRITE_KEYS, DEFAULT_AUDIO_SETTINGS, STATE_VERSION } from '../shared/types';
import { makeDefaultState, makeEmptyState } from '../shared/defaults';

const STORAGE_KEY = 'dailyMaster.state.v1';

type Listener = (state: DailyMasterState) => void;

const VALID_MODEL_TYPES: ReadonlyArray<ModelType> = ['male', 'female', 'neutral'];
const VALID_SKIN_TONES: ReadonlyArray<SkinTone> = ['light', 'medium', 'dark', 'custom'];

class StateStore {
  private state: DailyMasterState;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = this.load();
  }

  getState(): DailyMasterState {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getEmployee(id: string): Employee | undefined {
    return this.state.employees.find(e => e.id === id);
  }

  getActiveEmployees(): Employee[] {
    return this.state.activeEmployeeIds
      .map(id => this.getEmployee(id))
      .filter((e): e is Employee => !!e && e.isEnabled);
  }

  getWaitingEmployees(): Employee[] {
    return this.state.waitingEmployeeIds
      .map(id => this.getEmployee(id))
      .filter((e): e is Employee => !!e);
  }

  pickRandomActive(): Employee | null {
    if (this.state.activeEmployeeIds.length < 2) {
      this.resetCycle();
    }
    const active = this.getActiveEmployees();
    if (active.length < 2) return null;
    const idx = Math.floor(Math.random() * active.length);
    return active[idx];
  }

  commitSelection(employeeId: string): void {
    const emp = this.getEmployee(employeeId);
    if (!emp) return;

    const next: DailyMasterState = {
      ...this.state,
      activeEmployeeIds: this.state.activeEmployeeIds.filter(id => id !== employeeId),
      waitingEmployeeIds: dedup([...this.state.waitingEmployeeIds, employeeId]),
      selectionHistory: [
        ...this.state.selectionHistory,
        {
          employeeId: emp.id,
          employeeName: emp.name,
          cycleNumber: this.state.cycleNumber,
          selectedAtUtc: new Date().toISOString(),
        },
      ],
      lastUpdatedUtc: new Date().toISOString(),
    };
    this.commit(next);
  }

  resetCycle(): void {
    const enabled = this.state.employees.filter(e => e.isEnabled).map(e => e.id);
    const next: DailyMasterState = {
      ...this.state,
      cycleNumber: this.state.cycleNumber + 1,
      activeEmployeeIds: enabled,
      waitingEmployeeIds: [],
      lastUpdatedUtc: new Date().toISOString(),
    };
    this.commit(next);
  }

  resetAll(): void {
    const enabled = this.state.employees.filter(e => e.isEnabled).map(e => e.id);
    const next: DailyMasterState = {
      ...this.state,
      cycleNumber: 1,
      activeEmployeeIds: enabled,
      waitingEmployeeIds: [],
      selectionHistory: [],
      lastUpdatedUtc: new Date().toISOString(),
    };
    this.commit(next);
  }

  upsertEmployee(input: Partial<Employee> & { name: string }): Employee {
    const id = input.id ?? makeId(input.name, this.state.employees);
    const existing = this.getEmployee(id);
    const employee: Employee = {
      id,
      name: input.name.trim() || 'Unnamed',
      modelType: VALID_MODEL_TYPES.includes(input.modelType as ModelType)
        ? (input.modelType as ModelType)
        : (existing?.modelType ?? 'neutral'),
      skinTone: VALID_SKIN_TONES.includes(input.skinTone as SkinTone)
        ? (input.skinTone as SkinTone)
        : (existing?.skinTone ?? 'light'),
      hairColor: input.hairColor ?? existing?.hairColor ?? '#222222',
      shirtColor: input.shirtColor ?? existing?.shirtColor ?? '#3b82f6',
      pantsColor: input.pantsColor ?? existing?.pantsColor ?? '#1f2937',
      avatarColor: input.avatarColor ?? existing?.avatarColor,
      isEnabled: input.isEnabled ?? existing?.isEnabled ?? true,
      spriteKey: input.spriteKey ?? existing?.spriteKey ?? pickSpriteKey(this.state.employees, id),
    };

    const employees = existing
      ? this.state.employees.map(e => (e.id === id ? employee : e))
      : [...this.state.employees, employee];

    let active = this.state.activeEmployeeIds.filter(eid => eid !== id);
    let waiting = this.state.waitingEmployeeIds.filter(eid => eid !== id);

    if (employee.isEnabled) {
      const wasWaiting = this.state.waitingEmployeeIds.includes(id);
      if (wasWaiting) {
        waiting = dedup([...waiting, id]);
      } else {
        active = dedup([...active, id]);
      }
    }

    this.commit({
      ...this.state,
      employees,
      activeEmployeeIds: active,
      waitingEmployeeIds: waiting,
      lastUpdatedUtc: new Date().toISOString(),
    });
    return employee;
  }

  removeEmployee(id: string): void {
    this.commit({
      ...this.state,
      employees: this.state.employees.filter(e => e.id !== id),
      activeEmployeeIds: this.state.activeEmployeeIds.filter(eid => eid !== id),
      waitingEmployeeIds: this.state.waitingEmployeeIds.filter(eid => eid !== id),
      lastUpdatedUtc: new Date().toISOString(),
    });
  }

  setTeamName(name: string): void {
    this.commit({
      ...this.state,
      teamName: name.trim() || 'Daily Team',
      lastUpdatedUtc: new Date().toISOString(),
    });
  }

  getSettings(): AudioSettings {
    return { ...DEFAULT_AUDIO_SETTINGS, ...(this.state.settings ?? {}) };
  }

  setMusicVolume(value: number): void {
    this.updateSettings({ musicVolume: clamp01(value) });
  }

  setSfxVolume(value: number): void {
    this.updateSettings({ sfxVolume: clamp01(value) });
  }

  private updateSettings(patch: Partial<AudioSettings>): void {
    const current = this.getSettings();
    this.commit({
      ...this.state,
      settings: { ...current, ...patch },
      lastUpdatedUtc: new Date().toISOString(),
    });
  }

  exportJson(): string {
    return JSON.stringify(this.state, null, 2);
  }

  importJson(json: string): void {
    const parsed = JSON.parse(json) as DailyMasterState;
    this.commit(this.normalize(parsed));
  }

  // ---- internals -------------------------------------------------------

  private commit(next: DailyMasterState): void {
    this.state = this.normalize(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // localStorage may be unavailable (private mode); ignore.
    }
    this.listeners.forEach(fn => fn(this.state));
  }

  private load(): DailyMasterState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return makeDefaultState();
      const parsed = JSON.parse(raw) as DailyMasterState;
      return this.normalize(parsed);
    } catch {
      return makeDefaultState();
    }
  }

  private normalize(s: DailyMasterState): DailyMasterState {
    const base = { ...makeEmptyState(), ...s };
    const knownIds = new Set(base.employees.map(e => e.id));
    const enabledIds = new Set(base.employees.filter(e => e.isEnabled).map(e => e.id));

    const active = dedup(base.activeEmployeeIds.filter(id => knownIds.has(id) && enabledIds.has(id)));
    const waitingPreliminary = dedup(
      base.waitingEmployeeIds.filter(id => knownIds.has(id) && enabledIds.has(id) && !active.includes(id)),
    );

    // Make sure every enabled employee is in either active or waiting.
    const inAnyList = new Set([...active, ...waitingPreliminary]);
    for (const e of base.employees) {
      if (e.isEnabled && !inAnyList.has(e.id)) active.push(e.id);
    }

    return {
      ...base,
      version: STATE_VERSION,
      activeEmployeeIds: active,
      waitingEmployeeIds: waitingPreliminary,
      employees: base.employees.map(e => ({
        ...e,
        spriteKey: e.spriteKey && (CHARACTER_SPRITE_KEYS as readonly string[]).includes(e.spriteKey)
          ? e.spriteKey
          : pickSpriteKey(base.employees, e.id),
      })),
    };
  }
}

function dedup<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function makeId(name: string, all: Employee[]): string {
  const base = `emp_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'unnamed'}`;
  let candidate = base;
  let n = 1;
  while (all.some(e => e.id === candidate)) {
    n += 1;
    candidate = `${base}_${n}`;
  }
  return candidate;
}

function pickSpriteKey(employees: Employee[], id: string): string {
  // Stable hash by id so the sprite is consistent across reloads.
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) | 0;
  // Mix in a small term so two employees with similar prefixes don't collide too often.
  h ^= employees.length;
  const idx = Math.abs(h) % CHARACTER_SPRITE_KEYS.length;
  return CHARACTER_SPRITE_KEYS[idx];
}

export const store = new StateStore();
