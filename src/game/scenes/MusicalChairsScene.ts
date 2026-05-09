import Phaser from 'phaser';
import { store } from '../../state/store';
import type { Employee } from '../../shared/types';
import {
  CHAIR_DISPLAY_H,
  CHAIR_SCALE,
  CHAIR_SPRITES,
  CHARACTER_DISPLAY_H,
  CHARACTER_DISPLAY_W,
  CHARACTER_SCALE,
  COLOR_ACCENT,
  COLOR_ARENA,
  COLOR_ARENA_RING,
  COLOR_BG,
  COLOR_MUTED,
  COLOR_TEXT,
  GAME_HEIGHT,
  GAME_WIDTH,
  IDLE_FRAME,
} from '../config';
import { GAME_EVENTS } from '../createGame';

interface Runner {
  employee: Employee;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  angleOffset: number;
  isLoser: boolean;
  hasSeat: boolean;
}

interface Chair {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  taken: boolean;
}

const ORBIT_SECONDS_PER_REV = 7;
const MIN_MUSIC_MS = 4000;
const MAX_MUSIC_MS = 7000;

export class MusicalChairsScene extends Phaser.Scene {
  private runners: Runner[] = [];
  private chairs: Chair[] = [];
  private centerX = GAME_WIDTH / 2;
  private centerY = GAME_HEIGHT / 2 + 60;
  private chairRadius = 180;
  private runnerRadius = 320;
  private orbitYRatio = 0.45;
  private chairYRatio = 0.55;
  private state: 'running' | 'sitting' | 'grabbing' | 'finished' = 'running';
  private orbitDirection: 1 | -1 = 1;
  private startTimeMs = 0;
  private musicDurationMs = 5000;
  private timerBar?: Phaser.GameObjects.Rectangle;
  private timerLabel?: Phaser.GameObjects.Text;
  private statusLabel?: Phaser.GameObjects.Text;
  private predeterminedLoserId: string | null = null;
  private music?: Phaser.Sound.BaseSound;

  constructor() {
    super('MusicalChairsScene');
  }

  create(): void {
    this.runners = [];
    this.chairs = [];
    this.cameras.main.setBackgroundColor(COLOR_BG);

    const active = store.getActiveEmployees();
    if (active.length < 2) {
      this.scene.stop();
      this.game.events.emit(GAME_EVENTS.ROUND_COMPLETE, null);
      return;
    }

    const loser = active[Math.floor(Math.random() * active.length)];
    this.predeterminedLoserId = loser.id;

    this.orbitDirection = Math.random() < 0.5 ? 1 : -1;
    this.musicDurationMs = MIN_MUSIC_MS + Math.random() * (MAX_MUSIC_MS - MIN_MUSIC_MS);

    this.layoutArena(active.length);
    this.spawnChairs(active.length - 1);
    this.spawnRunners(active);
    this.drawHud();

    // performance.now() is reliable in create(); Phaser's this.time.now is
    // still 0 here because it only gets updated by the main loop in
    // preUpdate, which hasn't fired yet — using it would make the first
    // updateTimer() compute a huge elapsed and clamp remaining to 0.
    this.startTimeMs = performance.now();
    this.state = 'running';

    this.startMusic();

    this.time.delayedCall(this.musicDurationMs, () => this.stopMusic(), [], this);

    // Defensive cleanup so music doesn't outlive the scene if the user
    // navigates away mid-round.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.killAudio());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.killAudio());
  }

