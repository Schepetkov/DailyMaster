export type ModelType = 'male' | 'female' | 'neutral';
export type SkinTone = 'light' | 'medium' | 'dark' | 'custom';

export interface Employee {
  id: string;
  name: string;
  modelType: ModelType;
  skinTone: SkinTone;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  avatarColor?: string;
  isEnabled: boolean;
  spriteKey?: string;
}

export interface SelectionHistoryItem {
  employeeId: string;
  employeeName: string;
  cycleNumber: number;
  selectedAtUtc: string;
}

export interface AudioSettings {
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
}

export interface DailyMasterState {
  version: number;
  teamName: string;
  cycleNumber: number;
  activeEmployeeIds: string[];
  waitingEmployeeIds: string[];
  employees: Employee[];
  selectionHistory: SelectionHistoryItem[];
  lastUpdatedUtc: string | null;
  settings?: AudioSettings;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  musicVolume: 0.45,
  sfxVolume: 0.85,
};

export const STATE_VERSION = 1;

export const CHARACTER_SPRITE_KEYS = [
  'character_1', 'character_2', 'character_3', 'character_4',
  'character_5', 'character_6', 'character_7', 'character_8',
  'character_9', 'character_10', 'character_11', 'character_12',
] as const;

export const CHAIR_SPRITE_KEYS = [
  'chair_red', 'chair_blue', 'chair_orange', 'chair_pink',
] as const;

export type CharacterSpriteKey = typeof CHARACTER_SPRITE_KEYS[number];
export type ChairSpriteKey = typeof CHAIR_SPRITE_KEYS[number];
