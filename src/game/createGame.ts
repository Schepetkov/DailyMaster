import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { MusicalChairsScene } from './scenes/MusicalChairsScene';

export const GAME_EVENTS = {
  ROUND_COMPLETE: 'round-complete',
  READY: 'game-ready',
} as const;

export function createGame(parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0c1326',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    pixelArt: true,
    roundPixels: true,
    scale: {
      // We size the canvas ourselves below to lock it to an integer scale.
      // FIT mode would let the canvas display at fractional multiples (e.g.
      // 1.71x), and on a pixel-art canvas that produces unevenly sized
      // pixels which shimmer/flicker as sprites move.
      mode: Phaser.Scale.NONE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: false,
      pixelArt: true,
    },
    scene: [BootScene, MusicalChairsScene],
  });

  applyIntegerScale(game, parent);
  const onResize = () => applyIntegerScale(game, parent);
  window.addEventListener('resize', onResize);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    window.removeEventListener('resize', onResize);
  });

  return game;
}

function applyIntegerScale(game: Phaser.Game, parent: HTMLElement): void {
  const canvas = game.canvas;
  if (!canvas) return;
  const cw = parent.clientWidth || GAME_WIDTH;
  const ch = parent.clientHeight || GAME_HEIGHT;
  const minFit = Math.min(cw / GAME_WIDTH, ch / GAME_HEIGHT);
  // Use the largest integer scale ONLY when the canvas comfortably fits at
  // 1x or larger. If the container is smaller than 960x600 we have to shrink
  // fractionally — picking a fractional scale (slightly soft pixels) is far
  // better than overflowing and clipping half the arena off-screen.
  const scale = minFit >= 1 ? Math.floor(minFit) : minFit;
  canvas.style.width = `${Math.round(GAME_WIDTH * scale)}px`;
  canvas.style.height = `${Math.round(GAME_HEIGHT * scale)}px`;
}