  private startMusic(): void {
    // Make sure no previous music instance is still playing.
    this.killAudio();
    if (!this.cache.audio.exists('music_running')) return;
    const { musicVolume } = store.getSettings();
    this.music = this.sound.add('music_running', { volume: musicVolume, loop: true });
    try {
      this.music.play();
    } catch {
      // Browsers may block audio without a user gesture; ignore — clicking
      // "Start selection" counts as one, so this should normally succeed.
    }

    // Live-update the music volume if the user moves the slider mid-round.
    const off = store.subscribe(() => {
      if (!this.music) return;
      // BaseSound exposes `volume` on the WebAudio/HTML5 implementations.
      (this.music as Phaser.Sound.WebAudioSound).volume = store.getSettings().musicVolume;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  }

  private killAudio(): void {
    if (this.music) {
      try { this.music.stop(); } catch { /* noop */ }
      try { this.music.destroy(); } catch { /* noop */ }
      this.music = undefined;
    }
  }

  update(_time: number, delta: number): void {
    if (this.state !== 'running') return;

    const angularSpeed = (Math.PI * 2) / (ORBIT_SECONDS_PER_REV * 1000) * this.orbitDirection;
    const dAngle = angularSpeed * delta;
    for (const r of this.runners) {
      r.angleOffset += dAngle;
      const x = this.centerX + Math.cos(r.angleOffset) * this.runnerRadius;
      const y = this.centerY + Math.sin(r.angleOffset) * this.runnerRadius * this.orbitYRatio;
      r.container.setPosition(Math.round(x), Math.round(y));
      // While running, ALWAYS render runners above every chair. If we tied
      // their depth to y (like the chairs), the two depth values would
      // collide whenever a runner crossed a chair's y line — and Phaser's
      // depth-sort would flip the render order between frames, which reads
      // as the sprite "flickering" behind/in-front-of the chair.
    }
    this.updateTimer();
  }

  // --- setup helpers --------------------------------------------------------

  private layoutArena(activeCount: number): void {
    this.chairRadius = Phaser.Math.Clamp(130 + activeCount * 10, 140, 190);
    this.runnerRadius = this.chairRadius + 120;

    const cx = this.centerX;
    const cy = this.centerY + 10;

    const stageW = this.runnerRadius * 2.3;
    const stageH = this.runnerRadius * 2 * this.orbitYRatio + 120;

    const stage = this.add.ellipse(cx, cy, stageW, stageH, COLOR_ARENA, 1);
    stage.setStrokeStyle(2, COLOR_ARENA_RING, 1);
    stage.setDepth(-1000);
  }

  private spawnChairs(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const x = Math.round(this.centerX + Math.cos(angle) * this.chairRadius);
      const y = Math.round(this.centerY + Math.sin(angle) * this.chairRadius * this.chairYRatio);
      const key = CHAIR_SPRITES[i % CHAIR_SPRITES.length];

      // Drop shadow grounds the chair on the floor.
      const shadow = this.add.ellipse(x, y, 56, 14, 0x000000, 0.45);
      shadow.setDepth(y - 0.5);

      // Use the chair's "facing camera" frame (frame 2 in this 4-angle sheet).
      const sprite = this.add.sprite(x, y, key, 2);
      sprite.setScale(CHAIR_SCALE);
      sprite.setOrigin(0.5, 1); // y is at the chair's wheels
      sprite.setDepth(y);

      void shadow;
      this.chairs.push({ x, y, sprite, taken: false });
    }
  }

  private spawnRunners(active: Employee[]): void {
    const startBaseAngle = Math.random() * Math.PI * 2;
    active.forEach((emp, i) => {
      const angleOffset = startBaseAngle + (i / active.length) * Math.PI * 2;
      const x = Math.round(this.centerX + Math.cos(angleOffset) * this.runnerRadius);
      const y = Math.round(this.centerY + Math.sin(angleOffset) * this.runnerRadius * this.orbitYRatio);

      // Container origin = character's feet. Sprite is anchored above so
      // setting container.y = chair.y plops the character right onto the chair.
      const container = this.add.container(x, y);

      const spriteKey = emp.spriteKey ?? 'character_1';

      // Soft drop shadow at character's feet.
      const shadow = this.add.ellipse(0, 4, CHARACTER_DISPLAY_W * 0.7, 10, 0x000000, 0.45);
      shadow.setOrigin(0.5);

      const sprite = this.add.sprite(0, -CHARACTER_DISPLAY_H / 2, spriteKey);
      sprite.setScale(CHARACTER_SCALE);
      sprite.setOrigin(0.5, 0.5);
      // Stay on the idle pose. The walk-cycle frames in this asset pack
      // differ enough that cycling them at any rate reads as flicker — we
      // fake locomotion below with a smooth rocking tween instead.
      sprite.setFrame(IDLE_FRAME);

      // Smooth side-to-side rocking — gives a "running on the spot" feel
      // without ever swapping the displayed frame.
      this.tweens.add({
        targets: sprite,
        angle: { from: -6, to: 6 },
        duration: 220,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: i * 90, // stagger so they don't all rock in sync
      });

      const label = this.add
        .text(0, -CHARACTER_DISPLAY_H - 14, emp.name, {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '13px',
          color: COLOR_TEXT,
          fontStyle: 'bold',
        })
        .setOrigin(0.5);

      const labelBg = this.add
        .rectangle(0, -CHARACTER_DISPLAY_H - 14, label.width + 14, 20, 0x000000, 0.7)
        .setOrigin(0.5)
        .setStrokeStyle(1, 0xffffff, 0.15);

      container.add([shadow, labelBg, label, sprite]);
      // Fixed high depth while running — keeps sprites consistently in front
      // of every chair so depth-ties never re-order them between frames.
      container.setDepth(10000);

      this.runners.push({
        employee: emp,
        container,
        sprite,
        shadow,
        label,
        angleOffset,
        isLoser: emp.id === this.predeterminedLoserId,
        hasSeat: false,
      });
    });
  }

  private drawHud(): void {
    this.add.rectangle(GAME_WIDTH / 2, 28, GAME_WIDTH, 56, 0x0b1120, 0.92).setOrigin(0.5).setDepth(10000);

    this.statusLabel = this.add
      .text(GAME_WIDTH / 2, 22, 'Music is playing — find a chair!', {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '18px',
        color: COLOR_TEXT,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(10001);

    const barW = GAME_WIDTH - 80;
    this.add
      .rectangle(GAME_WIDTH / 2, 50, barW, 8, 0x1f2937)
      .setOrigin(0.5)
      .setDepth(10000);
    this.timerBar = this.add
      .rectangle(40, 50, barW, 8, COLOR_ACCENT)
      .setOrigin(0, 0.5)
      .setDepth(10001);

    this.timerLabel = this.add
      .text(GAME_WIDTH - 24, 22, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: COLOR_MUTED,
      })
      .setOrigin(1, 0.5)
      .setDepth(10001);
  }

  private updateTimer(): void {
    if (!this.timerBar || !this.timerLabel) return;
    const elapsed = performance.now() - this.startTimeMs;
    const remaining = Math.max(0, this.musicDurationMs - elapsed);
    const pct = remaining / this.musicDurationMs;
    const barW = GAME_WIDTH - 80;
    this.timerBar.width = barW * pct;
    this.timerLabel.setText(`${(remaining / 1000).toFixed(1)}s`);
  }

  // --- music stop / sit -----------------------------------------------------

  private stopMusic(): void {
    if (this.state !== 'running') return;
    this.state = 'sitting';
    this.statusLabel?.setText('Music stopped! SIT DOWN!');
    this.statusLabel?.setColor('#fbbf24');
    if (this.timerBar) this.timerBar.width = 0;
    if (this.timerLabel) this.timerLabel.setText('0.0s');

    this.cameras.main.flash(120, 255, 255, 255);
    this.cameras.main.shake(140, 0.005);

    // Stop the rocking tween and snap to the idle pose.
    for (const r of this.runners) {
      this.tweens.killTweensOf(r.sprite);
      r.sprite.setAngle(0);
      r.sprite.setFrame(IDLE_FRAME);
    }

    const sittingRunners = this.runners.filter(r => !r.isLoser);
    const shuffled = [...sittingRunners].sort(() => Math.random() - 0.5);

    for (const r of shuffled) {
      const chair = this.findNearestFreeChair(r.container.x, r.container.y);
      if (!chair) break;
      chair.taken = true;
      r.hasSeat = true;
      // Land character's feet on the seat (~mid-height of the chair).
      const seatY = chair.y - CHAIR_DISPLAY_H * 0.5;
      this.tweens.add({
        targets: r.container,
        x: chair.x,
        y: seatY,
        duration: 380,
        ease: 'Cubic.easeOut',
        // Always render the seated character in front of their chair.
        onUpdate: () => r.container.setDepth(chair.y + 0.5),
      });
      this.tweens.add({
        targets: r.sprite,
        y: -CHARACTER_DISPLAY_H / 2,
        duration: 220,
      });
    }

    const loser = this.runners.find(r => r.isLoser);
    if (loser) {
      this.tweens.add({
        targets: loser.container,
        x: { from: loser.container.x - 6, to: loser.container.x + 6 },
        duration: 70,
        yoyo: true,
        repeat: 6,
      });
    }

    this.time.delayedCall(650, () => this.spawnDemonHand());
  }

  private findNearestFreeChair(x: number, y: number): Chair | null {
    let best: Chair | null = null;
    let bestDist = Infinity;
    for (const c of this.chairs) {
      if (c.taken) continue;
      const d = Phaser.Math.Distance.Squared(x, y, c.x, c.y);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  // --- demon hand -----------------------------------------------------------

  private spawnDemonHand(): void {
    if (this.state !== 'sitting') return;
    this.state = 'grabbing';
    const loser = this.runners.find(r => r.isLoser);
    if (!loser) {
      this.scene.start('StartScene');
      return;
    }

    // Cut the music dead and let the demon + panic sounds carry the moment.
    this.killAudio();
    const { sfxVolume } = store.getSettings();
    if (this.cache.audio.exists('sfx_demon')) {
      this.sound.play('sfx_demon', { volume: sfxVolume });
    }
    if (this.cache.audio.exists('sfx_panic')) {
      // Slight delay so the demon roar lands first.
      this.time.delayedCall(180, () => {
        // Re-read in case the user moved the slider during the delay.
        this.sound.play('sfx_panic', { volume: store.getSettings().sfxVolume });
      });
    }

    this.statusLabel?.setText('Something is reaching from below...');
    this.statusLabel?.setColor('#ef4444');

    // The hand spawns BELOW the loser in z-order — that way once it reaches
    // up, the character sits in the hand's fingers (visible above the palm),
    // instead of being hidden behind the demon hand sprite.
    const hand = this.add.image(this.centerX, GAME_HEIGHT + 200, 'demon_hand');
    const handHeight = 360;
    const src = hand.texture.getSourceImage() as HTMLImageElement;
    const handScale = src && src.height ? handHeight / src.height : 1;
    hand.setScale(handScale);
    hand.setOrigin(0.5, 1);
    hand.setDepth(100000);

    this.tweens.add({
      targets: loser.container,
      x: this.centerX,
      y: this.centerY + 10,
      duration: 380,
      ease: 'Sine.easeInOut',
      onUpdate: () => loser.container.setDepth(100001),
    });

    this.time.delayedCall(420, () => {
      this.cameras.main.shake(220, 0.012);
      this.tweens.add({
        targets: hand,
        y: this.centerY + 90,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => this.dragLoserDown(loser, hand),
      });
    });
  }

  private dragLoserDown(loser: Runner, hand: Phaser.GameObjects.Image): void {
    this.tweens.add({
      targets: [loser.container, hand],
      angle: { from: -3, to: 3 },
      duration: 90,
      yoyo: true,
      repeat: 2,
    });

    this.time.delayedCall(360, () => {
      this.tweens.add({
        targets: [loser.container, hand],
        y: GAME_HEIGHT + 400,
        duration: 700,
        ease: 'Cubic.easeIn',
      });

      this.spawnPuffs(this.centerX, this.centerY + 80);

      this.time.delayedCall(750, () => this.completeRound());
    });
  }

  private spawnPuffs(x: number, y: number): void {
    for (let i = 0; i < 12; i += 1) {
      const puff = this.add.circle(x, y, Phaser.Math.Between(6, 14), 0xfbbf24, 0.8);
      puff.setDepth(99999);
      const dx = Phaser.Math.Between(-120, 120);
      const dy = Phaser.Math.Between(-80, -10);
      this.tweens.add({
        targets: puff,
        x: x + dx,
        y: y + dy,
        alpha: 0,
        scale: 0.2,
        duration: 700,
        ease: 'Cubic.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private completeRound(): void {
    if (!this.predeterminedLoserId) {
      this.scene.stop();
      this.game.events.emit(GAME_EVENTS.ROUND_COMPLETE, null);
      return;
    }
    this.state = 'finished';
    const id = this.predeterminedLoserId;
    store.commitSelection(id);
    this.scene.stop();
    this.game.events.emit(GAME_EVENTS.ROUND_COMPLETE, id);
  }
}
