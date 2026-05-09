import type { DailyMasterState, Employee } from './types';
import { STATE_VERSION } from './types';

const seed: Array<Omit<Employee, 'id'>> = [
  { name: 'Anna',   modelType: 'female',  skinTone: 'light',  hairColor: '#7a4a2a', shirtColor: '#3b82f6', pantsColor: '#1f2937', avatarColor: '#3b82f6', isEnabled: true, spriteKey: 'character_1' },
  { name: 'Mark',   modelType: 'male',    skinTone: 'medium', hairColor: '#222222', shirtColor: '#22c55e', pantsColor: '#374151', avatarColor: '#22c55e', isEnabled: true, spriteKey: 'character_2' },
  { name: 'Sofia',  modelType: 'female',  skinTone: 'light',  hairColor: '#1a1a1a', shirtColor: '#ec4899', pantsColor: '#111827', avatarColor: '#ec4899', isEnabled: true, spriteKey: 'character_3' },
  { name: 'John',   modelType: 'male',    skinTone: 'light',  hairColor: '#a16207', shirtColor: '#ef4444', pantsColor: '#1f2937', avatarColor: '#ef4444', isEnabled: true, spriteKey: 'character_4' },
  { name: 'Yuki',   modelType: 'neutral', skinTone: 'medium', hairColor: '#0f0f0f', shirtColor: '#a855f7', pantsColor: '#0b1220', avatarColor: '#a855f7', isEnabled: true, spriteKey: 'character_5' },
  { name: 'Diego',  modelType: 'male',    skinTone: 'dark',   hairColor: '#111111', shirtColor: '#f59e0b', pantsColor: '#1f2937', avatarColor: '#f59e0b', isEnabled: true, spriteKey: 'character_6' },
];

export function makeDefaultState(): DailyMasterState {
  const employees: Employee[] = seed.map((e, i) => ({
    id: `emp_${slug(e.name)}_${i + 1}`,
    ...e,
  }));

  return {
    version: STATE_VERSION,
    teamName: 'Daily Team',
    cycleNumber: 1,
    activeEmployeeIds: employees.map(e => e.id),
    waitingEmployeeIds: [],
    employees,
    selectionHistory: [],
    lastUpdatedUtc: null,
  };
}

export function makeEmptyState(): DailyMasterState {
  return {
    version: STATE_VERSION,
    teamName: 'Daily Team',
    cycleNumber: 1,
    activeEmployeeIds: [],
    waitingEmployeeIds: [],
    employees: [],
    selectionHistory: [],
    lastUpdatedUtc: null,
  };
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}
