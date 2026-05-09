import Phaser from 'phaser';
import { CHAIR_SPRITE_KEYS, CHARACTER_SPRITE_KEYS } from '../../shared/types';
import {
  CHAIR_FRAME_H,
  CHAIR_FRAME_W,
  CHARACTER_FRAME_H,
  CHARACTER_FRAME_W,
  IDLE_FRAME,
  WALK_DOWN_FRAMES,
} from '../config';
import { GAME_EVENTS } from '../createGame';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    for (const key of CHARACTER_SPRITE_KEYS) {
      this.load.spritesheet(key, `assets/characters/${key}.png`, {
        frameWidth: CHARACTER_FRAME_W,
        frameHeight: CHARACTER_FRAME_H,
      });
    }
    for (const key of CHAIR_SPRITE_KEYS) {
      this.load.spritesheet(key, `assets/chairs/${key}.png`, {
        frameWidth: CHAIR_FRAME_W,
        frameHeight: CHAIR_FRAME_H,
      });
    }
    this.load.image('demon_hand', 'assets/demon_hand.png');

    // Audio. Files were renamed to ASCII-safe names — Vite's static handler
    // refuses to serve URL-encoded filenames containing `[`, `]`, `,` or `#`
    // and falls back to index.html, so we pre-flattened them on disk.
    this.load.audio('music_running', 'assets/sounds/running_music.mp3');
    this.load.audio('sfx_demon', 'assets/sounds/demon.wav');
    this.load.audio('sfx_panic', 'assets/sounds/panic.wav');
  }

  create(): void {
    for (const key of CHARACTER_SPRITE_KEYS) {
      this.anims.create({
        key: `${key}_walk`,
        frames: WALK_DOWN_FRAMES.map(frame => ({ key, frame })),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: `${key}_idle`,
        frames: [{ key, frame: IDLE_FRAME }],
        frameRate: 1,
        repeat: -1,
      });
    }

    this.game.events.emit(GAME_EVENTS.READY);
  }
}
